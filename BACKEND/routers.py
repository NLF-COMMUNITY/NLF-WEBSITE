# Import Necessary Libraries and modules
import logging
import secrets
from typing import Dict, Any, List, Optional, Set
from datetime import date, datetime, timedelta, timezone
import jwt
from pymysql.err import IntegrityError
from fastapi import APIRouter, HTTPException, status, Header, Depends
from database import get_conn, transaction, pwd_context, check_db_health, serialize_row
from email_service import send_email
from schemas import (
    RegistrationPayload,
    CalendarEventSchema,
    FellowshipRsvpsSchema,
    AdminLoginSchema,
    MemberLoginSchema,
    PrayerRequestSchema,
    HealthResponseSchema,
    SendOtpSchema,
    VerifyOtpSchema,
    UpdateProfileSchema
)
from config import settings

logger = logging.getLogger("nlf.routers")
router = APIRouter()

# Pagination Helper
DEFAULT_PAGE_SIZE = 25
MAX_PAGE_SIZE = 100

# Boolean columns per table (PyMySQL returns TINYINT(1) as 0/1, not True/False)
_MEMBER_BOOL_COLUMNS: Set[str] = {
    "is_married",
    "spiritual_accepted_jesus", "spiritual_baptized",
    "ministry_worship_team", "ministry_youth_ministry", "ministry_outreach_programs",
    "ministry_hospitality_service", "ministry_childrens_ministry", "ministry_preaching_teaching",
    "ministry_leadership_contact",
    "comm_receive_announcements", "comm_contact_sms", "comm_event_reminders",
    "commit_agree_guidelines", "commit_reviewed_values", "commit_code_conduct",
    "commit_speak_leaders", "commit_ready_active",
}
_FAMILY_BOOL_COLUMNS: Set[str] = {"accepted_jesus", "baptized"}
_RSVP_BOOL_COLUMNS: Set[str] = {
    "person", "spouse", "child_1", "child_2", "child_3",
    "guest_1", "guest_2", "guest_3", "guest_4",
}
_PRAYER_BOOL_COLUMNS: Set[str] = {"is_confidential"}

_SPOUSE_FIELDS = [
    "name", "dob", "anniversary", "profession", "profession_other", "wedding_date",
    "accepted_jesus", "salvation_year", "salvation_place", "testimony",
    "baptized", "baptism_date", "baptism_church", "baptism_pastor",
]
_CHILD_FIELDS = [
    "name", "dob", "gender", "status", "school_name", "school_class",
    "college_name", "college_course", "college_year", "company_name",
    "accepted_jesus", "salvation_year", "salvation_place", "testimony",
    "baptized", "baptism_date", "baptism_church", "baptism_pastor",
]


# Function to clamp the pagination
def _clamp_pagination(page: int, page_size: int) -> tuple:
    return max(1, page), max(1, min(page_size, MAX_PAGE_SIZE))


# Function to escape LIKE wildcards so a search term is matched literally
def _like_term(q: str) -> str:
    escaped = q.strip().replace("\\", "\\\\").replace("%", r"\%").replace("_", r"\_")
    return f"%{escaped}%"


# Function to get the UTC now
def _get_utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


