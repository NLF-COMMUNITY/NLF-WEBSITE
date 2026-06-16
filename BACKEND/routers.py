from fastapi import APIRouter, HTTPException, status, Header, Depends
from database import get_db, pwd_context
from schemas import RegistrationPayload, CalendarEventSchema, FellowshipRsvpsSchema, AdminLoginSchema
from datetime import date, timedelta
import pymysql

def verify_admin_token(authorization: str = Header(None)):
    if not authorization or not authorization.startswith("Bearer admin-token-"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized admin access"
        )
    
    try:
        admin_id = int(authorization.split("Bearer admin-token-")[1])
    except (IndexError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid admin token format"
        )
    
    with get_db() as conn:
        with conn.cursor() as cursor:
            cursor.execute("SELECT id FROM admins WHERE id = %s", (admin_id,))
            if not cursor.fetchone():
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Admin session invalid or expired"
                )

# Create Router instance
router = APIRouter()

@router.post("/auth/login")
def login(payload: dict):
    contact = payload.get("contact")
    password = payload.get("password")
    
    with get_db() as conn:
        with conn.cursor() as cursor:
            cursor.execute("SELECT id, name, email, contact, password_hash FROM members WHERE contact = %s", (contact,))
            user = cursor.fetchone()
            
            if not user or not pwd_context.verify(password, user['password_hash']):
                raise HTTPException(status_code=401, detail="Invalid mobile number or password")
            
            # Remove password_hash from response
            del user['password_hash']
            
            return {
                "access_token": f"fake-jwt-token-{user['id']}",
                "user": user
            }

@router.post("/auth/admin/login")
def admin_login(payload: AdminLoginSchema):
    with get_db() as conn:
        with conn.cursor() as cursor:
            cursor.execute("SELECT id, name, email, password_hash FROM admins WHERE email = %s", (payload.email,))
            admin = cursor.fetchone()
            
            if not admin or not pwd_context.verify(payload.password, admin['password_hash']):
                raise HTTPException(status_code=401, detail="Invalid admin credentials")
            
            del admin['password_hash']
            
            return {
                "access_token": f"admin-token-{admin['id']}",
                "user": admin
            }

@router.get("/auth/me")
def get_current_user(email: str):
    with get_db() as conn:
        with conn.cursor() as cursor:
            cursor.execute("SELECT * FROM members WHERE email = %s", (email,))
            user = cursor.fetchone()
            if not user:
                raise HTTPException(status_code=404, detail="User not found")
            return user

@router.get("/admin/members", dependencies=[Depends(verify_admin_token)])
def get_all_members():
    with get_db() as conn:
        with conn.cursor() as cursor:
            cursor.execute("SELECT id, name, email, contact, dob, is_married, created_at FROM members ORDER BY created_at DESC")
            return cursor.fetchall()

