from sqlalchemy.orm import Session
from app.models.entities import AuditLog, User

def audit(db: Session, actor: User | None, action: str, entity_type: str, entity_id: str | None = None, detail: str | None = None, college_id: str | None = None):
    db.add(AuditLog(actor_id=actor.id if actor else None, college_id=college_id or (actor.college_id if actor else None), action=action, entity_type=entity_type, entity_id=entity_id, detail=detail))
