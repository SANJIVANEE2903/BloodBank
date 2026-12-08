from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from app.models.entities import Notification


def create_notification(
    db: Session,
    recipient_profile_id: str,
    category: str,
    title: str,
    body: str,
    channel: str = 'in_app',
) -> Notification | None:
    # Basic anti-spam rate limit: max 5 notifications of same category per 10 mins
    cutoff = datetime.utcnow() - timedelta(minutes=10)
    recent_count = (
        db.query(Notification)
        .filter(
            Notification.recipient_profile_id == recipient_profile_id,
            Notification.category == category,
            Notification.sent_at >= cutoff,
        )
        .count()
    )
    if recent_count >= 5:
        return None

    notif = Notification(
        recipient_profile_id=recipient_profile_id,
        channel=channel,
        category=category,
        title=title,
        body=body,
    )
    db.add(notif)
    db.flush()
    return notif
