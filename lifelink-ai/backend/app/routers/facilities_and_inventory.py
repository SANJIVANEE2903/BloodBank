from datetime import date, datetime, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import AuthUser, get_current_user, require_roles
from app.ml.matching_engine import haversine_km
from app.models.entities import (
    BloodBank,
    BloodComponent,
    BloodInventory,
    Hospital,
    InventoryMovement,
)
from app.schemas.domain import FacilityRegisterRequest, InventoryMovementCreate
from app.services.audit_service import write_audit_log

router = APIRouter(tags=['Hospitals, Blood Banks & Inventory'])


@router.get('/hospitals')
def list_hospitals(db: Session = Depends(get_db)):
    hospitals = db.query(Hospital).order_by(Hospital.created_at.desc()).all()
    return {
        'hospitals': [
            {
                'id': h.id,
                'name': h.name,
                'license_number': h.license_number,
                'verification_status': h.verification_status,
                'district': h.district,
                'address': h.address,
                'latitude': h.latitude,
                'longitude': h.longitude,
                'phone': h.phone,
            }
            for h in hospitals
        ]
    }


@router.post('/hospitals')
def register_hospital(
    payload: FacilityRegisterRequest,
    user: AuthUser = Depends(require_roles('hospital', 'admin')),
    db: Session = Depends(get_db),
):
    if db.query(Hospital).filter(Hospital.license_number == payload.license_number.upper()).first():
        raise HTTPException(status_code=400, detail='Hospital license number already registered')
    hosp = Hospital(
        admin_profile_id=user.profile_id,
        name=payload.name,
        license_number=payload.license_number.upper(),
        verification_status='pending',
        district=payload.district,
        address=payload.address,
        latitude=payload.latitude,
        longitude=payload.longitude,
        phone=payload.phone,
    )
    db.add(hosp)
    write_audit_log(db, user.profile_id, 'hospital_registered', 'hospital', hosp.id)
    db.commit()
    return {'id': hosp.id, 'verification_status': hosp.verification_status}


@router.get('/blood-banks/nearby')
def list_nearby_blood_banks(
    lat: float = 18.5256,
    lon: float = 73.8732,
    blood_group: Optional[str] = None,
    component_code: Optional[str] = None,
    db: Session = Depends(get_db),
):
    banks = db.query(BloodBank).filter(BloodBank.verification_status == 'verified').all()
    comp_map = {c.id: c.code for c in db.query(BloodComponent).all()}

    results = []
    for b in banks:
        inv_query = db.query(BloodInventory).filter(BloodInventory.blood_bank_id == b.id)
        if blood_group:
            inv_query = inv_query.filter(BloodInventory.blood_group == blood_group)
        if component_code:
            comp_ids = [cid for cid, code in comp_map.items() if code == component_code]
            if comp_ids:
                inv_query = inv_query.filter(BloodInventory.component_id.in_(comp_ids))
        inv_rows = inv_query.all()
        dist = haversine_km(lat, lon, b.latitude, b.longitude)
        results.append(
            {
                'id': b.id,
                'name': b.name,
                'license_number': b.license_number,
                'district': b.district,
                'address': b.address,
                'latitude': b.latitude,
                'longitude': b.longitude,
                'phone': b.phone,
                'distance_km': dist,
                'last_verified_at': b.last_verified_at.isoformat() if b.last_verified_at else None,
                'total_available_units': sum(i.units_available for i in inv_rows),
                'inventory': [
                    {
                        'id': i.id,
                        'blood_group': i.blood_group,
                        'component_code': comp_map.get(i.component_id, 'PRBC'),
                        'units_available': i.units_available,
                        'units_quarantined': i.units_quarantined,
                        'units_reserved': i.units_reserved,
                        'expiry_date': i.expiry_date.isoformat(),
                    }
                    for i in inv_rows
                ],
            }
        )

    results.sort(key=lambda r: r['distance_km'])
    return {'blood_banks': results}


