/**
 * Mock API layer. Stands in for the FastAPI backend (not built in this phase).
 * Every function derives role and college from the stored session — never from caller-supplied
 * arguments — mirroring how the real backend must behave. Swap bodies for fetch() calls later.
 */
import * as seed from './seed'
import type {
  Activity, AcademicRecord, Category, Certificate, Challenge, College, Evidence, EvidenceStatus, Notification, Report, ReportStatus, RewardPolicy, Role, Student, User,
} from '@/types'

const db = {
  colleges: structuredClone(seed.colleges), users: structuredClone(seed.users), students: structuredClone(seed.students),
  reports: structuredClone(seed.reports), activities: structuredClone(seed.activities), evidence: structuredClone(seed.evidence),
  tx: structuredClone(seed.pointTx), certificates: structuredClone(seed.certificates), notifications: structuredClone(seed.notifications),
  challenges: structuredClone(seed.challenges), disputes: structuredClone(seed.disputes), policy: structuredClone(seed.policy),
  academic: structuredClone(seed.academic), settings: { allowRegistrations: true, requireEmailDomain: true, maxUploadMb: 5, maintenance: false },
  collegeSettings: { allowProposals: true, autoWaitlist: true, academicRecognition: true, requiredHours: 30 },
}
const wait = <T,>(v: T, ms = 250) => new Promise<T>(r => setTimeout(() => r(structuredClone(v)), ms))
let seq = 1000
const nid = (p: string) => `${p}${++seq}`

export class ApiError extends Error { status: number; constructor(status: number, m: string) { super(m); this.status = status } }
const SESSION_KEY = 'civiccare.session'
const TOKEN_KEY = 'civiccare.accessToken'
const API_BASE = import.meta.env.VITE_CIVICCARE_API_URL?.replace(/\/$/, '') ?? ''
export const isBackendConfigured = Boolean(API_BASE)
const imageUrls = new Map<string, string>()
const apiRequest = async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
  const headers = new Headers(init.headers)
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  const response = await fetch(`${API_BASE}${path}`, { ...init, headers })
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: string } | null
    throw new ApiError(response.status, body?.detail ?? `Request failed (${response.status}).`)
  }
  return (response.status === 204 ? undefined : response.json()) as Promise<T>
}
const uploadImageData = async (dataUrl: string, filename: string): Promise<string> => {
  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/)
  if (!match) throw new ApiError(400, 'Choose a valid JPG, PNG or WebP image.')
  const bytes = Uint8Array.from(atob(match[2]), c => c.charCodeAt(0))
  const extension = match[1].split('/')[1] === 'jpeg' ? 'jpg' : match[1].split('/')[1]
  const form = new FormData(); form.append('file', new Blob([bytes], { type: match[1] }), `${filename}.${extension}`)
  const uploaded = await apiRequest<{ key: string }>('/uploads', { method: 'POST', body: form })
  return uploaded.key
}
const mapReport = async (row: Record<string, unknown>): Promise<Report> => {
  let image = ''
  if (row.image) {
    const imagePath = String(row.image)
    image = imageUrls.get(imagePath) ?? ''
    if (!image) {
      const res = await fetch(`${API_BASE}${imagePath}`, { headers: { Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY) ?? ''}` } })
      if (res.ok) { image = URL.createObjectURL(await res.blob()); imageUrls.set(imagePath, image) }
    }
  }
  return { id: String(row.id), collegeId: String(row.collegeId), title: String(row.title), description: String(row.description), category: row.category as Category,
    status: row.status as ReportStatus, reporterId: String(row.reporterId), reporterName: String(row.reporterName), lat: Number(row.lat), lng: Number(row.lng),
    locationLabel: String(row.locationLabel), createdAt: String(row.createdAt), image, duplicateOf: row.duplicateOf ? String(row.duplicateOf) : undefined, adminNote: row.adminNote ? String(row.adminNote) : undefined }
}
const mapActivity = (row: Record<string, unknown>): Activity => ({
  id: String(row.id), collegeId: String(row.collegeId ?? row.college_id), title: String(row.title), description: String(row.description),
  category: row.category as Category, status: row.status as Activity['status'], date: String(row.date ?? row.activity_date), time: String(row.time ?? row.activity_time),
  durationHours: Number(row.durationHours ?? row.duration_hours), venue: String(row.venue), lat: Number(row.lat ?? row.latitude ?? 0), lng: Number(row.lng ?? row.longitude ?? 0),
  capacity: Number(row.capacity), registered: (row.registered as string[]) ?? [], waitlist: (row.waitlist as string[]) ?? [], leaderId: (row.leaderId ?? row.leader_id) as string | undefined,
  leaderName: row.leaderName as string | undefined, createdById: String(row.createdById ?? row.created_by_id), points: Number(row.points), progress: Number(row.progress), reportId: (row.reportId ?? row.report_id) as string | undefined,
})
const mapEvidence = async (row: Record<string, unknown>): Promise<Evidence> => {
  const getImage = async (value: unknown) => {
    const path = String(value ?? '')
    if (!path) return ''
    let url = imageUrls.get(path) ?? ''
    if (!url) {
      const response = await fetch(`${API_BASE}${path}`, { headers: { Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY) ?? ''}` } })
      if (response.ok) { url = URL.createObjectURL(await response.blob()); imageUrls.set(path, url) }
    }
    return url
  }
  const participants = (row.participants as Evidence['participants']) ?? []
  return { id: String(row.id), activityId: String(row.activityId), collegeId: String(row.collegeId), activityTitle: String(row.activityTitle),
    submittedBy: String(row.submittedBy), submittedAt: String(row.submittedAt), status: row.status as EvidenceStatus,
    before: await getImage(row.before), during: await getImage(row.during), after: await getImage(row.after),
    description: String(row.description), reviewerNote: row.reviewerNote ? String(row.reviewerNote) : undefined,
    visualSimilarity: typeof row.visualSimilarity === 'number' ? row.visualSimilarity : null,
    aiRecommendation: row.aiRecommendation ? String(row.aiRecommendation) : undefined, participants }
}
export const getSession = (): User | null => {
  try { const v = localStorage.getItem(SESSION_KEY); return v ? JSON.parse(v) : null } catch { return null }
}
function need(...roles: Role[]): User {
  const s = getSession()
  if (!s) throw new ApiError(401, 'Please sign in.')
  if (roles.length && !roles.includes(s.role)) throw new ApiError(403, 'You do not have permission to do that.')
  return s
}
const cid = (u: User) => { if (!u.collegeId) throw new ApiError(403, 'No college context.'); return u.collegeId }
const inCollege = <T extends { collegeId: string }>(rows: T[], u: User) => u.role === 'super_admin' ? rows : rows.filter(r => r.collegeId === u.collegeId)
const guard = async <T,>(fn: () => T): Promise<T> => { await wait(0, 180); return wait(fn(), 120) }

