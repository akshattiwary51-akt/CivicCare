import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from app.database.session import Base, get_db
from app.main import app
from app.core.security import hash_password
from app.core.config import settings
from app.models.entities import College, User, Student, Notification


@pytest.fixture
def client(monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "jwt_secret", "test-secret-value-at-least-32-characters")
    monkeypatch.setattr(settings, "upload_dir", str(tmp_path / "uploads"))
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    TestingSession = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    Base.metadata.create_all(engine)
    with TestingSession() as db:
        c1 = College(id="college-one", name="One College", city="Bengaluru", domain="one.edu", contact_email="office@one.edu", status="active")
        c2 = College(id="college-two", name="Two College", city="Mysuru", domain="two.edu", contact_email="office@two.edu", status="active")
        db.add_all([c1, c2]); db.flush()
        db.add_all([
            User(id="admin-one", name="Admin One", email="admin@one.edu", role="college_admin", college_id=c1.id, status="active", password_hash=hash_password("admin-password-123")),
            User(id="admin-two", name="Admin Two", email="admin@two.edu", role="college_admin", college_id=c2.id, status="active", password_hash=hash_password("admin-password-456")),
            User(id="student-one", name="Student One", email="student@one.edu", role="student", college_id=c1.id, status="active", password_hash=hash_password("student-password-123")),
            User(id="student-two", name="Student Two", email="student2@one.edu", role="student", college_id=c1.id, status="active", password_hash=hash_password("student-password-456")),
            User(id="super-admin", name="Platform Admin", email="super@civiccare.org", role="super_admin", college_id=None, status="active", password_hash=hash_password("super-password-123")),
        ])
        db.flush()
        db.add_all([Student(user_id="student-one", college_id=c1.id, usn="1AA22CS001", branch="CSE", semester=3), Student(user_id="student-two", college_id=c1.id, usn="1AA22CS002", branch="CSE", semester=3)])
        db.add(Notification(id="note-student", user_id="student-one", college_id=c1.id, title="Test notice", body="Private to one user", kind="activity"))
        db.commit()

    def override_db():
        with TestingSession() as db:
            yield db

    app.dependency_overrides[get_db] = override_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    Base.metadata.drop_all(engine)
    engine.dispose()