# Function to normalize the datetime
def _normalize_dt(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is not None:
        return dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt


# Function to create a paginated response
def _paginated_response(items: List[Dict[str, Any]], total: int, page: int, page_size: int) -> Dict[str, Any]:
    total_pages = max(1, -(-total // page_size)) if page_size else 1
    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages
    }


def _coerce_bools(d: Dict[str, Any], keys: Set[str]) -> None:
    for k in keys:
        if k in d and d[k] is not None:
            d[k] = bool(d[k])


def _row_to_member_dict(row: Dict[str, Any]) -> Dict[str, Any]:
    """Splits a flat members-table row into the nested doc shape the frontend expects
    (spiritual_details / ministry_interests / communication_preferences / membership_commitments)."""
    d = dict(row)
    d["id"] = str(d["id"])
    _coerce_bools(d, _MEMBER_BOOL_COLUMNS)

    spiritual: Dict[str, Any] = {}
    ministry: Dict[str, Any] = {}
    comm: Dict[str, Any] = {}
    commit: Dict[str, Any] = {}
    for key in list(d.keys()):
        if key.startswith("spiritual_"):
            spiritual[key[len("spiritual_"):]] = d.pop(key)
        elif key.startswith("ministry_"):
            ministry[key[len("ministry_"):]] = d.pop(key)
        elif key.startswith("comm_"):
            comm[key[len("comm_"):]] = d.pop(key)
        elif key.startswith("commit_"):
            commit[key[len("commit_"):]] = d.pop(key)

    d["spiritual_details"] = spiritual
    d["ministry_interests"] = ministry
    d["communication_preferences"] = comm
    d["membership_commitments"] = commit
    d["spouse"] = None
    d["children"] = []
    return d


def _attach_family(conn, members: List[Dict[str, Any]]) -> None:
    """Attaches spouse (1:1) and children (1:N) records onto already-built member dicts."""
    if not members:
        return
    by_id = {m["id"]: m for m in members}
    ids = [int(mid) for mid in by_id.keys()]
    placeholders = ",".join(["%s"] * len(ids))

    with conn.cursor() as cur:
        cur.execute(f"SELECT * FROM member_spouse WHERE member_id IN ({placeholders})", ids)
        for srow in cur.fetchall():
            mid = str(srow["member_id"])
            if mid in by_id:
                spouse = {k: srow[k] for k in _SPOUSE_FIELDS}
                _coerce_bools(spouse, _FAMILY_BOOL_COLUMNS)
                by_id[mid]["spouse"] = spouse

        cur.execute(f"SELECT * FROM member_children WHERE member_id IN ({placeholders}) ORDER BY id", ids)
        for crow in cur.fetchall():
            mid = str(crow["member_id"])
            if mid in by_id:
                child = {k: crow[k] for k in _CHILD_FIELDS}
                _coerce_bools(child, _FAMILY_BOOL_COLUMNS)
                by_id[mid]["children"].append(child)


# Function to create access token
def create_access_token(subject: str, role: str = "member") -> str:
    """Generates a signed JWT access token with expiration."""
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode = {
        "exp": expire,
        "sub": str(subject),
        "role": role,
        "iat": datetime.now(timezone.utc)
    }
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

# Function to verify the admin token
def verify_admin_token(authorization: Optional[str] = Header(None)) -> Dict[str, Any]:
    """Verifies that the incoming request contains a valid Admin Bearer token."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin authorization header missing or malformed"
        )

    token = authorization.split("Bearer ", 1)[1].strip()

    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        admin_id = int(payload.get("sub"))
    except (jwt.PyJWTError, ValueError, TypeError) as err:
        logger.warning(f"Admin token verification failed: {err}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired admin token"
        )

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM admins WHERE id=%s", (admin_id,))
            admin = cur.fetchone()

    if not admin:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin account not found or session revoked"
        )

    admin["id"] = str(admin["id"])
    admin.pop("password_hash", None)
    return admin

# Function to verify the member token
def get_current_member(authorization: Optional[str] = Header(None)) -> Dict[str, Any]:
    """Verifies the Bearer token belongs to a registered member and returns their record."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in."
        )

    token = authorization.split("Bearer ", 1)[1].strip()

    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        member_id = int(payload.get("sub"))
    except (jwt.PyJWTError, ValueError, TypeError) as err:
        logger.warning(f"Member token verification failed: {err}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session. Please sign in again."
        )

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM members WHERE id=%s", (member_id,))
            row = cur.fetchone()

        if not row:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Member account not found or session revoked"
            )

        member = _row_to_member_dict(row)
        member.pop("password_hash", None)
        _attach_family(conn, [member])

    return member

# Health Check Endpoint
@router.get("/health", response_model=HealthResponseSchema)
def health_check():
    """Health check endpoint to monitor API and database status."""
    db_ok = check_db_health()
    return HealthResponseSchema(
        status="healthy" if db_ok else "degraded",
        database="connected" if db_ok else "disconnected",
        timestamp=datetime.now(timezone.utc),
        version="1.0.0"
    )

