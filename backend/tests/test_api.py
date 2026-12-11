from io import BytesIO
from PIL import Image
from fastapi.testclient import TestClient
from app.main import app


def png_bytes(pattern="checker"):
    image = Image.new("RGB", (16, 16))
    for y in range(16):
        for x in range(16):
            on = (x // 2 % 2 == 0) if pattern == "vertical" else ((y // 2) % 2 == 0 if pattern == "horizontal" else (x // 2 + y // 2) % 2 == 0)
            value = 240 if on else 20
            image.putpixel((x, y), (value, value, value))
    buffer = BytesIO(); image.save(buffer, format="PNG"); return buffer.getvalue()


def test_api_exposes_versioned_workflow_routes():
    paths = app.openapi()["paths"]
    assert "/api/v1/auth/login" in paths
    assert "/api/v1/reports" in paths
    assert "/api/v1/activities/{activity_id}/join" in paths
    assert "/api/v1/evidence/{evidence_id}/review" in paths
    response = TestClient(app).get("/health")
    assert response.status_code == 200 and response.headers["x-content-type-options"] == "nosniff"


def test_college_admin_cannot_read_another_colleges_reports(client):
    student_token = client.post("/api/v1/auth/login", json={"email": "student@one.edu", "password": "student-password-123"}).json()["access_token"]
    uploaded = client.post("/api/v1/uploads", headers={"Authorization": f"Bearer {student_token}"}, files={"file": ("campus.png", png_bytes(), "image/png")})
    assert uploaded.status_code == 201
    report = client.post("/api/v1/reports", headers={"Authorization": f"Bearer {student_token}"}, json={
        "title": "Waste near the main walkway", "description": "Garbage accumulation is blocking the walking route.",
        "category": "Garbage accumulation", "latitude": 12.97, "longitude": 77.59,
        "location_label": "Main walkway", "image_key": uploaded.json()["key"],
    })
    assert report.status_code == 201
    second_image = client.post("/api/v1/uploads", headers={"Authorization": f"Bearer {student_token}"}, files={"file": ("other.png", png_bytes(), "image/png")}).json()["key"]
    duplicate_report = client.post("/api/v1/reports", headers={"Authorization": f"Bearer {student_token}"}, json={
        "title": "Another garbage report", "description": "Garbage accumulation beside the campus walkway.",
        "category": "Garbage accumulation", "latitude": 12.9704, "longitude": 77.5902,
        "location_label": "Walkway end", "image_key": second_image,
    })
    assert duplicate_report.status_code == 201 and duplicate_report.json()["duplicateOf"] == report.json()["id"]
    other_admin_token = client.post("/api/v1/auth/login", json={"email": "admin@two.edu", "password": "admin-password-456"}).json()["access_token"]
    other_image = client.post("/api/v1/uploads", headers={"Authorization": f"Bearer {other_admin_token}"}, files={"file": ("private.png", png_bytes("vertical"), "image/png")}).json()["key"]
    forged_key = f"college-one/../{other_image}"
    forged = client.post("/api/v1/reports", headers={"Authorization": f"Bearer {student_token}"}, json={
        "title": "A forged image report", "description": "Garbage found near the north gate.", "category": "Garbage accumulation",
        "latitude": 12.99, "longitude": 77.61, "location_label": "North gate", "image_key": forged_key,
    })
    assert forged.status_code == 400
    ai = client.get(f"/api/v1/ai/reports/{report.json()['id']}/classification", headers={"Authorization": f"Bearer {student_token}"}).json()
    assert ai["recommendedCategory"] == "Garbage accumulation" and ai["requiresHumanReview"] is True
    analytics = client.get("/api/v1/analytics", headers={"Authorization": f"Bearer {student_token}"}).json()
    assert analytics["totals"]["reports"] == 2 and analytics["hotspots"][0]["count"] == 2
    assert len(analytics["monthly"]) == 6
    map_data = client.get("/api/v1/map", headers={"Authorization": f"Bearer {student_token}"}).json()
    assert len(map_data["reports"]) == 2
    other_admin = other_admin_token
    assert client.get("/api/v1/analytics", headers={"Authorization": f"Bearer {other_admin}"}).json()["totals"]["reports"] == 0
    assert client.get("/api/v1/map", headers={"Authorization": f"Bearer {other_admin}"}).json()["reports"] == []
    super_token = client.post("/api/v1/auth/login", json={"email": "super@civiccare.org", "password": "super-password-123"}).json()["access_token"]
    assert client.get("/api/v1/analytics/platform", headers={"Authorization": f"Bearer {super_token}"}).json()["colleges"] == 2
    other_admin = client.post("/api/v1/auth/login", json={"email": "admin@two.edu", "password": "admin-password-456"}).json()["access_token"]
    response = client.patch(f"/api/v1/reports/{report.json()['id']}", headers={"Authorization": f"Bearer {other_admin}"}, json={"status": "under_review"})
    assert response.status_code == 404
    image_path = f"/api/v1{report.json()['image']}"
    denied_image = client.get(image_path, headers={"Authorization": f"Bearer {other_admin}"})
    assert denied_image.status_code == 404
    own_admin = client.post("/api/v1/auth/login", json={"email": "admin@one.edu", "password": "admin-password-123"}).json()["access_token"]
    allowed_image = client.get(image_path, headers={"Authorization": f"Bearer {own_admin}"})
    assert allowed_image.status_code == 200
    assert allowed_image.content.startswith(b"\x89PNG")


def test_activity_proposal_enrollment_waitlist_and_team_leader_flow(client):
    def token(email, password):
        return client.post("/api/v1/auth/login", json={"email": email, "password": password}).json()["access_token"]
    student = token("student@one.edu", "student-password-123")
    student2 = token("student2@one.edu", "student-password-456")
    admin = token("admin@one.edu", "admin-password-123")
    proposal = client.post("/api/v1/activities", headers={"Authorization": f"Bearer {student}"}, json={
        "title": "Campus garden cleanup", "description": "Remove litter and restore the garden path.", "category": "Campus cleanliness",
        "activity_date": "2027-01-12", "activity_time": "09:00", "duration_hours": 2, "venue": "Campus garden",
        "latitude": 12.97, "longitude": 77.59, "capacity": 1,
    })
    assert proposal.status_code == 201 and proposal.json()["status"] == "proposed"
    activity_id = proposal.json()["id"]
    approved = client.patch(f"/api/v1/activities/{activity_id}/status", headers={"Authorization": f"Bearer {admin}"}, json={"status": "approved"})
    assert approved.status_code == 200
    assert client.post(f"/api/v1/activities/{activity_id}/join", headers={"Authorization": f"Bearer {student}"}).json() == {"waitlisted": False}
    assert client.post(f"/api/v1/activities/{activity_id}/join", headers={"Authorization": f"Bearer {student2}"}).json() == {"waitlisted": True}
    assert client.put(f"/api/v1/activities/{activity_id}/leader/student-one", headers={"Authorization": f"Bearer {admin}"}).status_code == 200
    assert client.post(f"/api/v1/activities/{activity_id}/start", headers={"Authorization": f"Bearer {student2}"}).status_code == 403
    assert client.post(f"/api/v1/activities/{activity_id}/start", headers={"Authorization": f"Bearer {student}"}).json()["status"] == "ongoing"
    assert client.patch(f"/api/v1/activities/{activity_id}/progress", headers={"Authorization": f"Bearer {student}"}, json={"progress": 45}).json()["progress"] == 45
    assert client.patch(f"/api/v1/activities/{activity_id}/progress", headers={"Authorization": f"Bearer {student2}"}, json={"progress": 80}).status_code == 403
    assert client.delete(f"/api/v1/activities/{activity_id}/join", headers={"Authorization": f"Bearer {student}"}).status_code == 204
    listing = client.get("/api/v1/activities", headers={"Authorization": f"Bearer {student2}"}).json()
    activity = next(row for row in listing if row["id"] == activity_id)
    assert activity["registered"] == ["student-two"] and activity["waitlist"] == []
    assert client.put(f"/api/v1/activities/{activity_id}/leader/student-two", headers={"Authorization": f"Bearer {admin}"}).status_code == 200
    before = client.post("/api/v1/uploads", headers={"Authorization": f"Bearer {student2}"}, files={"file": ("before.png", png_bytes("vertical"), "image/png")}).json()["key"]
    during = client.post("/api/v1/uploads", headers={"Authorization": f"Bearer {student2}"}, files={"file": ("during.png", png_bytes("checker"), "image/png")}).json()["key"]
    after = client.post("/api/v1/uploads", headers={"Authorization": f"Bearer {student2}"}, files={"file": ("after.png", png_bytes("horizontal"), "image/png")}).json()["key"]
    evidence = client.post(f"/api/v1/activities/{activity_id}/evidence", headers={"Authorization": f"Bearer {student2}"}, json={
        "before_key": before, "during_key": during, "after_key": after,
        "description": "The team removed litter and restored the garden path.", "attended_student_ids": ["student-two"],
    })
    assert evidence.status_code == 201
    assert evidence.json()["visualSimilarity"] is not None and evidence.json()["aiRecommendation"]
    comparison = client.get(f"/api/v1/ai/evidence/{evidence.json()['id']}/comparison", headers={"Authorization": f"Bearer {admin}"}).json()
    assert comparison["available"] is True and comparison["humanReviewRequired"] is True
    evidence_id = evidence.json()["id"]
    assert evidence.json()["participants"][0]["attended"] is True
    denied = client.post(f"/api/v1/evidence/{evidence_id}/review", headers={"Authorization": f"Bearer {admin}"}, json={"decision": "approved", "approved_student_ids": ["student-one"]})
    assert denied.status_code == 422
    reviewed = client.post(f"/api/v1/evidence/{evidence_id}/review", headers={"Authorization": f"Bearer {admin}"}, json={"decision": "approved", "approved_student_ids": ["student-two"]})
    assert reviewed.status_code == 200 and reviewed.json()["status"] == "approved"
    rewards = client.get("/api/v1/rewards/me", headers={"Authorization": f"Bearer {student2}"}).json()
    assert rewards["total"] == 60 and rewards["hours"] == 2
    assert next(b for b in rewards["badges"] if b["name"] == "Green Beginner")["earned"] is True
    certificates = client.get("/api/v1/certificates/me", headers={"Authorization": f"Bearer {student2}"}).json()
    assert len(certificates) == 1
    verified = client.get(f"/api/v1/certificates/verify/{certificates[0]['code']}")
    assert verified.status_code == 200 and verified.json()["valid"] is True
    settings = client.put("/api/v1/college-settings", headers={"Authorization": f"Bearer {admin}"}, json={"allow_proposals": True, "auto_waitlist": True, "academic_recognition": True, "required_hours": 2})
    assert settings.status_code == 200
    recognition = client.get("/api/v1/academic", headers={"Authorization": f"Bearer {admin}"}).json()
    record = next(row for row in recognition if row["student_id"] == "student-two")
    assert record["semester"] == 3 and record["hours"] == 2 and record["status"] == "eligible"
    approved_recognition = client.post("/api/v1/academic/student-two/approve?semester=3", headers={"Authorization": f"Bearer {admin}"})
    assert approved_recognition.status_code == 200 and approved_recognition.json()["status"] == "approved"


def test_phase5_academic_scope_leaderboards_challenges_and_notifications(client):
    def token(email, password):
        return client.post("/api/v1/auth/login", json={"email": email, "password": password}).json()["access_token"]
    student = token("student@one.edu", "student-password-123")
    admin = token("admin@one.edu", "admin-password-123")
    other_admin = token("admin@two.edu", "admin-password-456")
    super_admin = token("super@civiccare.org", "super-password-123")

    academic = client.get("/api/v1/academic", headers={"Authorization": f"Bearer {admin}"}).json()
    assert {row["student_id"] for row in academic} == {"student-one", "student-two"}
    assert client.get("/api/v1/academic", headers={"Authorization": f"Bearer {student}"}).json()[0]["student_id"] == "student-one"
    assert client.post("/api/v1/academic/student-one/approve", headers={"Authorization": f"Bearer {other_admin}"}).status_code == 404

    own_board = client.get("/api/v1/leaderboards/college", headers={"Authorization": f"Bearer {student}"}).json()
    assert {row["id"] for row in own_board} == {"student-one", "student-two"}
    all_colleges = client.get("/api/v1/leaderboards/colleges", headers={"Authorization": f"Bearer {student}"}).json()
    assert {row["id"] for row in all_colleges} == {"college-one", "college-two"}
    assert all(row["perCapita"] == 0 for row in all_colleges)

    created = client.post("/api/v1/challenges", headers={"Authorization": f"Bearer {super_admin}"}, json={
        "title": "January green campus", "description": "Increase verified campus clean-up activity.",
        "month": "2027-01", "metric": "completed activities", "target": 12,
    })
    assert created.status_code == 201 and created.json()["status"] == "upcoming" and created.json()["progress"] == 0
    assert client.get("/api/v1/challenges", headers={"Authorization": f"Bearer {student}"}).json()[0]["id"] == created.json()["id"]

    notes = client.get("/api/v1/notifications", headers={"Authorization": f"Bearer {student}"}).json()
    assert len(notes) == 1 and notes[0]["read"] is False
    assert client.patch("/api/v1/notifications/read-all", headers={"Authorization": f"Bearer {student}"}).status_code == 200
    assert client.get("/api/v1/notifications", headers={"Authorization": f"Bearer {student}"}).json()[0]["read"] is True
    assert client.get("/api/v1/notifications", headers={"Authorization": f"Bearer {other_admin}"}).json() == []
