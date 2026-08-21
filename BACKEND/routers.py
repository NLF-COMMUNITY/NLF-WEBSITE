# routers.py
import logging
from typing import Dict, Any, List, Optional
from datetime import date, datetime, timedelta, timezone
from bson.objectid import ObjectId
import jwt
from pymongo.errors import DuplicateKeyError

from fastapi import APIRouter, HTTPException, status, Header, Depends

from database import get_db, pwd_context, check_db_health
from schemas import (
    RegistrationPayload,
    CalendarEventSchema,
    FellowshipRsvpsSchema,
    AdminLoginSchema,
    MemberLoginSchema,
    PrayerRequestSchema,
    HealthResponseSchema
)
from config import settings

logger = logging.getLogger("nlf.routers")
router = APIRouter()

# ============================================================
# Auth Utilities & Dependencies
# ============================================================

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
        admin_id = payload.get("sub")
        if not admin_id or not ObjectId.is_valid(admin_id):
            raise ValueError("Invalid admin id in token payload")
    except (jwt.PyJWTError, ValueError) as err:
        logger.warning(f"Admin token verification failed: {err}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired admin token"
        )
    
    db = get_db()
    admin = db.admins.find_one({"_id": ObjectId(admin_id)})
    if not admin:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin account not found or session revoked"
        )
    
    admin["_id"] = str(admin["_id"])
    admin.pop("password_hash", None)
    return admin


# ============================================================
# Health Check Endpoint
# ============================================================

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


# ============================================================
# Authentication Endpoints
# ============================================================

@router.post("/auth/login")
def login(payload: MemberLoginSchema):
    """Authenticates a church member by contact number or email."""
    contact_or_email = payload.contact.strip()
    password = payload.password
    
    db = get_db()
    # Search by mobile number or email
    user = db.members.find_one({
        "$or": [
            {"contact": contact_or_email},
            {"email": contact_or_email.lower()}
        ]
    })
    
    if not user or not user.get("password_hash") or not pwd_context.verify(password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid mobile number/email or password"
        )
    
    user_id_str = str(user["_id"])
    user.pop("password_hash", None)
    user["_id"] = user_id_str
    user["id"] = user_id_str
    
    return {
        "access_token": create_access_token(user_id_str, role="member"),
        "token_type": "bearer",
        "user": user
    }


@router.post("/auth/admin/login")
def admin_login(payload: AdminLoginSchema):
    """Authenticates an administrator."""
    db = get_db()
    email_clean = payload.email.strip().lower()
    admin = db.admins.find_one({"email": email_clean})
    
    if not admin or not admin.get("password_hash") or not pwd_context.verify(payload.password, admin["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid admin email or password"
        )
    
    admin_id_str = str(admin["_id"])
    admin.pop("password_hash", None)
    admin["_id"] = admin_id_str
    admin["id"] = admin_id_str
    
    return {
        "access_token": create_access_token(admin_id_str, role="admin"),
        "token_type": "bearer",
        "user": admin
    }


@router.get("/auth/me")
def get_current_user(email: Optional[str] = None, authorization: Optional[str] = Header(None)):
    """Retrieves current user details either by JWT token or email query."""
    db = get_db()
    user = None
    
    # Priority 1: JWT token if present
    if authorization and authorization.startswith("Bearer "):
        try:
            token = authorization.split("Bearer ", 1)[1].strip()
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
            user_id = payload.get("sub")
            if user_id and ObjectId.is_valid(user_id):
                user = db.members.find_one({"_id": ObjectId(user_id)})
        except Exception:
            pass

    # Priority 2: Fallback to email query parameter
    if not user and email:
        user = db.members.find_one({"email": email.strip().lower()})

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )

    user["_id"] = str(user["_id"])
    user["id"] = user["_id"]
    user.pop("password_hash", None)
    return user


# ============================================================
# Admin Management Endpoints
# ============================================================

