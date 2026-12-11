"""Create the first platform administrator from environment variables."""
import os
from sqlalchemy import select
from app.core.security import hash_password
from app.database.session import SessionLocal
from app.models.entities import User

email = os.environ.get("SEED_ADMIN_EMAIL")
password = os.environ.get("SEED_ADMIN_PASSWORD")
if not email or not password or len(password) < 12:
    raise SystemExit("Set SEED_ADMIN_EMAIL and a SEED_ADMIN_PASSWORD of at least 12 characters")
with SessionLocal() as db:
    existing = db.scalar(select(User).where(User.email == email.lower()))
    if existing:
        raise SystemExit("That email already exists")
    db.add(User(name="Platform Administrator", email=email.lower(), password_hash=hash_password(password), role="super_admin", status="active"))
    db.commit()
print("Platform administrator created")

