from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query
from io import BytesIO
from PIL import Image, UnidentifiedImageError
from fastapi.responses import FileResponse
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload
from app.api.deps import current_user, allow_roles
from app.core.security import hash_password, verify_password, issue_access_token
from app.core.config import settings
from app.database.session import get_db
from app.models.entities import College, User, Student, EnvironmentalReport, Activity, ActivityParticipant, ActivityEvidence, RewardTransaction, Certificate, AcademicRecognition, EnvironmentalChallenge, Notification, Badge, StudentBadge, CollegeRewardPolicy, CollegeSettings
from app.schemas.api import CollegeCreate, CollegeAdminCreate, StudentRegister, LoginRequest, TokenOut, ReportCreate, ReportUpdate, ActivityCreate, ActivityStatusUpdate, ActivityProgressUpdate, EvidenceCreate, EvidenceReview, RewardPolicyUpdate, ChallengeCreate, CollegeSettingsUpdate, AcademicApproval
from app.services.audit import audit
from app.services.analytics import build_analytics
from app.ai.imaging import difference_hash, hash_distance, compare_images, recommend_category
import os, uuid, math
from pathlib import Path
from datetime import datetime, timezone

router = APIRouter()
REPORT_FLOW = {"submitted": {"under_review", "rejected"}, "under_review": {"accepted", "rejected"}, "accepted": {"in_progress", "rejected"}, "in_progress": {"resolved"}, "resolved": set(), "rejected": set()}
ACTIVITY_FLOW = {"proposed": {"approved", "rejected"}, "approved": {"ongoing"}, "ongoing": {"awaiting_verification"}, "awaiting_verification": {"completed", "rework"}, "rework": {"awaiting_verification"}}

def _college_scope(user: User):
    if user.role != "super_admin" and not user.college_id:
        raise HTTPException(403, "User has no college context")

def _report_out(row: EnvironmentalReport, db: Session):
    reporter = db.get(User, row.reporter_id)
    return {"id": row.id, "collegeId": row.college_id, "title": row.title, "description": row.description,
            "category": row.category, "status": row.status, "reporterId": row.reporter_id,
            "reporterName": reporter.name if reporter else "Unknown", "lat": float(row.latitude), "lng": float(row.longitude),
            "locationLabel": row.location_label, "createdAt": row.created_at.isoformat(),
            "image": f"/reports/{row.id}/image" if row.image_key else "", "duplicateOf": row.duplicate_of,
            "adminNote": row.admin_note}

def _activity_out(row: Activity, db: Session):
    participants = row.participants
    leader = db.get(User, row.leader_id) if row.leader_id else None
    return {"id": row.id, "collegeId": row.college_id, "title": row.title, "description": row.description,
            "category": row.category, "status": row.status, "date": row.activity_date, "time": row.activity_time,
            "durationHours": float(row.duration_hours), "venue": row.venue, "lat": float(row.latitude), "lng": float(row.longitude),
            "capacity": row.capacity, "registered": [p.student_id for p in participants if p.state == "registered"],
            "waitlist": [p.student_id for p in participants if p.state == "waitlisted"], "leaderId": row.leader_id,
            "leaderName": leader.name if leader else None, "createdById": row.created_by_id, "points": row.points,
            "progress": row.progress, "reportId": row.report_id}

def _evidence_out(row: ActivityEvidence, db: Session):
    activity = db.get(Activity, row.activity_id)
    submitter = db.get(User, row.submitted_by)
    participants = db.execute(select(ActivityParticipant, User).join(User, User.id == ActivityParticipant.student_id).where(ActivityParticipant.activity_id == row.activity_id, ActivityParticipant.state == "registered")).all()
    before_path = stored_image_path(row.before_key, row.college_id)
    after_path = stored_image_path(row.after_key, row.college_id)
    visual = compare_images(before_path, after_path) if before_path and after_path else {"available": False, "similarityPercent": None, "recommendation": "Image comparison is unavailable; review the photographs manually."}
    return {"id": row.id, "activityId": row.activity_id, "collegeId": row.college_id,
            "activityTitle": activity.title if activity else "Activity", "submittedBy": submitter.name if submitter else "Unknown",
            "submittedAt": row.created_at.isoformat(), "status": row.status,
            "before": f"/evidence/{row.id}/image/before", "during": f"/evidence/{row.id}/image/during", "after": f"/evidence/{row.id}/image/after",
            "description": row.description, "reviewerNote": row.reviewer_note,
            "visualSimilarity": visual["similarityPercent"], "aiRecommendation": visual["recommendation"],
            "participants": [{"studentId": part.student_id, "name": person.name, "attended": part.attended, "approved": part.approved} for part, person in participants]}

BADGE_CATALOG = [
    ("Green Beginner", "Complete your first verified activity", 50, "sprout"),
    ("Clean Campus Hero", "Earn 200 CivicCare points", 200, "broom"),
    ("Tree Guardian", "Earn 350 points", 350, "tree"),
    ("Eco Warrior", "Earn 500 points", 500, "shield"),
    ("Sustainability Champion", "Earn 800 points", 800, "trophy"),
    ("Green Leader", "Earn 1,200 points", 1200, "crown"),
    ("Campus Legend", "Earn 2,000 points", 2000, "star"),
]

def ensure_badges(db: Session):
    badges = db.scalars(select(Badge)).all()
    existing = {b.name for b in badges}
    for name, description, threshold, icon in BADGE_CATALOG:
        if name not in existing:
            badge = Badge(name=name, description=description, threshold=threshold, icon=icon)
            db.add(badge); badges.append(badge)
    db.flush()
    return badges

def reward_policy(db: Session, college_id: str):
    row = db.get(CollegeRewardPolicy, college_id)
    if not row:
        row = CollegeRewardPolicy(college_id=college_id)
        db.add(row); db.flush()
    return row

def college_settings(db: Session, college_id: str):
    row = db.get(CollegeSettings, college_id)
    if not row:
        row = CollegeSettings(college_id=college_id)
        db.add(row); db.flush()
    return row

