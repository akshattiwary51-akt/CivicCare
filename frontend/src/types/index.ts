export type Role = 'super_admin' | 'college_admin' | 'student'

export type Category =
  | 'Garbage accumulation' | 'Plastic pollution' | 'Overflowing dustbins' | 'Water leakage'
  | 'Water wastage' | 'Electricity wastage' | 'Poor sanitation' | 'Recycling issues'
  | 'Tree plantation requirement' | 'Campus cleanliness' | 'Other environmental issue'

export type ReportStatus = 'submitted' | 'under_review' | 'accepted' | 'in_progress' | 'resolved' | 'rejected'
export type ActivityStatus = 'proposed' | 'approved' | 'ongoing' | 'awaiting_verification' | 'completed' | 'rejected' | 'rework'
export type EvidenceStatus = 'pending' | 'approved' | 'rejected' | 'more_evidence' | 'rework'

export interface College {
  id: string; name: string; city: string; students: number; status: 'pending' | 'active' | 'suspended'
  points: number; activities: number; lat: number; lng: number; registeredOn: string; contactEmail: string; domain: string
}
export interface User { id: string; name: string; email: string; role: Role; collegeId: string | null; usn?: string }
export interface Student {
  id: string; collegeId: string; name: string; usn: string; email: string; branch: string; semester: number
  status: 'pending' | 'active' | 'suspended'; points: number; hours: number; activities: number
}
export interface Report {
  id: string; collegeId: string; title: string; description: string; category: Category; status: ReportStatus
  reporterId: string; reporterName: string; lat: number; lng: number; locationLabel: string
  createdAt: string; image: string; duplicateOf?: string; adminNote?: string
}
export interface Activity {
  id: string; collegeId: string; title: string; description: string; category: Category; status: ActivityStatus
  date: string; time: string; durationHours: number; venue: string; lat: number; lng: number
  capacity: number; registered: string[]; waitlist: string[]; leaderId?: string; leaderName?: string
  createdById: string; points: number; progress: number; reportId?: string
}
export interface Evidence {
  id: string; activityId: string; collegeId: string; activityTitle: string; submittedBy: string; submittedAt: string
  status: EvidenceStatus; before: string; during: string; after: string; description: string
  participants: { studentId: string; name: string; attended: boolean; approved: boolean }[]; reviewerNote?: string
  visualSimilarity?: number | null; aiRecommendation?: string
}
export interface PointTx { id: string; studentId: string; delta: number; reason: string; at: string; activityId?: string }
export interface Badge { id: string; name: string; description: string; threshold: number; icon: string }
export interface Certificate { id: string; studentId: string; title: string; issuedAt: string; code: string; hours: number }
export interface Notification { id: string; userId: string; title: string; body: string; at: string; read: boolean; kind: 'activity' | 'reward' | 'approval' | 'certificate' | 'reminder' }
export interface Challenge { id: string; title: string; description: string; month: string; metric: string; target: number; progress: number; status: 'active' | 'upcoming' | 'ended' }
export interface Dispute { id: string; collegeId: string; subject: string; raisedBy: string; status: 'open' | 'resolved'; at: string; detail: string }
export interface RewardPolicy { basePerHour: number; leaderBonus: number; reportResolvedBonus: number; minAttendancePct: number }
export interface AcademicRecord { studentId: string; name: string; usn: string; semester: number; hours: number; required: number; status: 'not_eligible' | 'eligible' | 'approved' }
