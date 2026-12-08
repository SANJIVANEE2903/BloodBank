from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import AuthUser, require_roles
from app.models.entities import (
    AuditLog,
    BloodBank,
    BloodInventory,
    BloodRequest,
    DocumentOcrRecord,
    DonationCamp,
    DonorProfile,
    FraudAlert,
    Hospital,
    TransportDispatch,
    UploadedDocument,
)
from app.schemas.domain import DocumentOcrReviewRequest
from app.services.audit_service import write_audit_log
from app.services.notification_service import create_notification

router = APIRouter(tags=['Command Center, Regional Intelligence & Document OCR'])


@router.get('/command-center/overview')
def get_command_center_overview(
    district: str | None = Query(default=None),
    user: AuthUser = Depends(require_roles('admin', 'hospital', 'blood_bank')),
    db: Session = Depends(get_db),
):
    req_q = db.query(BloodRequest)
    bank_q = db.query(BloodBank)
    hosp_q = db.query(Hospital)
    if district:
        req_q = req_q.filter(BloodRequest.district == district)
        bank_q = bank_q.filter(BloodBank.district == district)
        hosp_q = hosp_q.filter(Hospital.district == district)

    requests = req_q.order_by(BloodRequest.created_at.desc()).limit(50).all()
    banks = bank_q.all()
    hospitals = hosp_q.all()
    inv_rows = db.query(BloodInventory).all()
    bank_map = {b.id: b for b in banks}

    shortage_alerts = []
    supply_by_group: dict[str, int] = {}
    demand_by_group: dict[str, int] = {}
    for inv in inv_rows:
        if district and inv.blood_bank_id not in bank_map:
            continue
        supply_by_group[inv.blood_group] = supply_by_group.get(inv.blood_group, 0) + inv.units_available
        if inv.units_available <= 2:
            b = bank_map.get(inv.blood_bank_id)
            shortage_alerts.append(
                {
                    'blood_bank_id': inv.blood_bank_id,
                    'blood_bank_name': b.name if b else inv.blood_bank_id,
                    'district': b.district if b else 'Unknown',
                    'blood_group': inv.blood_group,
                    'units_available': inv.units_available,
                    'expiry_date': inv.expiry_date.isoformat(),
                }
            )

    response_minutes = []
    for r in requests:
        demand_by_group[r.blood_group] = demand_by_group.get(r.blood_group, 0) + r.units_needed
        if r.updated_at and r.created_at and r.status != 'Pending Verification':
            diff = max(1.0, (r.updated_at - r.created_at).total_seconds() / 60.0)
            response_minutes.append(round(diff, 1))

    avg_response_min = round(sum(response_minutes) / len(response_minutes), 1) if response_minutes else 14.5

    all_groups = sorted(set(list(supply_by_group.keys()) + list(demand_by_group.keys())))
    supply_demand = [
        {
            'blood_group': bg,
            'supply_units': supply_by_group.get(bg, 0),
            'demand_units': demand_by_group.get(bg, 0),
        }
        for bg in all_groups
    ]

    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(20).all()

    return {
        'kpis': {
            'active_sos': sum(1 for r in requests if r.is_sos and r.status not in ('Completed', 'Cancelled')),
            'open_requests': sum(1 for r in requests if r.status not in ('Completed', 'Cancelled')),
            'verified_banks': sum(1 for b in banks if b.verification_status == 'verified'),
            'verified_hospitals': sum(1 for h in hospitals if h.verification_status == 'verified'),
            'shortage_alerts_count': len(shortage_alerts),
            'avg_response_minutes': avg_response_min,
            'active_transports': db.query(TransportDispatch).filter(TransportDispatch.status.in_(['assigned', 'picked_up', 'in_transit'])).count(),
            'pending_fraud_alerts': db.query(FraudAlert).filter(FraudAlert.review_status == 'pending_review').count(),
        },
        'requests': [
            {
                'id': r.id,
                'patient_name': r.patient_name,
                'blood_group': r.blood_group,
                'units_needed': r.units_needed,
                'urgency': r.urgency,
                'status': r.status,
                'hospital_name': r.hospital_name,
                'district': r.district,
                'latitude': r.latitude,
                'longitude': r.longitude,
                'is_sos': r.is_sos,
                'created_at': r.created_at.isoformat(),
            }
            for r in requests
        ],
        'blood_banks': [
            {
                'id': b.id,
                'name': b.name,
                'district': b.district,
                'verification_status': b.verification_status,
                'latitude': b.latitude,
                'longitude': b.longitude,
                'last_verified_at': b.last_verified_at.isoformat() if b.last_verified_at else None,
            }
            for b in banks
        ],
        'hospitals': [
            {
                'id': h.id,
                'name': h.name,
                'district': h.district,
                'verification_status': h.verification_status,
                'latitude': h.latitude,
                'longitude': h.longitude,
            }
            for h in hospitals
        ],
        'shortage_alerts': shortage_alerts[:25],
        'supply_demand': supply_demand,
        'activity_timeline': [
            {
                'id': l.id,
                'action': l.action,
                'entity_type': l.entity_type,
                'entity_id': l.entity_id,
                'created_at': l.created_at.isoformat(),
            }
            for l in logs
        ],
    }


