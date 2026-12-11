from collections import Counter, defaultdict
from datetime import date
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.entities import EnvironmentalReport, Activity, ActivityParticipant, Student, RewardTransaction


def _month_keys(today: date | None = None):
    current = today or date.today()
    index = current.year * 12 + current.month - 1
    return [((index + shift) // 12, (index + shift) % 12 + 1) for shift in range(-5, 1)]


def _key(value):
    return (value.year, value.month) if value else None


def build_analytics(db: Session, college_id: str | None = None):
    reports_q = select(EnvironmentalReport)
    activities_q = select(Activity)
    participants_q = select(ActivityParticipant)
    students_q = select(Student)
    ledger_q = select(RewardTransaction)
    if college_id:
        reports_q = reports_q.where(EnvironmentalReport.college_id == college_id)
        activities_q = activities_q.where(Activity.college_id == college_id)
        participants_q = participants_q.where(ActivityParticipant.college_id == college_id)
        students_q = students_q.where(Student.college_id == college_id)
        ledger_q = ledger_q.where(RewardTransaction.college_id == college_id)
    reports = db.scalars(reports_q).all()
    activities = db.scalars(activities_q).all()
    participants = db.scalars(participants_q).all()
    students = db.scalars(students_q).all()
    ledger = db.scalars(ledger_q).all()

    by_category = Counter(row.category for row in reports)
    by_status = Counter(row.status.replace("_", " ") for row in reports)
    monthly = {key: {"reports": 0, "resolved": 0, "participation": 0} for key in _month_keys()}
    for row in reports:
        key = _key(row.created_at)
        if key in monthly: monthly[key]["reports"] += 1
        key = _key(row.resolved_at)
        if key in monthly: monthly[key]["resolved"] += 1
    for row in ledger:
        if row.activity_id:
            key = _key(row.created_at)
            if key in monthly: monthly[key]["participation"] += 1
    monthly_rows = [{"month": date(year, month, 1).strftime("%b"), **monthly[(year, month)]} for year, month in _month_keys()]

    cells = defaultdict(list)
    for report in reports:
        cell = (round(float(report.latitude), 3), round(float(report.longitude), 3))
        cells[cell].append(report)
    hotspots = []
    for (lat_cell, lng_cell), rows in cells.items():
        if len(rows) < 2: continue
        labels = Counter(r.location_label for r in rows)
        hotspots.append({"label": labels.most_common(1)[0][0], "count": len(rows),
                         "lat": round(sum(float(r.latitude) for r in rows) / len(rows), 6),
                         "lng": round(sum(float(r.longitude) for r in rows) / len(rows), 6)})
    hotspots.sort(key=lambda h: (-h["count"], h["label"].lower()))

    resolved = sum(row.status == "resolved" for row in reports)
    completed = sum(row.status == "completed" for row in activities)
    hours = sum(float(row.verified_hours) for row in students)
    return {
        "totals": {"reports": len(reports), "resolved": resolved, "activities": len(activities), "completed": completed,
                   "volunteers": len({p.student_id for p in participants if p.approved}), "hours": round(hours, 2),
                   "resolutionRate": round(resolved / len(reports) * 100) if reports else 0},
        "byCategory": [{"name": name, "value": value} for name, value in sorted(by_category.items())],
        "byStatus": [{"name": name, "value": value} for name, value in sorted(by_status.items())],
        "monthly": monthly_rows, "hotspots": hotspots,
    }