# Login Endpoint
@router.post("/auth/login")
def login(payload: MemberLoginSchema):
    """Authenticates a church member by contact number or email."""
    contact_or_email = payload.contact.strip()
    password = payload.password

    with get_conn() as conn:
        with conn.cursor() as cur:
            # Search by mobile number or email
            cur.execute(
                "SELECT * FROM members WHERE contact=%s OR email=%s",
                (contact_or_email, contact_or_email.lower()),
            )
            user = cur.fetchone()

        if not user or not user.get("password_hash") or not pwd_context.verify(password, user["password_hash"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid mobile number/email or password"
            )

        user_id_str = str(user["id"])
        member = _row_to_member_dict(user)
        member.pop("password_hash", None)
        _attach_family(conn, [member])

    return {
        "access_token": create_access_token(user_id_str, role="member"),
        "token_type": "bearer",
        "user": member
    }


# Admin Login Endpoint
@router.post("/auth/admin/login")
def admin_login(payload: AdminLoginSchema):
    """Authenticates an administrator."""
    email_clean = payload.email.strip().lower()

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM admins WHERE email=%s", (email_clean,))
            admin = cur.fetchone()

    if not admin or not admin.get("password_hash") or not pwd_context.verify(payload.password, admin["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid admin email or password"
        )

    admin_id_str = str(admin["id"])
    admin.pop("password_hash", None)
    clean_admin = serialize_row(admin)

    return {
        "access_token": create_access_token(admin_id_str, role="admin"),
        "token_type": "bearer",
        "user": clean_admin
    }

# Auth Me Endpoint
@router.get("/auth/me")
def get_current_user(current_member: Dict[str, Any] = Depends(get_current_member)):
    """Retrieves the authenticated member's own profile details."""
    return current_member


# Update Profile Endpoint
@router.patch("/auth/me")
def update_my_profile(payload: UpdateProfileSchema, current_member: Dict[str, Any] = Depends(get_current_member)):
    """Updates the authenticated member's profile information."""
    updates = payload.model_dump(exclude_unset=True)

    if not updates:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No fields to update.")

    member_id = int(current_member["id"])
    set_clause = ", ".join(f"{col}=%s" for col in updates.keys())
    values = list(updates.values()) + [member_id]

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(f"UPDATE members SET {set_clause} WHERE id=%s", values)
            cur.execute("SELECT * FROM members WHERE id=%s", (member_id,))
            row = cur.fetchone()

        updated = _row_to_member_dict(row)
        updated.pop("password_hash", None)
        _attach_family(conn, [updated])

    return updated

# Admin Management Endpoints
# All Members Endpoint
@router.get("/admin/members", dependencies=[Depends(verify_admin_token)])
def get_all_members(page: int = 1, page_size: int = DEFAULT_PAGE_SIZE, q: Optional[str] = None, all: bool = False):
    """
    Retrieves all registered members for the admin console, paginated and searchable.
    """
    where_clause = ""
    params: List[Any] = []
    if q:
        term = _like_term(q)
        where_clause = "WHERE name LIKE %s OR email LIKE %s OR contact LIKE %s OR occupation LIKE %s"
        params = [term, term, term, term]

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(f"SELECT COUNT(*) AS c FROM members {where_clause}", params)
            total = cur.fetchone()["c"]

            if not all:
                page, page_size = _clamp_pagination(page, page_size)
                limit_clause = "LIMIT %s OFFSET %s"
                query_params = params + [page_size, (page - 1) * page_size]
            else:
                page, page_size = 1, total or 1
                limit_clause = ""
                query_params = params

            cur.execute(
                f"SELECT * FROM members {where_clause} ORDER BY created_at DESC {limit_clause}",
                query_params,
            )
            rows = cur.fetchall()

        members = [_row_to_member_dict(r) for r in rows]
        for m in members:
            m.pop("password_hash", None)
        _attach_family(conn, members)

    return _paginated_response(members, total, page, page_size)


# All RSVPs Endpoint
@router.get("/admin/rsvps", dependencies=[Depends(verify_admin_token)])
def get_all_rsvps(page: int = 1, page_size: int = DEFAULT_PAGE_SIZE, q: Optional[str] = None, all: bool = False):
    """Lists fellowship lunch RSVPs with associated member details, paginated and searchable."""
    where_clause = ""
    params: List[Any] = []
    if q:
        term = _like_term(q)
        where_clause = "WHERE m.name LIKE %s OR m.contact LIKE %s"
        params = [term, term]

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"SELECT COUNT(*) AS c FROM fellowship_rsvps r JOIN members m ON r.member_id = m.id {where_clause}",
                params,
            )
            total = cur.fetchone()["c"]

            if not all:
                page, page_size = _clamp_pagination(page, page_size)
                order_limit = "ORDER BY r.rsvp_date DESC LIMIT %s OFFSET %s"
                query_params = params + [page_size, (page - 1) * page_size]
            else:
                page, page_size = 1, total or 1
                order_limit = "ORDER BY r.rsvp_date DESC"
                query_params = params

            cur.execute(
                f"""
                SELECT r.id AS id, r.person, r.spouse, r.child_1, r.child_2, r.child_3,
                       r.guest_1, r.guest_2, r.guest_3, r.guest_4, r.guest_family_count, r.rsvp_date,
                       m.name AS member_name, m.contact AS contact
                FROM fellowship_rsvps r
                JOIN members m ON r.member_id = m.id
                {where_clause}
                {order_limit}
                """,
                query_params,
            )
            rows = cur.fetchall()

    rsvps = [serialize_row(r, bool_keys=_RSVP_BOOL_COLUMNS) for r in rows]
    return _paginated_response(rsvps, total, page, page_size)


# Admin Stats Endpoint
@router.get("/admin/stats", dependencies=[Depends(verify_admin_token)])
def get_admin_stats():
    """Returns summary statistics for the admin dashboard."""
    today = datetime.now()
    today_month = today.month
    today_day = today.day
    next_30 = today + timedelta(days=30)

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) AS c FROM members")
            total_members = cur.fetchone()["c"]

            cur.execute("SELECT COUNT(*) AS c FROM fellowship_rsvps")
            total_rsvps = cur.fetchone()["c"]

            cur.execute(
                "SELECT COUNT(*) AS c FROM calendar_events WHERE event_date BETWEEN %s AND %s",
                (today.date(), next_30.date()),
            )
            upcoming_events = cur.fetchone()["c"]

            cur.execute("SELECT id, name, dob FROM members")
            members = cur.fetchall()
            member_ids = [m["id"] for m in members]

            spouses_by_member: Dict[int, Dict[str, Any]] = {}
            children_by_member: Dict[int, List[Dict[str, Any]]] = {}
            if member_ids:
                placeholders = ",".join(["%s"] * len(member_ids))
                cur.execute(
                    f"SELECT member_id, name, dob, anniversary FROM member_spouse WHERE member_id IN ({placeholders})",
                    member_ids,
                )
                for s in cur.fetchall():
                    spouses_by_member[s["member_id"]] = s

                cur.execute(
                    f"SELECT member_id, name, dob FROM member_children WHERE member_id IN ({placeholders})",
                    member_ids,
                )
                for c in cur.fetchall():
                    children_by_member.setdefault(c["member_id"], []).append(c)

    todays_celebrations = []
    for m in members:
        dob = m.get("dob")
        if dob and hasattr(dob, "month") and dob.month == today_month and dob.day == today_day:
            todays_celebrations.append({"type": "birthday", "name": m["name"]})

        spouse = spouses_by_member.get(m["id"])
        if spouse:
            s_dob = spouse.get("dob")
            if s_dob and hasattr(s_dob, "month") and s_dob.month == today_month and s_dob.day == today_day:
                todays_celebrations.append({"type": "birthday", "name": f"{spouse.get('name', 'Spouse')} (Spouse)"})
            anniv = spouse.get("anniversary")
            if anniv and hasattr(anniv, "month") and anniv.month == today_month and anniv.day == today_day:
                todays_celebrations.append({"type": "anniversary", "name": m["name"]})

        for child in children_by_member.get(m["id"], []):
            c_dob = child.get("dob")
            if c_dob and hasattr(c_dob, "month") and c_dob.month == today_month and c_dob.day == today_day:
                todays_celebrations.append({"type": "birthday", "name": f"{child.get('name', 'Child')} (Child)"})

    return {
        "total_members": total_members,
        "total_rsvps": total_rsvps,
        "upcoming_events": upcoming_events,
        "todays_celebrations": todays_celebrations
    }