@router.get("/admin/rsvps", dependencies=[Depends(verify_admin_token)])
def get_all_rsvps():
    with get_db() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT r.*, m.name as member_name, m.contact 
                FROM fellowship_rsvps r 
                JOIN members m ON r.member_id = m.id
                ORDER BY r.rsvp_date DESC
            """)
            return cursor.fetchall()

@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_member(payload: RegistrationPayload):
    with get_db() as conn:
        with conn.cursor() as cursor:
            # 1. Check if email already exists
            cursor.execute("SELECT id FROM members WHERE email = %s", (payload.email,))
            if cursor.fetchone():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Email already registered."
                )

            # 2. Insert member
            hashed_password = pwd_context.hash(payload.password)
            insert_member_query = """
                INSERT INTO members (
                    name, preferred_name, email, password_hash, contact, phone_2, whatsapp, dob, gender, occupation, address,
                    address_door_no, address_house_no, address_flat_name, address_street_1, address_street_2,
                    address_area_1, address_area_2, address_pin, emergency_name, emergency_phone,
                    family_worship_willing, is_married
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """
            cursor.execute(insert_member_query, (
                payload.name,
                payload.preferred_name,
                payload.email,
                hashed_password,
                payload.contact,
                payload.phone_2,
                payload.whatsapp,
                payload.dob,
                payload.gender,
                payload.occupation,
                payload.address,
                payload.address_door_no,
                payload.address_house_no,
                payload.address_flat_name,
                payload.address_street_1,
                payload.address_street_2,
                payload.address_area_1,
                payload.address_area_2,
                payload.address_pin,
                payload.emergency_name,
                payload.emergency_phone,
                payload.family_worship_willing,
                payload.is_married
            ))
            member_id = cursor.lastrowid

            # 3. Insert spouse details if married and spouse info provided
            if payload.is_married and payload.spouse:
                spouse = payload.spouse
                insert_spouse_query = """
                    INSERT INTO spouses (
                        member_id, name, dob, anniversary, profession, profession_other, wedding_date,
                        accepted_jesus, salvation_year, salvation_place, testimony,
                        baptized, baptism_date, baptism_church, baptism_pastor
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """
                cursor.execute(insert_spouse_query, (
                    member_id,
                    spouse.name,
                    spouse.dob,
                    spouse.anniversary,
                    spouse.profession,
                    spouse.profession_other,
                    spouse.wedding_date,
                    spouse.accepted_jesus,
                    spouse.salvation_year,
                    spouse.salvation_place,
                    spouse.testimony,
                    spouse.baptized,
                    spouse.baptism_date,
                    spouse.baptism_church,
                    spouse.baptism_pastor
                ))

            # 4. Insert children details if any
            if payload.children:
                insert_child_query = """
                    INSERT INTO children (
                        member_id, name, dob, gender, status, school_name, school_class,
                        college_name, college_course, college_year, company_name,
                        accepted_jesus, salvation_year, salvation_place, testimony,
                        baptized, baptism_date, baptism_church, baptism_pastor
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """
                for child in payload.children:
                    cursor.execute(insert_child_query, (
                        member_id,
                        child.name,
                        child.dob,
                        child.gender,
                        child.status,
                        child.school_name,
                        child.school_class,
                        child.college_name,
                        child.college_course,
                        child.college_year,
                        child.company_name,
                        child.accepted_jesus,
                        child.salvation_year,
                        child.salvation_place,
                        child.testimony,
                        child.baptized,
                        child.baptism_date,
                        child.baptism_church,
                        child.baptism_pastor
                    ))

            # 5. Insert spiritual details
            if payload.spiritual:
                sp = payload.spiritual
                insert_spiritual_query = """
                    INSERT INTO spiritual_details (
                        member_id, accepted_jesus, salvation_year, salvation_place, testimony,
                        baptized, baptism_date, baptism_church, baptism_pastor, previous_church, faith_journey
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """
                cursor.execute(insert_spiritual_query, (
                    member_id,
                    sp.accepted_jesus,
                    sp.salvation_year,
                    sp.salvation_place,
                    sp.testimony,
                    sp.baptized,
                    sp.baptism_date,
                    sp.baptism_church,
                    sp.baptism_pastor,
                    sp.previous_church,
                    sp.faith_journey
                ))

            # 6. Insert Ministry Interests
            if payload.ministry:
                m = payload.ministry
                insert_ministry_query = """
                    INSERT INTO ministry_interests (
                        member_id, gifts_talents, worship_team, youth_ministry, outreach_programs,
                        hospitality_service, childrens_ministry, preaching_teaching, leadership_contact
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                """
                cursor.execute(insert_ministry_query, (
                    member_id, m.gifts_talents, m.worship_team, m.youth_ministry, m.outreach_programs,
                    m.hospitality_service, m.childrens_ministry, m.preaching_teaching, m.leadership_contact
                ))

            # 7. Insert Communication Preferences
            if payload.communication:
                c = payload.communication
                insert_comm_query = """
                    INSERT INTO communication_preferences (
                        member_id, receive_announcements, contact_sms, event_reminders, preferred_channel
                    ) VALUES (%s, %s, %s, %s, %s)
                """
                cursor.execute(insert_comm_query, (
                    member_id, c.receive_announcements, c.contact_sms, c.event_reminders, c.preferred_channel
                ))

            # 8. Insert Membership Commitments
            if payload.commitment:
                com = payload.commitment
                insert_commit_query = """
                    INSERT INTO membership_commitments (
                        member_id, agree_guidelines, reviewed_values, code_conduct, speak_leaders, ready_active
                    ) VALUES (%s, %s, %s, %s, %s, %s)
                """
                cursor.execute(insert_commit_query, (
                    member_id, com.agree_guidelines, com.reviewed_values, com.code_conduct, com.speak_leaders, com.ready_active
                ))

            # 9. Insert RSVP details if supplied
            if payload.rsvp:
                rsvp = payload.rsvp
                insert_rsvp_query = """
                    INSERT INTO fellowship_rsvps (
                        member_id, person, spouse, child_1, child_2, child_3,
                        guest_1, guest_2, guest_3, guest_4, guest_family_count, rsvp_date
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """
                cursor.execute(insert_rsvp_query, (
                    member_id, rsvp.person, rsvp.spouse, rsvp.child_1, rsvp.child_2, rsvp.child_3,
                    rsvp.guest_1, rsvp.guest_2, rsvp.guest_3, rsvp.guest_4, rsvp.guest_family_count, date.today()
                ))

    return {"status": "success", "message": "Member registered successfully", "member_id": member_id}

@router.get("/events")
def get_all_events():
    events = []
    with get_db() as conn:
        with conn.cursor() as cursor:
            # 1. Fetch custom schedules from database
            cursor.execute("SELECT * FROM calendar_events")
            db_events = cursor.fetchall()
            for de in db_events:
                events.append({
                    "id": f"event_{de['id']}",
                    "title": de["title"],
                    "description": de["description"],
                    "event_type": de["event_type"],
                    "event_date": de["event_date"].isoformat(),
                    "worship_leader": de["worship_leader"],
                    "preacher": de["preacher"],
                    "guest_preacher": de["guest_preacher"],
                    "guest_testimony": de["guest_testimony"],
                    "communion": bool(de["communion"])
                })

            # 2. Fetch member birthdays
            cursor.execute("SELECT name, dob FROM members")
            members = cursor.fetchall()
            for m in members:
                if m["dob"]:
                    events.append({
                        "id": f"bday_member_{m['name']}_{m['dob']}",
                        "title": f"🎂 Birthday: {m['name']}",
                        "description": "NLF Family Member Birthday",
                        "event_type": "birthday",
                        "event_date": m["dob"].isoformat()
                    })

            # 3. Fetch spouse birthdays
            cursor.execute("SELECT name, dob FROM spouses")
            spouses = cursor.fetchall()
            for s in spouses:
                if s["dob"]:
                    events.append({
                        "id": f"bday_spouse_{s['name']}_{s['dob']}",
                        "title": f"🎂 Birthday: {s['name']} (Spouse)",
                        "description": "NLF Spouse Birthday",
                        "event_type": "birthday",
                        "event_date": s["dob"].isoformat()
                    })

            # 4. Fetch children birthdays
            cursor.execute("SELECT name, dob FROM children")
            children = cursor.fetchall()
            for c in children:
                if c["dob"]:
                    events.append({
                        "id": f"bday_child_{c['name']}_{c['dob']}",
                        "title": f"🎂 Birthday: {c['name']} (Child)",
                        "description": "NLF Child Birthday",
                        "event_type": "birthday",
                        "event_date": c["dob"].isoformat()
                    })

            # 5. Fetch wedding anniversaries
            cursor.execute("SELECT name, anniversary FROM spouses")
            anniversaries = cursor.fetchall()
            for a in anniversaries:
                if a["anniversary"]:
                    events.append({
                        "id": f"anniv_{a['name']}_{a['anniversary']}",
                        "title": f"💍 Anniversary: {a['name']}",
                        "description": "Wedding Anniversary",
                        "event_type": "anniversary",
                        "event_date": a["anniversary"].isoformat()
                    })
                    
    return events

@router.post("/events", status_code=status.HTTP_201_CREATED)
def create_custom_event(event: CalendarEventSchema):
    with get_db() as conn:
        with conn.cursor() as cursor:
            insert_query = """
                INSERT INTO calendar_events (
                    title, description, event_type, event_date, worship_leader, preacher, guest_preacher, guest_testimony, communion
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """
            cursor.execute(insert_query, (
                event.title,
                event.description,
                event.event_type,
                event.event_date,
                event.worship_leader,
                event.preacher,
                event.guest_preacher,
                event.guest_testimony,
                event.communion
            ))
    return {"status": "success", "message": "Event created successfully"}

@router.get("/rsvp")
def get_fellowship_rsvp_report():
    with get_db() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT 
                    SUM(person) as total_members,
                    SUM(spouse) as total_spouses,
                    SUM(child_1 + child_2 + child_3) as total_children,
                    SUM(guest_1 + guest_2 + guest_3 + guest_4) as total_guests,
                    SUM(guest_family_count) as total_guest_families,
                    COUNT(*) as total_submissions
                FROM fellowship_rsvps
            """)
            counts = cursor.fetchone()
            
            # Formulate friendly counts
            total = (
                (counts["total_members"] or 0) +
                (counts["total_spouses"] or 0) +
                (counts["total_children"] or 0) +
                (counts["total_guests"] or 0) +
                (counts["total_guest_families"] or 0)
            )
            return {
                "total_headcount": total,
                "breakdown": {
                    "members": int(counts["total_members"] or 0),
                    "spouses": int(counts["total_spouses"] or 0),
                    "children": int(counts["total_children"] or 0),
                    "guests": int(counts["total_guests"] or 0) + int(counts["total_guest_families"] or 0)
                },
                "total_rsvp_forms": int(counts["total_submissions"] or 0)
            }

@router.get("/rsvp/{email}")
def get_member_rsvp_details(email: str):
    with get_db() as conn:
        with conn.cursor() as cursor:
            # 1. Fetch member details
            cursor.execute("SELECT id, name, is_married FROM members WHERE email = %s", (email,))
            member = cursor.fetchone()
            if not member:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="No member found with this email. Please register first."
                )
            member_id = member["id"]
            
            # 2. Count children
            cursor.execute("SELECT COUNT(*) as count FROM children WHERE member_id = %s", (member_id,))
            children_count = cursor.fetchone()["count"]
            
            # 3. Fetch existing RSVP details
            cursor.execute("SELECT * FROM fellowship_rsvps WHERE member_id = %s", (member_id,))
            rsvp = cursor.fetchone()
            
            # Convert rsvp row to standard dict
            rsvp_dict = None
            if rsvp:
                rsvp_dict = {
                    "person": bool(rsvp["person"]),
                    "spouse": bool(rsvp["spouse"]),
                    "child_1": bool(rsvp["child_1"]),
                    "child_2": bool(rsvp["child_2"]),
                    "child_3": bool(rsvp["child_3"]),
                    "guest_1": bool(rsvp["guest_1"]),
                    "guest_2": bool(rsvp["guest_2"]),
                    "guest_3": bool(rsvp["guest_3"]),
                    "guest_4": bool(rsvp["guest_4"]),
                    "guest_family_count": int(rsvp["guest_family_count"] or 0)
                }
            
            return {
                "id": member_id,
                "name": member["name"],
                "has_spouse": bool(member["is_married"]),
                "children_count": int(children_count),
                "rsvp": rsvp_dict
            }

@router.post("/rsvp")
def submit_or_update_rsvp(email: str, rsvp: FellowshipRsvpsSchema):
    with get_db() as conn:
        with conn.cursor() as cursor:
            # First find member ID by email
            cursor.execute("SELECT id FROM members WHERE email = %s", (email,))
            row = cursor.fetchone()
            if not row:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="No member found with this email. Please register first."
                )
            member_id = row["id"]

            # Check if RSVP exists
            cursor.execute("SELECT id FROM fellowship_rsvps WHERE member_id = %s", (member_id,))
            exists = cursor.fetchone()

            if exists:
                update_query = """
                    UPDATE fellowship_rsvps SET
                        person = %s, spouse = %s, child_1 = %s, child_2 = %s, child_3 = %s,
                        guest_1 = %s, guest_2 = %s, guest_3 = %s, guest_4 = %s, guest_family_count = %s,
                        rsvp_date = %s
                    WHERE member_id = %s
                """
                cursor.execute(update_query, (
                    rsvp.person, rsvp.spouse, rsvp.child_1, rsvp.child_2, rsvp.child_3,
                    rsvp.guest_1, rsvp.guest_2, rsvp.guest_3, rsvp.guest_4, rsvp.guest_family_count,
                    date.today(), member_id
                ))
                msg = "RSVP updated successfully"
            else:
                insert_query = """
                    INSERT INTO fellowship_rsvps (
                        member_id, person, spouse, child_1, child_2, child_3,
                        guest_1, guest_2, guest_3, guest_4, guest_family_count, rsvp_date
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """
                cursor.execute(insert_query, (
                    member_id, rsvp.person, rsvp.spouse, rsvp.child_1, rsvp.child_2, rsvp.child_3,
                    rsvp.guest_1, rsvp.guest_2, rsvp.guest_3, rsvp.guest_4, rsvp.guest_family_count,
                    date.today()
                ))
                msg = "RSVP registered successfully"

    return {"status": "success", "message": msg}
