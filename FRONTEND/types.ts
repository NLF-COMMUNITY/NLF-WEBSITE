export interface SpiritualDetails {
  accepted_jesus: boolean;
  salvation_year: number | null;
  salvation_place: string | null;
  testimony: string | null;
  baptized: boolean;
  baptism_date: string | null;
  baptism_church: string | null;
  baptism_pastor: string | null;
  previous_church: string | null;
  faith_journey: string | null;
}

export interface SpouseDetails {
  name: string;
  dob: string;
  anniversary: string;
  profession: string;
  profession_other: string | null;
  wedding_date: string | null;
  accepted_jesus: boolean;
  salvation_year: number | null;
  salvation_place: string | null;
  testimony: string | null;
  baptized: boolean;
  baptism_date: string | null;
  baptism_church: string | null;
  baptism_pastor: string | null;
}

export interface ChildDetails {
  name: string;
  dob: string;
  gender: string;
  status: string | null;
  school_name: string | null;
  school_class: string | null;
  college_name: string | null;
  college_course: string | null;
  college_year: string | null;
  company_name: string | null;
  accepted_jesus: boolean;
  salvation_year: number | null;
  salvation_place: string | null;
  testimony: string | null;
  baptized: boolean;
  baptism_date: string | null;
  baptism_church: string | null;
  baptism_pastor: string | null;
}

export interface MinistryInterests {
  gifts_talents: string | null;
  worship_team: boolean;
  youth_ministry: boolean;
  outreach_programs: boolean;
  hospitality_service: boolean;
  childrens_ministry: boolean;
  preaching_teaching: boolean;
  leadership_contact: boolean;
}

export interface CommunicationPreferences {
  receive_announcements: boolean;
  contact_sms: boolean;
  event_reminders: boolean;
  preferred_channel: string | null;
}

export interface MembershipCommitments {
  agree_guidelines: boolean;
  reviewed_values: boolean;
  code_conduct: boolean;
  speak_leaders: boolean;
  ready_active: boolean;
}

export interface FellowshipRsvps {
  person: boolean;
  spouse: boolean;
  child_1: boolean;
  child_2: boolean;
  child_3: boolean;
  guest_1: boolean;
  guest_2: boolean;
  guest_3: boolean;
  guest_4: boolean;
  guest_family_count: number;
  rsvp_date?: string;
}

export interface RegistrationPayload {
  name: string;
  preferred_name: string | null;
  email: string;
  password?: string;
  contact: string;
  phone_2: string | null;
  whatsapp: string | null;
  dob: string;
  gender: string;
  occupation: string | null;
  address: string;
  address_door_no: string | null;
  address_house_no: string | null;
  address_flat_name: string | null;
  address_street_1: string | null;
  address_street_2: string | null;
  address_area_1: string | null;
  address_area_2: string | null;
  address_pin: string | null;
  emergency_name: string | null;
  emergency_phone: string | null;
  family_worship_willing: string | null;
  is_married: boolean;
  spouse: SpouseDetails | null;
  children: ChildDetails[];
  spiritual: SpiritualDetails | null;
  ministry: MinistryInterests | null;
  communication: CommunicationPreferences | null;
  commitment: MembershipCommitments | null;
  rsvp: FellowshipRsvps | null;
}

export interface MemberRecord extends RegistrationPayload {
  _id?: string;
  id?: string;
  created_at?: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  event_type: string;
  event_date: string;
  worship_leader?: string | null;
  preacher?: string | null;
  guest_preacher?: string | null;
  guest_testimony?: string | null;
  communion?: boolean;
}

export interface PrayerRequest {
  _id?: string;
  id?: string;
  name: string;
  contact?: string | null;
  email?: string | null;
  category: string;
  request_text: string;
  is_confidential: boolean;
  submitted_at?: string;
  status?: string;
}

export interface AdminStats {
  total_members: number;
  total_rsvps: number;
  upcoming_events: number;
  todays_celebrations: Array<{
    type: "birthday" | "anniversary";
    name: string;
  }>;
}

export interface RsvpRecord {
  _id?: string;
  member_name: string;
  contact: string;
  person: boolean;
  spouse: boolean;
  child_1: boolean;
  child_2: boolean;
  child_3: boolean;
  guest_1: boolean;
  guest_2: boolean;
  guest_3: boolean;
  guest_4: boolean;
  guest_family_count: number;
  rsvp_date?: string;
}

export interface RsvpReportResponse {
  total_headcount: number;
  breakdown: {
    members: number;
    spouses: number;
    children: number;
    guests: number;
  };
  total_rsvp_forms: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}
