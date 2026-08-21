from fastapi import APIRouter, HTTPException, status, Header, Depends
from database import get_db, pwd_context
from schemas import RegistrationPayload, CalendarEventSchema, FellowshipRsvpsSchema, AdminLoginSchema, PrayerRequestSchema
from datetime import date, datetime, timedelta, timezone
from bson.objectid import ObjectId
import jwt
from pymongo.errors import DuplicateKeyError
from config import settings

def verify_admin_token(authorization: str = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized admin access"
        )
    
    token = authorization.split("Bearer ")[1]
    
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        admin_id = payload.get("sub")
        if not admin_id or not ObjectId.is_valid(admin_id):
            raise ValueError()
    except (jwt.PyJWTError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid admin token format or expired"
        )
    
    db = get_db()
    admin = db.admins.find_one({"_id": ObjectId(admin_id)})
    if not admin:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin session invalid or expired"
        )

def create_access_token(subject: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode = {"exp": expire, "sub": str(subject)}
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt

router = APIRouter()

@router.post("/auth/login")
def login(payload: dict):
    contact = payload.get("contact")
    password = payload.get("password")
    
    db = get_db()
    user = db.members.find_one({"contact": contact})
    
    if not user or not pwd_context.verify(password, user['password_hash']):
        raise HTTPException(status_code=401, detail="Invalid mobile number or password")
    
    user_id_str = str(user["_id"])
    del user["password_hash"]
    user["_id"] = user_id_str
    
    return {
        "access_token": create_access_token(user_id_str),
        "user": user
    }

@router.post("/auth/admin/login")
def admin_login(payload: AdminLoginSchema):
    db = get_db()
    admin = db.admins.find_one({"email": payload.email})
    
    if not admin or not pwd_context.verify(payload.password, admin['password_hash']):
        raise HTTPException(status_code=401, detail="Invalid admin credentials")
    
    admin_id_str = str(admin["_id"])
    del admin['password_hash']
    admin["_id"] = admin_id_str
    
    return {
        "access_token": create_access_token(admin_id_str),
        "user": admin
    }

@router.get("/auth/me")
def get_current_user(email: str):
    db = get_db()
    user = db.members.find_one({"email": email})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user["_id"] = str(user["_id"])
    if "password_hash" in user:
        del user["password_hash"]
    return user

@router.get("/admin/members", dependencies=[Depends(verify_admin_token)])
def get_all_members():
    db = get_db()
    members = list(db.members.find({}, {"password_hash": 0}).sort("created_at", -1))
    for m in members:
        m["_id"] = str(m["_id"])
        # For compatibility with frontend which expects 'id'
        m["id"] = m["_id"]
    return members

@router.get("/admin/rsvps", dependencies=[Depends(verify_admin_token)])
def get_all_rsvps():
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
        if r.get("rsvp_date"):
            # Ensure it's string format if it was saved as datetime
            r["rsvp_date"] = r["rsvp_date"].isoformat() if isinstance(r["rsvp_date"], (datetime, date)) else r["rsvp_date"]
    return rsvps

@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_member(payload: RegistrationPayload):
    db = get_db()
    # 1. Check if email exists
    if db.members.find_one({"email": payload.email}):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered."
        )

    hashed_password = pwd_context.hash(payload.password)
    
    member_doc = {
        "name": payload.name,
        "preferred_name": payload.preferred_name,
        "email": payload.email,
        "password_hash": hashed_password,
        "contact": payload.contact,
        "phone_2": payload.phone_2,
        "whatsapp": payload.whatsapp,
        "dob": datetime.combine(payload.dob, datetime.min.time()),
        "gender": payload.gender,
        "occupation": payload.occupation,
        "address": payload.address,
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
        spouse_dict = payload.spouse.dict()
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
            c_dict = child.dict()
            c_dict["dob"] = datetime.combine(c_dict["dob"], datetime.min.time())
            if c_dict.get("baptism_date"):
                c_dict["baptism_date"] = datetime.combine(c_dict["baptism_date"], datetime.min.time())
            children_list.append(c_dict)
        member_doc["children"] = children_list
    else:
        member_doc["children"] = []

    if payload.spiritual:
        sp_dict = payload.spiritual.dict()
        if sp_dict.get("baptism_date"):
            sp_dict["baptism_date"] = datetime.combine(sp_dict["baptism_date"], datetime.min.time())
        member_doc["spiritual_details"] = sp_dict

    if payload.ministry:
        member_doc["ministry_interests"] = payload.ministry.dict()

    if payload.communication:
        member_doc["communication_preferences"] = payload.communication.dict()

    if payload.commitment:
        member_doc["membership_commitments"] = payload.commitment.dict()

    try:
        result = db.members.insert_one(member_doc)
        member_id = result.inserted_id
    except DuplicateKeyError as e:
        if "email" in str(e):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered.")
        elif "contact" in str(e):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Mobile number already registered.")
        else:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Duplicate record found.")

    if payload.rsvp:
        rsvp_doc = payload.rsvp.dict()
        rsvp_doc["member_id"] = member_id
        rsvp_doc["rsvp_date"] = datetime.now()
        db.fellowship_rsvps.insert_one(rsvp_doc)

    return {"status": "success", "message": "Member registered successfully", "member_id": str(member_id)}

@router.get("/events")
def get_all_events():
    events = []
    db = get_db()
    
    # 1. Fetch custom schedules from database
    db_events = list(db.calendar_events.find())
    for de in db_events:
        events.append({
            "id": f"event_{str(de['_id'])}",
            "title": de["title"],
            "description": de.get("description"),
            "event_type": de["event_type"],
            "event_date": de["event_date"].isoformat() if isinstance(de["event_date"], (datetime, date)) else de["event_date"],
            "worship_leader": de.get("worship_leader"),
            "preacher": de.get("preacher"),
            "guest_preacher": de.get("guest_preacher"),
            "guest_testimony": de.get("guest_testimony"),
            "communion": bool(de.get("communion", False))
        })

    # Fetch members for birthdays/anniversaries
    members = list(db.members.find({}, {"name": 1, "dob": 1, "spouse": 1, "children": 1}))
    for m in members:
        if m.get("dob"):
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
            if spouse.get("dob"):
                dt = spouse["dob"]
                events.append({
                    "id": f"bday_spouse_{spouse['name']}_{dt.isoformat()[:10]}",
                    "title": f"🎂 Birthday: {spouse['name']} (Spouse)",
                    "description": "NLF Spouse Birthday",
                    "event_type": "birthday",
                    "event_date": dt.isoformat()[:10]
                })
            if spouse.get("anniversary"):
                dt = spouse["anniversary"]
                events.append({
                    "id": f"anniv_{spouse['name']}_{dt.isoformat()[:10]}",
                    "title": f"💍 Anniversary: {spouse['name']}",
                    "description": "Wedding Anniversary",
                    "event_type": "anniversary",
                    "event_date": dt.isoformat()[:10]
                })
        
        children = m.get("children", [])
        for c in children:
            if c.get("dob"):
                dt = c["dob"]
                events.append({
                    "id": f"bday_child_{c['name']}_{dt.isoformat()[:10]}",
                    "title": f"🎂 Birthday: {c['name']} (Child)",
                    "description": "NLF Child Birthday",
                    "event_type": "birthday",
                    "event_date": dt.isoformat()[:10]
                })

    return events

@router.post("/events", status_code=status.HTTP_201_CREATED)
def create_custom_event(event: CalendarEventSchema):
    db = get_db()
    event_doc = event.dict()
    event_doc["event_date"] = datetime.combine(event_doc["event_date"], datetime.min.time())
    event_doc["created_at"] = datetime.now()
    db.calendar_events.insert_one(event_doc)
    return {"status": "success", "message": "Event created successfully"}

@router.get("/rsvp")
def get_fellowship_rsvp_report():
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
    db = get_db()
    member = db.members.find_one({"email": email})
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
    db = get_db()
    member = db.members.find_one({"email": email})
    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No member found with this email. Please register first."
        )
    
    member_id = member["_id"]
    rsvp_doc = rsvp.dict()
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
# Admin Stats Endpoint
# ============================================================