# Email OTP Verification (used during registration)
OTP_RESEND_COOLDOWN_SECONDS = 60
OTP_MAX_ATTEMPTS = 5

@router.post("/auth/send-otp")
def send_registration_otp(payload: SendOtpSchema):
    """Sends a 6-digit email verification code for use during registration."""
    email_clean = payload.email.strip().lower()

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM members WHERE email=%s", (email_clean,))
            if cur.fetchone():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="This email is already registered. Please sign in instead."
                )

            now_utc = _get_utc_now()
            cur.execute("SELECT created_at FROM otp_verifications WHERE email=%s", (email_clean,))
            existing = cur.fetchone()
            if existing and existing.get("created_at"):
                created_at = _normalize_dt(existing.get("created_at"))
                if created_at:
                    elapsed = (now_utc - created_at).total_seconds()
                    if 0 <= elapsed < OTP_RESEND_COOLDOWN_SECONDS:
                        raise HTTPException(
                            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                            detail=f"Please wait {int(OTP_RESEND_COOLDOWN_SECONDS - elapsed)}s before requesting another code."
                        )

            otp_code = f"{secrets.randbelow(1_000_000):06d}"
            cur.execute(
                """
                INSERT INTO otp_verifications (email, otp_hash, expires_at, attempts, verified, created_at)
                VALUES (%s, %s, %s, 0, FALSE, %s)
                ON DUPLICATE KEY UPDATE
                    otp_hash=VALUES(otp_hash), expires_at=VALUES(expires_at),
                    attempts=0, verified=FALSE, created_at=VALUES(created_at)
                """,
                (
                    email_clean,
                    pwd_context.hash(otp_code),
                    now_utc + timedelta(minutes=settings.OTP_EXPIRE_MINUTES),
                    now_utc,
                ),
            )

    sent, email_err = send_email(
        email_clean,
        "Your NLF Chennai Verification Code",
        f"Your New Life Fellowship Chennai email verification code is: {otp_code}\n\n"
        f"This code expires in {settings.OTP_EXPIRE_MINUTES} minutes. "
        "If you didn't request this, you can safely ignore this email."
    )
    if not sent:
        logger.warning(f"OTP email delivery failed for {email_clean}: {email_err}. OTP: {otp_code}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unable to send verification email: {email_err}. Please check your Gmail App Password and SMTP settings in Vercel."
        )

    return {"status": "success", "message": "Verification code sent to your email."}