// ---------- auth ----------
export const login = async (email: string, password: string) => {
  if (API_BASE) {
    const result = await apiRequest<{ access_token: string; user: { id: string; name: string; email: string; role: User['role']; college_id: string | null } }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
    const u: User = { id: result.user.id, name: result.user.name, email: result.user.email, role: result.user.role, collegeId: result.user.college_id }
    localStorage.setItem(TOKEN_KEY, result.access_token); localStorage.setItem(SESSION_KEY, JSON.stringify(u)); return u
  }
  await wait(0, 400)
  const u = db.users.find(x => x.email.toLowerCase() === email.toLowerCase() && x.password === password)
  if (!u) throw new ApiError(401, 'Invalid email or password.')
  if (u.role === 'student') {
    const st = db.students.find(s => s.id === u.id)
    if (st?.status === 'pending') throw new ApiError(403, 'Your registration is awaiting approval by your college administrator.')
    if (st?.status === 'suspended') throw new ApiError(403, 'Your account is suspended.')
  }
  const { password: _p, ...safe } = u; void _p
  localStorage.setItem(SESSION_KEY, JSON.stringify(safe))
  return safe as User
}
export const logout = () => { localStorage.removeItem(SESSION_KEY); localStorage.removeItem(TOKEN_KEY) }
export const USN_RE = /^[1-9][A-Z]{2}\d{2}[A-Z]{2}\d{3}$/
export const registerStudent = async (p: { name: string; email: string; usn: string; collegeId: string; branch: string; semester: number; password: string }) => {
  if (API_BASE) { await apiRequest('/auth/register-student', { method: 'POST', body: JSON.stringify({ ...p, college_id: p.collegeId, collegeId: undefined }) }); return true }
  await wait(0, 500)
  const col = db.colleges.find(c => c.id === p.collegeId && c.status === 'active')
  if (!col) throw new ApiError(400, 'Select an active college.')
  if (!p.email.toLowerCase().endsWith('@' + col.domain)) throw new ApiError(400, `Use your institutional email (@${col.domain}).`)
  if (!USN_RE.test(p.usn.toUpperCase())) throw new ApiError(400, 'USN format looks invalid (e.g. 1GI22CS014).')
  if (db.students.some(s => s.collegeId === p.collegeId && s.usn === p.usn.toUpperCase())) throw new ApiError(409, 'This USN is already registered at your college.')
  if (db.users.some(u => u.email === p.email)) throw new ApiError(409, 'This email is already registered.')
  const id = nid('s')
  db.students.push({ id, collegeId: p.collegeId, name: p.name, usn: p.usn.toUpperCase(), email: p.email, branch: p.branch, semester: p.semester, status: 'pending', points: 0, hours: 0, activities: 0 })
  db.users.push({ id, name: p.name, email: p.email, password: p.password, role: 'student', collegeId: p.collegeId, usn: p.usn.toUpperCase() })
  return true
}
export const registerCollege = async (p: { name: string; city: string; domain: string; contactEmail: string }) => {
  if (API_BASE) { await apiRequest('/auth/register-college', { method: 'POST', body: JSON.stringify({ name: p.name, city: p.city, domain: p.domain, contact_email: p.contactEmail }) }); return true }
  await wait(0, 500)
  if (db.colleges.some(c => c.domain === p.domain)) throw new ApiError(409, 'A college with this email domain already exists.')
  db.colleges.push({ id: nid('c'), name: p.name, city: p.city, domain: p.domain, contactEmail: p.contactEmail, students: 0, status: 'pending', points: 0, activities: 0, lat: 15, lng: 76, registeredOn: new Date().toISOString().slice(0, 10) })
  return true
}
export const requestPasswordReset = async (email: string) => { await wait(0, 400); return !!email }
export const publicColleges = (): Promise<Pick<College, 'id' | 'name' | 'city' | 'domain' | 'points' | 'students' | 'activities'>[]> => API_BASE
  ? apiRequest<Pick<College, 'id' | 'name' | 'city' | 'domain' | 'points' | 'students' | 'activities'>[]>('/colleges/public')
  : guard(() => db.colleges.filter(c => c.status === 'active').map(c => ({ id: c.id, name: c.name, city: c.city, domain: c.domain, points: c.points, students: c.students, activities: c.activities })))