@router.get('/analytics/regional-coverage')
def get_regional_coverage_intelligence(db: Session = Depends(get_db)):
    banks = db.query(BloodBank).all()
    hospitals = db.query(Hospital).all()
    requests = db.query(BloodRequest).all()
    donors = db.query(DonorProfile).all()
    camps = db.query(DonationCamp).all()
    inv_rows = db.query(BloodInventory).all()

    districts = sorted(
        set(
            [b.district for b in banks]
            + [h.district for h in hospitals]
            + [r.district for r in requests]
            + ['Pune', 'Mumbai', 'Nagpur', 'Nashik']
        )
    )

    bank_district = {b.id: b.district for b in banks}
    district_stats = []
    camp_recommendations = []

    for dist in districts:
        dist_banks = [b for b in banks if b.district == dist and b.verification_status == 'verified']
        dist_hospitals = [h for h in hospitals if h.district == dist and h.verification_status == 'verified']
        dist_reqs = [r for r in requests if r.district == dist]
        dist_units = sum(i.units_available for i in inv_rows if bank_district.get(i.blood_bank_id) == dist)
        dist_demand = sum(r.units_needed for r in dist_reqs if r.status not in ('Completed', 'Cancelled'))
        dist_camps = [c for c in camps if c.district == dist and c.status == 'published']

        coverage_ratio = round(dist_units / max(1, dist_demand), 2) if dist_demand > 0 else float(dist_units)
        underserved = len(dist_banks) == 0 or dist_units < max(10, dist_demand * 2)

        district_stats.append(
            {
                'district': dist,
                'verified_blood_banks': len(dist_banks),
                'verified_hospitals': len(dist_hospitals),
                'available_units': dist_units,
                'open_demand_units': dist_demand,
                'active_camps': len(dist_camps),
                'coverage_ratio': coverage_ratio,
                'underserved': underserved,
            }
        )

        if underserved and len(dist_camps) == 0:
            camp_recommendations.append(
                {
                    'district': dist,
                    'reason': 'Low verified blood bank coverage or high demand-to-supply ratio with 0 upcoming camps',
                    'suggested_target_units': max(40, dist_demand * 3),
                    'priority': 'High' if len(dist_banks) == 0 else 'Moderate',
                }
            )

    return {
        'districts': district_stats,
        'underserved_districts': [d['district'] for d in district_stats if d['underserved']],
        'camp_recommendations': camp_recommendations,
        'total_registered_donors': len(donors),
        'blood_bank_locations': [
            {
                'id': b.id,
                'name': b.name,
                'district': b.district,
                'latitude': b.latitude,
                'longitude': b.longitude,
                'verification_status': b.verification_status,
            }
            for b in banks
        ],
    }


@router.get('/documents/queue')
def list_document_verification_queue(
    review_status: str | None = Query(default=None),
    user: AuthUser = Depends(require_roles('admin', 'hospital', 'blood_bank')),
    db: Session = Depends(get_db),
):
    q = db.query(DocumentOcrRecord)
    if review_status:
        q = q.filter(DocumentOcrRecord.review_status == review_status)
    records = q.order_by(DocumentOcrRecord.created_at.desc()).limit(100).all()

    items = []
    for rec in records:
        doc = db.query(UploadedDocument).filter(UploadedDocument.id == rec.document_id).first()
        dup_count = db.query(UploadedDocument).filter(UploadedDocument.file_hash == doc.file_hash).count() if doc else 0
        items.append(
            {
                'ocr_id': rec.id,
                'document_id': rec.document_id,
                'request_id': doc.request_id if doc else None,
                'mime_type': doc.mime_type if doc else 'unknown',
                'file_hash': doc.file_hash if doc else '',
                'duplicate_count': dup_count,
                'verified': doc.verified if doc else False,
                'extracted_text': rec.extracted_text,
                'extracted_fields': rec.extracted_fields,
                'ocr_confidence': rec.ocr_confidence,
                'ocr_engine': rec.ocr_engine,
                'review_status': rec.review_status,
                'review_notes': rec.review_notes,
                'reviewed_at': rec.reviewed_at.isoformat() if rec.reviewed_at else None,
                'created_at': rec.created_at.isoformat(),
            }
        )
    return {'documents': items}


@router.patch('/documents/{document_id}/review')
def review_uploaded_document(
    document_id: str,
    payload: DocumentOcrReviewRequest,
    user: AuthUser = Depends(require_roles('admin')),
    db: Session = Depends(get_db),
):
    # Policy: Medical documents are NEVER auto-approved by OCR/AI; only human admin may approve/reject.
    doc = db.query(UploadedDocument).filter(UploadedDocument.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail='Document not found')

    rec = db.query(DocumentOcrRecord).filter(DocumentOcrRecord.document_id == document_id).first()
    if not rec:
        rec = DocumentOcrRecord(document_id=document_id, extracted_text='', extracted_fields={})
        db.add(rec)

    rec.review_status = payload.review_status
    rec.reviewed_by = user.profile_id
    rec.review_notes = payload.review_notes
    rec.reviewed_at = datetime.utcnow()
    doc.verified = payload.review_status == 'approved'

    write_audit_log(
        db,
        user.profile_id,
        'document_reviewed',
        'uploaded_document',
        document_id,
        {'review_status': payload.review_status},
    )
    create_notification(
        db,
        doc.uploader_profile_id,
        'document_review',
        f'Medical Document {payload.review_status.title()}',
        f'Document verification status: {payload.review_status}. Notes: {payload.review_notes}',
    )
    db.commit()
    return {'document_id': document_id, 'verified': doc.verified, 'review_status': rec.review_status}
