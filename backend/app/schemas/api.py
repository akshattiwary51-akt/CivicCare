from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class CollegeCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    city: str = Field(min_length=2, max_length=120)
    domain: str = Field(min_length=3, max_length=255)
    contact_email: EmailStr

class StudentRegister(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    password: str = Field(min_length=10, max_length=128)
    college_id: str
    usn: str = Field(pattern=r"^[1-9][A-Z]{2}\d{2}[A-Z]{2}\d{3}$")
    branch: str = Field(min_length=2, max_length=100)
    semester: int = Field(ge=1, le=12)

    @field_validator("usn", mode="before")
    @classmethod
    def normalize_usn(cls, v): return str(v).upper()

class CollegeAdminCreate(BaseModel):
    college_id: str
    name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    temporary_password: str = Field(min_length=12, max_length=128)

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    email: EmailStr
    role: str
    college_id: str | None

class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut

class ReportCreate(BaseModel):
    title: str = Field(min_length=4, max_length=200)
    description: str = Field(min_length=10, max_length=5000)
    category: str = Field(max_length=80)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    location_label: str = Field(min_length=2, max_length=240)
    image_key: str | None = Field(default=None, max_length=500)

class ReportUpdate(BaseModel):
    status: str
    admin_note: str | None = Field(default=None, max_length=3000)

class ActivityCreate(BaseModel):
    title: str = Field(min_length=4, max_length=200)
    description: str = Field(min_length=10, max_length=5000)
    category: str = Field(max_length=80)
    activity_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    activity_time: str = Field(pattern=r"^\d{2}:\d{2}$")
    duration_hours: float = Field(gt=0, le=24)
    venue: str = Field(min_length=2, max_length=240)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    capacity: int = Field(ge=1, le=1000)
    report_id: str | None = None

class ActivityStatusUpdate(BaseModel):
    status: str

class ActivityProgressUpdate(BaseModel):
    progress: int = Field(ge=0, le=100)

class EvidenceCreate(BaseModel):
    before_key: str = Field(min_length=1, max_length=500)
    during_key: str = Field(min_length=1, max_length=500)
    after_key: str = Field(min_length=1, max_length=500)
    description: str = Field(min_length=10, max_length=5000)
    attended_student_ids: list[str] = Field(min_length=1, max_length=100)

class EvidenceReview(BaseModel):
    decision: str
    approved_student_ids: list[str] = Field(default_factory=list)
    reviewer_note: str | None = Field(default=None, max_length=3000)

class RewardPolicyUpdate(BaseModel):
    base_per_hour: int = Field(ge=0, le=1000)
    leader_bonus: int = Field(ge=0, le=1000)
    report_resolved_bonus: int = Field(ge=0, le=1000)
    min_attendance_pct: int = Field(ge=0, le=100)

class ChallengeCreate(BaseModel):
    title: str = Field(min_length=5, max_length=200)
    description: str = Field(min_length=15, max_length=3000)
    month: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    metric: str = Field(min_length=2, max_length=60)
    target: int = Field(ge=1, le=100000000)

class AcademicApproval(BaseModel):
    semester: int = Field(ge=1, le=12)

class CollegeSettingsUpdate(BaseModel):
    allow_proposals: bool
    auto_waitlist: bool
    academic_recognition: bool
    required_hours: int = Field(ge=1, le=1000)