// ---------- reports ----------
export const listReports = async () => {
  if (API_BASE) { const rows = await apiRequest<Record<string, unknown>[]>('/reports'); return Promise.all(rows.map(mapReport)) }
  return guard(() => inCollege(db.reports, need()))
}
export const createReport = async (p: { title: string; description: string; category: Category; lat: number; lng: number; locationLabel: string; image: string }) => {
  if (API_BASE) {
    const imageKey = await uploadImageData(p.image, 'report')
    const row = await apiRequest<Record<string, unknown>>('/reports', { method: 'POST', body: JSON.stringify({ title: p.title, description: p.description, category: p.category, latitude: p.lat, longitude: p.lng, location_label: p.locationLabel, image_key: imageKey }) })
    return mapReport(row)
  }
  const u = need('student')
  await wait(0, 400)
  const dup = db.reports.find(r => r.collegeId === u.collegeId && r.category === p.category && r.status !== 'resolved' && r.status !== 'rejected' && Math.hypot(r.lat - p.lat, r.lng - p.lng) < 0.0008)
  const r: Report = { id: nid('r'), collegeId: cid(u), reporterId: u.id, reporterName: u.name, status: 'submitted', createdAt: new Date().toISOString(), duplicateOf: dup?.id, ...p }
  db.reports.unshift(r)
  return r
}
export const similarReports = (category: Category, lat: number, lng: number) => API_BASE
  ? apiRequest<Record<string, unknown>[]>(`/reports/similar?${new URLSearchParams({ category, latitude: String(lat), longitude: String(lng) })}`).then(rows => Promise.all(rows.map(mapReport)))
  : guard(() => {
    const u = need('student')
    return db.reports.filter(r => r.collegeId === u.collegeId && r.category === category && r.status !== 'resolved' && Math.hypot(r.lat - lat, r.lng - lng) < 0.002)
  })
