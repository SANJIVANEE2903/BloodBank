import os
import re
from datetime import datetime, timedelta
from pathlib import Path
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import AuthUser, get_current_user, require_roles, validate_uploaded_document
from app.ml.fraud_detector import fraud_detector
from app.ml.matching_engine import DonorCandidate, rank_donors_for_request
from app.models.entities import (
    BloodComponent,
    BloodRequest,
    DocumentOcrRecord,
    DonorMatch,
    DonorProfile,
    FraudAlert,
    Profile,
    UploadedDocument,
)
from app.schemas.domain import BloodRequestCreate, MatchRespondRequest, RequestStatusUpdate
from app.services.audit_service import write_audit_log
from app.services.notification_service import create_notification

router = APIRouter(tags=['Requests & Matching'])


@router.post('/requests')
def create_blood_request(
    payload: BloodRequestCreate,
    user: AuthUser = Depends(require_roles('patient', 'hospital', 'admin')),
    db: Session = Depends(get_db),
):
    comp = db.query(BloodComponent).filter(BloodComponent.code == payload.component_code).first()
    if not comp:
        raise HTTPException(status_code=400, detail='Invalid blood component code')

    req = BloodRequest(
        requester_profile_id=user.profile_id,
        hospital_id=payload.hospital_id,
        component_id=comp.id,
        patient_name=payload.patient_name,
        blood_group=payload.blood_group,
        units_needed=payload.units_needed,
        urgency=payload.urgency,
        status='Verified' if 'hospital' in user.roles or 'admin' in user.roles else 'Pending Verification',
        required_by=payload.required_by or (datetime.utcnow() + timedelta(hours=4)),
        hospital_name=payload.hospital_name,
        district=payload.district,
        latitude=payload.latitude,
        longitude=payload.longitude,
        is_sos=payload.is_sos,
        notes=payload.notes,
    )
    db.add(req)
    db.flush()

    # Run fraud & anomaly scoring (never auto-rejects emergencies; creates review alert)
    cutoff_24h = datetime.utcnow() - timedelta(hours=24)
    cutoff_1h = datetime.utcnow() - timedelta(hours=1)
    req_24h = db.query(BloodRequest).filter(
        BloodRequest.requester_profile_id == user.profile_id,
        BloodRequest.created_at >= cutoff_24h,
    ).count()
    req_1h = db.query(BloodRequest).filter(
        BloodRequest.requester_profile_id == user.profile_id,
        BloodRequest.created_at >= cutoff_1h,
    ).count()
    dup_patient = db.query(BloodRequest).filter(
        BloodRequest.patient_name == payload.patient_name,
        BloodRequest.hospital_name == payload.hospital_name,
        BloodRequest.created_at >= cutoff_24h,
        BloodRequest.id != req.id,
    ).count()

    fraud_result = fraud_detector.score_request(
        requests_last_24h=req_24h,
        units_needed=payload.units_needed,
        duplicate_patient_count=dup_patient,
        duplicate_doc_hash_count=0,
        hour_burst_count=req_1h,
    )
    if fraud_result['flagged']:
        db.add(
            FraudAlert(
                request_id=req.id,
                risk_score=fraud_result['risk_score'],
                reason_codes=fraud_result['reason_codes'],
                review_status='pending_review',
            )
        )

    write_audit_log(
        db,
        user.profile_id,
        'blood_request_created',
        'blood_request',
        req.id,
        {'is_sos': req.is_sos, 'blood_group': req.blood_group, 'fraud_flagged': fraud_result['flagged']},
    )
    db.commit()
    db.refresh(req)

    return {
        'id': req.id,
        'status': req.status,
        'blood_group': req.blood_group,
        'component_code': comp.code,
        'units_needed': req.units_needed,
        'urgency': req.urgency,
        'is_sos': req.is_sos,
        'fraud_assessment': fraud_result,
    }


