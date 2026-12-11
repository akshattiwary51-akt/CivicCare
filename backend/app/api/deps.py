from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session
from app.core.security import decode_access_token
from app.database.session import get_db
from app.models.entities import User

bearer = HTTPBearer(auto_error=False)


def current_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)) -> User:
    if not credentials:
        raise HTTPException(401, "Authentication required")
    try:
        claims = decode_access_token(credentials.credentials)
    except Exception:
        raise HTTPException(401, "Invalid or expired access token")
    user = db.query(User).filter(User.id == claims["sub"], User.status == "active").first()
    if not user:
        raise HTTPException(401, "Account is unavailable")
    return user


def allow_roles(*roles: str):
    def check(user: User = Depends(current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(403, "Insufficient permissions")
        return user
    return check

