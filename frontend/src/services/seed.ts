import type {
  Activity, AcademicRecord, Badge, Certificate, Challenge, College, Dispute, Evidence, Notification, PointTx, Report, RewardPolicy, Student, User,
} from '@/types'

/** Placeholder photo (SVG data URI) so the demo works offline. */
export const photo = (label: string, hue = 140) =>
  'data:image/svg+xml;utf8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},45%,72%)"/><stop offset="1" stop-color="hsl(${hue + 30},50%,38%)"/></linearGradient></defs><rect width="640" height="400" fill="url(#g)"/><text x="320" y="210" font-family="sans-serif" font-size="28" fill="white" text-anchor="middle" opacity=".9">${label}</text></svg>`)

export const colleges: College[] = [
  { id: 'c1', name: 'Greenfield Institute of Technology', city: 'Bengaluru', students: 4200, status: 'active', points: 18420, activities: 46, lat: 12.9716, lng: 77.5946, registeredOn: '2026-01-12', contactEmail: 'admin@git.edu.in', domain: 'git.edu.in' },
  { id: 'c2', name: 'Lakeview College of Engineering', city: 'Mysuru', students: 3100, status: 'active', points: 15210, activities: 39, lat: 12.2958, lng: 76.6394, registeredOn: '2026-01-20', contactEmail: 'admin@lakeview.edu.in', domain: 'lakeview.edu.in' },
  { id: 'c3', name: 'Cedar Hills Institute of Science', city: 'Mangaluru', students: 2400, status: 'active', points: 12980, activities: 31, lat: 12.9141, lng: 74.856, registeredOn: '2026-02-03', contactEmail: 'office@cedarhills.edu.in', domain: 'cedarhills.edu.in' },
  { id: 'c4', name: 'Riverbend University College', city: 'Hubballi', students: 5200, status: 'active', points: 14100, activities: 28, lat: 15.3647, lng: 75.124, registeredOn: '2026-03-15', contactEmail: 'green@riverbend.edu.in', domain: 'riverbend.edu.in' },
  { id: 'c5', name: 'Sunrise Polytechnic', city: 'Belagavi', students: 1500, status: 'pending', points: 0, activities: 0, lat: 15.8497, lng: 74.4977, registeredOn: '2026-11-10', contactEmail: 'principal@sunrisepoly.edu.in', domain: 'sunrisepoly.edu.in' },
  { id: 'c6', name: 'Maple Grove Arts & Science College', city: 'Tumakuru', students: 1800, status: 'pending', points: 0, activities: 0, lat: 13.3379, lng: 77.1173, registeredOn: '2026-11-14', contactEmail: 'admin@maplegrove.edu.in', domain: 'maplegrove.edu.in' },
]

export const users: (User & { password: string })[] = [
  { id: 'u-s1', name: 'Ananya Rao', email: 'ananya@git.edu.in', password: 'student123', role: 'student', collegeId: 'c1', usn: '1GI22CS014' },
  { id: 'u-a1', name: 'Dr. Meera Nair', email: 'admin@git.edu.in', password: 'college123', role: 'college_admin', collegeId: 'c1' },
  { id: 'u-sa', name: 'Platform Admin', email: 'super@civiccare.org', password: 'super123', role: 'super_admin', collegeId: null },
]

const names = ['Ananya Rao', 'Rohan Shetty', 'Priya Hegde', 'Kiran Kumar', 'Sneha Patil', 'Arjun Bhat', 'Divya Menon', 'Vikram Gowda', 'Isha Kulkarni', 'Nikhil Reddy', 'Meghana S', 'Aditya Joshi']
const branches = ['CSE', 'ECE', 'Mechanical', 'Civil', 'ISE', 'EEE']
export const students: Student[] = names.map((n, i) => ({
  id: i === 0 ? 'u-s1' : `s${i + 1}`, collegeId: 'c1', name: n, usn: `1GI22${branches[i % 6].slice(0, 2).toUpperCase()}${String(14 + i).padStart(3, '0')}`,
  email: `${n.split(' ')[0].toLowerCase()}@git.edu.in`, branch: branches[i % 6], semester: 3 + (i % 4),
  status: i === 10 || i === 11 ? 'pending' : 'active', points: [520, 760, 430, 910, 280, 640, 150, 820, 360, 90, 0, 0][i], hours: [26, 38, 19, 45, 12, 31, 7, 40, 16, 4, 0, 0][i], activities: [7, 9, 5, 11, 3, 8, 2, 10, 5, 1, 0, 0][i],
}))
// other-college students (isolation demo)
students.push(
  { id: 'x1', collegeId: 'c2', name: 'Harsha V', usn: '2LK22CS101', email: 'harsha@lakeview.edu.in', branch: 'CSE', semester: 5, status: 'active', points: 700, hours: 34, activities: 9 },
  { id: 'x2', collegeId: 'c3', name: 'Fathima Z', usn: '3CH22BT044', email: 'fathima@cedarhills.edu.in', branch: 'Biotech', semester: 5, status: 'active', points: 650, hours: 30, activities: 8 },
)