@router.get("/admin/members", dependencies=[Depends(verify_admin_token)])
def get_all_members():
    """Lists all registered members for the admin console."""
    db = get_db()
    members = list(db.members.find({}, {"password_hash": 0}).sort("created_at", -1))
    for m in members:
        m["_id"] = str(m["_id"])
        m["id"] = m["_id"]
        # Format date fields cleanly
        if m.get("dob") and isinstance(m["dob"], (datetime, date)):
            m["dob"] = m["dob"].isoformat()
        if m.get("created_at") and isinstance(m["created_at"], (datetime, date)):
            m["created_at"] = m["created_at"].isoformat()
    return members


@router.get("/admin/rsvps", dependencies=[Depends(verify_admin_token)])
def get_all_rsvps():
    """Lists all fellowship lunch RSVPs with associated member details."""
    db = get_db()
    pipeline = [
        {
            "$lookup": {
                "from": "members",
                "localField": "member_id",
                "foreignField": "_id",
                "as": "member_info"
            }
        },
        {"$unwind": "$member_info"},
        {
            "$project": {
                "person": 1, "spouse": 1, "child_1": 1, "child_2": 1, "child_3": 1,
                "guest_1": 1, "guest_2": 1, "guest_3": 1, "guest_4": 1, "guest_family_count": 1,
                "rsvp_date": 1, "member_name": "$member_info.name", "contact": "$member_info.contact"
            }
        },
        {"$sort": {"rsvp_date": -1}}
    ]
    rsvps = list(db.fellowship_rsvps.aggregate(pipeline))
    for r in rsvps:
        r["_id"] = str(r["_id"])
        if r.get("rsvp_date") and isinstance(r["rsvp_date"], (datetime, date)):
            r["rsvp_date"] = r["rsvp_date"].isoformat()
    return rsvps


@router.get("/admin/stats", dependencies=[Depends(verify_admin_token)])
def get_admin_stats():
    """Returns summary statistics for the admin dashboard."""
    db = get_db()
    today = datetime.now()
    today_month = today.month
    today_day = today.day

    # Total registered members
    total_members = db.members.count_documents({})

    # Total RSVP submissions
    total_rsvps = db.fellowship_rsvps.count_documents({})

    # Upcoming events in next 30 days
    next_30 = today + timedelta(days=30)
    upcoming_events = db.calendar_events.count_documents({
        "event_date": {"$gte": today, "$lte": next_30}
    })

    # Today's celebrations (birthdays & anniversaries)
    members = list(db.members.find({}, {"name": 1, "dob": 1, "spouse": 1, "children": 1}))
    todays_celebrations = []

    for m in members:
        if m.get("dob") and hasattr(m["dob"], "month"):
            dt = m["dob"]
            if dt.month == today_month and dt.day == today_day:
                todays_celebrations.append({"type": "birthday", "name": m["name"]})

        spouse = m.get("spouse")
        if spouse:
            if spouse.get("dob") and hasattr(spouse["dob"], "month"):
                dt = spouse["dob"]
                if dt.month == today_month and dt.day == today_day:
                    todays_celebrations.append({"type": "birthday", "name": f"{spouse.get('name', 'Spouse')} (Spouse)"})
            if spouse.get("anniversary") and hasattr(spouse["anniversary"], "month"):
                dt = spouse["anniversary"]
                if dt.month == today_month and dt.day == today_day:
                    todays_celebrations.append({"type": "anniversary", "name": m["name"]})

        for child in m.get("children", []):
            if child.get("dob") and hasattr(child["dob"], "month"):
                dt = child["dob"]
                if dt.month == today_month and dt.day == today_day:
                    todays_celebrations.append({"type": "birthday", "name": f"{child.get('name', 'Child')} (Child)"})

    return {
        "total_members": total_members,
        "total_rsvps": total_rsvps,
        "upcoming_events": upcoming_events,
        "todays_celebrations": todays_celebrations
    }


# ============================================================
# Member Registration Endpoints
# ============================================================