# Email Verification Endpoint
@router.post("/auth/verify-otp")
def verify_registration_otp(payload: VerifyOtpSchema):
    """Verifies a 6-digit email verification code sent via /auth/send-otp."""
    email_clean = payload.email.strip().lower()

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM otp_verifications WHERE email=%s", (email_clean,))
            record = cur.fetchone()

        if not record:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No verification code found for this email. Please request a new one."
            )

        if record.get("verified"):
            return {"status": "success", "message": "Email already verified."}

        now_utc = _get_utc_now()
        expires_at = _normalize_dt(record.get("expires_at"))
        if expires_at and now_utc > expires_at:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This code has expired. Please request a new one."
            )

        if record.get("attempts", 0) >= OTP_MAX_ATTEMPTS:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many incorrect attempts. Please request a new code."
            )

        if not pwd_context.verify(payload.otp, record["otp_hash"]):
            with conn.cursor() as cur:
                cur.execute("UPDATE otp_verifications SET attempts = attempts + 1 WHERE email=%s", (email_clean,))
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Incorrect verification code.")

        # registration form - register_member deletes it explicitly on success.
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE otp_verifications SET verified=TRUE, expires_at=NULL WHERE email=%s",
                (email_clean,),
            )

    return {"status": "success", "message": "Email verified successfully."}