const d = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString()
export const reports: Report[] = [
  { id: 'r1', collegeId: 'c1', title: 'Overflowing dustbins near canteen', description: 'Bins have not been cleared for 3 days; waste is spilling onto the walkway.', category: 'Overflowing dustbins', status: 'in_progress', reporterId: 'u-s1', reporterName: 'Ananya Rao', lat: 12.9722, lng: 77.5951, locationLabel: 'Main canteen', createdAt: d(-6), image: photo('Overflowing bins', 20) },
  { id: 'r2', collegeId: 'c1', title: 'Leaking tap in hostel block B', description: 'Continuous leak from the ground-floor wash area tap.', category: 'Water leakage', status: 'under_review', reporterId: 's3', reporterName: 'Priya Hegde', lat: 12.9704, lng: 77.5932, locationLabel: 'Hostel B', createdAt: d(-3), image: photo('Water leakage', 200) },
  { id: 'r3', collegeId: 'c1', title: 'Plastic waste behind library', description: 'Large pile of single-use plastic and bottles.', category: 'Plastic pollution', status: 'submitted', reporterId: 's4', reporterName: 'Kiran Kumar', lat: 12.9729, lng: 77.5938, locationLabel: 'Library back lawn', createdAt: d(-1), image: photo('Plastic waste', 50) },
  { id: 'r4', collegeId: 'c1', title: 'Lights left on in empty labs', description: 'CSE lab lights and fans on overnight.', category: 'Electricity wastage', status: 'resolved', reporterId: 's5', reporterName: 'Sneha Patil', lat: 12.9711, lng: 77.5961, locationLabel: 'CSE block', createdAt: d(-20), image: photo('Electricity', 45) },
  { id: 'r5', collegeId: 'c1', title: 'Bare patch needs saplings', description: 'Open ground near the sports field suitable for plantation.', category: 'Tree plantation requirement', status: 'accepted', reporterId: 's6', reporterName: 'Arjun Bhat', lat: 12.9698, lng: 77.5962, locationLabel: 'Sports field', createdAt: d(-9), image: photo('Plantation spot', 120) },
  { id: 'r6', collegeId: 'c1', title: 'Garbage heap at back gate', description: 'Recurring dumping of garbage by outsiders.', category: 'Garbage accumulation', status: 'submitted', reporterId: 's7', reporterName: 'Divya Menon', lat: 12.9724, lng: 77.5948, locationLabel: 'Back gate', createdAt: d(-2), image: photo('Garbage heap', 25), duplicateOf: 'r1' },
  { id: 'r7', collegeId: 'c1', title: 'Broken recycling bins', description: 'Segregation bins near admin block are damaged.', category: 'Recycling issues', status: 'resolved', reporterId: 's8', reporterName: 'Vikram Gowda', lat: 12.9719, lng: 77.5925, locationLabel: 'Admin block', createdAt: d(-30), image: photo('Recycling bins', 160) },
  { id: 'r8', collegeId: 'c2', title: 'Pond edge littered', description: 'Plastic litter along the campus pond.', category: 'Plastic pollution', status: 'submitted', reporterId: 'x1', reporterName: 'Harsha V', lat: 12.2962, lng: 76.6401, locationLabel: 'Campus pond', createdAt: d(-2), image: photo('Pond litter', 190) },
]

