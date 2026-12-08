from datetime import date, datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import AuthUser, get_current_user, new_uuid, require_roles
from app.ml.compatibility_rules import is_cooldown_satisfied
from app.models.entities import (
    BloodBank,
    BloodRequest,
    ColdChainLog,
    DonationCertificate,
    DonationHistory,
    DonorProfile,
    FamilyCircle,
    FamilyDocumentPermission,
    FamilyMember,
    ImpactBadge,
    Profile,
    TransportDispatch,
    TransportPartner,
    UploadedDocument,
    VolunteerProfile,
    VolunteerTask,
)
from app.schemas.domain import (
    ColdChainLogCreate,
    FamilyCircleCreate,
    FamilyConsentUpdate,
    FamilyDocShareRequest,
    FamilyInviteRequest,
    TransportDispatchCreate,
    TransportPartnerCreate,
    TransportQrConfirmRequest,
    TransportStatusUpdate,
    VolunteerProfileUpdate,
    VolunteerTaskCompleteRequest,
    VolunteerTaskCreate,
)
from app.services.audit_service import write_audit_log
from app.services.notification_service import create_notification
from app.services.qr_service import generate_qr_png_data_url

router = APIRouter(tags=['Transport, Family Control Room, Volunteers & Impact'])


# ============================================================
# 1. Blood Transportation Coordination
# ============================================================

@router.get('/transport/partners')
def list_transport_partners(
    user: AuthUser = Depends(require_roles('admin', 'hospital', 'blood_bank', 'transport')),
    db: Session = Depends(get_db),
):
    partners = db.query(TransportPartner).order_by(TransportPartner.created_at.desc()).all()
    return {
        'partners': [
            {
                'id': p.id,
                'profile_id': p.profile_id,
                'organization_name': p.organization_name,
                'vehicle_number': p.vehicle_number,
                'license_number': p.license_number,
                'cold_chain_capable': p.cold_chain_capable,
                'verification_status': p.verification_status,
                'district': p.district,
                'phone': p.phone,
            }
            for p in partners
        ]
    }


@router.post('/transport/partners')
def register_transport_partner(
    payload: TransportPartnerCreate,
    user: AuthUser = Depends(require_roles('transport', 'admin')),
    db: Session = Depends(get_db),
):
    if db.query(TransportPartner).filter(TransportPartner.license_number == payload.license_number).first():
        raise HTTPException(status_code=409, detail='Transport license number already registered')
    existing = db.query(TransportPartner).filter(TransportPartner.profile_id == user.profile_id).first()
    if existing:
        existing.organization_name = payload.organization_name
        existing.vehicle_number = payload.vehicle_number
        existing.cold_chain_capable = payload.cold_chain_capable
        existing.district = payload.district
        existing.phone = payload.phone
        db.commit()
        return {'id': existing.id, 'verification_status': existing.verification_status}

    partner = TransportPartner(
        profile_id=user.profile_id,
        organization_name=payload.organization_name,
        vehicle_number=payload.vehicle_number,
        license_number=payload.license_number,
        cold_chain_capable=payload.cold_chain_capable,
        verification_status='pending',
        district=payload.district,
        phone=payload.phone,
    )
    db.add(partner)
    write_audit_log(db, user.profile_id, 'transport_partner_registered', 'transport_partner', partner.id)
    db.commit()
    return {'id': partner.id, 'verification_status': partner.verification_status}


