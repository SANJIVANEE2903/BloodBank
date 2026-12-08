from datetime import date, datetime
from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.core.security import new_uuid


def utcnow() -> datetime:
    return datetime.utcnow()


class Profile(Base):
    __tablename__ = 'profiles'

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(200), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(40), nullable=True)
    city: Mapped[str] = mapped_column(String(100), default='Pune')
    district: Mapped[str] = mapped_column(String(100), default='Pune')
    email_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)

    roles = relationship('UserRole', back_populates='profile', cascade='all, delete-orphan')


class UserRole(Base):
    __tablename__ = 'user_roles'
    __table_args__ = (UniqueConstraint('profile_id', 'role', name='uq_profile_role'),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    profile_id: Mapped[str] = mapped_column(String(36), ForeignKey('profiles.id', ondelete='CASCADE'))
    role: Mapped[str] = mapped_column(String(32), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    assigned_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    profile = relationship('Profile', back_populates='roles')


class DonorProfile(Base):
    __tablename__ = 'donor_profiles'

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    profile_id: Mapped[str] = mapped_column(String(36), ForeignKey('profiles.id', ondelete='CASCADE'), unique=True)
    blood_group: Mapped[str] = mapped_column(String(5), nullable=False)
    last_donation_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True)
    medical_eligibility_confirmed: Mapped[bool] = mapped_column(Boolean, default=False)
    qr_token: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    total_donations: Mapped[int] = mapped_column(Integer, default=0)
    points: Mapped[int] = mapped_column(Integer, default=0)
    response_rate: Mapped[float] = mapped_column(Float, default=0.85)
    preferred_channel: Mapped[str] = mapped_column(String(20), default='in_app')
    privacy_settings: Mapped[dict] = mapped_column(
        JSON,
        default=lambda: {
            'show_on_leaderboard': True,
            'share_district': True,
            'consent_before_contact': True,
        },
    )
    latitude: Mapped[float] = mapped_column(Float, default=18.5204)
    longitude: Mapped[float] = mapped_column(Float, default=73.8567)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)