const REPORT_FLOW: Record<ReportStatus, ReportStatus[]> = {
  submitted: ['under_review', 'rejected'], under_review: ['accepted', 'rejected'], accepted: ['in_progress', 'rejected'],
  in_progress: ['resolved'], resolved: [], rejected: [],
}
export const updateReport = async (id: string, status: ReportStatus, adminNote?: string) => {
  if (API_BASE) {
    const row = await apiRequest<Record<string, unknown>>(`/reports/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ status, admin_note: adminNote }) })
    return mapReport(row)
  }
  const u = need('college_admin'); await wait(0, 250)
  const r = db.reports.find(x => x.id === id && x.collegeId === u.collegeId)
  if (!r) throw new ApiError(404, 'Report not found.')
  if (!REPORT_FLOW[r.status].includes(status)) throw new ApiError(409, `Cannot move a report from ${r.status.replace('_', ' ')} to ${status.replace('_', ' ')}.`)
  r.status = status; if (adminNote) r.adminNote = adminNote
  notify(r.reporterId, 'Report update', `Your report "${r.title}" is now ${status.replace('_', ' ')}.`, 'approval')
  if (status === 'resolved' && !db.tx.some(t => t.reason.startsWith('Report resolved') && t.reason.endsWith(r.title) && t.studentId === r.reporterId)) {
    addPoints(r.reporterId, db.policy.reportResolvedBonus, `Report resolved: ${r.title}`)
  }
  return r
}
export const REPORT_TRANSITIONS = REPORT_FLOW

// ---------- activities ----------
export const listActivities = async () => {
  if (API_BASE) return (await apiRequest<Record<string, unknown>[]>('/activities')).map(mapActivity)
  return guard(() => inCollege(db.activities, need()))
}
export const createActivity = async (p: Pick<Activity, 'title' | 'description' | 'category' | 'date' | 'time' | 'durationHours' | 'venue' | 'capacity'> & { lat?: number; lng?: number }) => {
  if (API_BASE) {
    const row = await apiRequest<Record<string, unknown>>('/activities', { method: 'POST', body: JSON.stringify({ title: p.title, description: p.description, category: p.category, activity_date: p.date, activity_time: p.time, duration_hours: p.durationHours, venue: p.venue, capacity: p.capacity, latitude: p.lat ?? 0, longitude: p.lng ?? 0 }) })
    return mapActivity(row)
  }
  const u = need('student', 'college_admin'); await wait(0, 350)
  if (u.role === 'student' && !db.collegeSettings.allowProposals) throw new ApiError(403, 'Your college is not accepting proposals right now.')
  const a: Activity = {
    id: nid('a'), collegeId: cid(u), status: u.role === 'college_admin' ? 'approved' : 'proposed', lat: p.lat ?? 12.9716, lng: p.lng ?? 77.5946,
    registered: [], waitlist: [], createdById: u.id, points: Math.round(p.durationHours * db.policy.basePerHour), progress: 0, ...p,
  }
  db.activities.unshift(a); return a
}
const ACT_FLOW: Record<string, string[]> = {
  proposed: ['approved', 'rejected'], approved: ['ongoing'], ongoing: ['awaiting_verification'], awaiting_verification: ['completed', 'rework'], rework: ['awaiting_verification'],
}
export const setActivityStatus = async (id: string, status: Activity['status']) => {
  if (API_BASE) return mapActivity(await apiRequest<Record<string, unknown>>(`/activities/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }))
  const u = need('college_admin'); await wait(0, 250)
  const a = db.activities.find(x => x.id === id && x.collegeId === u.collegeId)
  if (!a) throw new ApiError(404, 'Activity not found.')
  if (!(ACT_FLOW[a.status] ?? []).includes(status)) throw new ApiError(409, `Invalid transition: ${a.status} → ${status}.`)
  a.status = status
  notify(a.createdById, 'Activity update', `"${a.title}" is now ${status.replace('_', ' ')}.`, 'approval')
  return a
}
export const joinActivity = async (id: string) => {
  if (API_BASE) return apiRequest<{ waitlisted: boolean }>(`/activities/${encodeURIComponent(id)}/join`, { method: 'POST' })
  const u = need('student'); await wait(0, 300)
  const a = db.activities.find(x => x.id === id && x.collegeId === u.collegeId)
  if (!a) throw new ApiError(404, 'Activity not found.')
  if (a.status !== 'approved' && a.status !== 'ongoing') throw new ApiError(409, 'Registration is not open for this activity.')
  if (a.registered.includes(u.id) || a.waitlist.includes(u.id)) throw new ApiError(409, 'You are already registered.')
  if (a.registered.length >= a.capacity) {
    if (!db.collegeSettings.autoWaitlist) throw new ApiError(409, 'This activity is full.')
    a.waitlist.push(u.id); return { waitlisted: true }
  }
  a.registered.push(u.id); return { waitlisted: false }
}
export const withdrawActivity = async (id: string) => {
  if (API_BASE) { await apiRequest<void>(`/activities/${encodeURIComponent(id)}/join`, { method: 'DELETE' }); return true }
  const u = need('student'); await wait(0, 250)
  const a = db.activities.find(x => x.id === id && x.collegeId === u.collegeId)
  if (!a) throw new ApiError(404, 'Activity not found.')
  a.waitlist = a.waitlist.filter(s => s !== u.id)
  if (a.registered.includes(u.id)) {
    a.registered = a.registered.filter(s => s !== u.id)
    const next = a.waitlist.shift(); if (next) { a.registered.push(next); notify(next, 'Spot available', `You moved off the waiting list for "${a.title}".`, 'activity') }
  }
  return true
}
export const assignLeader = async (activityId: string, studentId: string) => {
  if (API_BASE) return apiRequest<{ leader_id: string }>(`/activities/${encodeURIComponent(activityId)}/leader/${encodeURIComponent(studentId)}`, { method: 'PUT' })
  const u = need('college_admin'); await wait(0, 250)
  const a = db.activities.find(x => x.id === activityId && x.collegeId === u.collegeId)
  const s = db.students.find(x => x.id === studentId && x.collegeId === u.collegeId)
  if (!a || !s) throw new ApiError(404, 'Activity or student not found in your college.')
  if (!a.registered.includes(s.id)) throw new ApiError(409, 'Leader must be a registered volunteer.')
  a.leaderId = s.id; a.leaderName = s.name
  notify(s.id, 'Team leader assigned', `You are team leader for "${a.title}".`, 'activity')
  return a
}
export const updateProgress = async (id: string, progress: number) => {
  if (API_BASE) return mapActivity(await apiRequest<Record<string, unknown>>(`/activities/${encodeURIComponent(id)}/progress`, { method: 'PATCH', body: JSON.stringify({ progress: Math.max(0, Math.min(100, progress)) }) }))
  const u = need('student', 'college_admin'); await wait(0, 200)
  const a = db.activities.find(x => x.id === id && x.collegeId === u.collegeId)
  if (!a) throw new ApiError(404, 'Activity not found.')
  if (u.role === 'student' && a.leaderId !== u.id) throw new ApiError(403, 'Only the team leader can update progress.')
  a.progress = Math.max(0, Math.min(100, progress)); return a
}
export const startActivity = async (id: string) => {
  if (API_BASE) return mapActivity(await apiRequest<Record<string, unknown>>(`/activities/${encodeURIComponent(id)}/start`, { method: 'POST' }))
  const u = need('student', 'college_admin'); await wait(0, 200)
  const a = db.activities.find(x => x.id === id && x.collegeId === u.collegeId)
  if (!a) throw new ApiError(404, 'Activity not found.')
  if (u.role === 'student' && a.leaderId !== u.id) throw new ApiError(403, 'Only the team leader can start the activity.')
  if (a.status !== 'approved') throw new ApiError(409, 'Only approved activities can be started.')
  a.status = 'ongoing'; return a
}
export const listVolunteers = () => API_BASE
  ? apiRequest<{ activityId: string; activityTitle: string; studentId: string; name: string; isLeader: boolean; status: Activity['status'] }[]>('/volunteers')
  : guard(() => {
    const u = need('college_admin', 'student')
    return db.activities.filter(a => a.collegeId === u.collegeId).flatMap(a => a.registered.map(sid => ({
      activityId: a.id, activityTitle: a.title, studentId: sid, name: db.students.find(s => s.id === sid)?.name ?? 'Unknown', isLeader: a.leaderId === sid, status: a.status,
    })))
  })

