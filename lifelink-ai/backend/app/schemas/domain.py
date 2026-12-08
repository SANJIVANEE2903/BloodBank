from datetime import date, datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field

BloodGroupType = Literal['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
ComponentCodeType = Literal['WHOLE_BLOOD', 'PRBC', 'PLATELETS', 'FFP']
UrgencyType = Literal['Critical', 'High', 'Moderate', 'Planned']
RoleType = Literal['donor', 'patient', 'hospital', 'blood_bank', 'organizer', 'admin']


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