@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_member(payload: RegistrationPayload):
    """Registers a new church member with family, spiritual, and RSVP details."""
    db = get_db()
    email_clean = payload.email.strip().lower()
    contact_clean = payload.contact.strip()

    # Pre-check duplicates
    if db.members.find_one({"email": email_clean}):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email address is already registered."
        )
    if db.members.find_one({"contact": contact_clean}):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mobile number is already registered."
        )

    hashed_password = pwd_context.hash(payload.password)
    
    member_doc = {
        "name": payload.name.strip(),
        "preferred_name": payload.preferred_name.strip() if payload.preferred_name else None,
        "email": email_clean,
        "password_hash": hashed_password,
        "contact": contact_clean,
        "phone_2": payload.phone_2.strip() if payload.phone_2 else None,
        "whatsapp": payload.whatsapp.strip() if payload.whatsapp else None,
        "dob": datetime.combine(payload.dob, datetime.min.time()),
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
        "created_at": datetime.now()
    }

    if payload.is_married and payload.spouse:
        spouse_dict = payload.spouse.model_dump() if hasattr(payload.spouse, "model_dump") else payload.spouse.dict()
        spouse_dict["dob"] = datetime.combine(spouse_dict["dob"], datetime.min.time())
        spouse_dict["anniversary"] = datetime.combine(spouse_dict["anniversary"], datetime.min.time())
        if spouse_dict.get("wedding_date"):
            spouse_dict["wedding_date"] = datetime.combine(spouse_dict["wedding_date"], datetime.min.time())
        if spouse_dict.get("baptism_date"):
            spouse_dict["baptism_date"] = datetime.combine(spouse_dict["baptism_date"], datetime.min.time())
        member_doc["spouse"] = spouse_dict

    if payload.children:
        children_list = []
        for child in payload.children:
            c_dict = child.model_dump() if hasattr(child, "model_dump") else child.dict()
            c_dict["dob"] = datetime.combine(c_dict["dob"], datetime.min.time())
            if c_dict.get("baptism_date"):
                c_dict["baptism_date"] = datetime.combine(c_dict["baptism_date"], datetime.min.time())
            children_list.append(c_dict)
        member_doc["children"] = children_list
    else:
        member_doc["children"] = []

    if payload.spiritual:
        sp_dict = payload.spiritual.model_dump() if hasattr(payload.spiritual, "model_dump") else payload.spiritual.dict()
        if sp_dict.get("baptism_date"):
            sp_dict["baptism_date"] = datetime.combine(sp_dict["baptism_date"], datetime.min.time())
        member_doc["spiritual_details"] = sp_dict

    if payload.ministry:
        member_doc["ministry_interests"] = payload.ministry.model_dump() if hasattr(payload.ministry, "model_dump") else payload.ministry.dict()

    if payload.communication:
        member_doc["communication_preferences"] = payload.communication.model_dump() if hasattr(payload.communication, "model_dump") else payload.communication.dict()

    if payload.commitment:
        member_doc["membership_commitments"] = payload.commitment.model_dump() if hasattr(payload.commitment, "model_dump") else payload.commitment.dict()

    try:
        result = db.members.insert_one(member_doc)
        member_id = result.inserted_id
    except DuplicateKeyError as e:
        if "email" in str(e):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email is already registered.")
        elif "contact" in str(e):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Mobile number is already registered.")
        else:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A record with these details already exists.")
    except Exception as e:
        logger.error(f"Error registering member: {e}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to complete registration.")

    if payload.rsvp:
        rsvp_doc = payload.rsvp.model_dump() if hasattr(payload.rsvp, "model_dump") else payload.rsvp.dict()
        rsvp_doc["member_id"] = member_id
        rsvp_doc["rsvp_date"] = datetime.now()
        try:
            db.fellowship_rsvps.insert_one(rsvp_doc)
        except Exception as e:
            logger.warning(f"Error saving initial RSVP: {e}")

    return {
        "status": "success",
        "message": "Member registered successfully",
        "member_id": str(member_id)
    }


# ============================================================
# Events & Calendar Endpoints
# ============================================================