@router.get('/requests')
def list_requests(
    status: str | None = Query(default=None),
    blood_group: str | None = Query(default=None),
    district: str | None = Query(default=None),
    is_sos: bool | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(BloodRequest)
    if not any(r in user.roles for r in ('admin', 'hospital', 'blood_bank')):
        query = query.filter(BloodRequest.requester_profile_id == user.profile_id)
    if status:
        query = query.filter(BloodRequest.status == status)
    if blood_group:
        query = query.filter(BloodRequest.blood_group == blood_group)
    if district:
        query = query.filter(BloodRequest.district == district)
    if is_sos is not None:
        query = query.filter(BloodRequest.is_sos.is_(is_sos))
    total = query.count()
    reqs = query.order_by(BloodRequest.created_at.desc()).offset(offset).limit(limit).all()
    comp_map = {c.id: c.code for c in db.query(BloodComponent).all()}

    results = []
    for r in reqs:
        matches = db.query(DonorMatch).filter(DonorMatch.request_id == r.id).order_by(DonorMatch.match_score.desc()).all()
        match_payload = []
        for m in matches:
            donor = db.query(DonorProfile).filter(DonorProfile.id == m.donor_id).first()
            profile = db.query(Profile).filter(Profile.id == donor.profile_id).first() if donor else None
            # Privacy policy: Never expose private donor contact information before consent
            consented = m.consent_status == 'accepted'
            match_payload.append(
                {
                    'match_id': m.id,
                    'donor_id': m.donor_id,
                    'donor_label': profile.full_name if (consented and profile) else f'Verified Donor #{m.donor_id[-4:]}',
                    'contact_phone': profile.phone if (consented and profile) else None,
                    'blood_group': donor.blood_group if donor else r.blood_group,
                    'match_score': m.match_score,
                    'distance_km': m.distance_km,
                    'consent_status': m.consent_status,
                    'explanation': m.explanation,
                }
            )
        results.append(
            {
                'id': r.id,
                'patient_name': r.patient_name,
                'blood_group': r.blood_group,
                'component_code': comp_map.get(r.component_id, 'PRBC'),
                'units_needed': r.units_needed,
                'urgency': r.urgency,
                'status': r.status,
                'hospital_name': r.hospital_name,
                'district': r.district,
                'latitude': r.latitude,
                'longitude': r.longitude,
                'is_sos': r.is_sos,
                'required_by': r.required_by.isoformat(),
                'created_at': r.created_at.isoformat(),
                'matches': match_payload,
            }
        )
    return {'total': total, 'limit': limit, 'offset': offset, 'requests': results}


@router.patch('/requests/{request_id}/status')
def update_request_status(
    request_id: str,
    payload: RequestStatusUpdate,
    user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = db.query(BloodRequest).filter(BloodRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail='Blood request not found')
    if payload.status == 'Cancelled':
        if req.requester_profile_id != user.profile_id and not any(r in user.roles for r in ('admin', 'hospital')):
            raise HTTPException(status_code=403, detail='Not authorized to cancel this request')
    elif not any(r in user.roles for r in ('admin', 'hospital', 'blood_bank')):
        raise HTTPException(status_code=403, detail='Only medical staff or admin can advance request status')

    req.status = payload.status
    write_audit_log(db, user.profile_id, 'request_status_updated', 'blood_request', req.id, {'status': payload.status})
    create_notification(
        db,
        req.requester_profile_id,
        'request_update',
        f'Request {req.blood_group} Status: {payload.status}',
        f'Your request for {req.hospital_name} is now {payload.status}.',
    )
    db.commit()
    return {'id': req.id, 'status': req.status}


@router.post('/requests/{request_id}/documents')
async def upload_request_document(
    request_id: str,
    file: UploadFile = File(...),
    user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = db.query(BloodRequest).filter(BloodRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail='Blood request not found')
    if req.requester_profile_id != user.profile_id and not any(r in user.roles for r in ('admin', 'hospital', 'blood_bank')):
        raise HTTPException(status_code=403, detail='Not authorized to upload documents for this request')

    content = await file.read()
    file_hash = validate_uploaded_document(file.content_type or '', len(content), content)
    dup_docs = db.query(UploadedDocument).filter(UploadedDocument.file_hash == file_hash).count()

    safe_name = re.sub(r'[^a-zA-Z0-9._-]', '_', os.path.basename(file.filename or 'document.bin'))[:120]
    upload_dir = Path('uploads') / 'medical-documents' / request_id
    upload_dir.mkdir(parents=True, exist_ok=True)
    disk_path = upload_dir / f'{file_hash[:12]}_{safe_name}'
    disk_path.write_bytes(content)

    doc = UploadedDocument(
        uploader_profile_id=user.profile_id,
        request_id=request_id,
        storage_path=str(disk_path),
        file_hash=file_hash,
        mime_type=file.content_type or 'application/octet-stream',
        verified=False,
    )
    db.add(doc)
    db.flush()

    raw_text = ''
    if (file.content_type or '').startswith('text/') or safe_name.lower().endswith('.txt'):
        raw_text = content.decode('utf-8', errors='ignore')[:4000]
    extracted_fields = {
        'filename': safe_name,
        'request_id': request_id,
        'patient_name': req.patient_name,
        'blood_group': req.blood_group,
        'hospital_name': req.hospital_name,
        'duplicate_hash': dup_docs > 0,
    }
    db.add(
        DocumentOcrRecord(
            document_id=doc.id,
            extracted_text=raw_text or f'Uploaded medical document: {safe_name} ({len(content)} bytes)',
            extracted_fields=extracted_fields,
            ocr_confidence=0.82 if raw_text else 0.55,
            ocr_engine='metadata_and_text_extractor',
            review_status='pending_review',
        )
    )

    if dup_docs > 0:
        db.add(
            FraudAlert(
                request_id=request_id,
                risk_score=75.0,
                reason_codes=[f'Duplicate supporting document SHA-256 detected ({dup_docs} prior uploads)'],
                review_status='pending_review',
            )
        )

    write_audit_log(db, user.profile_id, 'document_uploaded', 'uploaded_document', doc.id, {'duplicate_hash': dup_docs > 0})
    db.commit()
    return {'document_id': doc.id, 'file_hash': file_hash, 'duplicate_detected': dup_docs > 0, 'review_status': 'pending_review'}


@router.post('/matching/{request_id}/run')
def run_smart_matching(
    request_id: str,
    user: AuthUser = Depends(require_roles('hospital', 'blood_bank', 'admin')),
    db: Session = Depends(get_db),
):
    req = db.query(BloodRequest).filter(BloodRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail='Blood request not found')
    comp = db.query(BloodComponent).filter(BloodComponent.id == req.component_id).first()
    comp_code = comp.code if comp else 'PRBC'

    donors = db.query(DonorProfile).all()
    candidates = []
    for d in donors:
        prof = db.query(Profile).filter(Profile.id == d.profile_id).first()
        candidates.append(
            DonorCandidate(
                donor_id=d.id,
                profile_id=d.profile_id,
                display_alias=f'Donor #{d.id[-4:]}',
                blood_group=d.blood_group,
                is_available=d.is_available,
                medical_eligibility_confirmed=d.medical_eligibility_confirmed,
                last_donation_date=d.last_donation_date,
                response_rate=d.response_rate,
                preferred_channel=d.preferred_channel,
                latitude=d.latitude,
                longitude=d.longitude,
                district=prof.district if prof else 'Pune',
            )
        )

    ranked = rank_donors_for_request(candidates, req.blood_group, comp_code, req.latitude, req.longitude)
    req.status = 'Donors Notified' if ranked else 'Matching Donors'

    created_matches = []
    for item in ranked[:10]:
        existing = (
            db.query(DonorMatch)
            .filter(DonorMatch.request_id == req.id, DonorMatch.donor_id == item['donor_id'])
            .first()
        )
        if not existing:
            match = DonorMatch(
                request_id=req.id,
                donor_id=item['donor_id'],
                match_score=item['match_score'],
                distance_km=item['distance_km'],
                explanation=item['explanation'],
                consent_status='pending',
                notified_at=datetime.utcnow(),
            )
            db.add(match)
            donor_obj = db.query(DonorProfile).filter(DonorProfile.id == item['donor_id']).first()
            if donor_obj:
                create_notification(
                    db,
                    donor_obj.profile_id,
                    'emergency_alert',
                    f'Urgent {req.blood_group} {comp_code} Match ({item["distance_km"]} km)',
                    f'{req.hospital_name} needs {req.units_needed} unit(s). Open Donor Portal to accept or decline.',
                )
        created_matches.append(item)

    write_audit_log(db, user.profile_id, 'smart_matching_executed', 'blood_request', req.id, {'matches_found': len(created_matches)})
    db.commit()
    return {'request_id': req.id, 'status': req.status, 'matches': created_matches}


@router.get('/matching/my-invitations')
def list_my_match_invitations(
    user: AuthUser = Depends(require_roles('donor', 'admin')),
    db: Session = Depends(get_db),
):
    donor = db.query(DonorProfile).filter(DonorProfile.profile_id == user.profile_id).first()
    if not donor:
        return {'invitations': []}
    matches = db.query(DonorMatch).filter(DonorMatch.donor_id == donor.id).all()
    items = []
    for m in matches:
        req = db.query(BloodRequest).filter(BloodRequest.id == m.request_id).first()
        if not req:
            continue
        items.append(
            {
                'match_id': m.id,
                'request_id': req.id,
                'blood_group': req.blood_group,
                'units_needed': req.units_needed,
                'urgency': req.urgency,
                'hospital_name': req.hospital_name,
                'distance_km': m.distance_km,
                'match_score': m.match_score,
                'consent_status': m.consent_status,
                'explanation': m.explanation,
            }
        )
    return {'invitations': items}


@router.post('/matching/{match_id}/respond')
def respond_to_match(
    match_id: str,
    payload: MatchRespondRequest,
    user: AuthUser = Depends(require_roles('donor', 'admin')),
    db: Session = Depends(get_db),
):
    match = db.query(DonorMatch).filter(DonorMatch.id == match_id).first()
    if not match:
        raise HTTPException(status_code=404, detail='Match invitation not found')
    donor = db.query(DonorProfile).filter(DonorProfile.id == match.donor_id).first()
    if not donor or (donor.profile_id != user.profile_id and 'admin' not in user.roles):
        raise HTTPException(status_code=403, detail='Not authorized for this donor invitation')

    match.consent_status = payload.consent_status
    match.responded_at = datetime.utcnow()
    req = db.query(BloodRequest).filter(BloodRequest.id == match.request_id).first()
    if req and payload.consent_status == 'accepted':
        req.status = 'Donor Accepted'
        create_notification(
            db,
            req.requester_profile_id,
            'request_update',
            f'Donor Accepted for {req.blood_group} Request',
            f'A compatible donor accepted your request at {req.hospital_name}. Contact shared with consent.',
        )

    write_audit_log(db, user.profile_id, 'donor_match_responded', 'donor_match', match.id, {'consent': payload.consent_status})
    db.commit()
    return {'match_id': match.id, 'consent_status': match.consent_status}