def challenge_progress(db: Session, metric: str) -> int:
    key = metric.lower()
    if "point" in key:
        return int(db.scalar(select(func.coalesce(func.sum(Student.points), 0)).join(User, User.id == Student.user_id).where(User.status == "active")) or 0)
    if "hour" in key:
        return int(db.scalar(select(func.coalesce(func.sum(Student.verified_hours), 0)).join(User, User.id == Student.user_id).where(User.status == "active")) or 0)
    if "volunteer" in key or "particip" in key:
        return int(db.scalar(select(func.count()).select_from(ActivityParticipant).where(ActivityParticipant.approved.is_(True))) or 0)
    if "report" in key or "issue" in key:
        return int(db.scalar(select(func.count()).select_from(EnvironmentalReport).where(EnvironmentalReport.status == "resolved")) or 0)
    if "activit" in key:
        return int(db.scalar(select(func.count()).select_from(Activity).where(Activity.status == "completed")) or 0)
    return 0

def challenge_out(row: EnvironmentalChallenge, db: Session):
    month_now = datetime.now(timezone.utc).strftime("%Y-%m")
    status = "ended" if row.month < month_now else "active" if row.month == month_now else "upcoming"
    return {"id": row.id, "title": row.title, "description": row.description, "month": row.month, "metric": row.metric,
            "target": row.target, "progress": challenge_progress(db, row.metric), "status": status}

def stored_image_path(key: str, college_id: str | None = None):
    root = Path(settings.upload_dir).resolve()
    relative = Path(key)
    if relative.is_absolute() or not relative.parts or any(part in (".", "..") for part in relative.parts) or (college_id and relative.parts[0] != college_id): return None
    path = (root / relative).resolve()
    allowed_root = (root / college_id).resolve() if college_id else root
    return path if allowed_root in path.parents and root in path.parents and path.is_file() else None

def award_badges(db: Session, student: Student):
    badges = ensure_badges(db)
    held = set(db.scalars(select(StudentBadge.badge_id).where(StudentBadge.student_id == student.user_id)).all())
    new = []
    for badge in badges:
        if student.points >= badge.threshold and badge.id not in held:
            db.add(StudentBadge(student_id=student.user_id, badge_id=badge.id))
            new.append(badge)
    return new

@router.post("/auth/register-college", status_code=201)
def register_college(payload: CollegeCreate, db: Session = Depends(get_db)):
    row = College(name=payload.name, city=payload.city, domain=payload.domain.lower().strip(), contact_email=str(payload.contact_email).lower())
    db.add(row)
    try: db.commit()
    except IntegrityError: db.rollback(); raise HTTPException(409, "College domain is already registered")
    db.refresh(row)
    return {"id": row.id, "status": row.status}

@router.get("/colleges/public")
def public_colleges(db: Session = Depends(get_db)):
    rows = db.scalars(select(College).where(College.status == "active").order_by(College.name)).all()
    result = []
    for c in rows:
        students = db.scalar(select(func.count(Student.user_id)).where(Student.college_id == c.id)) or 0
        points = db.scalar(select(func.coalesce(func.sum(Student.points), 0)).where(Student.college_id == c.id)) or 0
        activities = db.scalar(select(func.count(Activity.id)).where(Activity.college_id == c.id)) or 0
        result.append({"id": c.id, "name": c.name, "city": c.city, "domain": c.domain, "students": students, "points": int(points), "activities": activities})
    return result

@router.post("/auth/register-student", status_code=202)
def register_student(payload: StudentRegister, db: Session = Depends(get_db)):
    college = db.get(College, payload.college_id)
    if not college or college.status != "active": raise HTTPException(400, "Select an active college")
    email = str(payload.email).lower()
    if not email.endswith("@" + college.domain.lower()): raise HTTPException(400, "Use your institutional email")
    user = User(name=payload.name, email=email, role="student", college_id=college.id, password_hash=hash_password(payload.password), status="pending")
    db.add(user); db.flush()
    db.add(Student(user_id=user.id, college_id=college.id, usn=payload.usn, branch=payload.branch, semester=payload.semester))
    try: db.commit()
    except IntegrityError: db.rollback(); raise HTTPException(409, "Email or college USN is already registered")
    return {"status": "pending_approval"}

@router.post("/auth/login", response_model=TokenOut)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == str(payload.email).lower()))
    if not user or not verify_password(payload.password, user.password_hash): raise HTTPException(401, "Invalid email or password")
    if user.status != "active": raise HTTPException(403, "Account is pending approval or suspended")
    return {"access_token": issue_access_token(user.id), "user": user}

@router.get("/auth/me")
def me(user: User = Depends(current_user)):
    return {"id": user.id, "name": user.name, "email": user.email, "role": user.role, "college_id": user.college_id}

@router.get("/colleges")
def list_colleges(db: Session = Depends(get_db), user: User = Depends(allow_roles("super_admin"))):
    return db.scalars(select(College).order_by(College.created_at.desc())).all()

@router.patch("/colleges/{college_id}/status")
def set_college_status(college_id: str, status: str = Query(pattern="^(active|suspended)$"), db: Session = Depends(get_db), user: User = Depends(allow_roles("super_admin"))):
    row = db.get(College, college_id)
    if not row: raise HTTPException(404, "College not found")
    row.status = status; audit(db, user, "college.status_changed", "college", row.id, status); db.commit()
    return {"id": row.id, "status": row.status}

@router.post("/colleges/admins", status_code=201)
def create_college_admin(payload: CollegeAdminCreate, db: Session = Depends(get_db), user: User = Depends(allow_roles("super_admin"))):
    college = db.get(College, payload.college_id)
    if not college or college.status != "active": raise HTTPException(400, "College must be active first")
    email = str(payload.email).lower()
    if not email.endswith("@" + college.domain.lower()): raise HTTPException(400, "Admin email must use the college domain")
    admin = User(name=payload.name, email=email, role="college_admin", college_id=college.id, password_hash=hash_password(payload.temporary_password), status="active")
    db.add(admin)
    try:
        db.flush(); audit(db, user, "college_admin.created", "user", admin.id, college_id=college.id); db.commit()
    except IntegrityError:
        db.rollback(); raise HTTPException(409, "Email is already registered")
    return {"id": admin.id, "name": admin.name, "email": admin.email, "college_id": college.id}