# Member Registration Endpoint
@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_member(payload: RegistrationPayload):
    """Registers a new church member with family, spiritual, and RSVP details."""
    email_clean = payload.email.strip().lower()
    contact_clean = payload.contact.strip()

    # Pre-check duplicates
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM members WHERE email=%s", (email_clean,))
            if cur.fetchone():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Email address is already registered."
                )
            cur.execute("SELECT id FROM members WHERE contact=%s", (contact_clean,))
            if cur.fetchone():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Mobile number is already registered."
                )

            cur.execute(
                "SELECT email FROM otp_verifications WHERE email=%s AND verified=TRUE",
                (email_clean,),
            )
            if not cur.fetchone():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Please verify your email address before completing registration."
                )

    hashed_password = pwd_context.hash(payload.password)

    member_columns: Dict[str, Any] = {
        "name": payload.name.strip(),
        "preferred_name": payload.preferred_name.strip() if payload.preferred_name else None,
        "email": email_clean,
        "password_hash": hashed_password,
        "contact": contact_clean,
        "phone_2": payload.phone_2.strip() if payload.phone_2 else None,
        "whatsapp": payload.whatsapp.strip() if payload.whatsapp else None,
        "dob": payload.dob,
        "gender": payload.gender,
        "occupation": payload.occupation.strip() if payload.occupation else None,
        "address": payload.address.strip(),
        "address_door_no": payload.address_door_no,
        "address_house_no": payload.address_house_no,
        "address_flat_name": payload.address_flat_name,
        "address_street_1": payload.address_street_1,
        "address_street_2": payload.address_street_2,
        "address_area_1": payload.address_area_1,
        "address_area_2": payload.address_area_2,
        "address_pin": payload.address_pin,
        "emergency_name": payload.emergency_name,
        "emergency_phone": payload.emergency_phone,
        "family_worship_willing": payload.family_worship_willing,
        "is_married": payload.is_married,
        "created_at": datetime.now(),
    }

    if payload.spiritual:
        sp_dict = payload.spiritual.model_dump()
        member_columns.update({f"spiritual_{k}": v for k, v in sp_dict.items()})

    if payload.ministry:
        mi_dict = payload.ministry.model_dump()
        member_columns.update({f"ministry_{k}": v for k, v in mi_dict.items()})

    if payload.communication:
        comm_dict = payload.communication.model_dump()
        member_columns.update({f"comm_{k}": v for k, v in comm_dict.items()})

    if payload.commitment:
        commit_dict = payload.commitment.model_dump()
        member_columns.update({f"commit_{k}": v for k, v in commit_dict.items()})

    columns = list(member_columns.keys())
    values = [member_columns[c] for c in columns]
    placeholders = ", ".join(["%s"] * len(columns))

    try:
        with transaction() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    f"INSERT INTO members ({', '.join(columns)}) VALUES ({placeholders})",
                    values,
                )
                member_id = cur.lastrowid

                if payload.is_married and payload.spouse:
                    spouse_dict = payload.spouse.model_dump()
                    spouse_cols = ["member_id"] + list(spouse_dict.keys())
                    spouse_vals = [member_id] + list(spouse_dict.values())
                    cur.execute(
                        f"INSERT INTO member_spouse ({', '.join(spouse_cols)}) "
                        f"VALUES ({', '.join(['%s'] * len(spouse_cols))})",
                        spouse_vals,
                    )

                if payload.children:
                    for child in payload.children:
                        c_dict = child.model_dump()
                        child_cols = ["member_id"] + list(c_dict.keys())
                        child_vals = [member_id] + list(c_dict.values())
                        cur.execute(
                            f"INSERT INTO member_children ({', '.join(child_cols)}) "
                            f"VALUES ({', '.join(['%s'] * len(child_cols))})",
                            child_vals,
                        )

                if payload.rsvp:
                    rsvp_dict = payload.rsvp.model_dump()
                    rsvp_dict["member_id"] = member_id
                    rsvp_dict["rsvp_date"] = datetime.now()
                    rsvp_cols = list(rsvp_dict.keys())
                    rsvp_vals = [rsvp_dict[c] for c in rsvp_cols]
                    cur.execute(
                        f"INSERT INTO fellowship_rsvps ({', '.join(rsvp_cols)}) "
                        f"VALUES ({', '.join(['%s'] * len(rsvp_cols))})",
                        rsvp_vals,
                    )

                cur.execute("DELETE FROM otp_verifications WHERE email=%s", (email_clean,))
    except IntegrityError as e:
        err_str = str(e)
        if "email" in err_str:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email is already registered.")
        elif "contact" in err_str:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Mobile number is already registered.")
        else:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A record with these details already exists.")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error registering member: {e}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to complete registration.")

    return {
        "status": "success",
        "message": "Member registered successfully",
        "member_id": str(member_id)
    }