// ---------- evidence ----------
export const listEvidence = async () => {
  if (API_BASE) return Promise.all((await apiRequest<Record<string, unknown>[]>('/evidence')).map(mapEvidence))
  return guard(() => inCollege(db.evidence, need()))
}
export const submitEvidence = async (p: { activityId: string; before: string; during: string; after: string; description: string; attended: string[] }) => {
  if (API_BASE) {
    const [beforeKey, duringKey, afterKey] = await Promise.all([uploadImageData(p.before, 'before'), uploadImageData(p.during, 'during'), uploadImageData(p.after, 'after')])
    await apiRequest(`/activities/${encodeURIComponent(p.activityId)}/evidence`, { method: 'POST', body: JSON.stringify({ before_key: beforeKey, during_key: duringKey, after_key: afterKey, description: p.description, attended_student_ids: p.attended }) })
    return true as unknown as Evidence
  }
  const u = need('student'); await wait(0, 450)
  const a = db.activities.find(x => x.id === p.activityId && x.collegeId === u.collegeId)
  if (!a) throw new ApiError(404, 'Activity not found.')
  if (a.leaderId !== u.id) throw new ApiError(403, 'Only the assigned team leader can submit evidence.')
  if (a.status !== 'ongoing' && a.status !== 'rework') throw new ApiError(409, 'Evidence can only be submitted for ongoing or rework activities.')
  if (p.attended.length === 0) throw new ApiError(400, 'Mark at least one volunteer as attended.')
  const ev: Evidence = {
    id: nid('e'), activityId: a.id, collegeId: a.collegeId, activityTitle: a.title, submittedBy: u.name, submittedAt: new Date().toISOString(), status: 'pending',
    before: p.before, during: p.during, after: p.after, description: p.description,
    participants: a.registered.map(sid => ({ studentId: sid, name: db.students.find(s => s.id === sid)?.name ?? '', attended: p.attended.includes(sid), approved: false })),
  }
  db.evidence = db.evidence.filter(e => !(e.activityId === a.id && e.status !== 'approved'))
  db.evidence.unshift(ev); a.status = 'awaiting_verification'; a.progress = 100
  return ev
}
export const reviewEvidence = async (id: string, decision: EvidenceStatus, approvedIds: string[], note?: string) => {
  if (API_BASE) {
    const row = await apiRequest<Record<string, unknown>>(`/evidence/${encodeURIComponent(id)}/review`, { method: 'POST', body: JSON.stringify({ decision, approved_student_ids: approvedIds, reviewer_note: note }) })
    return mapEvidence(row)
  }
  const u = need('college_admin'); await wait(0, 350)
  const ev = db.evidence.find(e => e.id === id && e.collegeId === u.collegeId)
  if (!ev) throw new ApiError(404, 'Evidence not found.')
  if (ev.status === 'approved') throw new ApiError(409, 'Already approved.')
  const a = db.activities.find(x => x.id === ev.activityId)!
  ev.reviewerNote = note; ev.status = decision
  if (decision === 'approved') {
    ev.participants.forEach(p => { p.approved = p.attended && approvedIds.includes(p.studentId) })
    a.status = 'completed'
    const award = ev.participants.filter(p => p.approved)
    award.forEach(p => {
      // duplicate-reward prevention: one ledger row per (student, activity)
      if (db.tx.some(t => t.studentId === p.studentId && t.activityId === a.id)) return
      const bonus = p.studentId === a.leaderId ? db.policy.leaderBonus : 0
      addPoints(p.studentId, a.points + bonus, `Verified participation: ${a.title}${bonus ? ' (leader bonus included)' : ''}`, a.id)
      const code = `CC-2026-${(db.colleges.find(c => c.id === a.collegeId)?.domain ?? 'XXX').slice(0, 3).toUpperCase()}-${String(++seq).padStart(5, '0')}`
      db.certificates.unshift({ id: nid('cert'), studentId: p.studentId, title: `${a.title} — Participation`, issuedAt: new Date().toISOString(), code, hours: a.durationHours })
      const st = db.students.find(s => s.id === p.studentId); if (st) { st.hours += a.durationHours; st.activities += 1 }
      notify(p.studentId, 'Certificate ready', `Your certificate for "${a.title}" is available.`, 'certificate')
    })
  } else if (decision === 'rework') a.status = 'rework'
  else if (decision === 'rejected') a.status = 'rework'
  notify(a.leaderId ?? a.createdById, 'Evidence reviewed', `Evidence for "${a.title}": ${decision.replace('_', ' ')}.`, 'approval')
  return ev
}
function addPoints(studentId: string, delta: number, reason: string, activityId?: string) {
  db.tx.unshift({ id: nid('t'), studentId, delta, reason, at: new Date().toISOString(), activityId })
  const st = db.students.find(s => s.id === studentId); if (st) st.points += delta
  notify(studentId, 'Points awarded', `+${delta} points — ${reason}`, 'reward')
}
function notify(userId: string, title: string, body: string, kind: Parameters<typeof db.notifications.push>[0]['kind']) {
  db.notifications.unshift({ id: nid('n'), userId, title, body, at: new Date().toISOString(), read: false, kind })
}

