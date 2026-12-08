from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.security import AuthUser, get_optional_user, new_uuid, require_roles
from app.ml.assistant_nlp import parse_emergency_message
from app.ml.demand_forecaster import forecast_district_demand, train_and_evaluate_forecasters
from app.models.entities import BloodBank, BloodInventory, BloodRequest, EmergencyAssistantSession, FraudAlert
from app.schemas.domain import AssistantChatRequest, FraudReviewRequest
from app.services.audit_service import write_audit_log

router = APIRouter(tags=['AI Assistant, Demand ML & Fraud'])


@router.post('/assistant/chat')
@limiter.limit('30/minute')
def assistant_chat(
    request: Request,
    payload: AssistantChatRequest,
    user: Optional[AuthUser] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    result = parse_emergency_message(payload.message, payload.language)
    session_id = payload.session_id or new_uuid()

    session = (
        db.query(EmergencyAssistantSession)
        .filter(EmergencyAssistantSession.id == session_id)
        .first()
    )
    if not session:
        session = EmergencyAssistantSession(
            id=session_id,
            profile_id=user.profile_id if user else None,
            language=result['extracted']['language'],
            messages=[],
            extracted_payload={},
        )
        db.add(session)

    history = list(session.messages or [])
    history.append({'role': 'user', 'text': payload.message})
    history.append({'role': 'assistant', 'text': result['reply']})
    session.messages = history
    session.extracted_payload = result['extracted']
    db.commit()

    return {
        'session_id': session.id,
        'reply': result['reply'],
        'extracted': result['extracted'],
        'fallback_used': result['fallback_used'],
    }


@router.get('/analytics/demand/forecast')
def get_demand_forecast(
    district: str = 'Pune',
    blood_group: str = 'O+',
    horizon: str = 'weekly',
    db: Session = Depends(get_db),
):
    inv_rows = (
        db.query(BloodInventory)
        .join(BloodBank, BloodInventory.blood_bank_id == BloodBank.id)
        .filter(BloodInventory.blood_group == blood_group, BloodBank.district == district)
        .all()
    )
    available = sum(r.units_available for r in inv_rows) if inv_rows else 12
    return forecast_district_demand(
        district=district,
        blood_group=blood_group,
        horizon=horizon,
        available_inventory=available,
    )


@router.get('/analytics/demand/metrics')
def get_demand_model_metrics():
    bundle = train_and_evaluate_forecasters()
    return {
        'dataset_notice': bundle['dataset_notice'],
        'best_model': bundle['best_model'],
        'metrics': bundle['metrics'],
    }


@router.get('/fraud/alerts')
def list_fraud_alerts(
    user: AuthUser = Depends(require_roles('admin')),
    db: Session = Depends(get_db),
):
    alerts = db.query(FraudAlert).order_by(FraudAlert.created_at.desc()).all()
    items = []
    for a in alerts:
        req = db.query(BloodRequest).filter(BloodRequest.id == a.request_id).first()
        items.append(
            {
                'id': a.id,
                'request_id': a.request_id,
                'patient_name': req.patient_name if req else 'Unknown',
                'blood_group': req.blood_group if req else '-',
                'hospital_name': req.hospital_name if req else '-',
                'risk_score': a.risk_score,
                'reason_codes': a.reason_codes,
                'review_status': a.review_status,
                'review_notes': a.review_notes,
                'created_at': a.created_at.isoformat(),
            }
        )
    return {'alerts': items}


@router.patch('/fraud/alerts/{alert_id}/review')
def review_fraud_alert(
    alert_id: str,
    payload: FraudReviewRequest,
    user: AuthUser = Depends(require_roles('admin')),
    db: Session = Depends(get_db),
):
    alert = db.query(FraudAlert).filter(FraudAlert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail='Fraud alert not found')

    alert.review_status = payload.review_status
    alert.review_notes = payload.review_notes
    alert.reviewed_by = user.profile_id
    alert.reviewed_at = datetime.utcnow()

    if payload.review_status == 'confirmed_fraud':
        req = db.query(BloodRequest).filter(BloodRequest.id == alert.request_id).first()
        if req and req.status not in ('Completed', 'Cancelled'):
            req.status = 'Cancelled'

    write_audit_log(
        db,
        user.profile_id,
        'fraud_alert_reviewed',
        'fraud_alert',
        alert.id,
        {'decision': payload.review_status, 'notes': payload.review_notes},
    )
    db.commit()
    return {'id': alert.id, 'review_status': alert.review_status}