export const activities: Activity[] = [
  { id: 'a1', collegeId: 'c1', title: 'Canteen Zone Clean-up Drive', description: 'Clear accumulated waste around the canteen, set up segregation bins and educate vendors.', category: 'Campus cleanliness', status: 'approved', date: d(4).slice(0, 10), time: '09:00', durationHours: 3, venue: 'Main canteen', lat: 12.9722, lng: 77.5951, capacity: 15, registered: ['u-s1', 's2', 's3', 's4', 's5'], waitlist: [], leaderId: 's4', leaderName: 'Kiran Kumar', createdById: 'u-a1', points: 60, progress: 0, reportId: 'r1' },
  { id: 'a2', collegeId: 'c1', title: 'Sapling Plantation — Sports Field', description: 'Plant 100 native saplings and tag them for adoption by departments.', category: 'Tree plantation requirement', status: 'approved', date: d(9).slice(0, 10), time: '07:30', durationHours: 4, venue: 'Sports field', lat: 12.9698, lng: 77.5962, capacity: 6, registered: ['s2', 's3', 's6', 's7', 's8', 's9'], waitlist: ['s10'], leaderId: 's2', leaderName: 'Rohan Shetty', createdById: 'u-a1', points: 80, progress: 0, reportId: 'r5' },
  { id: 'a3', collegeId: 'c1', title: 'Plastic-Free Library Lawn', description: 'Collect and sort plastic waste behind the library; hand over to a recycler.', category: 'Plastic pollution', status: 'ongoing', date: d(0).slice(0, 10), time: '10:00', durationHours: 2, venue: 'Library back lawn', lat: 12.9729, lng: 77.5938, capacity: 12, registered: ['u-s1', 's4', 's6', 's8'], waitlist: [], leaderId: 'u-s1', leaderName: 'Ananya Rao', createdById: 's4', points: 40, progress: 60, reportId: 'r3' },
  { id: 'a4', collegeId: 'c1', title: 'Hostel Water Audit', description: 'Audit taps and flush systems across hostels and fix leaks.', category: 'Water wastage', status: 'awaiting_verification', date: d(-5).slice(0, 10), time: '16:00', durationHours: 2, venue: 'Hostel blocks A–C', lat: 12.9704, lng: 77.5932, capacity: 10, registered: ['u-s1', 's3', 's5', 's7'], waitlist: [], leaderId: 's3', leaderName: 'Priya Hegde', createdById: 'u-a1', points: 40, progress: 100 },
  { id: 'a5', collegeId: 'c1', title: 'Lab Energy Saver Week', description: 'Switch-off rounds and awareness posters across labs.', category: 'Electricity wastage', status: 'completed', date: d(-21).slice(0, 10), time: '14:00', durationHours: 2, venue: 'Lab complex', lat: 12.9711, lng: 77.5961, capacity: 10, registered: ['u-s1', 's2', 's5'], waitlist: [], leaderId: 's5', leaderName: 'Sneha Patil', createdById: 'u-a1', points: 40, progress: 100 },
  { id: 'a6', collegeId: 'c1', title: 'E-waste Collection Camp', description: 'Student-proposed camp to collect old electronics for certified recycling.', category: 'Recycling issues', status: 'proposed', date: d(14).slice(0, 10), time: '11:00', durationHours: 5, venue: 'Admin block lawn', lat: 12.9719, lng: 77.5925, capacity: 20, registered: [], waitlist: [], createdById: 's6', points: 100, progress: 0 },
  { id: 'a7', collegeId: 'c2', title: 'Lakeview Pond Clean-up', description: 'Pond edge clean-up.', category: 'Plastic pollution', status: 'approved', date: d(6).slice(0, 10), time: '08:00', durationHours: 3, venue: 'Campus pond', lat: 12.2962, lng: 76.6401, capacity: 20, registered: ['x1'], waitlist: [], createdById: 'x1', points: 60, progress: 0 },
]

export const evidence: Evidence[] = [
  { id: 'e1', activityId: 'a4', collegeId: 'c1', activityTitle: 'Hostel Water Audit', submittedBy: 'Priya Hegde', submittedAt: d(-4), status: 'pending',
    before: photo('Before — leaking taps', 200), during: photo('During — repair', 180), after: photo('After — fixed', 150),
    description: 'Audited 42 taps across three hostel blocks; 9 leaking taps repaired with the maintenance team and 6 flush tanks adjusted.',
    participants: [
      { studentId: 'u-s1', name: 'Ananya Rao', attended: true, approved: false }, { studentId: 's3', name: 'Priya Hegde', attended: true, approved: false },
      { studentId: 's5', name: 'Sneha Patil', attended: true, approved: false }, { studentId: 's7', name: 'Divya Menon', attended: false, approved: false },
    ] },
]