@router.get("/events")
def get_all_events():
    """Retrieves all upcoming church schedule events, member birthdays, and anniversaries."""
    events = []
    db = get_db()
    
    # 1. Fetch custom events & preaching schedules
    db_events = list(db.calendar_events.find())
    for de in db_events:
        events.append({
            "id": f"event_{str(de['_id'])}",
            "title": de["title"],
            "description": de.get("description"),
            "event_type": de["event_type"],
            "event_date": de["event_date"].isoformat() if isinstance(de["event_date"], (datetime, date)) else str(de["event_date"]),
            "worship_leader": de.get("worship_leader"),
            "preacher": de.get("preacher"),
            "guest_preacher": de.get("guest_preacher"),
            "guest_testimony": de.get("guest_testimony"),
            "communion": bool(de.get("communion", False))
        })

    # 2. Member birthdays and anniversaries
    members = list(db.members.find({}, {"name": 1, "dob": 1, "spouse": 1, "children": 1}))
    for m in members:
        if m.get("dob") and isinstance(m["dob"], (datetime, date)):
            dt = m["dob"]
            events.append({
                "id": f"bday_member_{m['name']}_{dt.isoformat()[:10]}",
                "title": f"🎂 Birthday: {m['name']}",
                "description": "NLF Family Member Birthday",
                "event_type": "birthday",
                "event_date": dt.isoformat()[:10]
            })
        
        spouse = m.get("spouse")
        if spouse:
            if spouse.get("dob") and isinstance(spouse["dob"], (datetime, date)):
                dt = spouse["dob"]
                events.append({
                    "id": f"bday_spouse_{spouse.get('name', 'Spouse')}_{dt.isoformat()[:10]}",
                    "title": f"🎂 Birthday: {spouse.get('name', 'Spouse')} (Spouse)",
                    "description": "NLF Spouse Birthday",
                    "event_type": "birthday",
                    "event_date": dt.isoformat()[:10]
                })
            if spouse.get("anniversary") and isinstance(spouse["anniversary"], (datetime, date)):
                dt = spouse["anniversary"]
                events.append({
                    "id": f"anniv_{spouse.get('name', 'Spouse')}_{dt.isoformat()[:10]}",
                    "title": f"💍 Anniversary: {spouse.get('name', 'Spouse')}",
                    "description": "Wedding Anniversary",
                    "event_type": "anniversary",
                    "event_date": dt.isoformat()[:10]
                })
        
        children = m.get("children", [])
        for c in children:
            if c.get("dob") and isinstance(c["dob"], (datetime, date)):
                dt = c["dob"]
                events.append({
                    "id": f"bday_child_{c.get('name', 'Child')}_{dt.isoformat()[:10]}",
                    "title": f"🎂 Birthday: {c.get('name', 'Child')} (Child)",
                    "description": "NLF Child Birthday",
                    "event_type": "birthday",
                    "event_date": dt.isoformat()[:10]
                })

    return events


@router.post("/events", status_code=status.HTTP_201_CREATED)
def create_custom_event(event: CalendarEventSchema, _admin: Dict[str, Any] = Depends(verify_admin_token)):
    """Creates a new calendar event or preaching schedule (Admin only)."""
    db = get_db()
    event_doc = event.model_dump() if hasattr(event, "model_dump") else event.dict()
    event_doc["event_date"] = datetime.combine(event_doc["event_date"], datetime.min.time())
    event_doc["created_at"] = datetime.now()
    db.calendar_events.insert_one(event_doc)
    return {"status": "success", "message": "Event created successfully"}


# ============================================================
# RSVP Endpoints
# ============================================================

