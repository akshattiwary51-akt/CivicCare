import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, Integer, Numeric, String, Text, UniqueConstraint, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database.session import Base


def uid() -> str:
    return str(uuid.uuid4())

def now() -> datetime:
    return datetime.now(timezone.utc)


class College(Base):
    __tablename__ = "colleges"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    city: Mapped[str] = mapped_column(String(120), nullable=False)
    domain: Mapped[str] = mapped_column(String(255), nullable=False, unique=True, index=True)
    contact_email: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    users: Mapped[list["User"]] = relationship(back_populates="college")


class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    auth_subject: Mapped[str | None] = mapped_column(String(255), unique=True, index=True)
    college_id: Mapped[str | None] = mapped_column(ForeignKey("colleges.id", ondelete="RESTRICT"), index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    password_hash: Mapped[str | None] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(20), default="active", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    college: Mapped[College | None] = relationship(back_populates="users")
    student: Mapped["Student | None"] = relationship(back_populates="user", uselist=False)


class Student(Base):
    __tablename__ = "students"
    __table_args__ = (UniqueConstraint("college_id", "usn", name="uq_students_college_usn"),)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    college_id: Mapped[str] = mapped_column(ForeignKey("colleges.id", ondelete="RESTRICT"), nullable=False, index=True)
    usn: Mapped[str] = mapped_column(String(24), nullable=False)
    branch: Mapped[str] = mapped_column(String(100), nullable=False)
    semester: Mapped[int] = mapped_column(Integer, nullable=False)
    points: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    verified_hours: Mapped[float] = mapped_column(Numeric(7, 2), default=0, nullable=False)
    user: Mapped[User] = relationship(back_populates="student")


class EnvironmentalReport(Base):
    __tablename__ = "environmental_reports"
    __table_args__ = (CheckConstraint("latitude >= -90 AND latitude <= 90"), CheckConstraint("longitude >= -180 AND longitude <= 180"), Index("ix_reports_tenant_status", "college_id", "status"))
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    college_id: Mapped[str] = mapped_column(ForeignKey("colleges.id", ondelete="RESTRICT"), nullable=False, index=True)
    reporter_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(80), nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="submitted", nullable=False)
    latitude: Mapped[float] = mapped_column(Numeric(10, 7), nullable=False)
    longitude: Mapped[float] = mapped_column(Numeric(10, 7), nullable=False)
    location_label: Mapped[str] = mapped_column(String(240), nullable=False)
    image_key: Mapped[str | None] = mapped_column(String(500))
    image_hash: Mapped[str | None] = mapped_column(String(16), index=True)
    duplicate_of: Mapped[str | None] = mapped_column(ForeignKey("environmental_reports.id", ondelete="SET NULL"))
    admin_note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, index=True)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)


class Activity(Base):
    __tablename__ = "activities"
    __table_args__ = (CheckConstraint("capacity > 0"), CheckConstraint("duration_hours > 0"), Index("ix_activities_tenant_status", "college_id", "status"))
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    college_id: Mapped[str] = mapped_column(ForeignKey("colleges.id", ondelete="RESTRICT"), nullable=False, index=True)
    created_by_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    leader_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    report_id: Mapped[str | None] = mapped_column(ForeignKey("environmental_reports.id", ondelete="SET NULL"))
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(80), nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="proposed", nullable=False)
    activity_date: Mapped[str] = mapped_column(String(10), nullable=False)
    activity_time: Mapped[str] = mapped_column(String(5), nullable=False)
    duration_hours: Mapped[float] = mapped_column(Numeric(7, 2), nullable=False)
    venue: Mapped[str] = mapped_column(String(240), nullable=False)
    latitude: Mapped[float] = mapped_column(Numeric(10, 7), nullable=False)
    longitude: Mapped[float] = mapped_column(Numeric(10, 7), nullable=False)
    capacity: Mapped[int] = mapped_column(Integer, nullable=False)
    points: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    progress: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    participants: Mapped[list["ActivityParticipant"]] = relationship(back_populates="activity", cascade="all, delete-orphan")


class ActivityParticipant(Base):
    __tablename__ = "activity_participants"
    __table_args__ = (UniqueConstraint("activity_id", "student_id", name="uq_activity_student"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    activity_id: Mapped[str] = mapped_column(ForeignKey("activities.id", ondelete="CASCADE"), nullable=False, index=True)
    college_id: Mapped[str] = mapped_column(ForeignKey("colleges.id", ondelete="RESTRICT"), nullable=False, index=True)
    student_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True)
    state: Mapped[str] = mapped_column(String(16), default="registered", nullable=False)
    is_leader: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    attended: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    approved: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, nullable=False)
    activity: Mapped[Activity] = relationship(back_populates="participants")