@router.get('/inventory/{bank_id}')
def get_bank_inventory(bank_id: str, db: Session = Depends(get_db)):
    bank = db.query(BloodBank).filter(BloodBank.id == bank_id).first()
    if not bank:
        raise HTTPException(status_code=404, detail='Blood bank not found')
    comp_map = {c.id: c.code for c in db.query(BloodComponent).all()}
    rows = db.query(BloodInventory).filter(BloodInventory.blood_bank_id == bank_id).all()
    soon_cutoff = date.today() + timedelta(days=5)

    return {
        'blood_bank': {
            'id': bank.id,
            'name': bank.name,
            'last_verified_at': bank.last_verified_at.isoformat() if bank.last_verified_at else None,
        },
        'items': [
            {
                'id': r.id,
                'blood_group': r.blood_group,
                'component_code': comp_map.get(r.component_id, 'PRBC'),
                'units_available': r.units_available,
                'units_quarantined': r.units_quarantined,
                'units_reserved': r.units_reserved,
                'collection_date': r.collection_date.isoformat(),
                'expiry_date': r.expiry_date.isoformat(),
                'low_stock_alert': r.units_available <= 2,
                'expiring_soon': r.expiry_date <= soon_cutoff and r.units_available > 0,
            }
            for r in rows
        ],
    }


@router.post('/blood-banks')
def register_blood_bank(
    payload: FacilityRegisterRequest,
    user: AuthUser = Depends(require_roles('blood_bank', 'admin')),
    db: Session = Depends(get_db),
):
    if db.query(BloodBank).filter(BloodBank.license_number == payload.license_number).first():
        raise HTTPException(status_code=409, detail='License number already registered')
    bank = BloodBank(
        manager_profile_id=user.profile_id,
        name=payload.name,
        license_number=payload.license_number,
        verification_status='pending',
        district=payload.district,
        address=payload.address,
        latitude=payload.latitude,
        longitude=payload.longitude,
        phone=payload.phone,
    )
    db.add(bank)
    write_audit_log(db, user.profile_id, 'blood_bank_registered', 'blood_bank', bank.id)
    db.commit()
    db.refresh(bank)
    return {'id': bank.id, 'verification_status': bank.verification_status}


@router.post('/inventory/movements')
def record_inventory_movement(
    payload: InventoryMovementCreate,
    user: AuthUser = Depends(require_roles('blood_bank', 'admin')),
    db: Session = Depends(get_db),
):
    bank = db.query(BloodBank).filter(BloodBank.id == payload.blood_bank_id).first()
    if not bank:
        raise HTTPException(status_code=404, detail='Blood bank not found')
    if 'admin' not in user.roles and bank.manager_profile_id and bank.manager_profile_id != user.profile_id:
        raise HTTPException(status_code=403, detail='Not authorized to manage this blood bank inventory')

    comp = db.query(BloodComponent).filter(BloodComponent.code == payload.component_code).first()
    if not comp:
        raise HTTPException(status_code=400, detail='Invalid component code')

    expiry = payload.expiry_date or (date.today() + timedelta(days=comp.shelf_life_days))
    inv = (
        db.query(BloodInventory)
        .filter(
            BloodInventory.blood_bank_id == payload.blood_bank_id,
            BloodInventory.component_id == comp.id,
            BloodInventory.blood_group == payload.blood_group,
        )
        .order_by(BloodInventory.expiry_date.asc())
        .first()
    )

    if not inv:
        inv = BloodInventory(
            blood_bank_id=payload.blood_bank_id,
            component_id=comp.id,
            blood_group=payload.blood_group,
            units_available=0,
            units_quarantined=0,
            units_reserved=0,
            collection_date=date.today(),
            expiry_date=expiry,
        )
        db.add(inv)
        db.flush()

    delta = payload.units
    # Rule: Do not treat a new collection as immediately available; place in quarantine first.
    if payload.movement_type == 'collection_quarantine':
        inv.units_quarantined += payload.units
    elif payload.movement_type == 'release_to_available':
        if inv.units_quarantined < payload.units:
            raise HTTPException(status_code=400, detail='Insufficient quarantined units to release')
        inv.units_quarantined -= payload.units
        inv.units_available += payload.units
    elif payload.movement_type == 'transfer_in':
        inv.units_available += payload.units
    elif payload.movement_type in ('dispatch_out', 'transfer_out', 'wastage_expired'):
        if inv.units_available < payload.units:
            raise HTTPException(status_code=400, detail='Insufficient available units')
        inv.units_available -= payload.units
        delta = -payload.units
    elif payload.movement_type == 'reservation_hold':
        if inv.units_available < payload.units:
            raise HTTPException(status_code=400, detail='Insufficient available units to reserve')
        inv.units_available -= payload.units
        inv.units_reserved += payload.units
        delta = -payload.units

    db.add(
        InventoryMovement(
            inventory_id=inv.id,
            actor_profile_id=user.profile_id,
            movement_type=payload.movement_type,
            delta_units=delta,
            reason=payload.reason,
        )
    )
    bank = db.query(BloodBank).filter(BloodBank.id == payload.blood_bank_id).first()
    if bank:
        bank.last_verified_at = datetime.utcnow()

    write_audit_log(db, user.profile_id, f'inventory_{payload.movement_type}', 'blood_inventory', inv.id, {'units': payload.units})
    db.commit()
    return {
        'inventory_id': inv.id,
        'units_available': inv.units_available,
        'units_quarantined': inv.units_quarantined,
        'units_reserved': inv.units_reserved,
    }


