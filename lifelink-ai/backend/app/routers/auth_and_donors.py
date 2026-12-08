from datetime import date, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import AuthUser, create_dev_jwt, get_current_user, new_uuid, require_roles
from app.models.entities import DonationHistory, DonorProfile, PatientProfile, Profile, UserRole
from app.schemas.domain import BootstrapAuthRequest, DonorUpdateRequest
from app.services.audit_service import write_audit_log
from app.services.qr_service import generate_qr_png_data_url

router = APIRouter(tags=['Auth & Donors'])


@router.get('/auth/demo-accounts')
def list_demo_accounts(db: Session = Depends(get_db)):
    settings = get_settings()
    if not settings.allow_dev_auth_header:
        return {'enabled': False, 'accounts': []}
    profiles = db.query(Profile).filter(Profile.id.like('demo-%')).all()
    items = []
    for p in profiles:
        roles = [r.role for r in p.roles if r.is_active]
        role = roles[0] if roles else 'patient'
        items.append(
            {
                'profile_id': p.id,
                'email': p.email,
                'full_name': p.full_name,
                'role': role,
                'dev_jwt': create_dev_jwt(p.id, p.email, role),
            }
        )
    return {'enabled': True, 'notice': 'DEMO ACCOUNTS FOR LOCAL TESTING ONLY', 'accounts': items}