class PatientProfile(Base):
    __tablename__ = 'patient_profiles'

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    profile_id: Mapped[str] = mapped_column(String(36), ForeignKey('profiles.id', ondelete='CASCADE'), unique=True)
    emergency_contact_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    emergency_contact_phone: Mapped[str | None] = mapped_column(String(40), nullable=True)
    preferred_language: Mapped[str] = mapped_column(String(5), default='en')
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class Hospital(Base):
    __tablename__ = 'hospitals'

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    admin_profile_id: Mapped[str | None] = mapped_column(String(36), ForeignKey('profiles.id'), nullable=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    license_number: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    verification_status: Mapped[str] = mapped_column(String(20), default='pending')
    district: Mapped[str] = mapped_column(String(100), nullable=False)
    address: Mapped[str] = mapped_column(Text, nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    phone: Mapped[str] = mapped_column(String(40), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class BloodBank(Base):
    __tablename__ = 'blood_banks'

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    manager_profile_id: Mapped[str | None] = mapped_column(String(36), ForeignKey('profiles.id'), nullable=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    license_number: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    verification_status: Mapped[str] = mapped_column(String(20), default='pending')
    district: Mapped[str] = mapped_column(String(100), nullable=False)
    address: Mapped[str] = mapped_column(Text, nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    phone: Mapped[str] = mapped_column(String(40), nullable=False)
    last_verified_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class BloodComponent(Base):
    __tablename__ = 'blood_components'

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    code: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    shelf_life_days: Mapped[int] = mapped_column(Integer, nullable=False)
    storage_temp: Mapped[str] = mapped_column(String(60), nullable=False)


class BloodRequest(Base):
    __tablename__ = 'blood_requests'

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    requester_profile_id: Mapped[str] = mapped_column(String(36), ForeignKey('profiles.id', ondelete='CASCADE'))
    hospital_id: Mapped[str | None] = mapped_column(String(36), ForeignKey('hospitals.id'), nullable=True)
    component_id: Mapped[str] = mapped_column(String(36), ForeignKey('blood_components.id'))
    patient_name: Mapped[str] = mapped_column(String(200), nullable=False)
    blood_group: Mapped[str] = mapped_column(String(5), nullable=False)
    units_needed: Mapped[int] = mapped_column(Integer, nullable=False)
    urgency: Mapped[str] = mapped_column(String(20), nullable=False)
    status: Mapped[str] = mapped_column(String(32), default='Pending Verification')
    required_by: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    hospital_name: Mapped[str] = mapped_column(String(200), nullable=False)
    district: Mapped[str] = mapped_column(String(100), default='Pune')
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    is_sos: Mapped[bool] = mapped_column(Boolean, default=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)


class DonorAvailability(Base):
    __tablename__ = 'donor_availability'

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    donor_id: Mapped[str] = mapped_column(String(36), ForeignKey('donor_profiles.id', ondelete='CASCADE'))
    status: Mapped[str] = mapped_column(String(20), default='available')
    preferred_channel: Mapped[str] = mapped_column(String(20), default='in_app')
    available_from: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    available_until: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class DonorMatch(Base):
    __tablename__ = 'donor_matches'
    __table_args__ = (UniqueConstraint('request_id', 'donor_id', name='uq_request_donor_match'),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    request_id: Mapped[str] = mapped_column(String(36), ForeignKey('blood_requests.id', ondelete='CASCADE'))
    donor_id: Mapped[str] = mapped_column(String(36), ForeignKey('donor_profiles.id', ondelete='CASCADE'))
    match_score: Mapped[float] = mapped_column(Float, nullable=False)
    distance_km: Mapped[float] = mapped_column(Float, nullable=False)
    explanation: Mapped[dict] = mapped_column(JSON, default=dict)
    consent_status: Mapped[str] = mapped_column(String(20), default='pending')
    notified_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    responded_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class DonationHistory(Base):
    __tablename__ = 'donation_history'

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    donor_id: Mapped[str] = mapped_column(String(36), ForeignKey('donor_profiles.id', ondelete='CASCADE'))
    blood_bank_id: Mapped[str | None] = mapped_column(String(36), ForeignKey('blood_banks.id'), nullable=True)
    component_id: Mapped[str] = mapped_column(String(36), ForeignKey('blood_components.id'))
    donation_date: Mapped[date] = mapped_column(Date, nullable=False)
    units_donated: Mapped[int] = mapped_column(Integer, default=1)
    medically_cleared: Mapped[bool] = mapped_column(Boolean, default=False)
    certificate_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class BloodInventory(Base):
    __tablename__ = 'blood_inventory'

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    blood_bank_id: Mapped[str] = mapped_column(String(36), ForeignKey('blood_banks.id', ondelete='CASCADE'))
    component_id: Mapped[str] = mapped_column(String(36), ForeignKey('blood_components.id'))
    blood_group: Mapped[str] = mapped_column(String(5), nullable=False)
    units_available: Mapped[int] = mapped_column(Integer, default=0)
    units_quarantined: Mapped[int] = mapped_column(Integer, default=0)
    units_reserved: Mapped[int] = mapped_column(Integer, default=0)
    collection_date: Mapped[date] = mapped_column(Date, default=date.today)
    expiry_date: Mapped[date] = mapped_column(Date, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)


class InventoryMovement(Base):
    __tablename__ = 'inventory_movements'

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    inventory_id: Mapped[str] = mapped_column(String(36), ForeignKey('blood_inventory.id', ondelete='CASCADE'))
    actor_profile_id: Mapped[str | None] = mapped_column(String(36), ForeignKey('profiles.id'), nullable=True)
    movement_type: Mapped[str] = mapped_column(String(40), nullable=False)
    delta_units: Mapped[int] = mapped_column(Integer, nullable=False)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class DonationCamp(Base):
    __tablename__ = 'donation_camps'

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    organizer_profile_id: Mapped[str] = mapped_column(String(36), ForeignKey('profiles.id', ondelete='CASCADE'))
    partner_bank_id: Mapped[str | None] = mapped_column(String(36), ForeignKey('blood_banks.id'), nullable=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    district: Mapped[str] = mapped_column(String(100), nullable=False)
    venue_address: Mapped[str] = mapped_column(Text, nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    start_time: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    end_time: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    capacity: Mapped[int] = mapped_column(Integer, nullable=False)
    slots: Mapped[list] = mapped_column(JSON, default=lambda: ['09:00-11:00', '11:00-13:00', '14:00-16:00'])
    status: Mapped[str] = mapped_column(String(20), default='published')
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class CampRegistration(Base):
    __tablename__ = 'camp_registrations'
    __table_args__ = (UniqueConstraint('camp_id', 'donor_id', name='uq_camp_donor'),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    camp_id: Mapped[str] = mapped_column(String(36), ForeignKey('donation_camps.id', ondelete='CASCADE'))
    donor_id: Mapped[str] = mapped_column(String(36), ForeignKey('donor_profiles.id', ondelete='CASCADE'))
    time_slot: Mapped[str] = mapped_column(String(40), nullable=False)
    qr_attendance_code: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    attendance_status: Mapped[str] = mapped_column(String(20), default='booked')
    certificate_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class Notification(Base):
    __tablename__ = 'notifications'

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    recipient_profile_id: Mapped[str] = mapped_column(String(36), ForeignKey('profiles.id', ondelete='CASCADE'))
    channel: Mapped[str] = mapped_column(String(20), default='in_app')
    category: Mapped[str] = mapped_column(String(40), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    sent_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class EmergencyAssistantSession(Base):
    __tablename__ = 'emergency_assistant_sessions'

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    profile_id: Mapped[str | None] = mapped_column(String(36), ForeignKey('profiles.id'), nullable=True)
    language: Mapped[str] = mapped_column(String(5), default='en')
    messages: Mapped[list] = mapped_column(JSON, default=list)
    extracted_payload: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)


class FraudAlert(Base):
    __tablename__ = 'fraud_alerts'

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    request_id: Mapped[str] = mapped_column(String(36), ForeignKey('blood_requests.id', ondelete='CASCADE'))
    risk_score: Mapped[float] = mapped_column(Float, nullable=False)
    reason_codes: Mapped[list] = mapped_column(JSON, default=list)
    review_status: Mapped[str] = mapped_column(String(30), default='pending_review')
    reviewed_by: Mapped[str | None] = mapped_column(String(36), ForeignKey('profiles.id'), nullable=True)
    review_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class DemandPrediction(Base):
    __tablename__ = 'demand_predictions'

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    component_id: Mapped[str] = mapped_column(String(36), ForeignKey('blood_components.id'))
    district: Mapped[str] = mapped_column(String(100), nullable=False)
    blood_group: Mapped[str] = mapped_column(String(5), nullable=False)
    horizon: Mapped[str] = mapped_column(String(20), nullable=False)
    target_date: Mapped[date] = mapped_column(Date, nullable=False)
    predicted_units: Mapped[float] = mapped_column(Float, nullable=False)
    model_used: Mapped[str] = mapped_column(String(60), nullable=False)
    is_synthetic_baseline: Mapped[bool] = mapped_column(Boolean, default=True)
    generated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class UploadedDocument(Base):
    __tablename__ = 'uploaded_documents'

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    uploader_profile_id: Mapped[str] = mapped_column(String(36), ForeignKey('profiles.id', ondelete='CASCADE'))
    request_id: Mapped[str | None] = mapped_column(String(36), ForeignKey('blood_requests.id', ondelete='CASCADE'), nullable=True)
    storage_path: Mapped[str] = mapped_column(Text, nullable=False)
    file_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(80), nullable=False)
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    uploaded_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class AuditLog(Base):
    __tablename__ = 'audit_logs'

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    actor_profile_id: Mapped[str | None] = mapped_column(String(36), ForeignKey('profiles.id'), nullable=True)
    action: Mapped[str] = mapped_column(String(120), nullable=False)
    entity_type: Mapped[str] = mapped_column(String(80), nullable=False)
    entity_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    metadata_json: Mapped[dict] = mapped_column('metadata', JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