@router.get('/inventory/{bank_id}/analytics')
def get_inventory_analytics(
    bank_id: str,
    user: AuthUser = Depends(require_roles('blood_bank', 'admin')),
    db: Session = Depends(get_db),
):
    rows = db.query(BloodInventory).filter(BloodInventory.blood_bank_id == bank_id).all()
    inv_ids = [r.id for r in rows]
    wastage_moves = (
        db.query(InventoryMovement)
        .filter(InventoryMovement.inventory_id.in_(inv_ids), InventoryMovement.movement_type == 'wastage_expired')
        .all()
        if inv_ids
        else []
    )
    return {
        'total_available': sum(r.units_available for r in rows),
        'total_quarantined': sum(r.units_quarantined for r in rows),
        'total_reserved': sum(r.units_reserved for r in rows),
        'low_stock_count': sum(1 for r in rows if r.units_available <= 2),
        'wastage_units_logged': sum(abs(m.delta_units) for m in wastage_moves),
    }


@router.get('/inventory/{bank_id}/movements')
def list_inventory_movements(
    bank_id: str,
    user: AuthUser = Depends(require_roles('blood_bank', 'admin')),
    db: Session = Depends(get_db),
):
    rows = db.query(BloodInventory).filter(BloodInventory.blood_bank_id == bank_id).all()
    inv_map = {r.id: r for r in rows}
    comp_map = {c.id: c.code for c in db.query(BloodComponent).all()}
    if not inv_map:
        return {'movements': []}
    moves = (
        db.query(InventoryMovement)
        .filter(InventoryMovement.inventory_id.in_(list(inv_map.keys())))
        .order_by(InventoryMovement.created_at.desc())
        .limit(40)
        .all()
    )
    return {
        'movements': [
            {
                'id': m.id,
                'inventory_id': m.inventory_id,
                'blood_group': inv_map[m.inventory_id].blood_group if m.inventory_id in inv_map else '-',
                'component_code': comp_map.get(inv_map[m.inventory_id].component_id, 'PRBC')
                if m.inventory_id in inv_map
                else '-',
                'movement_type': m.movement_type,
                'delta_units': m.delta_units,
                'reason': m.reason,
                'created_at': m.created_at.isoformat(),
            }
            for m in moves
        ]
    }