@router.post('/auth/bootstrap')
def bootstrap_profile(
    payload: BootstrapAuthRequest,
    user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(Profile).filter(Profile.id == user.profile_id).first()
    if not profile:
        profile = Profile(
            id=user.profile_id,
            email=user.email or f'{user.profile_id}@lifelink.local',
            full_name=payload.full_name,
            phone=payload.phone,
            city=payload.city,
            district=payload.district,
            email_verified=True,
        )
        db.add(profile)
        db.flush()

    existing_role = (
        db.query(UserRole)
        .filter(UserRole.profile_id == profile.id, UserRole.role == payload.role)
        .first()
    )
    if not existing_role:
        db.add(UserRole(profile_id=profile.id, role=payload.role, is_active=True))

    if payload.role == 'donor' and not db.query(DonorProfile).filter(DonorProfile.profile_id == profile.id).first():
        db.add(
            DonorProfile(
                profile_id=profile.id,
                blood_group=payload.blood_group or 'O+',
                qr_token=f'LLAI-{new_uuid()[:12].upper()}',
                medical_eligibility_confirmed=False,
            )
        )
    elif payload.role == 'patient' and not db.query(PatientProfile).filter(PatientProfile.profile_id == profile.id).first():
        db.add(PatientProfile(profile_id=profile.id))

    write_audit_log(db, profile.id, 'auth_bootstrap', 'profile', profile.id, {'role': payload.role})
    db.commit()
    return {'status': 'ok', 'profile_id': profile.id, 'role': payload.role}


@router.get('/auth/me')
def get_me(user: AuthUser = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.query(Profile).filter(Profile.id == user.profile_id).first()
    return {
        'profile_id': user.profile_id,
        'email': profile.email if profile else user.email,
        'full_name': profile.full_name if profile else 'Authenticated User',
        'roles': user.roles,
        'district': profile.district if profile else 'Pune',
    }


def _compute_badges(total_donations: int) -> list[str]:
    badges = ['Registered Lifesaver']
    if total_donations >= 1:
        badges.append('First Drop Hero')
    if total_donations >= 3:
        badges.append('Rapid Responder')
    if total_donations >= 5:
        badges.append('Guardian Donor (5+)')
    if total_donations >= 10:
        badges.append('Platinum Lifeline')
    return badges


@router.get('/donors/me')
def get_my_donor_profile(
    user: AuthUser = Depends(require_roles('donor', 'admin')),
    db: Session = Depends(get_db),
):
    donor = db.query(DonorProfile).filter(DonorProfile.profile_id == user.profile_id).first()
    if not donor:
        raise HTTPException(status_code=404, detail='Donor profile not found')
    profile = db.query(Profile).filter(Profile.id == donor.profile_id).first()
    history = (
        db.query(DonationHistory)
        .filter(DonationHistory.donor_id == donor.id)
        .order_by(DonationHistory.donation_date.desc())
        .all()
    )
    next_eligible_estimate = (
        (donor.last_donation_date + timedelta(days=90)).isoformat()
        if donor.last_donation_date
        else None
    )
    return {
        'id': donor.id,
        'full_name': profile.full_name if profile else 'Donor',
        'blood_group': donor.blood_group,
        'is_available': donor.is_available,
        'last_donation_date': donor.last_donation_date.isoformat() if donor.last_donation_date else None,
        'next_interval_reminder_date': next_eligible_estimate,
        'medical_eligibility_confirmed': donor.medical_eligibility_confirmed,
        'eligibility_notice': (
            'Medical eligibility MUST be confirmed on-site by authorized blood bank personnel before every donation.'
        ),
        'total_donations': donor.total_donations,
        'points': donor.points,
        'badges': _compute_badges(donor.total_donations),
        'preferred_channel': donor.preferred_channel,
        'privacy_settings': donor.privacy_settings,
        'qr_token': donor.qr_token,
        'history': [
            {
                'id': h.id,
                'donation_date': h.donation_date.isoformat(),
                'units_donated': h.units_donated,
                'medically_cleared': h.medically_cleared,
                'certificate_url': h.certificate_url,
            }
            for h in history
        ],
    }


@router.put('/donors/me')
def update_my_donor_profile(
    payload: DonorUpdateRequest,
    user: AuthUser = Depends(require_roles('donor', 'admin')),
    db: Session = Depends(get_db),
):
    donor = db.query(DonorProfile).filter(DonorProfile.profile_id == user.profile_id).first()
    if not donor:
        raise HTTPException(status_code=404, detail='Donor profile not found')

    for field in ('blood_group', 'is_available', 'last_donation_date', 'preferred_channel', 'privacy_settings', 'latitude', 'longitude'):
        val = getattr(payload, field)
        if val is not None:
            setattr(donor, field, val)

    write_audit_log(db, user.profile_id, 'donor_profile_updated', 'donor_profile', donor.id)
    db.commit()
    return {'status': 'updated', 'donor_id': donor.id, 'is_available': donor.is_available}


@router.get('/donors/me/qr-card')
def get_donor_qr_card(
    user: AuthUser = Depends(require_roles('donor', 'admin')),
    db: Session = Depends(get_db),
):
    donor = db.query(DonorProfile).filter(DonorProfile.profile_id == user.profile_id).first()
    if not donor:
        raise HTTPException(status_code=404, detail='Donor profile not found')
    profile = db.query(Profile).filter(Profile.id == donor.profile_id).first()
    qr_payload = f'LIFELINK-DONOR|{donor.qr_token}|{donor.blood_group}'
    return {
        'digital_id': donor.qr_token,
        'full_name': profile.full_name if profile else 'Donor',
        'blood_group': donor.blood_group,
        'total_donations': donor.total_donations,
        'badges': _compute_badges(donor.total_donations),
        'qr_data_url': generate_qr_png_data_url(qr_payload),
        'medical_note': 'Digital ID card only; medical fitness confirmed by blood bank staff.',
    }


@router.get('/donors/leaderboard')
def get_donor_leaderboard(
    user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    donors = db.query(DonorProfile).order_by(DonorProfile.points.desc()).limit(20).all()
    board = []
    for idx, d in enumerate(donors, start=1):
        show = (d.privacy_settings or {}).get('show_on_leaderboard', True)
        profile = db.query(Profile).filter(Profile.id == d.profile_id).first()
        board.append(
            {
                'rank': idx,
                'display_name': (profile.full_name if profile and show else f'Anonymous Lifesaver #{idx}'),
                'blood_group': d.blood_group,
                'district': profile.district if profile and (d.privacy_settings or {}).get('share_district', True) else 'Hidden',
                'total_donations': d.total_donations,
                'points': d.points,
                'badges': _compute_badges(d.total_donations),
            }
        )
    return {'leaderboard': board}
