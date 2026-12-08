from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import AuthUser, get_current_user, new_uuid, require_roles
from app.models.entities import (
    AuditLog,
    BloodBank,
    BloodComponent,
    BloodInventory,
    BloodRequest,
    CampRegistration,
    DonationCamp,
    DonationCertificate,
    DonationHistory,
    DonorProfile,
    FraudAlert,
    Hospital,
    Notification,
    Profile,
    TransportDispatch,
    VolunteerProfile,
)
from app.schemas.domain import CampBookRequest, CampCheckInRequest, CampCreateRequest, FacilityVerifyRequest
from app.services.audit_service import write_audit_log
from app.services.notification_service import create_notification
from app.services.qr_service import generate_qr_png_data_url

router = APIRouter(tags=['Camps, Notifications & Admin'])


@router.get('/camps')
def list_camps(db: Session = Depends(get_db)):
    camps = db.query(DonationCamp).order_by(DonationCamp.start_time.asc()).all()
    items = []
    for c in camps:
        booked = db.query(CampRegistration).filter(CampRegistration.camp_id == c.id).count()
        items.append(
            {
                'id': c.id,
                'title': c.title,
                'description': c.description,
                'district': c.district,
                'venue_address': c.venue_address,
                'latitude': c.latitude,
                'longitude': c.longitude,
                'start_time': c.start_time.isoformat(),
                'end_time': c.end_time.isoformat(),
                'capacity': c.capacity,
                'booked_count': booked,
                'slots': c.slots,
                'status': c.status,
            }
        )
    return {'camps': items}


@router.post('/camps')
def create_camp(
    payload: CampCreateRequest,
    user: AuthUser = Depends(require_roles('organizer', 'admin')),
    db: Session = Depends(get_db),
):
    camp = DonationCamp(
        organizer_profile_id=user.profile_id,
        partner_bank_id=payload.partner_bank_id,
        title=payload.title,
        description=payload.description,
        district=payload.district,
        venue_address=payload.venue_address,
        latitude=payload.latitude,
        longitude=payload.longitude,
        start_time=payload.start_time,
        end_time=payload.end_time,
        capacity=payload.capacity,
        slots=payload.slots,
        status='published',
    )
    db.add(camp)
    write_audit_log(db, user.profile_id, 'camp_created', 'donation_camp', camp.id)
    db.commit()
    return {'id': camp.id, 'title': camp.title, 'status': camp.status}


@router.post('/camps/{camp_id}/register')
def book_camp_slot(
    camp_id: str,
    payload: CampBookRequest,
    user: AuthUser = Depends(require_roles('donor', 'admin')),
    db: Session = Depends(get_db),
):
    camp = db.query(DonationCamp).filter(DonationCamp.id == camp_id).first()
    if not camp:
        raise HTTPException(status_code=404, detail='Donation camp not found')
    if camp.status != 'published':
        raise HTTPException(status_code=400, detail='Camp is not open for registration')
    if camp.slots and payload.time_slot not in camp.slots:
        raise HTTPException(status_code=400, detail='Invalid time slot selected')
    booked_count = db.query(CampRegistration).filter(CampRegistration.camp_id == camp_id).count()
    if booked_count >= camp.capacity:
        raise HTTPException(status_code=409, detail='Donation camp has reached full capacity')
    donor = db.query(DonorProfile).filter(DonorProfile.profile_id == user.profile_id).first()
    if not donor:
        raise HTTPException(status_code=400, detail='Donor profile required to book a camp slot')

    existing = (
        db.query(CampRegistration)
        .filter(CampRegistration.camp_id == camp_id, CampRegistration.donor_id == donor.id)
        .first()
    )
    if existing:
        return {
            'registration_id': existing.id,
            'qr_attendance_code': existing.qr_attendance_code,
            'qr_data_url': generate_qr_png_data_url(existing.qr_attendance_code),
            'time_slot': existing.time_slot,
        }

    code = f'LLAI-CAMP-{new_uuid()[:10].upper()}'
    reg = CampRegistration(
        camp_id=camp_id,
        donor_id=donor.id,
        time_slot=payload.time_slot,
        qr_attendance_code=code,
        attendance_status='booked',
    )
    db.add(reg)
    create_notification(
        db,
        user.profile_id,
        'camp_reminder',
        f'Camp Slot Booked: {camp.title}',
        f'Your slot {payload.time_slot} is confirmed. Show your QR pass at {camp.venue_address}.',
    )
    db.commit()
    return {
        'registration_id': reg.id,
        'qr_attendance_code': reg.qr_attendance_code,
        'qr_data_url': generate_qr_png_data_url(reg.qr_attendance_code),
        'time_slot': reg.time_slot,
    }