@router.get('/transport/dispatches')
def list_transport_dispatches(
    user: AuthUser = Depends(require_roles('admin', 'hospital', 'blood_bank', 'transport')),
    db: Session = Depends(get_db),
):
    q = db.query(TransportDispatch)
    if 'transport' in user.roles and not any(r in user.roles for r in ('admin', 'hospital', 'blood_bank')):
        partner = db.query(TransportPartner).filter(TransportPartner.profile_id == user.profile_id).first()
        if not partner:
            return {'dispatches': []}
        q = q.filter(TransportDispatch.partner_id == partner.id)

    rows = q.order_by(TransportDispatch.created_at.desc()).limit(50).all()
    items = []
    for d in rows:
        req = db.query(BloodRequest).filter(BloodRequest.id == d.request_id).first()
        bank = db.query(BloodBank).filter(BloodBank.id == d.blood_bank_id).first()
        partner = db.query(TransportPartner).filter(TransportPartner.id == d.partner_id).first() if d.partner_id else None
        logs = db.query(ColdChainLog).filter(ColdChainLog.dispatch_id == d.id).order_by(ColdChainLog.recorded_at.desc()).limit(5).all()
        items.append(
            {
                'id': d.id,
                'request_id': d.request_id,
                'patient_name': req.patient_name if req else 'Unknown',
                'blood_group': req.blood_group if req else '-',
                'hospital_name': req.hospital_name if req else '-',
                'blood_bank_name': bank.name if bank else d.blood_bank_id,
                'partner_name': partner.organization_name if partner else 'Unassigned',
                'vehicle_number': partner.vehicle_number if partner else '-',
                'status': d.status,
                'qr_delivery_code': d.qr_delivery_code,
                'qr_data_url': generate_qr_png_data_url(d.qr_delivery_code),
                'temperature_c': d.temperature_c,
                'pickup_time': d.pickup_time.isoformat() if d.pickup_time else None,
                'delivery_time': d.delivery_time.isoformat() if d.delivery_time else None,
                'created_at': d.created_at.isoformat(),
                'cold_chain_logs': [
                    {'temperature_c': l.temperature_c, 'status': l.status, 'recorded_at': l.recorded_at.isoformat()}
                    for l in logs
                ],
            }
        )
    return {'dispatches': items}


@router.post('/transport/dispatches')
def create_transport_dispatch(
    payload: TransportDispatchCreate,
    user: AuthUser = Depends(require_roles('admin', 'hospital', 'blood_bank')),
    db: Session = Depends(get_db),
):
    req = db.query(BloodRequest).filter(BloodRequest.id == payload.request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail='Blood request not found')
    bank = db.query(BloodBank).filter(BloodBank.id == payload.blood_bank_id).first()
    if not bank:
        raise HTTPException(status_code=404, detail='Blood bank not found')
    partner = db.query(TransportPartner).filter(TransportPartner.id == payload.partner_id).first()
    if not partner:
        raise HTTPException(status_code=404, detail='Transport partner not found')

    qr_code = f'LLAI-TRN-{new_uuid()[:8].upper()}'
    dispatch = TransportDispatch(
        request_id=payload.request_id,
        blood_bank_id=payload.blood_bank_id,
        partner_id=payload.partner_id,
        assigned_by=user.profile_id,
        status='assigned',
        qr_delivery_code=qr_code,
        temperature_c=4.0,
        notes=payload.notes,
    )
    db.add(dispatch)
    write_audit_log(db, user.profile_id, 'transport_assigned', 'transport_dispatch', dispatch.id)
    create_notification(
        db,
        partner.profile_id,
        'transport_dispatch',
        f'New Blood Dispatch Assigned ({req.blood_group})',
        f'Pick up from {bank.name} and deliver to {req.hospital_name}.',
    )
    db.commit()
    return {'id': dispatch.id, 'qr_delivery_code': qr_code, 'status': dispatch.status}


@router.patch('/transport/dispatches/{dispatch_id}/status')
def update_transport_status(
    dispatch_id: str,
    payload: TransportStatusUpdate,
    user: AuthUser = Depends(require_roles('admin', 'hospital', 'blood_bank', 'transport')),
    db: Session = Depends(get_db),
):
    d = db.query(TransportDispatch).filter(TransportDispatch.id == dispatch_id).first()
    if not d:
        raise HTTPException(status_code=404, detail='Transport dispatch not found')
    d.status = payload.status
    if payload.status == 'picked_up' and not d.pickup_time:
        d.pickup_time = datetime.utcnow()
    if payload.status == 'delivered':
        d.delivery_time = datetime.utcnow()
    if payload.temperature_c is not None:
        d.temperature_c = payload.temperature_c
    if payload.notes:
        d.notes = payload.notes
    write_audit_log(db, user.profile_id, 'transport_status_updated', 'transport_dispatch', d.id, {'status': payload.status})
    db.commit()
    return {'id': d.id, 'status': d.status}


