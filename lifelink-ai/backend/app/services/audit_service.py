from typing import Any, Optional
from sqlalchemy.orm import Session
from app.models.entities import AuditLog


def write_audit_log(
    db: Session,
    actor_profile_id: Optional[str],
    action: str,
    entity_type: str,
    entity_id: Optional[str] = None,
    metadata: Optional[dict[str, Any]] = None,
) -> AuditLog:
    entry = AuditLog(
        actor_profile_id=actor_profile_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        metadata_json=metadata or {},
    )
    db.add(entry)
    db.flush()
    return entry