@router.get("/students")
def list_students(db: Session = Depends(get_db), user: User = Depends(allow_roles("college_admin", "super_admin"))):
    q = select(User, Student).join(Student, Student.user_id == User.id).order_by(User.name)
    if user.role != "super_admin": q = q.where(Student.college_id == user.college_id)
    return [{"id": u.id, "name": u.name, "email": u.email, "status": u.status, "college_id": st.college_id, "usn": st.usn, "branch": st.branch, "semester": st.semester, "points": st.points, "hours": float(st.verified_hours)} for u, st in db.execute(q).all()]

@router.patch("/students/{student_id}/status")
def set_student_status(student_id: str, status: str = Query(pattern="^(active|suspended)$"), db: Session = Depends(get_db), user: User = Depends(allow_roles("college_admin"))):
    student = db.scalar(select(User).where(User.id == student_id, User.role == "student", User.college_id == user.college_id))
    if not student: raise HTTPException(404, "Student not found")
    student.status = status; audit(db, user, "student.status_changed", "user", student.id, status); db.commit()
    return {"id": student.id, "status": student.status}

@router.get("/reports")
def list_reports(status: str | None = None, offset: int = 0, limit: int = Query(50, ge=1, le=100), db: Session = Depends(get_db), user: User = Depends(current_user)):
    _college_scope(user); q = select(EnvironmentalReport).order_by(EnvironmentalReport.created_at.desc()).offset(offset).limit(limit)
    if user.role != "super_admin": q = q.where(EnvironmentalReport.college_id == user.college_id)
    if status: q = q.where(EnvironmentalReport.status == status)
    return [_report_out(row, db) for row in db.scalars(q).all()]

@router.post("/reports", status_code=201)
def create_report(payload: ReportCreate, db: Session = Depends(get_db), user: User = Depends(allow_roles("student"))):
    if not payload.image_key: raise HTTPException(400, "Upload a report image first")
    image_path = stored_image_path(payload.image_key, user.college_id)
    if not image_path: raise HTTPException(400, "Report image is missing or does not belong to your college")
    image_hash = difference_hash(image_path)
    values = payload.model_dump()
    values.pop("image_key", None)
    close = db.scalars(select(EnvironmentalReport).where(EnvironmentalReport.college_id == user.college_id, EnvironmentalReport.category == payload.category, EnvironmentalReport.status.notin_(["resolved", "rejected"]))).all()
    duplicate = next((r for r in close if math.hypot(float(r.latitude) - payload.latitude, float(r.longitude) - payload.longitude) < 0.0008 or (math.hypot(float(r.latitude) - payload.latitude, float(r.longitude) - payload.longitude) < 0.01 and hash_distance(r.image_hash, image_hash) is not None and hash_distance(r.image_hash, image_hash) <= 8)), None)
    row = EnvironmentalReport(college_id=user.college_id, reporter_id=user.id, image_key=payload.image_key, image_hash=image_hash, duplicate_of=duplicate.id if duplicate else None, **values)
    db.add(row); db.flush(); audit(db, user, "report.created", "report", row.id); db.commit(); db.refresh(row)
    return _report_out(row, db)

@router.patch("/reports/{report_id}")
def update_report(report_id: str, payload: ReportUpdate, db: Session = Depends(get_db), user: User = Depends(allow_roles("college_admin"))):
    row = db.scalar(select(EnvironmentalReport).where(EnvironmentalReport.id == report_id, EnvironmentalReport.college_id == user.college_id))
    if not row: raise HTTPException(404, "Report not found")
    if payload.status not in REPORT_FLOW.get(row.status, set()): raise HTTPException(409, f"Invalid report transition: {row.status} to {payload.status}")
    row.status = payload.status; row.admin_note = payload.admin_note
    if payload.status == "resolved": row.resolved_at = datetime.now(timezone.utc)
    db.add(Notification(user_id=row.reporter_id, college_id=row.college_id, title="Report update", body=f"Your report is now {payload.status.replace('_', ' ')}.", kind="approval"))
    if payload.status == "resolved":
        policy = reward_policy(db, row.college_id)
        student = db.scalar(select(Student).where(Student.user_id == row.reporter_id))
        if student:
            db.add(RewardTransaction(college_id=row.college_id, student_id=row.reporter_id, report_id=row.id, delta=policy.report_resolved_bonus, semester=student.semester, reason=f"Resolved environmental report: {row.title}"))
            student.points += policy.report_resolved_bonus
            for badge in award_badges(db, student):
                db.add(Notification(user_id=student.user_id, college_id=row.college_id, title="Badge earned", body=f"You earned the {badge.name} badge.", kind="reward"))
        db.add(Notification(user_id=row.reporter_id, college_id=row.college_id, title="Points awarded", body=f"+{policy.report_resolved_bonus} points for resolving your report.", kind="reward"))
    audit(db, user, "report.status_changed", "report", row.id, payload.status); db.commit(); db.refresh(row); return _report_out(row, db)

@router.get("/reports/similar")
def similar_reports(category: str, latitude: float, longitude: float, db: Session = Depends(get_db), user: User = Depends(current_user)):
    q = select(EnvironmentalReport).where(EnvironmentalReport.category == category, EnvironmentalReport.status.notin_(["resolved", "rejected"]))
    if user.role != "super_admin": q = q.where(EnvironmentalReport.college_id == user.college_id)
    rows = db.scalars(q).all()
    return [_report_out(r, db) for r in rows if ((float(r.latitude)-latitude)**2 + (float(r.longitude)-longitude)**2)**0.5 < 0.002]