// ---------- rewards ----------
export const myRewards = () => API_BASE
  ? apiRequest<Awaited<ReturnType<typeof mockMyRewards>>>('/rewards/me')
  : mockMyRewards()
const mockMyRewards = () => guard(() => {
  const u = need('student')
  const st = db.students.find(s => s.id === u.id)!
  const tx = db.tx.filter(t => t.studentId === u.id)
  const total = tx.reduce((a, t) => a + t.delta, 0)
  const badges = seed.badges.map(b => ({ ...b, earned: total >= b.threshold }))
  const next = seed.badges.find(b => total < b.threshold)
  return { total, tx, badges, next, hours: st.hours, activities: st.activities }
})
export const myCertificates = () => API_BASE
  ? apiRequest<Certificate[]>('/certificates/me')
  : guard(() => db.certificates.filter(c => c.studentId === need('student').id))
export const allCertificates = () => API_BASE
  ? apiRequest<(Certificate & { studentName: string })[]>('/certificates')
  : guard(() => {
  const u = need('college_admin')
  return db.certificates.filter(c => db.students.find(s => s.id === c.studentId)?.collegeId === u.collegeId)
    .map(c => ({ ...c, studentName: db.students.find(s => s.id === c.studentId)?.name ?? '' }))
  })
export const verifyCertificate = async (code: string) => {
  if (API_BASE) {
    try { return await apiRequest<{ id: string; studentId: string; title: string; issuedAt: string; code: string; hours: number; studentName: string; college: string }>(`/certificates/verify/${encodeURIComponent(code.trim())}`) }
    catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e }
  }
  await wait(0, 300)
  const c = db.certificates.find(x => x.code.toLowerCase() === code.trim().toLowerCase())
  if (!c) return null
  const st = db.students.find(s => s.id === c.studentId)
  return { ...c, studentName: st?.name ?? '', college: db.colleges.find(x => x.id === st?.collegeId)?.name ?? '' }
}
export const getPolicy = () => API_BASE
  ? apiRequest<RewardPolicy>('/rewards/policy')
  : guard(() => { need('college_admin'); return db.policy })
export const savePolicy = async (p: RewardPolicy) => {
  if (API_BASE) return apiRequest<RewardPolicy>('/rewards/policy', { method: 'PUT', body: JSON.stringify({ base_per_hour: p.basePerHour, leader_bonus: p.leaderBonus, report_resolved_bonus: p.reportResolvedBonus, min_attendance_pct: p.minAttendancePct }) })
  need('college_admin'); await wait(0, 300)
  if ([p.basePerHour, p.leaderBonus, p.reportResolvedBonus].some(n => n < 0 || n > 1000) || p.minAttendancePct < 0 || p.minAttendancePct > 100) throw new ApiError(400, 'Values out of range.')
  Object.assign(db.policy, p); return db.policy
}

// ---------- students (college admin) ----------
export const listStudents = () => guard(() => inCollege(db.students, need('college_admin', 'super_admin')))
export const myProfile = () => guard(() => { const u = need('student'); return db.students.find(s => s.id === u.id)! })
export const setStudentStatus = async (id: string, status: Student['status']) => {
  const u = need('college_admin'); await wait(0, 250)
  const s = db.students.find(x => x.id === id && x.collegeId === u.collegeId)
  if (!s) throw new ApiError(404, 'Student not found.')
  s.status = status; return s
}

