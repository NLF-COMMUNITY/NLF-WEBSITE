# Import Necessary Libraries
from fastapi import APIRouter, HTTPException, status
from database import get_db
from schemas import RegistrationPayload
import pymysql

# Create Router instance
router = APIRouter()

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
            insert_member_query = """
                INSERT INTO members (name, email, contact, whatsapp, dob, gender, occupation, address, is_married)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """
            cursor.execute(insert_member_query, (
                payload.name,
                payload.email,
                payload.contact,
                payload.whatsapp,
                payload.dob,
                payload.gender,
                payload.occupation,
                payload.address,
                payload.is_married
            ))
            member_id = cursor.lastrowid

            # 3. Insert spouse details if married and spouse info provided
            if payload.is_married and payload.spouse:
                spouse = payload.spouse
                insert_spouse_query = """
                    INSERT INTO spouses (
                        member_id, name, dob, anniversary, profession, profession_other,
                        accepted_jesus, salvation_year, salvation_place, testimony,
                        baptized, baptism_date, baptism_church, baptism_pastor
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """
                cursor.execute(insert_spouse_query, (
                    member_id,
                    spouse.name,
                    spouse.dob,
                    spouse.anniversary,
                    spouse.profession,
                    spouse.profession_other,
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
                        member_id, name, dob, gender,
                        accepted_jesus, salvation_year, salvation_place, testimony,
                        baptized, baptism_date, baptism_church, baptism_pastor
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """
                for child in payload.children:
                    cursor.execute(insert_child_query, (
                        member_id,
                        child.name,
                        child.dob,
                        child.gender,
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
                        baptized, baptism_date, baptism_church, baptism_pastor
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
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
                    sp.baptism_pastor
                ))

    return {"status": "success", "message": "Member registered successfully", "member_id": member_id}
