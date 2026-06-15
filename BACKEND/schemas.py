from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional
from datetime import date

class SpiritualDetailsSchema(BaseModel):
    accepted_jesus: bool = False
    salvation_year: Optional[int] = None
    salvation_place: Optional[str] = None
    testimony: Optional[str] = None
    baptized: bool = False
    baptism_date: Optional[date] = None
    baptism_church: Optional[str] = None
    baptism_pastor: Optional[str] = None

class SpouseDetailsSchema(BaseModel):
    name: str
    dob: date
    anniversary: date
    profession: str
    profession_other: Optional[str] = None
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
    accepted_jesus: bool = False
    salvation_year: Optional[int] = None
    salvation_place: Optional[str] = None
    testimony: Optional[str] = None
    baptized: bool = False
    baptism_date: Optional[date] = None
    baptism_church: Optional[str] = None
    baptism_pastor: Optional[str] = None

class RegistrationPayload(BaseModel):
    name: str
    email: EmailStr
    contact: str = Field(..., pattern=r"^\d{10}$")
    whatsapp: Optional[str] = Field(None, pattern=r"^\d{10}$")
    dob: date
    gender: str
    occupation: Optional[str] = None
    address: str
    is_married: bool = False
    
    spouse: Optional[SpouseDetailsSchema] = None
    children: Optional[List[ChildDetailsSchema]] = []
    spiritual: Optional[SpiritualDetailsSchema] = None