# Events & Calendar Endpoints
@router.get("/events")
def get_all_events():
    """Retrieves all upcoming church schedule events, member birthdays, and anniversaries."""
    events: List[Dict[str, Any]] = []

    with get_conn() as conn:
        with conn.cursor() as cur:
            # 1. Fetch custom events & preaching schedules
            cur.execute("SELECT * FROM calendar_events")
            db_events = cur.fetchall()

            # 2. Member birthdays and anniversaries
            cur.execute("SELECT id, name, dob FROM members")
            members = cur.fetchall()
            member_ids = [m["id"] for m in members]

            spouses_by_member: Dict[int, Dict[str, Any]] = {}
            children_by_member: Dict[int, List[Dict[str, Any]]] = {}
            if member_ids:
                placeholders = ",".join(["%s"] * len(member_ids))
                cur.execute(
                    f"SELECT member_id, name, dob, anniversary FROM member_spouse WHERE member_id IN ({placeholders})",
                    member_ids,
                )
                for s in cur.fetchall():
                    spouses_by_member[s["member_id"]] = s

                cur.execute(
                    f"SELECT member_id, name, dob FROM member_children WHERE member_id IN ({placeholders})",
                    member_ids,
                )
                for c in cur.fetchall():
                    children_by_member.setdefault(c["member_id"], []).append(c)

    for de in db_events:
        event_date = de["event_date"]
        events.append({
            "id": f"event_{de['id']}",
            "title": de["title"],
            "description": de.get("description"),
            "event_type": de["event_type"],
            "event_date": event_date.isoformat() if isinstance(event_date, (datetime, date)) else str(event_date),
            "worship_leader": de.get("worship_leader"),
            "preacher": de.get("preacher"),
            "guest_preacher": de.get("guest_preacher"),
            "guest_testimony": de.get("guest_testimony"),
            "communion": bool(de.get("communion", False))
        })

    for m in members:
        dob = m.get("dob")
        if dob and isinstance(dob, (datetime, date)):
            events.append({
                "id": f"bday_member_{m['name']}_{dob.isoformat()[:10]}",
                "title": f"🎂 Birthday: {m['name']}",
                "description": "NLF Family Member Birthday",
                "event_type": "birthday",
                "event_date": dob.isoformat()[:10]
            })

        spouse = spouses_by_member.get(m["id"])
        if spouse:
            s_dob = spouse.get("dob")
            if s_dob and isinstance(s_dob, (datetime, date)):
                events.append({
                    "id": f"bday_spouse_{spouse.get('name', 'Spouse')}_{s_dob.isoformat()[:10]}",
                    "title": f"🎂 Birthday: {spouse.get('name', 'Spouse')} (Spouse)",
                    "description": "NLF Spouse Birthday",
                    "event_type": "birthday",
                    "event_date": s_dob.isoformat()[:10]
                })
            anniv = spouse.get("anniversary")
            if anniv and isinstance(anniv, (datetime, date)):
                events.append({
                    "id": f"anniv_{spouse.get('name', 'Spouse')}_{anniv.isoformat()[:10]}",
                    "title": f"💍 Anniversary: {spouse.get('name', 'Spouse')}",
                    "description": "Wedding Anniversary",
                    "event_type": "anniversary",
                    "event_date": anniv.isoformat()[:10]
                })

        for c in children_by_member.get(m["id"], []):
            c_dob = c.get("dob")
            if c_dob and isinstance(c_dob, (datetime, date)):
                events.append({
                    "id": f"bday_child_{c.get('name', 'Child')}_{c_dob.isoformat()[:10]}",
                    "title": f"🎂 Birthday: {c.get('name', 'Child')} (Child)",
                    "description": "NLF Child Birthday",
                    "event_type": "birthday",
                    "event_date": c_dob.isoformat()[:10]
                })

    return events


@router.post("/events", status_code=status.HTTP_201_CREATED)
def create_custom_event(event: CalendarEventSchema, _admin: Dict[str, Any] = Depends(verify_admin_token)):
    """Creates a new calendar event or preaching schedule (Admin only)."""
    event_dict = event.model_dump()
    columns = list(event_dict.keys()) + ["created_at"]
    values = [event_dict[c] for c in event_dict.keys()] + [datetime.now()]
    placeholders = ", ".join(["%s"] * len(columns))

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"INSERT INTO calendar_events ({', '.join(columns)}) VALUES ({placeholders})",
                values,
            )

    return {"status": "success", "message": "Event created successfully"}