// ---------- leaderboards ----------
export const collegeLeaderboard = () => API_BASE
  ? apiRequest<{ rank: number; id: string; name: string; branch: string; points: number; activities: number; hours: number }[]>('/leaderboards/college')
  : guard(() => {
    const u = need()
    return db.students.filter(s => s.collegeId === u.collegeId && s.status === 'active').sort((a, b) => b.points - a.points)
      .map((s, i) => ({ rank: i + 1, id: s.id, name: s.name, branch: s.branch, points: s.points, activities: s.activities, hours: s.hours }))
  })
export const interCollegeRanking = () => API_BASE
  ? apiRequest<{ rank: number; id: string; name: string; city: string; points: number; students: number; activities: number; perCapita: number }[]>('/leaderboards/colleges')
  : guard(() => {
    need()
    return db.colleges.filter(c => c.status === 'active')
      .map(c => ({ id: c.id, name: c.name, city: c.city, points: c.points, students: c.students, activities: c.activities, perCapita: +(c.points / c.students * 100).toFixed(1) }))
      .sort((a, b) => b.perCapita - a.perCapita).map((c, i) => ({ ...c, rank: i + 1 }))
  })
export const challengeList = () => API_BASE
  ? apiRequest<Challenge[]>('/challenges')
  : guard(() => { need(); return db.challenges })
export const createChallenge = async (p: { title: string; description: string; month: string; metric: string; target: number }) => {
  if (API_BASE) return apiRequest<Challenge>('/challenges', { method: 'POST', body: JSON.stringify(p) })
  need('super_admin'); await wait(0, 300)
  db.challenges.unshift({ id: nid('ch'), ...p, progress: 0, status: 'upcoming' }); return true
}

// ---------- academic ----------
export const listAcademic = () => API_BASE
  ? apiRequest<{ student_id: string; name: string; usn: string; semester: number; hours: number; required: number; status: AcademicRecord['status'] }[]>('/academic').then(rows => rows.map(r => ({ studentId: r.student_id, name: r.name, usn: r.usn, semester: r.semester, hours: r.hours, required: r.required, status: r.status })))
  : guard(() => {
    const u = need('college_admin', 'student')
    const rows = db.academic.filter(r => db.students.find(s => s.id === r.studentId)?.collegeId === u.collegeId)
    const req = db.collegeSettings.requiredHours
    return rows.map(r => {
      const hours = db.students.find(s => s.id === r.studentId)?.hours ?? r.hours
      const status: AcademicRecord['status'] = r.status === 'approved' ? 'approved' : hours >= req ? 'eligible' : 'not_eligible'
      return { ...r, hours, required: req, status }
    }).filter(r => u.role === 'college_admin' || r.studentId === u.id)
  })
export const approveAcademic = async (studentId: string, semester?: number) => {
  if (API_BASE) return apiRequest<{ student_id: string; status: string; semester: number }>(`/academic/${encodeURIComponent(studentId)}/approve${semester ? `?semester=${semester}` : ''}`, { method: 'POST' })
  const u = need('college_admin'); await wait(0, 250)
  const r = db.academic.find(x => x.studentId === studentId && db.students.find(s => s.id === studentId)?.collegeId === u.collegeId)
  const st = db.students.find(s => s.id === studentId)
  if (!r || !st) throw new ApiError(404, 'Record not found.')
  if (st.hours < db.collegeSettings.requiredHours) throw new ApiError(409, 'Student has not met the verified-hours requirement.')
  r.status = 'approved'; return r
}

// ---------- notifications ----------
export const listNotifications = () => API_BASE
  ? apiRequest<Notification[]>('/notifications')
  : guard(() => db.notifications.filter(n => n.userId === need().id))
export const markRead = async (id?: string) => {
  if (API_BASE) return apiRequest<{ read?: boolean; id?: string; is_read?: boolean }>(id ? `/notifications/${encodeURIComponent(id)}/read` : '/notifications/read-all', { method: 'PATCH' })
  const u = need(); db.notifications.filter(n => n.userId === u.id && (!id || n.id === id)).forEach(n => (n.read = true)); return true
}

// ---------- super admin ----------
export const listColleges = () => guard(() => { need('super_admin'); return db.colleges })
export const setCollegeStatus = async (id: string, status: College['status'] | 'rejected') => {
  need('super_admin'); await wait(0, 300)
  const c = db.colleges.find(x => x.id === id); if (!c) throw new ApiError(404, 'College not found.')
  if (status === 'rejected') db.colleges = db.colleges.filter(x => x.id !== id); else c.status = status
  return true
}
export const listDisputes = () => guard(() => { need('super_admin'); return db.disputes.map(d => ({ ...d, college: db.colleges.find(c => c.id === d.collegeId)?.name ?? '' })) })
export const resolveDispute = async (id: string) => { need('super_admin'); await wait(0, 250); const d = db.disputes.find(x => x.id === id); if (d) d.status = 'resolved'; return true }
export const platformSettings = () => guard(() => { need('super_admin'); return db.settings })
export const savePlatformSettings = async (s: typeof db.settings) => { need('super_admin'); await wait(0, 300); Object.assign(db.settings, s); return db.settings }
export const collegeSettings = () => API_BASE
  ? apiRequest<typeof db.collegeSettings>('/college-settings')
  : guard(() => { need('college_admin'); return db.collegeSettings })