@router.post('/camps/{camp_id}/check-in')
def check_in_camp_donor(
    camp_id: str,
    payload: CampCheckInRequest,
    user: AuthUser = Depends(require_roles('organizer', 'admin')),
    db: Session = Depends(get_db),
):
    reg = (
        db.query(CampRegistration)
        .filter(
            CampRegistration.camp_id == camp_id,
            CampRegistration.qr_attendance_code == payload.qr_attendance_code,
        )
        .first()
    )
    if not reg:
        raise HTTPException(status_code=404, detail='QR attendance code not found for this camp')

    if reg.attendance_status == 'donated':
        raise HTTPException(status_code=409, detail='Donor already checked in for this camp')

    reg.attendance_status = 'donated'
    reg.certificate_url = f'/certificates/{reg.qr_attendance_code}.pdf'
    donor = db.query(DonorProfile).filter(DonorProfile.id == reg.donor_id).first()
    if donor:
        donor.total_donations += 1
        donor.points += 100
        donor.last_donation_date = date.today()
        camp = db.query(DonationCamp).filter(DonationCamp.id == camp_id).first()
        comp = db.query(BloodComponent).filter(BloodComponent.code == 'WHOLE_BLOOD').first()
        if comp:
            db.add(
                DonationHistory(
                    donor_id=donor.id,
                    blood_bank_id=camp.partner_bank_id if camp else None,
                    component_id=comp.id,
                    donation_date=date.today(),
                    units_donated=1,
                    medically_cleared=True,
                    certificate_url=reg.certificate_url,
                )
            )
        db.add(
            DonationCertificate(
                profile_id=donor.profile_id,
                certificate_code=reg.qr_attendance_code,
                category='camp',
                reference_id=camp_id,
                title=f'Blood Donation Camp Certificate ({camp.title if camp else camp_id})',
            )
        )
        create_notification(
            db,
            donor.profile_id,
            'donation_reminder',
            'Thank You! Digital Participation Certificate Ready',
            f'You earned +100 LifeLink points at camp {camp_id}.',
        )

    write_audit_log(db, user.profile_id, 'camp_donor_checked_in', 'camp_registration', reg.id)
    db.commit()
    return {'status': reg.attendance_status, 'certificate_url': reg.certificate_url}


@router.get('/camps/{camp_id}/registrations')
def list_camp_registrations(
    camp_id: str,
    user: AuthUser = Depends(require_roles('organizer', 'admin')),
    db: Session = Depends(get_db),
):
    camp = db.query(DonationCamp).filter(DonationCamp.id == camp_id).first()
    if not camp:
        raise HTTPException(status_code=404, detail='Donation camp not found')
    regs = (
        db.query(CampRegistration)
        .filter(CampRegistration.camp_id == camp_id)
        .order_by(CampRegistration.created_at.desc())
        .all()
    )
    items = []
    for r in regs:
        donor = db.query(DonorProfile).filter(DonorProfile.id == r.donor_id).first()
        prof = db.query(Profile).filter(Profile.id == donor.profile_id).first() if donor else None
        items.append(
            {
                'id': r.id,
                'camp_id': r.camp_id,
                'donor_name': prof.full_name if prof else f'Donor #{r.donor_id[-4:]}',
                'blood_group': donor.blood_group if donor else '-',
                'time_slot': r.time_slot,
                'qr_attendance_code': r.qr_attendance_code,
                'attendance_status': r.attendance_status,
                'certificate_url': r.certificate_url,
                'created_at': r.created_at.isoformat(),
            }
        )
    return {'registrations': items}


@router.get('/notifications')
def get_my_notifications(
    user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Notification)
        .filter(Notification.recipient_profile_id == user.profile_id)
        .order_by(Notification.sent_at.desc())
        .limit(30)
        .all()
    )
    return {
        'unread_count': sum(1 for r in rows if not r.is_read),
        'notifications': [
            {
                'id': r.id,
                'channel': r.channel,
                'category': r.category,
                'title': r.title,
                'body': r.body,
                'is_read': r.is_read,
                'sent_at': r.sent_at.isoformat(),
            }
            for r in rows
        ],
    }