@router.get("/reports/{report_id}/image")
def get_report_image(report_id: str, db: Session = Depends(get_db), user: User = Depends(current_user)):
    row = db.get(EnvironmentalReport, report_id)
    if not row or not row.image_key or (user.role != "super_admin" and row.college_id != user.college_id):
        raise HTTPException(404, "Image not found")
    path = stored_image_path(row.image_key, row.college_id)
    if not path: raise HTTPException(404, "Image not found")
    return FileResponse(path, media_type={".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}.get(path.suffix, "application/octet-stream"), filename=path.name)

@router.get("/activities")
def list_activities(offset: int = 0, limit: int = Query(50, ge=1, le=100), db: Session = Depends(get_db), user: User = Depends(current_user)):
    q = select(Activity).options(joinedload(Activity.participants)).order_by(Activity.created_at.desc()).offset(offset).limit(limit)
    if user.role != "super_admin": q = q.where(Activity.college_id == user.college_id)
    rows = db.scalars(q).unique().all()
    return [_activity_out(a, db) for a in rows]

@router.post("/activities", status_code=201)
def create_activity(payload: ActivityCreate, db: Session = Depends(get_db), user: User = Depends(allow_roles("student", "college_admin"))):
    settings_row = college_settings(db, user.college_id)
    if user.role == "student" and not settings_row.allow_proposals: raise HTTPException(403, "Student proposals are closed for this college")
    points = round(payload.duration_hours * 20)
    row = Activity(college_id=user.college_id, created_by_id=user.id, status="proposed" if user.role == "student" else "approved", points=points, **payload.model_dump())
    db.add(row); db.flush(); audit(db, user, "activity.created", "activity", row.id); db.commit(); db.refresh(row); return _activity_out(row, db)

@router.patch("/activities/{activity_id}/status")
def update_activity_status(activity_id: str, payload: ActivityStatusUpdate, db: Session = Depends(get_db), user: User = Depends(allow_roles("college_admin"))):
    row = db.scalar(select(Activity).where(Activity.id == activity_id, Activity.college_id == user.college_id))
    if not row: raise HTTPException(404, "Activity not found")
    if payload.status not in ACTIVITY_FLOW.get(row.status, set()): raise HTTPException(409, f"Invalid activity transition: {row.status} to {payload.status}")
    row.status = payload.status
    db.add(Notification(user_id=row.created_by_id, college_id=row.college_id, title="Activity update", body=f"{row.title} is now {payload.status.replace('_', ' ')}.", kind="approval"))
    audit(db, user, "activity.status_changed", "activity", row.id, payload.status); db.commit(); db.refresh(row); return _activity_out(row, db)

@router.post("/activities/{activity_id}/join")
def join_activity(activity_id: str, db: Session = Depends(get_db), user: User = Depends(allow_roles("student"))):
    row = db.scalar(select(Activity).where(Activity.id == activity_id, Activity.college_id == user.college_id).with_for_update())
    if not row: raise HTTPException(404, "Activity not found")
    if row.status not in ("approved", "ongoing"): raise HTTPException(409, "Registration is not open")
    existing = db.scalar(select(ActivityParticipant).where(ActivityParticipant.activity_id == row.id, ActivityParticipant.student_id == user.id))
    if existing: raise HTTPException(409, "Already registered")
    registered = db.scalar(select(func.count()).select_from(ActivityParticipant).where(ActivityParticipant.activity_id == row.id, ActivityParticipant.state == "registered")) or 0
    settings_row = college_settings(db, row.college_id)
    if registered >= row.capacity and not settings_row.auto_waitlist: raise HTTPException(409, "This activity is full")
    state = "registered" if registered < row.capacity else "waitlisted"
    part = ActivityParticipant(activity_id=row.id, college_id=row.college_id, student_id=user.id, state=state)
    db.add(part)
    db.add(Notification(user_id=user.id, college_id=row.college_id, title="Activity registration", body=f"You were {('added to the waitlist for' if state == 'waitlisted' else 'registered for')} {row.title}.", kind="activity"))
    db.commit(); return {"waitlisted": state == "waitlisted"}

@router.delete("/activities/{activity_id}/join", status_code=204)
def withdraw_activity(activity_id: str, db: Session = Depends(get_db), user: User = Depends(allow_roles("student"))):
    row = db.scalar(select(Activity).where(Activity.id == activity_id, Activity.college_id == user.college_id).with_for_update())
    if not row: raise HTTPException(404, "Activity not found")
    part = db.scalar(select(ActivityParticipant).where(ActivityParticipant.activity_id == row.id, ActivityParticipant.student_id == user.id))
    if not part: return
    if row.leader_id == user.id:
        row.leader_id = None
        admins = db.scalars(select(User).where(User.college_id == row.college_id, User.role == "college_admin", User.status == "active")).all()
        for admin in admins:
            db.add(Notification(user_id=admin.id, college_id=row.college_id, title="Team leader needed", body=f"The leader withdrew from {row.title}; assign a new leader.", kind="activity"))
    was_registered = part.state == "registered"; db.delete(part); db.flush()
    if was_registered:
        next_up = db.scalar(select(ActivityParticipant).where(ActivityParticipant.activity_id == row.id, ActivityParticipant.state == "waitlisted").order_by(ActivityParticipant.created_at, ActivityParticipant.id).with_for_update().limit(1))
        if next_up:
            next_up.state = "registered"
            db.add(Notification(user_id=next_up.student_id, college_id=row.college_id, title="Spot available", body=f"You moved off the waitlist for {row.title}.", kind="activity"))
    db.commit()

@router.put("/activities/{activity_id}/leader/{student_id}")
def assign_leader(activity_id: str, student_id: str, db: Session = Depends(get_db), user: User = Depends(allow_roles("college_admin"))):
    row = db.scalar(select(Activity).where(Activity.id == activity_id, Activity.college_id == user.college_id))
    participant = db.scalar(select(ActivityParticipant).where(ActivityParticipant.activity_id == activity_id, ActivityParticipant.student_id == student_id, ActivityParticipant.college_id == user.college_id, ActivityParticipant.state == "registered"))
    if not row or not participant: raise HTTPException(404, "Activity or registered student not found")
    db.execute(ActivityParticipant.__table__.update().where(ActivityParticipant.activity_id == activity_id).values(is_leader=False))
    participant.is_leader = True; row.leader_id = student_id
    db.add(Notification(user_id=student_id, college_id=row.college_id, title="Team leader assigned", body=f"You are now the leader for {row.title}.", kind="activity"))
    db.commit(); return {"leader_id": student_id}

@router.post("/activities/{activity_id}/start")
def start_activity(activity_id: str, db: Session = Depends(get_db), user: User = Depends(allow_roles("student", "college_admin"))):
    row = db.scalar(select(Activity).where(Activity.id == activity_id, Activity.college_id == user.college_id))
    if not row: raise HTTPException(404, "Activity not found")
    if user.role == "student" and row.leader_id != user.id: raise HTTPException(403, "Only the assigned team leader can start this activity")
    if row.status != "approved": raise HTTPException(409, "Only approved activities can be started")
    row.status = "ongoing"; audit(db, user, "activity.started", "activity", row.id); db.commit(); db.refresh(row); return _activity_out(row, db)

@router.patch("/activities/{activity_id}/progress")
def update_activity_progress(activity_id: str, payload: ActivityProgressUpdate, db: Session = Depends(get_db), user: User = Depends(allow_roles("student", "college_admin"))):
    row = db.scalar(select(Activity).where(Activity.id == activity_id, Activity.college_id == user.college_id))
    if not row: raise HTTPException(404, "Activity not found")
    if user.role == "student" and row.leader_id != user.id: raise HTTPException(403, "Only the assigned team leader can update progress")
    if row.status not in ("ongoing", "rework"): raise HTTPException(409, "Progress can only be changed while an activity is ongoing")
    row.progress = payload.progress; audit(db, user, "activity.progress_updated", "activity", row.id, str(payload.progress)); db.commit(); db.refresh(row); return _activity_out(row, db)

@router.get("/volunteers")
def list_volunteers(db: Session = Depends(get_db), user: User = Depends(allow_roles("college_admin", "student"))):
    q = select(ActivityParticipant, Activity, User).join(Activity, Activity.id == ActivityParticipant.activity_id).join(User, User.id == ActivityParticipant.student_id).where(ActivityParticipant.college_id == user.college_id, ActivityParticipant.state == "registered").order_by(Activity.activity_date, User.name)
    return [{"activityId": a.id, "activityTitle": a.title, "studentId": person.id, "name": person.name, "isLeader": part.is_leader, "status": a.status} for part, a, person in db.execute(q).all()]

@router.post("/activities/{activity_id}/evidence", status_code=201)
def submit_evidence(activity_id: str, payload: EvidenceCreate, db: Session = Depends(get_db), user: User = Depends(allow_roles("student"))):
    activity = db.scalar(select(Activity).where(Activity.id == activity_id, Activity.college_id == user.college_id))
    if not activity: raise HTTPException(404, "Activity not found")
    if activity.leader_id != user.id: raise HTTPException(403, "Only the assigned team leader can submit evidence")
    if activity.status not in ("ongoing", "rework"): raise HTTPException(409, "Evidence cannot be submitted in this state")
    image_paths = [stored_image_path(key, activity.college_id) for key in (payload.before_key, payload.during_key, payload.after_key)]
    if not all(image_paths): raise HTTPException(400, "Evidence images must be uploaded to your college storage first")
    parts = db.scalars(select(ActivityParticipant).where(ActivityParticipant.activity_id == activity.id, ActivityParticipant.state == "registered")).all()
    ids = {p.student_id for p in parts}
    if not set(payload.attended_student_ids).issubset(ids): raise HTTPException(400, "Attendance includes an unregistered participant")
    for p in parts: p.attended = p.student_id in payload.attended_student_ids
    ev = ActivityEvidence(activity_id=activity.id, college_id=activity.college_id, submitted_by=user.id, before_key=payload.before_key, during_key=payload.during_key, after_key=payload.after_key, description=payload.description)
    activity.status = "awaiting_verification"; activity.progress = 100; db.add(ev); db.commit(); db.refresh(ev); return _evidence_out(ev, db)

@router.get("/evidence")
def list_evidence(db: Session = Depends(get_db), user: User = Depends(current_user)):
    q = select(ActivityEvidence).order_by(ActivityEvidence.created_at.desc())
    if user.role != "super_admin": q = q.where(ActivityEvidence.college_id == user.college_id)
    if user.role == "student": q = q.join(ActivityParticipant, ActivityParticipant.activity_id == ActivityEvidence.activity_id).where(ActivityParticipant.student_id == user.id)
    return [_evidence_out(row, db) for row in db.scalars(q).all()]

@router.get("/evidence/{evidence_id}/image/{kind}")
def get_evidence_image(evidence_id: str, kind: str, db: Session = Depends(get_db), user: User = Depends(current_user)):
    if kind not in ("before", "during", "after"): raise HTTPException(404, "Image not found")
    row = db.get(ActivityEvidence, evidence_id)
    if not row or (user.role != "super_admin" and row.college_id != user.college_id): raise HTTPException(404, "Image not found")
    if user.role == "student" and not db.scalar(select(ActivityParticipant.id).where(ActivityParticipant.activity_id == row.activity_id, ActivityParticipant.student_id == user.id)):
        raise HTTPException(404, "Image not found")
    key = getattr(row, f"{kind}_key")
    path = stored_image_path(key, row.college_id)
    if not path: raise HTTPException(404, "Image not found")
    media = {".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}.get(path.suffix, "application/octet-stream")
    return FileResponse(path, media_type=media, filename=path.name)

@router.post("/evidence/{evidence_id}/review")
def review_evidence(evidence_id: str, payload: EvidenceReview, db: Session = Depends(get_db), user: User = Depends(allow_roles("college_admin"))):
    ev = db.scalar(select(ActivityEvidence).where(ActivityEvidence.id == evidence_id, ActivityEvidence.college_id == user.college_id))
    if not ev: raise HTTPException(404, "Evidence not found")
    if ev.status != "pending": raise HTTPException(409, "Evidence has already been reviewed")
    if payload.decision not in ("approved", "rejected", "rework", "more_evidence"): raise HTTPException(422, "Invalid evidence decision")
    if payload.decision != "approved" and not (payload.reviewer_note or "").strip(): raise HTTPException(422, "A reviewer note is required for this decision")
    activity = db.get(Activity, ev.activity_id); ev.status = payload.decision; ev.reviewer_note = payload.reviewer_note
    if payload.decision == "approved":
        registered = db.scalars(select(ActivityParticipant).where(ActivityParticipant.activity_id == activity.id, ActivityParticipant.state == "registered")).all()
        approved_ids = set(payload.approved_student_ids)
        participant_ids = {p.student_id for p in registered}
        if not approved_ids.issubset(participant_ids): raise HTTPException(422, "Approval includes a student outside this activity")
        policy = reward_policy(db, activity.college_id)
        attendance_pct = round(100 * sum(p.attended for p in registered) / len(registered)) if registered else 0
        if attendance_pct < policy.min_attendance_pct: raise HTTPException(409, f"Attendance is {attendance_pct}%; policy requires at least {policy.min_attendance_pct}%")
        if not any(p.attended and p.student_id in approved_ids for p in registered): raise HTTPException(409, "Approve at least one attended participant")
        for p in registered:
            p.approved = p.attended and p.student_id in approved_ids
            if not p.approved: continue
            duplicate = db.scalar(select(RewardTransaction.id).where(RewardTransaction.student_id == p.student_id, RewardTransaction.activity_id == activity.id))
            if duplicate: continue
            points = round(float(activity.duration_hours) * policy.base_per_hour) + (policy.leader_bonus if p.is_leader else 0)
            student = db.scalar(select(Student).where(Student.user_id == p.student_id));
            if student:
                db.add(RewardTransaction(college_id=activity.college_id, student_id=p.student_id, activity_id=activity.id, delta=points, semester=student.semester, verified_hours=activity.duration_hours, reason=f"Verified participation: {activity.title}"))
                student.points += points; student.verified_hours = float(student.verified_hours) + float(activity.duration_hours)
                db.add(Notification(user_id=p.student_id, college_id=activity.college_id, title="Points awarded", body=f"+{points} points for verified participation in {activity.title}.", kind="reward"))
                for badge in award_badges(db, student):
                    db.add(Notification(user_id=p.student_id, college_id=activity.college_id, title="Badge earned", body=f"You earned the {badge.name} badge.", kind="reward"))
            db.add(Certificate(code=f"CC-{uuid.uuid4().hex[:12].upper()}", college_id=activity.college_id, student_id=p.student_id, activity_id=activity.id, title=f"{activity.title} — Participation", hours=activity.duration_hours))
            db.add(Notification(user_id=p.student_id, college_id=activity.college_id, title="Participation verified", body=f"Your participation in {activity.title} was verified. Certificate issued.", kind="certificate"))
        activity.status = "completed"
    else: activity.status = "rework"
    audit(db, user, "evidence.reviewed", "evidence", ev.id, payload.decision); db.commit(); db.refresh(ev); return _evidence_out(ev, db)

@router.get("/rewards/me")
def my_rewards(db: Session = Depends(get_db), user: User = Depends(allow_roles("student"))):
    rows = db.scalars(select(RewardTransaction).where(RewardTransaction.student_id == user.id).order_by(RewardTransaction.created_at.desc())).all()
    student = db.get(Student, user.id)
    catalog = ensure_badges(db)
    held = set(db.scalars(select(StudentBadge.badge_id).where(StudentBadge.student_id == user.id)).all())
    total = sum(r.delta for r in rows)
    for badge in catalog:
        if total >= badge.threshold and badge.id not in held:
            db.add(StudentBadge(student_id=user.id, badge_id=badge.id)); held.add(badge.id)
    db.commit()
    activities = db.scalar(select(func.count(func.distinct(RewardTransaction.activity_id))).where(RewardTransaction.student_id == user.id, RewardTransaction.activity_id.is_not(None))) or 0
    return {"total": total, "tx": [{"id": t.id, "studentId": t.student_id, "delta": t.delta, "reason": t.reason, "at": t.created_at.isoformat(), "activityId": t.activity_id} for t in rows],
            "badges": [{"id": b.id, "name": b.name, "description": b.description, "threshold": b.threshold, "icon": b.icon, "earned": b.id in held} for b in catalog],
            "next": next(({"id": b.id, "name": b.name, "description": b.description, "threshold": b.threshold, "icon": b.icon} for b in catalog if total < b.threshold), None),
            "hours": float(student.verified_hours) if student else 0, "activities": activities}

@router.get("/rewards/policy")
def get_reward_policy(db: Session = Depends(get_db), user: User = Depends(allow_roles("college_admin"))):
    row = reward_policy(db, user.college_id); db.commit()
    return {"basePerHour": row.base_per_hour, "leaderBonus": row.leader_bonus, "reportResolvedBonus": row.report_resolved_bonus, "minAttendancePct": row.min_attendance_pct}

@router.put("/rewards/policy")
def save_reward_policy(payload: RewardPolicyUpdate, db: Session = Depends(get_db), user: User = Depends(allow_roles("college_admin"))):
    row = reward_policy(db, user.college_id)
    row.base_per_hour = payload.base_per_hour; row.leader_bonus = payload.leader_bonus
    row.report_resolved_bonus = payload.report_resolved_bonus; row.min_attendance_pct = payload.min_attendance_pct
    audit(db, user, "reward_policy.updated", "reward_policy", user.college_id); db.commit()
    return {"basePerHour": row.base_per_hour, "leaderBonus": row.leader_bonus, "reportResolvedBonus": row.report_resolved_bonus, "minAttendancePct": row.min_attendance_pct}

@router.get("/certificates/me")
def my_certificates(db: Session = Depends(get_db), user: User = Depends(allow_roles("student"))):
    rows = db.scalars(select(Certificate).where(Certificate.student_id == user.id).order_by(Certificate.issued_at.desc())).all()
    return [{"id": c.id, "studentId": c.student_id, "title": c.title, "issuedAt": c.issued_at.isoformat(), "code": c.code, "hours": float(c.hours)} for c in rows]

@router.get("/certificates")
def all_certificates(db: Session = Depends(get_db), user: User = Depends(allow_roles("college_admin"))):
    rows = db.execute(select(Certificate, User).join(User, User.id == Certificate.student_id).where(Certificate.college_id == user.college_id).order_by(Certificate.issued_at.desc())).all()
    return [{"id": c.id, "studentId": c.student_id, "studentName": person.name, "title": c.title, "issuedAt": c.issued_at.isoformat(), "code": c.code, "hours": float(c.hours)} for c, person in rows]

@router.get("/certificates/verify/{code}")
def verify_certificate(code: str, db: Session = Depends(get_db)):
    row = db.scalar(select(Certificate).where(Certificate.code == code.strip().upper()))
    if not row: raise HTTPException(404, "Certificate not found")
    student = db.get(User, row.student_id); college = db.get(College, row.college_id)
    return {"valid": True, "id": row.id, "studentId": row.student_id, "code": row.code, "title": row.title, "studentName": student.name, "college": college.name, "hours": float(row.hours), "issuedAt": row.issued_at.isoformat()}

@router.get("/academic")
def list_academic(db: Session = Depends(get_db), user: User = Depends(allow_roles("college_admin", "student"))):
    settings_row = college_settings(db, user.college_id)
    if not settings_row.academic_recognition: return []
    q = select(Student, User).join(User, User.id == Student.user_id)
    q = q.where(Student.college_id == user.college_id)
    if user.role == "student": q = q.where(Student.user_id == user.id)
    result = []
    for student, person in db.execute(q).all():
        records = db.scalars(select(AcademicRecognition).where(AcademicRecognition.student_id == person.id).order_by(AcademicRecognition.semester)).all()
        semesters = {r.semester for r in records} | {student.semester}
        by_semester = {r.semester: r for r in records}
        for semester in sorted(semesters):
            rec = by_semester.get(semester)
            required = float(rec.required_hours) if rec else float(settings_row.required_hours)
            hours = float(db.scalar(select(func.coalesce(func.sum(RewardTransaction.verified_hours), 0)).where(RewardTransaction.student_id == person.id, RewardTransaction.semester == semester)) or 0)
            status = "approved" if rec and rec.status == "approved" else "eligible" if hours >= required else "not_eligible"
            result.append({"student_id": person.id, "name": person.name, "usn": student.usn, "semester": semester, "hours": hours, "required": required, "status": status})
    return result

@router.post("/academic/{student_id}/approve")
def approve_academic(student_id: str, semester: int | None = Query(None, ge=1, le=12), db: Session = Depends(get_db), user: User = Depends(allow_roles("college_admin"))):
    settings_row = college_settings(db, user.college_id)
    if not settings_row.academic_recognition: raise HTTPException(403, "Academic recognition is disabled for this college")
    student = db.scalar(select(Student).where(Student.user_id == student_id, Student.college_id == user.college_id))
    if not student: raise HTTPException(404, "Student not found")
    target_semester = semester or student.semester
    hours = float(db.scalar(select(func.coalesce(func.sum(RewardTransaction.verified_hours), 0)).where(RewardTransaction.student_id == student_id, RewardTransaction.semester == target_semester)) or 0)
    record = db.scalar(select(AcademicRecognition).where(AcademicRecognition.student_id == student_id, AcademicRecognition.semester == target_semester))
    required = float(record.required_hours) if record else float(settings_row.required_hours)
    if hours < required: raise HTTPException(409, "Student has not met the verified-hours requirement")
    if not record:
        record = AcademicRecognition(college_id=student.college_id, student_id=student_id, semester=target_semester, required_hours=settings_row.required_hours)
        db.add(record)
    record.status = "approved"; record.approved_by = user.id; record.approved_at = datetime.now(timezone.utc)
    db.add(Notification(user_id=student_id, college_id=student.college_id, title="Academic recognition approved", body=f"Your verified service hours were approved for semester {target_semester}.", kind="approval"))
    audit(db, user, "academic_recognition.approved", "academic_recognition", record.id); db.commit(); return {"student_id": student_id, "status": "approved", "semester": target_semester}

@router.get("/leaderboards/college")
def college_leaderboard(db: Session = Depends(get_db), user: User = Depends(current_user)):
    q = select(Student, User, func.count(func.distinct(RewardTransaction.activity_id))).join(User, User.id == Student.user_id).outerjoin(RewardTransaction, RewardTransaction.student_id == User.id).where(Student.college_id == user.college_id, User.status == "active").group_by(Student.user_id, User.id).order_by(Student.points.desc(), User.name).limit(100)
    return [{"rank": i, "id": person.id, "name": person.name, "branch": student.branch, "points": student.points, "activities": int(activities), "hours": float(student.verified_hours)} for i, (student, person, activities) in enumerate(db.execute(q).all(), start=1)]

@router.get("/leaderboards/colleges")
def inter_college_leaderboard(db: Session = Depends(get_db), user: User = Depends(current_user)):
    active_students = select(Student.college_id.label("college_id"), func.sum(Student.points).label("points"), func.count(Student.user_id).label("students")).join(User, User.id == Student.user_id).where(User.status == "active").group_by(Student.college_id).subquery()
    q = select(College, func.coalesce(active_students.c.points, 0), func.coalesce(active_students.c.students, 0)).outerjoin(active_students, active_students.c.college_id == College.id).where(College.status == "active")
    values = []
    for college, points, students in db.execute(q).all():
        points = int(points); students = int(students); score = round(points / students * 100, 1) if students else 0
        values.append({"id": college.id, "name": college.name, "city": college.city, "points": points, "students": students, "activities": int(db.scalar(select(func.count(Activity.id)).where(Activity.college_id == college.id, Activity.status == "completed")) or 0), "perCapita": score})
    values.sort(key=lambda x: (-x["perCapita"], x["name"].lower()))
    return [{**row, "rank": rank} for rank, row in enumerate(values, start=1)]

@router.get("/challenges")
def list_challenges(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return [challenge_out(row, db) for row in db.scalars(select(EnvironmentalChallenge).order_by(EnvironmentalChallenge.month.desc())).all()]

@router.post("/challenges", status_code=201)
def create_challenge(payload: ChallengeCreate, db: Session = Depends(get_db), user: User = Depends(allow_roles("super_admin"))):
    row = EnvironmentalChallenge(**payload.model_dump(), created_by=user.id)
    db.add(row); db.flush(); audit(db, user, "challenge.created", "challenge", row.id); db.commit(); db.refresh(row); return challenge_out(row, db)

@router.get("/notifications")
def list_notifications(db: Session = Depends(get_db), user: User = Depends(current_user)):
    rows = db.scalars(select(Notification).where(Notification.user_id == user.id).order_by(Notification.created_at.desc()).limit(100)).all()
    return [{"id": n.id, "userId": n.user_id, "title": n.title, "body": n.body, "at": n.created_at.isoformat(), "read": n.is_read, "kind": n.kind} for n in rows]

@router.patch("/notifications/{notification_id}/read")
def mark_notification_read(notification_id: str, db: Session = Depends(get_db), user: User = Depends(current_user)):
    row = db.scalar(select(Notification).where(Notification.id == notification_id, Notification.user_id == user.id))
    if not row: raise HTTPException(404, "Notification not found")
    row.is_read = True; db.commit(); return {"id": row.id, "is_read": row.is_read}

@router.patch("/notifications/read-all")
def mark_all_notifications_read(db: Session = Depends(get_db), user: User = Depends(current_user)):
    db.query(Notification).filter(Notification.user_id == user.id, Notification.is_read.is_(False)).update({Notification.is_read: True}, synchronize_session=False)
    db.commit(); return {"read": True}

@router.get("/college-settings")
def get_college_settings(db: Session = Depends(get_db), user: User = Depends(allow_roles("college_admin"))):
    row = college_settings(db, user.college_id); db.commit()
    return {"allowProposals": row.allow_proposals, "autoWaitlist": row.auto_waitlist, "academicRecognition": row.academic_recognition, "requiredHours": row.required_hours}

@router.put("/college-settings")
def save_college_settings(payload: CollegeSettingsUpdate, db: Session = Depends(get_db), user: User = Depends(allow_roles("college_admin"))):
    row = college_settings(db, user.college_id)
    row.allow_proposals = payload.allow_proposals; row.auto_waitlist = payload.auto_waitlist
    row.academic_recognition = payload.academic_recognition; row.required_hours = payload.required_hours
    audit(db, user, "college_settings.updated", "college_settings", user.college_id); db.commit()
    return {"allowProposals": row.allow_proposals, "autoWaitlist": row.auto_waitlist, "academicRecognition": row.academic_recognition, "requiredHours": row.required_hours}

@router.get("/map")
def map_data(db: Session = Depends(get_db), user: User = Depends(current_user)):
    reports_q = select(EnvironmentalReport); activities_q = select(Activity)
    if user.role != "super_admin":
        reports_q = reports_q.where(EnvironmentalReport.college_id == user.college_id)
        activities_q = activities_q.where(Activity.college_id == user.college_id)
    reports = db.scalars(reports_q).all(); activities = db.scalars(activities_q.where(Activity.status.notin_(["proposed", "rejected"]), (Activity.latitude != 0) | (Activity.longitude != 0))).all()
    return {"reports": [_report_out(report, db) for report in reports], "activities": [_activity_out(activity, db) for activity in activities]}

@router.get("/analytics")
def analytics(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return build_analytics(db, None if user.role == "super_admin" else user.college_id)

@router.get("/analytics/platform")
def platform_analytics(db: Session = Depends(get_db), user: User = Depends(allow_roles("super_admin"))):
    active = db.scalar(select(func.count(College.id)).where(College.status == "active")) or 0
    pending = db.scalar(select(func.count(College.id)).where(College.status == "pending")) or 0
    students = db.scalar(select(func.count(Student.user_id)).join(User, User.id == Student.user_id).join(College, College.id == Student.college_id).where(College.status == "active", User.status == "active")) or 0
    activities = db.scalar(select(func.count(Activity.id)).join(College, College.id == Activity.college_id).where(College.status == "active")) or 0
    points = db.scalar(select(func.coalesce(func.sum(Student.points), 0)).join(College, College.id == Student.college_id).where(College.status == "active")) or 0
    return {"colleges": int(active), "pending": int(pending), "students": int(students), "activities": int(activities), "points": int(points), "openDisputes": 0}

@router.get("/ai/reports/{report_id}/classification")
def classify_report(report_id: str, db: Session = Depends(get_db), user: User = Depends(current_user)):
    row = db.get(EnvironmentalReport, report_id)
    if not row or (user.role != "super_admin" and row.college_id != user.college_id): raise HTTPException(404, "Report not found")
    suggestion = recommend_category(f"{row.title} {row.description}")
    return {"reportId": row.id, "currentCategory": row.category, **suggestion,
            "imageHashAvailable": bool(row.image_hash), "duplicateOf": row.duplicate_of,
            "disclaimer": "This is a recommendation only. A college administrator makes the final decision."}

@router.get("/ai/evidence/{evidence_id}/comparison")
def compare_evidence(evidence_id: str, db: Session = Depends(get_db), user: User = Depends(current_user)):
    row = db.get(ActivityEvidence, evidence_id)
    if not row or (user.role != "super_admin" and row.college_id != user.college_id): raise HTTPException(404, "Evidence not found")
    before = stored_image_path(row.before_key, row.college_id); after = stored_image_path(row.after_key, row.college_id)
    if not before or not after: raise HTTPException(404, "Evidence image not found")
    return {**compare_images(before, after), "evidenceId": row.id, "humanReviewRequired": True}

@router.post("/uploads", status_code=201)
async def upload_image(file: UploadFile = File(...), user: User = Depends(current_user)):
    allowed = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}
    if file.content_type not in allowed: raise HTTPException(415, "Upload a JPG, PNG or WebP image")
    data = await file.read(settings.max_upload_mb * 1024 * 1024 + 1)
    if len(data) > settings.max_upload_mb * 1024 * 1024: raise HTTPException(413, "Image exceeds upload limit")
    expected_format = {"image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WEBP"}[file.content_type]
    try:
        with Image.open(BytesIO(data)) as image:
            if image.format != expected_format: raise HTTPException(415, "File contents do not match the image type")
            if image.width * image.height > 40_000_000: raise HTTPException(413, "Image dimensions exceed the 40 megapixel limit")
            image.verify()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise HTTPException(415, "File contents are not a supported image")
    # Local development storage; replace with private Supabase bucket in deployment.
    key = f"{user.college_id or 'platform'}/{uuid.uuid4().hex}{allowed[file.content_type]}"
    target = os.path.join(settings.upload_dir, key.replace("/", os.sep)); os.makedirs(os.path.dirname(target), exist_ok=True)
    with open(target, "wb") as out: out.write(data)
    return {"key": key}