export const saveCollegeSettings = async (s: typeof db.collegeSettings) => {
  if (API_BASE) return apiRequest<typeof db.collegeSettings>('/college-settings', { method: 'PUT', body: JSON.stringify({ allow_proposals: s.allowProposals, auto_waitlist: s.autoWaitlist, academic_recognition: s.academicRecognition, required_hours: s.requiredHours }) })
  need('college_admin'); await wait(0, 300); Object.assign(db.collegeSettings, s); return db.collegeSettings
}
export const allActivities = () => guard(() => { need('super_admin'); return db.activities.map(a => ({ ...a, college: db.colleges.find(c => c.id === a.collegeId)?.name ?? '' })) })

// ---------- analytics (computed from the data above) ----------
const monthsBack = (n: number) => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setMonth(d.getMonth() - (n - 1 - i)); return d })
const MONTH_FACTORS = [0.5, 0.62, 0.7, 0.8, 0.9, 1]
const mockAnalytics = () => guard(() => {
  const u = need()
  const scope = u.role === 'super_admin'
  const reps = scope ? db.reports : db.reports.filter(r => r.collegeId === u.collegeId)
  const acts = scope ? db.activities : db.activities.filter(a => a.collegeId === u.collegeId)
  const byCategory = Object.entries(reps.reduce<Record<string, number>>((m, r) => ({ ...m, [r.category]: (m[r.category] ?? 0) + 1 }), {})).map(([name, value]) => ({ name, value }))
  const byStatus = Object.entries(reps.reduce<Record<string, number>>((m, r) => ({ ...m, [r.status]: (m[r.status] ?? 0) + 1 }), {})).map(([name, value]) => ({ name: name.replace('_', ' '), value }))
  const resolved = reps.filter(r => r.status === 'resolved').length
  const totalVolunteers = new Set(acts.flatMap(a => a.registered)).size
  const monthly = monthsBack(6).map((d, i) => ({
    month: d.toLocaleString('en-IN', { month: 'short' }),
    reports: Math.round((reps.length * 2.4 + 4) * MONTH_FACTORS[i]), resolved: Math.round((reps.length * 1.9 + 2) * MONTH_FACTORS[i]),
    participation: Math.round((totalVolunteers * 3 + 8) * MONTH_FACTORS[i]),
  }))
  const hotspots = Object.values(reps.reduce<Record<string, { label: string; count: number; lat: number; lng: number }>>((m, r) => {
    const k = r.locationLabel; m[k] = m[k] ? { ...m[k], count: m[k].count + 1 } : { label: k, count: 1, lat: r.lat, lng: r.lng }; return m
  }, {})).filter(h => h.count >= 1).sort((a, b) => b.count - a.count)
  return {
    totals: {
      reports: reps.length, resolved, activities: acts.length, completed: acts.filter(a => a.status === 'completed').length,
      volunteers: totalVolunteers, hours: acts.filter(a => a.status === 'completed').reduce((s, a) => s + a.durationHours * a.registered.length, 0),
      resolutionRate: reps.length ? Math.round(resolved / reps.length * 100) : 0,
    }, byCategory, byStatus, monthly, hotspots,
  }
})
export const analytics = () => API_BASE
  ? apiRequest<Awaited<ReturnType<typeof mockAnalytics>>>('/analytics')
  : mockAnalytics()
export const platformStats = () => API_BASE
  ? apiRequest<{ colleges: number; pending: number; students: number; activities: number; points: number; openDisputes: number }>('/analytics/platform')
  : guard(() => {
  need('super_admin')
  const active = db.colleges.filter(c => c.status === 'active')
  return {
    colleges: active.length, pending: db.colleges.filter(c => c.status === 'pending').length,
    students: active.reduce((s, c) => s + c.students, 0), activities: active.reduce((s, c) => s + c.activities, 0),
    points: active.reduce((s, c) => s + c.points, 0), openDisputes: db.disputes.filter(d => d.status === 'open').length,
  }
  })
export const mapData = async () => {
  if (API_BASE) {
    const data = await apiRequest<{ reports: Record<string, unknown>[]; activities: Record<string, unknown>[] }>('/map')
    return { reports: await Promise.all(data.reports.map(mapReport)), activities: data.activities.map(mapActivity) }
  }
  return guard(() => {
    const u = need()
    return { reports: inCollege(db.reports, u), activities: inCollege(db.activities, u).filter(a => a.status !== 'proposed' && a.status !== 'rejected') }
  })
}
export const classifyReport = (id: string) => apiRequest<{ currentCategory: string; recommendedCategory: string | null; confidence: number; method: string; requiresHumanReview: boolean; disclaimer: string }>(`/ai/reports/${encodeURIComponent(id)}/classification`)
