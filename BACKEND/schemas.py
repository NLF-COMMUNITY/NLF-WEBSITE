# schemas.py
from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional, Any, Dict
from datetime import date, datetime

class SpiritualDetailsSchema(BaseModel):
    accepted_jesus: bool = False
    salvation_year: Optional[int] = None
    salvation_place: Optional[str] = None
    testimony: Optional[str] = None
    baptized: bool = False
    baptism_date: Optional[date] = None
    baptism_church: Optional[str] = None
    baptism_pastor: Optional[str] = None
    previous_church: Optional[str] = None
    faith_journey: Optional[str] = None

class SpouseDetailsSchema(BaseModel):
    name: str
    dob: date
    anniversary: date
    profession: str
    profession_other: Optional[str] = None
    wedding_date: Optional[date] = None
    accepted_jesus: bool = False
    salvation_year: Optional[int] = None
    salvation_place: Optional[str] = None
    testimony: Optional[str] = None
    baptized: bool = False
    baptism_date: Optional[date] = None
    baptism_church: Optional[str] = None
    baptism_pastor: Optional[str] = None

class ChildDetailsSchema(BaseModel):
    name: str
    dob: date
    gender: str
    status: Optional[str] = None  # 'school', 'college', 'working'
    school_name: Optional[str] = None
    school_class: Optional[str] = None
    college_name: Optional[str] = None
    college_course: Optional[str] = None
    college_year: Optional[str] = None
    company_name: Optional[str] = None
    accepted_jesus: bool = False
    salvation_year: Optional[int] = None
    salvation_place: Optional[str] = None
    testimony: Optional[str] = None
    baptized: bool = False
    baptism_date: Optional[date] = None
    baptism_church: Optional[str] = None
    baptism_pastor: Optional[str] = None

class MinistryInterestsSchema(BaseModel):
    gifts_talents: Optional[str] = None
    worship_team: bool = False
    youth_ministry: bool = False
    outreach_programs: bool = False
    hospitality_service: bool = False
    childrens_ministry: bool = False
    preaching_teaching: bool = False
    leadership_contact: bool = False

class CommunicationPreferencesSchema(BaseModel):
    receive_announcements: bool = False
    contact_sms: bool = False
    event_reminders: bool = False
    preferred_channel: Optional[str] = None

class MembershipCommitmentsSchema(BaseModel):
    agree_guidelines: bool = False
    reviewed_values: bool = False
    code_conduct: bool = False
    speak_leaders: bool = False
    ready_active: bool = False

class FellowshipRsvpsSchema(BaseModel):
    person: bool = False
    spouse: bool = False
    child_1: bool = False
    child_2: bool = False
    child_3: bool = False
    guest_1: bool = False
    guest_2: bool = False
    guest_3: bool = False
    guest_4: bool = False
    guest_family_count: int = 0
    rsvp_date: Optional[date] = None

class RegistrationPayload(BaseModel):
    name: str
    preferred_name: Optional[str] = None
    email: EmailStr
    password: str = Field(..., min_length=8)
    contact: str = Field(..., pattern=r"^\d{10}$")
    phone_2: Optional[str] = Field(None, pattern=r"^\d{10}$")
    whatsapp: Optional[str] = Field(None, pattern=r"^\d{10}$")
    dob: date
    gender: str
    occupation: Optional[str] = None
    address: str
    address_door_no: Optional[str] = None
    address_house_no: Optional[str] = None
    address_flat_name: Optional[str] = None
    address_street_1: Optional[str] = None
    address_street_2: Optional[str] = None
    address_area_1: Optional[str] = None
    address_area_2: Optional[str] = None
    address_pin: Optional[str] = None
    emergency_name: Optional[str] = None
    emergency_phone: Optional[str] = Field(None, pattern=r"^\d{10}$")
    family_worship_willing: Optional[str] = None
    is_married: bool = False
    
    spouse: Optional[SpouseDetailsSchema] = None
    children: Optional[List[ChildDetailsSchema]] = []
    spiritual: Optional[SpiritualDetailsSchema] = None
    ministry: Optional[MinistryInterestsSchema] = None
    communication: Optional[CommunicationPreferencesSchema] = None
    commitment: Optional[MembershipCommitmentsSchema] = None
    rsvp: Optional[FellowshipRsvpsSchema] = None

class CalendarEventSchema(BaseModel):
    title: str
    description: Optional[str] = None
    event_type: str  # 'preaching_schedule' or 'event_schedule'
    event_date: date
    worship_leader: Optional[str] = None
    preacher: Optional[str] = None
    guest_preacher: Optional[str] = None
    guest_testimony: Optional[str] = None
    communion: bool = False

class PrayerRequestSchema(BaseModel):
    name: str
    contact: Optional[str] = None
    email: Optional[str] = None
    category: str = "general" # 'healing', 'family', 'salvation', 'financial', 'general'
    request_text: str
    is_confidential: bool = True

class MemberLoginSchema(BaseModel):
    contact: str = Field(..., description="10-digit mobile number or email")
    password: str

class AdminLoginSchema(BaseModel):
    email: str = Field(..., description="Admin login ID (mobile number or email)")
    password: str

class TokenResponseSchema(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: Dict[str, Any]

class SendOtpSchema(BaseModel):
    email: EmailStr

class VerifyOtpSchema(BaseModel):
    email: EmailStr
    otp: str = Field(..., min_length=6, max_length=6)

class UpdateProfileSchema(BaseModel):
    """Self-service profile edit — deliberately a narrow whitelist. Identity
    fields (name, email, dob, gender), all phone/WhatsApp numbers, and address
    are mandatory membership details excluded here; changing those requires
    contacting the church office."""
    preferred_name: Optional[str] = None
    occupation: Optional[str] = None
    emergency_name: Optional[str] = None

class HealthResponseSchema(BaseModel):
    status: str
    database: str
    timestamp: datetime
    version: str