@router.patch('/notifications/read')
def mark_notifications_read(
    user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(Notification).filter(Notification.recipient_profile_id == user.profile_id).update({'is_read': True})
    db.commit()
    return {'status': 'ok'}


@router.get('/public/stats')
def get_public_platform_stats(db: Session = Depends(get_db)):
    inv_rows = db.query(BloodInventory).all()
    total_units = sum(i.units_available for i in inv_rows)
    by_group: dict[str, int] = {}
    for inv in inv_rows:
        by_group[inv.blood_group] = by_group.get(inv.blood_group, 0) + inv.units_available
    return {
        'verified_hospitals': db.query(Hospital).filter(Hospital.verification_status == 'verified').count(),
        'verified_blood_banks': db.query(BloodBank).filter(BloodBank.verification_status == 'verified').count(),
        'registered_donors': db.query(DonorProfile).count(),
        'active_volunteers': db.query(VolunteerProfile).count(),
        'total_blood_units_available': total_units,
        'active_sos_requests': db.query(BloodRequest).filter(BloodRequest.is_sos.is_(True), BloodRequest.status != 'Completed', BloodRequest.status != 'Cancelled').count(),
        'total_requests_served': db.query(BloodRequest).count(),
        'upcoming_camps': db.query(DonationCamp).filter(DonationCamp.status == 'published').count(),
        'active_transports': db.query(TransportDispatch).filter(TransportDispatch.status.in_(['assigned', 'picked_up', 'in_transit'])).count(),
        'inventory_by_group': [{'blood_group': bg, 'units': cnt} for bg, cnt in sorted(by_group.items())],
    }


@router.get('/admin/overview')
def get_admin_overview(
    user: AuthUser = Depends(require_roles('admin')),
    db: Session = Depends(get_db),
):
    return {
        'kpis': {
            'total_users': db.query(Profile).count(),
            'active_donors': db.query(DonorProfile).filter(DonorProfile.is_available.is_(True)).count(),
            'verified_hospitals': db.query(Hospital).filter(Hospital.verification_status == 'verified').count(),
            'verified_blood_banks': db.query(BloodBank).filter(BloodBank.verification_status == 'verified').count(),
            'pending_verifications': (
                db.query(Hospital).filter(Hospital.verification_status == 'pending').count()
                + db.query(BloodBank).filter(BloodBank.verification_status == 'pending').count()
            ),
            'total_requests': db.query(BloodRequest).count(),
            'emergency_sos_requests': db.query(BloodRequest).filter(BloodRequest.is_sos.is_(True)).count(),
            'completed_requests': db.query(BloodRequest).filter(BloodRequest.status == 'Completed').count(),
            'suspicious_alerts_pending': db.query(FraudAlert).filter(FraudAlert.review_status == 'pending_review').count(),
            'total_blood_units_available': sum(i.units_available for i in db.query(BloodInventory).all()),
        },
        'pending_hospitals': [
            {
                'id': h.id,
                'type': 'hospital',
                'name': h.name,
                'license_number': h.license_number,
                'district': h.district,
                'verification_status': h.verification_status,
            }
            for h in db.query(Hospital).filter(Hospital.verification_status == 'pending').all()
        ],
        'pending_blood_banks': [
            {
                'id': b.id,
                'type': 'blood_bank',
                'name': b.name,
                'license_number': b.license_number,
                'district': b.district,
                'verification_status': b.verification_status,
            }
            for b in db.query(BloodBank).filter(BloodBank.verification_status == 'pending').all()
        ],
    }


@router.patch('/admin/facilities/{facility_type}/{facility_id}/verify')
def verify_facility(
    facility_type: str,
    facility_id: str,
    payload: FacilityVerifyRequest,
    user: AuthUser = Depends(require_roles('admin')),
    db: Session = Depends(get_db),
):
    model = Hospital if facility_type == 'hospital' else (BloodBank if facility_type == 'blood_bank' else None)
    if not model:
        raise HTTPException(status_code=400, detail='Facility type must be hospital or blood_bank')

    facility = db.query(model).filter(model.id == facility_id).first()
    if not facility:
        raise HTTPException(status_code=404, detail='Facility not found')

    facility.verification_status = payload.verification_status
    write_audit_log(
        db,
        user.profile_id,
        'facility_verified',
        facility_type,
        facility_id,
        {'verification_status': payload.verification_status},
    )
    db.commit()
    return {'id': facility.id, 'verification_status': facility.verification_status}


@router.get('/admin/audit-logs')
def list_audit_logs(
    user: AuthUser = Depends(require_roles('admin')),
    db: Session = Depends(get_db),
):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(50).all()
    return {
        'audit_logs': [
            {
                'id': log.id,
                'actor_profile_id': log.actor_profile_id,
                'action': log.action,
                'entity_type': log.entity_type,
                'entity_id': log.entity_id,
                'metadata': log.metadata_json,
                'created_at': log.created_at.isoformat(),
            }
            for log in logs
        ]
    }