class ActivityEvidence(Base):
    __tablename__ = "activity_evidence"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    activity_id: Mapped[str] = mapped_column(ForeignKey("activities.id", ondelete="CASCADE"), nullable=False, index=True)
    college_id: Mapped[str] = mapped_column(ForeignKey("colleges.id", ondelete="RESTRICT"), nullable=False, index=True)
    submitted_by: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    before_key: Mapped[str] = mapped_column(String(500), nullable=False)
    during_key: Mapped[str] = mapped_column(String(500), nullable=False)
    after_key: Mapped[str] = mapped_column(String(500), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="pending", nullable=False)
    reviewer_note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class RewardTransaction(Base):
    __tablename__ = "reward_transactions"
    __table_args__ = (
        UniqueConstraint("activity_id", "student_id", name="uq_reward_activity_student"),
        UniqueConstraint("report_id", "student_id", name="uq_reward_report_student"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    college_id: Mapped[str] = mapped_column(ForeignKey("colleges.id", ondelete="RESTRICT"), nullable=False, index=True)
    student_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True)
    activity_id: Mapped[str | None] = mapped_column(ForeignKey("activities.id", ondelete="RESTRICT"))
    report_id: Mapped[str | None] = mapped_column(ForeignKey("environmental_reports.id", ondelete="RESTRICT"))
    delta: Mapped[int] = mapped_column(Integer, nullable=False)
    reason: Mapped[str] = mapped_column(String(300), nullable=False)
    semester: Mapped[int | None] = mapped_column(Integer)
    verified_hours: Mapped[float] = mapped_column(Numeric(7, 2), default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    actor_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    college_id: Mapped[str | None] = mapped_column(ForeignKey("colleges.id", ondelete="RESTRICT"), index=True)
    action: Mapped[str] = mapped_column(String(120), nullable=False)
    entity_type: Mapped[str] = mapped_column(String(80), nullable=False)
    entity_id: Mapped[str | None] = mapped_column(String(36))
    detail: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Certificate(Base):
    __tablename__ = "certificates"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    code: Mapped[str] = mapped_column(String(80), nullable=False, unique=True, index=True)
    college_id: Mapped[str] = mapped_column(ForeignKey("colleges.id", ondelete="RESTRICT"), nullable=False, index=True)
    student_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True)
    activity_id: Mapped[str] = mapped_column(ForeignKey("activities.id", ondelete="RESTRICT"), nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    hours: Mapped[float] = mapped_column(Numeric(7, 2), nullable=False)
    issued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class AcademicRecognition(Base):
    __tablename__ = "academic_recognition"
    __table_args__ = (UniqueConstraint("student_id", "semester", name="uq_academic_student_semester"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    college_id: Mapped[str] = mapped_column(ForeignKey("colleges.id", ondelete="RESTRICT"), nullable=False, index=True)
    student_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True)
    semester: Mapped[int] = mapped_column(Integer, nullable=False)
    required_hours: Mapped[float] = mapped_column(Numeric(7, 2), default=30, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False)
    approved_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class EnvironmentalChallenge(Base):
    __tablename__ = "environmental_challenges"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    month: Mapped[str] = mapped_column(String(7), nullable=False, index=True)
    metric: Mapped[str] = mapped_column(String(60), nullable=False)
    target: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(16), default="upcoming", nullable=False)
    created_by: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)


class Notification(Base):
    __tablename__ = "notifications"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    college_id: Mapped[str | None] = mapped_column(ForeignKey("colleges.id", ondelete="RESTRICT"), index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    body: Mapped[str] = mapped_column(String(1000), nullable=False)
    kind: Mapped[str] = mapped_column(String(24), default="activity", nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Badge(Base):
    __tablename__ = "badges"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    name: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    description: Mapped[str] = mapped_column(String(300), nullable=False)
    threshold: Mapped[int] = mapped_column(Integer, nullable=False)
    icon: Mapped[str] = mapped_column(String(40), nullable=False)


class StudentBadge(Base):
    __tablename__ = "student_badges"
    __table_args__ = (UniqueConstraint("student_id", "badge_id", name="uq_student_badge"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    student_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    badge_id: Mapped[str] = mapped_column(ForeignKey("badges.id", ondelete="RESTRICT"), nullable=False)
    awarded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class CollegeRewardPolicy(Base):
    __tablename__ = "college_reward_policies"
    college_id: Mapped[str] = mapped_column(ForeignKey("colleges.id", ondelete="CASCADE"), primary_key=True)
    base_per_hour: Mapped[int] = mapped_column(Integer, default=20, nullable=False)
    leader_bonus: Mapped[int] = mapped_column(Integer, default=20, nullable=False)
    report_resolved_bonus: Mapped[int] = mapped_column(Integer, default=20, nullable=False)
    min_attendance_pct: Mapped[int] = mapped_column(Integer, default=50, nullable=False)


class CollegeSettings(Base):
    __tablename__ = "college_settings"
    college_id: Mapped[str] = mapped_column(ForeignKey("colleges.id", ondelete="CASCADE"), primary_key=True)
    allow_proposals: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    auto_waitlist: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    academic_recognition: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    required_hours: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