@router.get("/admin/stats", dependencies=[Depends(verify_admin_token)])
def get_admin_stats():
    """
    Returns summary statistics for the admin dashboard:
    - Total registered members
    - Total RSVP submissions
    - Upcoming events count (next 30 days)
    - Today's celebrations (birthdays & anniversaries)
    """
    db = get_db()
    today = datetime.now()
    today_month = today.month
    today_day = today.day

    # Total members
    total_members = db.members.count_documents({})

    # Total RSVP submissions
    total_rsvps = db.fellowship_rsvps.count_documents({})

    # Upcoming events in next 30 days
    from datetime import timedelta
    next_30 = today + timedelta(days=30)
    upcoming_events = db.calendar_events.count_documents({
        "event_date": {"$gte": today, "$lte": next_30}
    })

    # Today's celebrations (birthdays & anniversaries by month/day)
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
                    todays_celebrations.append({"type": "birthday", "name": f"{spouse['name']} (Spouse)"})
            if spouse.get("anniversary") and hasattr(spouse["anniversary"], "month"):
                dt = spouse["anniversary"]
                if dt.month == today_month and dt.day == today_day:
                    todays_celebrations.append({"type": "anniversary", "name": m["name"]})

        for child in m.get("children", []):
            if child.get("dob") and hasattr(child["dob"], "month"):
                dt = child["dob"]
                if dt.month == today_month and dt.day == today_day:
                    todays_celebrations.append({"type": "birthday", "name": f"{child['name']} (Child)"})

    return {
        "total_members": total_members,
        "total_rsvps": total_rsvps,
        "upcoming_events": upcoming_events,
        "todays_celebrations": todays_celebrations
    }

# ============================================================
# Prayer Requests Endpoints
# ============================================================

@router.post("/prayer-requests", status_code=status.HTTP_201_CREATED)
def submit_prayer_request(payload: PrayerRequestSchema):
    db = get_db()
    req_doc = payload.dict()
    req_doc["submitted_at"] = datetime.now()
    req_doc["status"] = "active"
    result = db.prayer_requests.insert_one(req_doc)
    return {"status": "success", "message": "Prayer request received. Our pastoral team is praying for you.", "id": str(result.inserted_id)}

@router.get("/admin/prayer-requests", dependencies=[Depends(verify_admin_token)])
def get_admin_prayer_requests():
    db = get_db()
    requests = list(db.prayer_requests.find().sort("submitted_at", -1))
    for r in requests:
        r["_id"] = str(r["_id"])
        if r.get("submitted_at"):
            r["submitted_at"] = r["submitted_at"].isoformat() if isinstance(r["submitted_at"], (datetime, date)) else r["submitted_at"]
    return requests
