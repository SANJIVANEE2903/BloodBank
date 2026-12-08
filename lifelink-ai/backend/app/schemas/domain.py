from datetime import date, datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field

BloodGroupType = Literal['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
ComponentCodeType = Literal['WHOLE_BLOOD', 'PRBC', 'PLATELETS', 'FFP']
UrgencyType = Literal['Critical', 'High', 'Moderate', 'Planned']
RoleType = Literal['donor', 'patient', 'hospital', 'blood_bank', 'organizer', 'admin', 'volunteer', 'transport']


class BootstrapAuthRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=200)
    role: RoleType = 'patient'
    phone: Optional[str] = None
    city: str = 'Pune'
    district: str = 'Pune'
    blood_group: Optional[BloodGroupType] = None


class DonorUpdateRequest(BaseModel):
    blood_group: Optional[BloodGroupType] = None
    is_available: Optional[bool] = None
    last_donation_date: Optional[date] = None
    preferred_channel: Optional[Literal['in_app', 'email', 'push', 'all']] = None
    privacy_settings: Optional[dict[str, Any]] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class BloodRequestCreate(BaseModel):
    patient_name: str = Field(..., min_length=2, max_length=200)
    blood_group: BloodGroupType
    component_code: ComponentCodeType = 'PRBC'
    units_needed: int = Field(..., ge=1, le=50)
    urgency: UrgencyType = 'Critical'
    required_by: Optional[datetime] = None
    hospital_id: Optional[str] = None
    hospital_name: str = Field(..., min_length=2, max_length=200)
    district: str = 'Pune'
    latitude: float = 18.5256
    longitude: float = 73.8732
    is_sos: bool = False
    notes: Optional[str] = None


class RequestStatusUpdate(BaseModel):
    status: Literal[
        'Pending Verification',
        'Verified',
        'Matching Donors',
        'Donors Notified',
        'Donor Accepted',
        'Blood Arranged',
        'Completed',
        'Cancelled',
    ]


class MatchRespondRequest(BaseModel):
    consent_status: Literal['accepted', 'declined']


class FacilityRegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    license_number: str = Field(..., min_length=4, max_length=80)
    district: str = 'Pune'
    address: str = Field(..., min_length=5)
    latitude: float
    longitude: float
    phone: str = Field(..., min_length=6, max_length=40)


class InventoryMovementCreate(BaseModel):
    blood_bank_id: str
    component_code: ComponentCodeType
    blood_group: BloodGroupType
    movement_type: Literal[
        'collection_quarantine',
        'release_to_available',
        'dispatch_out',
        'transfer_in',
        'transfer_out',
        'wastage_expired',
        'reservation_hold',
    ]
    units: int = Field(..., ge=1, le=200)
    expiry_date: Optional[date] = None
    reason: Optional[str] = None


class AssistantChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1500)
    language: Optional[Literal['en', 'hi', 'mr']] = None
    session_id: Optional[str] = None


class ExtractedEmergencyIntent(BaseModel):
    language: Literal['en', 'hi', 'mr']
    blood_group: Optional[BloodGroupType] = None
    component_code: Optional[ComponentCodeType] = None
    units_needed: Optional[int] = Field(default=None, ge=1, le=50)
    urgency: UrgencyType = 'Critical'
    hospital_name: Optional[str] = None
    district: Optional[str] = None
    missing_fields: list[str]
    is_ready_for_sos: bool
    safety_disclaimer: str


class FraudReviewRequest(BaseModel):
    review_status: Literal['cleared_genuine', 'confirmed_fraud']
    review_notes: str = Field(..., min_length=3, max_length=500)


class CampCreateRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    description: Optional[str] = None
    partner_bank_id: Optional[str] = None
    district: str = 'Pune'
    venue_address: str = Field(..., min_length=5)
    latitude: float
    longitude: float
    start_time: datetime
    end_time: datetime
    capacity: int = Field(..., ge=5, le=1000)
    slots: list[str] = ['09:00-11:00', '11:00-13:00', '14:00-16:00']


class CampBookRequest(BaseModel):
    time_slot: str


class CampCheckInRequest(BaseModel):
    qr_attendance_code: str


class FacilityVerifyRequest(BaseModel):
    verification_status: Literal['verified', 'rejected']


class TransportPartnerCreate(BaseModel):
    organization_name: str = Field(..., min_length=2, max_length=200)
    vehicle_number: str = Field(..., min_length=4, max_length=50)
    license_number: str = Field(..., min_length=4, max_length=80)
    cold_chain_capable: bool = True
    district: str = 'Pune'
    phone: str = Field(..., min_length=6, max_length=40)


class TransportDispatchCreate(BaseModel):
    request_id: str
    blood_bank_id: str
    partner_id: str
    notes: Optional[str] = None


class TransportStatusUpdate(BaseModel):
    status: Literal['assigned', 'picked_up', 'in_transit', 'delivered', 'cancelled']
    temperature_c: Optional[float] = None
    notes: Optional[str] = None


class TransportQrConfirmRequest(BaseModel):
    qr_delivery_code: str


class ColdChainLogCreate(BaseModel):
    temperature_c: float = Field(..., ge=-40.0, le=50.0)
    notes: Optional[str] = None


class FamilyCircleCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=160)
    request_id: Optional[str] = None


class FamilyInviteRequest(BaseModel):
    invited_email: str = Field(..., min_length=5, max_length=255)
    member_name: str = Field(..., min_length=2, max_length=160)
    relationship: str = 'Family'
    is_coordinator: bool = False
    can_view_documents: bool = False


class FamilyConsentUpdate(BaseModel):
    consent_status: Literal['accepted', 'revoked']


class FamilyDocShareRequest(BaseModel):
    document_id: str
    member_id: str
    is_active: bool = True


class VolunteerProfileUpdate(BaseModel):
    skills: list[str] = []
    district: str = 'Pune'
    availability_status: Literal['available', 'busy', 'offline'] = 'available'


class VolunteerTaskCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    description: str = ''
    task_type: Literal['emergency_assist', 'camp_support', 'donor_outreach', 'logistics'] = 'emergency_assist'
    district: str = 'Pune'
    camp_id: Optional[str] = None
    request_id: Optional[str] = None
    assigned_volunteer_id: Optional[str] = None


class VolunteerTaskCompleteRequest(BaseModel):
    verified_hours: float = Field(..., ge=0.5, le=24.0)


class DocumentOcrReviewRequest(BaseModel):
    review_status: Literal['approved', 'rejected']
    review_notes: str = Field(..., min_length=3, max_length=500)