@router.post('/transport/dispatches/{dispatch_id}/confirm-qr')
def confirm_transport_qr_delivery(
    dispatch_id: str,
    payload: TransportQrConfirmRequest,
    user: AuthUser = Depends(require_roles('admin', 'hospital', 'blood_bank', 'transport')),
    db: Session = Depends(get_db),
):
    d = db.query(TransportDispatch).filter(TransportDispatch.id == dispatch_id).first()
    if not d:
        raise HTTPException(status_code=404, detail='Transport dispatch not found')
    if d.qr_delivery_code != payload.qr_delivery_code.strip():
        raise HTTPException(status_code=400, detail='Invalid QR delivery confirmation code')
    d.status = 'delivered'
    d.delivery_time = datetime.utcnow()
    write_audit_log(db, user.profile_id, 'transport_qr_confirmed', 'transport_dispatch', d.id)
    db.commit()
    return {'id': d.id, 'status': d.status, 'delivery_time': d.delivery_time.isoformat()}


@router.post('/transport/dispatches/{dispatch_id}/temperature')
def record_cold_chain_temperature(
    dispatch_id: str,
    payload: ColdChainLogCreate,
    user: AuthUser = Depends(require_roles('admin', 'blood_bank', 'transport')),
    db: Session = Depends(get_db),
):
    d = db.query(TransportDispatch).filter(TransportDispatch.id == dispatch_id).first()
    if not d:
        raise HTTPException(status_code=404, detail='Transport dispatch not found')
    temp_status = 'normal' if 2.0 <= payload.temperature_c <= 6.0 else ('warning' if 1.0 <= payload.temperature_c <= 8.0 else 'breach')
    log = ColdChainLog(
        dispatch_id=dispatch_id,
        recorded_by=user.profile_id,
        temperature_c=payload.temperature_c,
        status=temp_status,
        notes=payload.notes,
    )
    d.temperature_c = payload.temperature_c
    db.add(log)
    db.commit()
    return {'id': log.id, 'temperature_c': log.temperature_c, 'status': log.status}


# ============================================================
# 2. Family Emergency Control Room (Explicit Consent & Access)
# ============================================================