# RSVP Endpoints
@router.get("/rsvp")
def get_fellowship_rsvp_report():
    """Aggregates total headcounts and breakdown for Fellowship Lunch."""
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    COALESCE(SUM(person), 0) AS total_members,
                    COALESCE(SUM(spouse), 0) AS total_spouses,
                    COALESCE(SUM(child_1), 0) AS total_child_1,
                    COALESCE(SUM(child_2), 0) AS total_child_2,
                    COALESCE(SUM(child_3), 0) AS total_child_3,
                    COALESCE(SUM(guest_1), 0) AS total_guest_1,
                    COALESCE(SUM(guest_2), 0) AS total_guest_2,
                    COALESCE(SUM(guest_3), 0) AS total_guest_3,
                    COALESCE(SUM(guest_4), 0) AS total_guest_4,
                    COALESCE(SUM(guest_family_count), 0) AS total_guest_families,
                    COUNT(*) AS total_submissions
                FROM fellowship_rsvps
                """
            )
            counts = cur.fetchone()

    total_children = counts["total_child_1"] + counts["total_child_2"] + counts["total_child_3"]
    total_guests = (
        counts["total_guest_1"] + counts["total_guest_2"] +
        counts["total_guest_3"] + counts["total_guest_4"] +
        counts["total_guest_families"]
    )
    total = counts["total_members"] + counts["total_spouses"] + total_children + total_guests

    return {
        "total_headcount": total,
        "breakdown": {
            "members": counts["total_members"],
            "spouses": counts["total_spouses"],
            "children": total_children,
            "guests": total_guests
        },
        "total_rsvp_forms": counts["total_submissions"]
    }


@router.get("/rsvp/me")
def get_member_rsvp_details(current_member: Dict[str, Any] = Depends(get_current_member)):
    """Fetches RSVP information and family structure for the authenticated member."""
    member_id = int(current_member["id"])
    children_count = len(current_member.get("children", []))

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM fellowship_rsvps WHERE member_id=%s", (member_id,))
            rsvp = cur.fetchone()

    rsvp_dict = None
    if rsvp:
        rsvp_dict = {
            "person": bool(rsvp.get("person")),
            "spouse": bool(rsvp.get("spouse")),
            "child_1": bool(rsvp.get("child_1")),
            "child_2": bool(rsvp.get("child_2")),
            "child_3": bool(rsvp.get("child_3")),
            "guest_1": bool(rsvp.get("guest_1")),
            "guest_2": bool(rsvp.get("guest_2")),
            "guest_3": bool(rsvp.get("guest_3")),
            "guest_4": bool(rsvp.get("guest_4")),
            "guest_family_count": int(rsvp.get("guest_family_count", 0))
        }

    return {
        "id": str(member_id),
        "name": current_member["name"],
        "has_spouse": bool(current_member.get("is_married")),
        "children_count": children_count,
        "rsvp": rsvp_dict
    }

# RSVP Submission/Update Endpoint
@router.post("/rsvp")
def submit_or_update_rsvp(rsvp: FellowshipRsvpsSchema, current_member: Dict[str, Any] = Depends(get_current_member)):
    """Submits or updates the authenticated member's own fellowship lunch RSVP."""
    member_id = int(current_member["id"])
    rsvp_dict = rsvp.model_dump()
    rsvp_dict["rsvp_date"] = datetime.now()
    columns = list(rsvp_dict.keys())

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM fellowship_rsvps WHERE member_id=%s", (member_id,))
            existing = cur.fetchone()

            if existing:
                set_clause = ", ".join(f"{c}=%s" for c in columns)
                values = [rsvp_dict[c] for c in columns] + [member_id]
                cur.execute(f"UPDATE fellowship_rsvps SET {set_clause} WHERE member_id=%s", values)
                msg = "RSVP updated successfully"
            else:
                insert_cols = ["member_id"] + columns
                values = [member_id] + [rsvp_dict[c] for c in columns]
                cur.execute(
                    f"INSERT INTO fellowship_rsvps ({', '.join(insert_cols)}) "
                    f"VALUES ({', '.join(['%s'] * len(insert_cols))})",
                    values,
                )
                msg = "RSVP registered successfully"

    return {"status": "success", "message": msg}


# Prayer Requests Endpoints
@router.post("/prayer-requests", status_code=status.HTTP_201_CREATED)
def submit_prayer_request(payload: PrayerRequestSchema):
    """Submits a confidential or church prayer request."""
    req_dict = payload.model_dump()
    req_dict["submitted_at"] = datetime.now()
    req_dict["status"] = "active"
    columns = list(req_dict.keys())
    values = [req_dict[c] for c in columns]
    placeholders = ", ".join(["%s"] * len(columns))

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"INSERT INTO prayer_requests ({', '.join(columns)}) VALUES ({placeholders})",
                values,
            )
            new_id = cur.lastrowid

    return {
        "status": "success",
        "message": "Prayer request received. Our pastoral team is praying for you.",
        "id": str(new_id)
    }

# Function to get all prayer requests for the admin console, paginated and searchable.
@router.get("/admin/prayer-requests", dependencies=[Depends(verify_admin_token)])
def get_admin_prayer_requests(page: int = 1, page_size: int = DEFAULT_PAGE_SIZE, q: Optional[str] = None, all: bool = False):
    """Lists prayer requests for the admin console, paginated and searchable."""
    where_clause = ""
    params: List[Any] = []
    if q:
        term = _like_term(q)
        where_clause = "WHERE name LIKE %s OR request_text LIKE %s OR category LIKE %s"
        params = [term, term, term]

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(f"SELECT COUNT(*) AS c FROM prayer_requests {where_clause}", params)
            total = cur.fetchone()["c"]

            if not all:
                page, page_size = _clamp_pagination(page, page_size)
                limit_clause = "LIMIT %s OFFSET %s"
                query_params = params + [page_size, (page - 1) * page_size]
            else:
                page, page_size = 1, total or 1
                limit_clause = ""
                query_params = params

            cur.execute(
                f"SELECT * FROM prayer_requests {where_clause} ORDER BY submitted_at DESC {limit_clause}",
                query_params,
            )
            rows = cur.fetchall()

    requests_list = [serialize_row(r, bool_keys=_PRAYER_BOOL_COLUMNS) for r in rows]
    return _paginated_response(requests_list, total, page, page_size)