@router.get("/rsvp")
def get_fellowship_rsvp_report():
    """Aggregates total headcounts and breakdown for Fellowship Lunch."""
    db = get_db()
    pipeline = [
        {
            "$group": {
                "_id": None,
                "total_members": {"$sum": {"$cond": ["$person", 1, 0]}},
                "total_spouses": {"$sum": {"$cond": ["$spouse", 1, 0]}},
                "total_child_1": {"$sum": {"$cond": ["$child_1", 1, 0]}},
                "total_child_2": {"$sum": {"$cond": ["$child_2", 1, 0]}},
                "total_child_3": {"$sum": {"$cond": ["$child_3", 1, 0]}},
                "total_guest_1": {"$sum": {"$cond": ["$guest_1", 1, 0]}},
                "total_guest_2": {"$sum": {"$cond": ["$guest_2", 1, 0]}},
                "total_guest_3": {"$sum": {"$cond": ["$guest_3", 1, 0]}},
                "total_guest_4": {"$sum": {"$cond": ["$guest_4", 1, 0]}},
                "total_guest_families": {"$sum": "$guest_family_count"},
                "total_submissions": {"$sum": 1}
            }
        }
    ]
    result = list(db.fellowship_rsvps.aggregate(pipeline))
    if not result:
        counts = {
            "total_members": 0, "total_spouses": 0, 
            "total_child_1": 0, "total_child_2": 0, "total_child_3": 0,
            "total_guest_1": 0, "total_guest_2": 0, "total_guest_3": 0, "total_guest_4": 0,
            "total_guest_families": 0, "total_submissions": 0
        }
    else:
        counts = result[0]

    total_children = counts.get("total_child_1", 0) + counts.get("total_child_2", 0) + counts.get("total_child_3", 0)
    total_guests = (counts.get("total_guest_1", 0) + counts.get("total_guest_2", 0) + 
                    counts.get("total_guest_3", 0) + counts.get("total_guest_4", 0) + 
                    counts.get("total_guest_families", 0))

    total = counts.get("total_members", 0) + counts.get("total_spouses", 0) + total_children + total_guests
    
    return {
        "total_headcount": total,
        "breakdown": {
            "members": counts.get("total_members", 0),
            "spouses": counts.get("total_spouses", 0),
            "children": total_children,
            "guests": total_guests
        },
        "total_rsvp_forms": counts.get("total_submissions", 0)
    }


@router.get("/rsvp/{email}")
def get_member_rsvp_details(email: str):
    """Fetches RSVP information and family structure for a specific registered member."""
    db = get_db()
    email_clean = email.strip().lower()
    member = db.members.find_one({"email": email_clean})
    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No member found with this email. Please register first."
        )
    
    member_id = member["_id"]
    children_count = len(member.get("children", []))
    
    rsvp = db.fellowship_rsvps.find_one({"member_id": member_id})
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
        "name": member["name"],
        "has_spouse": bool(member.get("is_married")),
        "children_count": children_count,
        "rsvp": rsvp_dict
    }


@router.post("/rsvp")
def submit_or_update_rsvp(email: str, rsvp: FellowshipRsvpsSchema):
    """Submits or updates a member's fellowship lunch RSVP."""
    db = get_db()
    email_clean = email.strip().lower()
    member = db.members.find_one({"email": email_clean})
    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No member found with this email. Please register first."
        )
    
    member_id = member["_id"]
    rsvp_doc = rsvp.model_dump() if hasattr(rsvp, "model_dump") else rsvp.dict()
    rsvp_doc["rsvp_date"] = datetime.now()
    
    existing = db.fellowship_rsvps.find_one({"member_id": member_id})
    if existing:
        db.fellowship_rsvps.update_one(
            {"member_id": member_id},
            {"$set": rsvp_doc}
        )
        msg = "RSVP updated successfully"
    else:
        rsvp_doc["member_id"] = member_id
        db.fellowship_rsvps.insert_one(rsvp_doc)
        msg = "RSVP registered successfully"

    return {"status": "success", "message": msg}


# ============================================================
# Prayer Requests Endpoints
# ============================================================

@router.post("/prayer-requests", status_code=status.HTTP_201_CREATED)
def submit_prayer_request(payload: PrayerRequestSchema):
    """Submits a confidential or church prayer request."""
    db = get_db()
    req_doc = payload.model_dump() if hasattr(payload, "model_dump") else payload.dict()
    req_doc["submitted_at"] = datetime.now()
    req_doc["status"] = "active"
    result = db.prayer_requests.insert_one(req_doc)
    return {
        "status": "success",
        "message": "Prayer request received. Our pastoral team is praying for you.",
        "id": str(result.inserted_id)
    }


@router.get("/admin/prayer-requests", dependencies=[Depends(verify_admin_token)])
def get_admin_prayer_requests():
    """Lists all prayer requests for the admin console."""
    db = get_db()
    requests = list(db.prayer_requests.find().sort("submitted_at", -1))
    for r in requests:
        r["_id"] = str(r["_id"])
        if r.get("submitted_at") and isinstance(r["submitted_at"], (datetime, date)):
            r["submitted_at"] = r["submitted_at"].isoformat()
    return requests