@router.get('/family/circles')
def list_family_circles(
    user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    circles = db.query(FamilyCircle).order_by(FamilyCircle.created_at.desc()).all()
    visible = []
    for c in circles:
        members = db.query(FamilyMember).filter(FamilyMember.circle_id == c.id).all()
        is_owner = c.patient_profile_id == user.profile_id or c.coordinator_profile_id == user.profile_id
        is_invited = any(m.member_profile_id == user.profile_id or m.invited_email == user.email for m in members)
        if not is_owner and not is_invited and 'admin' not in user.roles:
            continue

        req = db.query(BloodRequest).filter(BloodRequest.id == c.request_id).first() if c.request_id else None
        perms = db.query(FamilyDocumentPermission).filter(FamilyDocumentPermission.circle_id == c.id, FamilyDocumentPermission.is_active.is_(True)).all()
        shared_docs = []
        for p in perms:
            member = next((m for m in members if m.id == p.member_id), None)
            if is_owner or (member and (member.member_profile_id == user.profile_id or member.invited_email == user.email) and member.consent_status == 'accepted'):
                doc = db.query(UploadedDocument).filter(UploadedDocument.id == p.document_id).first()
                if doc:
                    shared_docs.append({'permission_id': p.id, 'document_id': doc.id, 'mime_type': doc.mime_type, 'verified': doc.verified})

        visible.append(
            {
                'id': c.id,
                'name': c.name,
                'patient_profile_id': c.patient_profile_id,
                'coordinator_profile_id': c.coordinator_profile_id,
                'request': {
                    'id': req.id,
                    'patient_name': req.patient_name,
                    'blood_group': req.blood_group,
                    'status': req.status,
                    'hospital_name': req.hospital_name,
                    'urgency': req.urgency,
                } if req else None,
                'members': [
                    {
                        'id': m.id,
                        'member_name': m.member_name,
                        'invited_email': m.invited_email,
                        'relationship': m.relationship,
                        'is_coordinator': m.is_coordinator,
                        'consent_status': m.consent_status,
                        'can_view_documents': m.can_view_documents,
                    }
                    for m in members
                ],
                'shared_documents': shared_docs,
                'created_at': c.created_at.isoformat(),
            }
        )
    return {'circles': visible}


@router.post('/family/circles')
def create_family_circle(
    payload: FamilyCircleCreate,
    user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    circle = FamilyCircle(
        patient_profile_id=user.profile_id,
        request_id=payload.request_id,
        name=payload.name,
        coordinator_profile_id=user.profile_id,
    )
    db.add(circle)
    write_audit_log(db, user.profile_id, 'family_circle_created', 'family_circle', circle.id)
    db.commit()
    return {'id': circle.id, 'name': circle.name}


@router.post('/family/circles/{circle_id}/invite')
def invite_family_member(
    circle_id: str,
    payload: FamilyInviteRequest,
    user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    circle = db.query(FamilyCircle).filter(FamilyCircle.id == circle_id).first()
    if not circle:
        raise HTTPException(status_code=404, detail='Family circle not found')
    if circle.patient_profile_id != user.profile_id and circle.coordinator_profile_id != user.profile_id and 'admin' not in user.roles:
        raise HTTPException(status_code=403, detail='Only patient or assigned family coordinator can invite members')

    target_prof = db.query(Profile).filter(Profile.email == payload.invited_email).first()
    member = FamilyMember(
        circle_id=circle_id,
        member_profile_id=target_prof.id if target_prof else None,
        invited_email=payload.invited_email,
        member_name=payload.member_name,
        relationship=payload.relationship,
        is_coordinator=payload.is_coordinator,
        consent_status='invited',
        can_view_documents=payload.can_view_documents,
    )
    db.add(member)
    if payload.is_coordinator and target_prof:
        circle.coordinator_profile_id = target_prof.id
    if target_prof:
        create_notification(
            db,
            target_prof.id,
            'family_invite',
            f'Invited to Family Control Room: {circle.name}',
            'Accept consent in Family Control Room to coordinate emergency updates.',
        )
    db.commit()
    return {'member_id': member.id, 'consent_status': member.consent_status}


@router.patch('/family/members/{member_id}/consent')
def update_family_member_consent(
    member_id: str,
    payload: FamilyConsentUpdate,
    user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    member = db.query(FamilyMember).filter(FamilyMember.id == member_id).first()
    if not member:
        raise HTTPException(status_code=404, detail='Family member invitation not found')
    circle = db.query(FamilyCircle).filter(FamilyCircle.id == member.circle_id).first()
    is_recipient = member.member_profile_id == user.profile_id or member.invited_email == user.email
    is_owner = circle and circle.patient_profile_id == user.profile_id
    if not is_recipient and not is_owner and 'admin' not in user.roles:
        raise HTTPException(status_code=403, detail='Not authorized to update consent')

    member.consent_status = payload.consent_status
    if is_recipient and not member.member_profile_id:
        member.member_profile_id = user.profile_id
    if payload.consent_status == 'revoked':
        member.can_view_documents = False
        db.query(FamilyDocumentPermission).filter(FamilyDocumentPermission.member_id == member.id).update({'is_active': False})
    db.commit()
    return {'member_id': member.id, 'consent_status': member.consent_status}


@router.post('/family/circles/{circle_id}/share-document')
def share_family_document(
    circle_id: str,
    payload: FamilyDocShareRequest,
    user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    circle = db.query(FamilyCircle).filter(FamilyCircle.id == circle_id).first()
    if not circle:
        raise HTTPException(status_code=404, detail='Family circle not found')
    if circle.patient_profile_id != user.profile_id and 'admin' not in user.roles:
        raise HTTPException(status_code=403, detail='Only the patient owner can grant document permissions')

    member = db.query(FamilyMember).filter(FamilyMember.id == payload.member_id, FamilyMember.circle_id == circle_id).first()
    if not member or member.consent_status != 'accepted':
        raise HTTPException(status_code=400, detail='Member must accept invitation consent before document sharing')

    perm = FamilyDocumentPermission(
        circle_id=circle_id,
        document_id=payload.document_id,
        member_id=payload.member_id,
        granted_by=user.profile_id,
        is_active=payload.is_active,
    )
    member.can_view_documents = payload.is_active
    db.add(perm)
    write_audit_log(db, user.profile_id, 'family_document_permission_set', 'family_circle', circle_id, {'active': payload.is_active})
    db.commit()
    return {'permission_id': perm.id, 'is_active': perm.is_active}


# ============================================================
# 3. Volunteer Network
# ============================================================

@router.get('/volunteers/me')
def get_my_volunteer_profile(
    user: AuthUser = Depends(require_roles('volunteer', 'admin')),
    db: Session = Depends(get_db),
):
    vol = db.query(VolunteerProfile).filter(VolunteerProfile.profile_id == user.profile_id).first()
    if not vol:
        vol = VolunteerProfile(profile_id=user.profile_id, skills=['Emergency Support'], district='Pune')
        db.add(vol)
        db.commit()
        db.refresh(vol)
    return {
        'id': vol.id,
        'profile_id': vol.profile_id,
        'skills': vol.skills,
        'district': vol.district,
        'availability_status': vol.availability_status,
        'verified_hours': vol.verified_hours,
        'tasks_completed': vol.tasks_completed,
    }


@router.put('/volunteers/me')
def update_my_volunteer_profile(
    payload: VolunteerProfileUpdate,
    user: AuthUser = Depends(require_roles('volunteer', 'admin')),
    db: Session = Depends(get_db),
):
    vol = db.query(VolunteerProfile).filter(VolunteerProfile.profile_id == user.profile_id).first()
    if not vol:
        vol = VolunteerProfile(profile_id=user.profile_id)
        db.add(vol)
    vol.skills = payload.skills
    vol.district = payload.district
    vol.availability_status = payload.availability_status
    db.commit()
    return {'id': vol.id, 'availability_status': vol.availability_status}


@router.get('/volunteers/tasks')
def list_volunteer_tasks(
    user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tasks = db.query(VolunteerTask).order_by(VolunteerTask.created_at.desc()).limit(50).all()
    return {
        'tasks': [
            {
                'id': t.id,
                'title': t.title,
                'description': t.description,
                'task_type': t.task_type,
                'district': t.district,
                'camp_id': t.camp_id,
                'request_id': t.request_id,
                'assigned_volunteer_id': t.assigned_volunteer_id,
                'status': t.status,
                'verified_hours': t.verified_hours,
                'created_at': t.created_at.isoformat(),
                'completed_at': t.completed_at.isoformat() if t.completed_at else None,
            }
            for t in tasks
        ]
    }


@router.post('/volunteers/tasks')
def create_volunteer_task(
    payload: VolunteerTaskCreate,
    user: AuthUser = Depends(require_roles('organizer', 'hospital', 'admin')),
    db: Session = Depends(get_db),
):
    task = VolunteerTask(
        title=payload.title,
        description=payload.description,
        task_type=payload.task_type,
        district=payload.district,
        camp_id=payload.camp_id,
        request_id=payload.request_id,
        assigned_volunteer_id=payload.assigned_volunteer_id,
        created_by=user.profile_id,
        status='assigned' if payload.assigned_volunteer_id else 'open',
    )
    db.add(task)
    write_audit_log(db, user.profile_id, 'volunteer_task_created', 'volunteer_task', task.id)
    db.commit()
    return {'id': task.id, 'status': task.status}


@router.post('/volunteers/tasks/{task_id}/claim')
def claim_volunteer_task(
    task_id: str,
    user: AuthUser = Depends(require_roles('volunteer', 'admin')),
    db: Session = Depends(get_db),
):
    task = db.query(VolunteerTask).filter(VolunteerTask.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail='Volunteer task not found')
    if task.status != 'open':
        raise HTTPException(status_code=409, detail='Task is no longer open')
    vol = db.query(VolunteerProfile).filter(VolunteerProfile.profile_id == user.profile_id).first()
    if not vol:
        vol = VolunteerProfile(profile_id=user.profile_id, skills=['Emergency Support'], district='Pune')
        db.add(vol)
        db.flush()
    task.assigned_volunteer_id = vol.id
    task.status = 'assigned'
    db.commit()
    return {'id': task.id, 'status': task.status}


@router.post('/volunteers/tasks/{task_id}/complete')
def complete_volunteer_task(
    task_id: str,
    payload: VolunteerTaskCompleteRequest,
    user: AuthUser = Depends(require_roles('organizer', 'hospital', 'admin')),
    db: Session = Depends(get_db),
):
    task = db.query(VolunteerTask).filter(VolunteerTask.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail='Volunteer task not found')
    if task.status == 'completed':
        raise HTTPException(status_code=409, detail='Task already verified and completed')
    task.status = 'completed'
    task.verified_hours = payload.verified_hours
    task.verified_by = user.profile_id
    task.completed_at = datetime.utcnow()
    if task.assigned_volunteer_id:
        vol = db.query(VolunteerProfile).filter(VolunteerProfile.id == task.assigned_volunteer_id).first()
        if vol:
            vol.verified_hours += payload.verified_hours
            vol.tasks_completed += 1
            db.add(
                DonationCertificate(
                    profile_id=vol.profile_id,
                    certificate_code=f'LLAI-VOL-{new_uuid()[:8].upper()}',
                    category='volunteer',
                    reference_id=task.id,
                    title=f'Verified Volunteer Contribution ({task.title})',
                )
            )
    write_audit_log(db, user.profile_id, 'volunteer_task_completed', 'volunteer_task', task.id)
    db.commit()
    return {'id': task.id, 'status': task.status, 'verified_hours': task.verified_hours}


# ============================================================
# 4. Life Impact & Recognition System
# ============================================================

@router.get('/impact/me')
def get_my_life_impact(
    user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    donor = db.query(DonorProfile).filter(DonorProfile.profile_id == user.profile_id).first()
    vol = db.query(VolunteerProfile).filter(VolunteerProfile.profile_id == user.profile_id).first()
    badges = db.query(ImpactBadge).filter(ImpactBadge.profile_id == user.profile_id).all()
    certs = db.query(DonationCertificate).filter(DonationCertificate.profile_id == user.profile_id).order_by(DonationCertificate.issued_at.desc()).all()

    cooldown_ok = True
    next_eligible_date = None
    if donor and donor.last_donation_date:
        cooldown_ok = is_cooldown_satisfied(donor.last_donation_date, 'WHOLE_BLOOD')
        next_eligible_date = (donor.last_donation_date + timedelta(days=90)).isoformat()

    return {
        'total_donations': donor.total_donations if donor else 0,
        'estimated_lives_impacted': (donor.total_donations if donor else 0) * 3,
        'volunteer_hours': vol.verified_hours if vol else 0.0,
        'volunteer_tasks_completed': vol.tasks_completed if vol else 0,
        'cooldown_satisfied': cooldown_ok,
        'next_eligible_date': next_eligible_date,
        'medical_safeguard_notice': 'LifeLink AI enforces mandatory 90-day Whole Blood cooldown intervals and never incentivizes medically inappropriate or frequent donations.',
        'badges': [
            {'id': b.id, 'badge_code': b.badge_code, 'title': b.title, 'description': b.description, 'awarded_at': b.awarded_at.isoformat()}
            for b in badges
        ],
        'certificates': [
            {'id': c.id, 'certificate_code': c.certificate_code, 'category': c.category, 'title': c.title, 'issued_at': c.issued_at.isoformat()}
            for c in certs
        ],
    }


@router.get('/impact/community')
def get_community_impact_report(db: Session = Depends(get_db)):
    donors = db.query(DonorProfile).all()
    vols = db.query(VolunteerProfile).all()
    total_donations = sum(d.total_donations for d in donors)
    total_vol_hours = sum(v.verified_hours for v in vols)
    return {
        'total_verified_donations': total_donations,
        'estimated_lives_impacted': total_donations * 3,
        'total_volunteer_hours': round(total_vol_hours, 1),
        'active_donors': sum(1 for d in donors if d.is_available),
        'certificates_issued': db.query(DonationCertificate).count(),
        'medical_safeguard_notice': 'All donation milestones respect clinical eligibility and minimum recovery intervals.',
    }