export const pointTx: PointTx[] = [
  { id: 't1', studentId: 'u-s1', delta: 60, reason: 'Verified participation: Lab Energy Saver Week', at: d(-19), activityId: 'a5' },
  { id: 't2', studentId: 'u-s1', delta: 200, reason: 'Verified participation: Campus Clean-up Day', at: d(-40) },
  { id: 't3', studentId: 'u-s1', delta: 40, reason: 'Team leader bonus: Tree Plantation Drive', at: d(-55) },
  { id: 't4', studentId: 'u-s1', delta: 20, reason: 'Report resolved: Lights left on in empty labs', at: d(-18) },
  { id: 't5', studentId: 'u-s1', delta: 200, reason: 'Verified participation: Ganesh Visarjan Waste Drive', at: d(-80) },
]
export const badges: Badge[] = [
  { id: 'b1', name: 'Green Beginner', description: 'Complete your first verified activity', threshold: 50, icon: 'sprout' },
  { id: 'b2', name: 'Clean Campus Hero', description: 'Earn 200 CivicCare points', threshold: 200, icon: 'broom' },
  { id: 'b3', name: 'Tree Guardian', description: 'Earn 350 points', threshold: 350, icon: 'tree' },
  { id: 'b4', name: 'Eco Warrior', description: 'Earn 500 points', threshold: 500, icon: 'shield' },
  { id: 'b5', name: 'Sustainability Champion', description: 'Earn 800 points', threshold: 800, icon: 'trophy' },
  { id: 'b6', name: 'Green Leader', description: 'Earn 1,200 points', threshold: 1200, icon: 'crown' },
  { id: 'b7', name: 'Campus Legend', description: 'Earn 2,000 points', threshold: 2000, icon: 'star' },
]
export const certificates: Certificate[] = [
  { id: 'cert1', studentId: 'u-s1', title: 'Lab Energy Saver Week — Participation', issuedAt: d(-18), code: 'CC-2026-GIT-00412', hours: 2 },
  { id: 'cert2', studentId: 'u-s1', title: 'Campus Clean-up Day — Volunteer', issuedAt: d(-39), code: 'CC-2026-GIT-00307', hours: 6 },
]
export const notifications: Notification[] = [
  { id: 'n1', userId: 'u-s1', title: 'Activity reminder', body: 'Plastic-Free Library Lawn starts at 10:00 today.', at: d(0), read: false, kind: 'reminder' },
  { id: 'n2', userId: 'u-s1', title: 'Report update', body: 'Your report "Overflowing dustbins near canteen" is now in progress.', at: d(-1), read: false, kind: 'approval' },
  { id: 'n3', userId: 'u-s1', title: 'Points awarded', body: '+60 points for Lab Energy Saver Week.', at: d(-19), read: true, kind: 'reward' },
  { id: 'n4', userId: 'u-s1', title: 'Certificate ready', body: 'Your certificate CC-2026-GIT-00412 is available.', at: d(-18), read: true, kind: 'certificate' },
  { id: 'n5', userId: 'u-a1', title: 'Evidence awaiting review', body: 'Hostel Water Audit evidence submitted by Priya Hegde.', at: d(-4), read: false, kind: 'activity' },
  { id: 'n6', userId: 'u-a1', title: 'New student registrations', body: '2 students are waiting for approval.', at: d(-1), read: false, kind: 'approval' },
  { id: 'n7', userId: 'u-sa', title: 'College registration', body: 'Maple Grove Arts & Science College applied for approval.', at: d(-4), read: false, kind: 'approval' },
]
export const challenges: Challenge[] = [
  { id: 'ch1', title: 'November Plastic-Free Campus', description: 'Colleges compete on kilograms of plastic waste collected and recycled.', month: '2026-11', metric: 'kg plastic collected', target: 5000, progress: 3180, status: 'active' },
  { id: 'ch2', title: 'Million Saplings Sprint', description: 'Total verified saplings planted across the network.', month: '2026-12', metric: 'saplings planted', target: 10000, progress: 0, status: 'upcoming' },
  { id: 'ch3', title: 'October Water Warriors', description: 'Litres of water saved through leak repairs and audits.', month: '2026-10', metric: 'kL water saved', target: 800, progress: 912, status: 'ended' },
]
export const disputes: Dispute[] = [
  { id: 'd1', collegeId: 'c2', subject: 'Contested points on pond clean-up', raisedBy: 'Harsha V', status: 'open', at: d(-2), detail: 'Student reports points were not credited after attendance was verified.' },
  { id: 'd2', collegeId: 'c3', subject: 'Duplicate leaderboard entry', raisedBy: 'Fathima Z', status: 'open', at: d(-6), detail: 'Two entries appear for the same USN after a profile edit.' },
  { id: 'd3', collegeId: 'c4', subject: 'Certificate name correction', raisedBy: 'College admin', status: 'resolved', at: d(-15), detail: 'Spelling corrected and certificate re-issued.' },
]
export const policy: RewardPolicy = { basePerHour: 20, leaderBonus: 40, reportResolvedBonus: 20, minAttendancePct: 75 }
export const academic: AcademicRecord[] = students.filter(s => s.collegeId === 'c1' && s.status === 'active').map(s => ({
  studentId: s.id, name: s.name, usn: s.usn, semester: s.semester, hours: s.hours, required: 30,
  status: s.hours >= 30 ? (s.id === 's4' ? 'approved' : 'eligible') : 'not_eligible',
}))
