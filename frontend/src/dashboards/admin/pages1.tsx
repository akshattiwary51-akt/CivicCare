import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck2, CheckCircle2, Flag, Search, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardHeader, EmptyState, Input, Modal, PageHeader, Select, StatCard, StatusBadge, Table, Td, Textarea, Th } from '@/components/ui/primitives'
import { Async } from '@/components/Async'
import { Donut, TrendChart } from '@/components/Charts'
import { useAct, useActivities, useAnalytics, useEvidence, useReports, useStudents, useVolunteers } from '@/hooks/queries'
import * as api from '@/services/api'
import { fmtDate } from '@/lib/utils'
import type { Report, ReportStatus } from '@/types'

export function AdminOverview() {
  const an = useAnalytics(); const ev = useEvidence(); const st = useStudents(); const reps = useReports(); const acts = useActivities()
  const pendingStudents = st.data?.filter(s => s.status === 'pending').length ?? 0
  const pendingReports = reps.data?.filter(r => ['submitted', 'under_review'].includes(r.status)).length ?? 0
  const proposals = acts.data?.filter(a => a.status === 'proposed').length ?? 0
  const pendingEv = ev.data?.filter(e => e.status === 'pending').length ?? 0
  return (
    <>
      <PageHeader title="College overview" sub="What needs your attention today." />
      <Async query={an}>{a => (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Reports" value={a.totals.reports} icon={<Flag className="h-4 w-4" />} hint={`${a.totals.resolutionRate}% resolved`} />
          <StatCard label="Activities" value={a.totals.activities} icon={<CalendarCheck2 className="h-4 w-4" />} hint={`${a.totals.completed} completed`} />
          <StatCard label="Active volunteers" value={a.totals.volunteers} icon={<Users className="h-4 w-4" />} />
          <StatCard label="Verified volunteer hours" value={a.totals.hours} icon={<CheckCircle2 className="h-4 w-4" />} />
        </div>)}</Async>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card><CardHeader title="Needs your attention" />
          <ul className="divide-y divide-line">{[
            ['Student approvals', pendingStudents, '/admin/students'], ['Reports to review', pendingReports, '/admin/reports'],
            ['Activity proposals', proposals, '/admin/activities'], ['Evidence to verify', pendingEv, '/admin/evidence'],
          ].map(([l, n, to]) => (
            <li key={l as string}><Link to={to as string} className="flex items-center justify-between px-5 py-3.5 hover:bg-surface"><span className="text-sm">{l as string}</span>
              <Badge tone={(n as number) > 0 ? 'amber' : 'gray'}>{n as number}</Badge></Link></li>))}</ul></Card>
        <Card className="lg:col-span-2"><CardHeader title="Reports vs resolved" sub="Last 6 months" />
          <div className="p-4"><Async query={an}>{a => <TrendChart data={a.monthly} keys={[{ key: 'reports', label: 'Reported' }, { key: 'resolved', label: 'Resolved' }]} />}</Async></div></Card>
      </div>
      <Card className="mt-6"><CardHeader title="Reports by category" /><div className="p-4"><Async query={an} >{a => <Donut data={a.byCategory} />}</Async></div></Card>
    </>
  )
}

export function StudentsPage() {
  const st = useStudents(); const [q, setQ] = useState(''); const [f, setF] = useState('')
  const set = useAct(api.setStudentStatus, 'Student updated.')
  const rows = useMemo(() => (st.data ?? []).filter(s => (!f || s.status === f) && (`${s.name} ${s.usn} ${s.email}`.toLowerCase().includes(q.toLowerCase()))), [st.data, q, f])
  return (
    <>
      <PageHeader title="Student management" sub="Approve registrations and manage accounts." />
      <Card>
        <div className="flex flex-wrap gap-3 border-b border-line p-4">
          <div className="relative flex-1 min-w-52"><Search className="absolute left-3 top-3 h-4 w-4 text-muted" /><Input className="pl-9" placeholder="Search name, USN or email" aria-label="Search students" value={q} onChange={e => setQ(e.target.value)} /></div>
          <Select aria-label="Status" className="w-40" value={f} onChange={e => setF(e.target.value)}><option value="">All statuses</option><option value="pending">Pending</option><option value="active">Active</option><option value="suspended">Suspended</option></Select>
        </div>
        <Async query={st}>{() => rows.length === 0 ? <EmptyState title="No students match" /> : (
          <Table head={<><Th>Student</Th><Th>USN</Th><Th>Branch / Sem</Th><Th className="text-right">Points</Th><Th>Status</Th><Th /></>}>{rows.map(s => (
            <tr key={s.id}><Td><div className="font-medium">{s.name}</div><div className="text-xs text-muted">{s.email}</div></Td><Td className="font-mono text-xs">{s.usn}</Td><Td>{s.branch} · {s.semester}</Td>
              <Td className="text-right tabular-nums">{s.points}</Td><Td><StatusBadge status={s.status} /></Td>
              <Td className="text-right whitespace-nowrap">
                {s.status === 'pending' && <><Button size="sm" className="mr-1" onClick={() => set.mutate([s.id, 'active'])}>Approve</Button><Button size="sm" variant="outline" onClick={() => set.mutate([s.id, 'suspended'])}>Reject</Button></>}
                {s.status === 'active' && <Button size="sm" variant="outline" onClick={() => set.mutate([s.id, 'suspended'])}>Suspend</Button>}
                {s.status === 'suspended' && <Button size="sm" variant="soft" onClick={() => set.mutate([s.id, 'active'])}>Reactivate</Button>}
              </Td></tr>))}</Table>)}</Async>
      </Card>
    </>
  )
}

export function ReportsPage() {
  const reps = useReports(); const [sel, setSel] = useState<Report | null>(null); const [f, setF] = useState(''); const [note, setNote] = useState('')
  const [ai, setAi] = useState<Awaited<ReturnType<typeof api.classifyReport>> | null>(null); const [aiBusy, setAiBusy] = useState(false); const [aiError, setAiError] = useState('')
  const upd = useAct(api.updateReport, 'Report updated.')
  const list = (reps.data ?? []).filter(r => !f || r.status === f)
  const move = async (r: Report, s: ReportStatus) => { await upd.mutateAsync([r.id, s, note || undefined]); setSel(null); setNote('') }
  return (
    <>
      <PageHeader title="Environmental reports" sub="Review complaints submitted by students." action={
        <Select aria-label="Filter status" className="w-44" value={f} onChange={e => setF(e.target.value)}><option value="">All statuses</option>{Object.keys(api.REPORT_TRANSITIONS).map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</Select>} />
      <Card><Async query={reps}>{() => list.length === 0 ? <EmptyState title="No reports" /> : (
        <Table head={<><Th>Report</Th><Th>Category</Th><Th>Reporter</Th><Th>Date</Th><Th>Status</Th><Th /></>}>{list.map(r => (
          <tr key={r.id}><Td><div className="font-medium">{r.title}</div>{r.duplicateOf && <Badge tone="amber">Possible duplicate</Badge>}</Td><Td>{r.category}</Td><Td>{r.reporterName}</Td><Td>{fmtDate(r.createdAt)}</Td><Td><StatusBadge status={r.status} /></Td>
            <Td className="text-right"><Button size="sm" variant="outline" onClick={() => { setSel(r); setNote('') }}>Review</Button></Td></tr>))}</Table>)}</Async></Card>
      {sel && (() => { const cur = reps.data?.find(r => r.id === sel.id) ?? sel; const next = api.REPORT_TRANSITIONS[cur.status]; return (
        <Modal open onOpenChange={o => { if (!o) { setSel(null); setAi(null); setAiError('') } }} wide title={cur.title} description={`${cur.category} · ${cur.locationLabel}`}>
          <div className="grid gap-4 sm:grid-cols-2"><img src={cur.image} alt={cur.title} className="h-48 w-full rounded-xl object-cover" />
            <div className="space-y-2 text-sm"><StatusBadge status={cur.status} /><p>{cur.description}</p><p className="text-muted">Reported by {cur.reporterName} on {fmtDate(cur.createdAt)}</p>
              {cur.duplicateOf && <p className="rounded-lg bg-amber-50 p-2 text-amber-800">Similar open report found. Check before accepting — you make the final call.</p>}
              {api.isBackendConfigured && <div><Button size="sm" variant="outline" disabled={aiBusy} onClick={async () => { setAiBusy(true); setAiError(''); try { setAi(await api.classifyReport(cur.id)) } catch (error) { setAiError((error as Error).message) } finally { setAiBusy(false) } }}>{aiBusy ? 'Checking…' : 'Get category suggestion'}</Button>
                {ai && <p className="mt-2 rounded-lg bg-sky-50 p-2 text-sky-900">{ai.recommendedCategory ? `Text check suggests “${ai.recommendedCategory}” (${Math.round(ai.confidence * 100)}% heuristic confidence).` : 'No category suggestion from the report text.'} This is advisory; you make the final decision.</p>}
                {aiError && <p role="alert" className="mt-2 text-red-700">{aiError}</p>}</div>}</div></div>
          {next.length > 0 ? <><div className="mt-4"><Textarea aria-label="Note to student" placeholder="Optional note to the reporter" value={note} onChange={e => setNote(e.target.value)} /></div>
            <div className="mt-4 flex flex-wrap justify-end gap-2">{next.map(s => <Button key={s} variant={s === 'rejected' ? 'danger' : 'primary'} disabled={upd.isPending} onClick={() => move(cur, s)}>{s === 'resolved' ? 'Mark resolved' : s === 'rejected' ? 'Reject' : `Move to ${s.replace('_', ' ')}`}</Button>)}</div></>
            : <p className="mt-4 text-sm text-muted">This report is closed.</p>}
        </Modal>) })()}
    </>
  )
}

export function ActivitiesPage() {
  const acts = useActivities(); const set = useAct(api.setActivityStatus, 'Activity updated.'); const [f, setF] = useState('')
  const list = (acts.data ?? []).filter(a => !f || a.status === f)
  return (
    <>
      <PageHeader title="Activity management" sub="Approve student proposals and move activities through their lifecycle." action={
        <Select aria-label="Filter status" className="w-48" value={f} onChange={e => setF(e.target.value)}><option value="">All statuses</option>{['proposed', 'approved', 'ongoing', 'awaiting_verification', 'rework', 'completed', 'rejected'].map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</Select>} />
      <Card><Async query={acts}>{() => list.length === 0 ? <EmptyState title="No activities" /> : (
        <Table head={<><Th>Activity</Th><Th>Date</Th><Th>Capacity</Th><Th>Leader</Th><Th>Status</Th><Th /></>}>{list.map(a => (
          <tr key={a.id}><Td><div className="font-medium">{a.title}</div><div className="text-xs text-muted">{a.category}</div></Td><Td className="whitespace-nowrap">{fmtDate(a.date)}</Td>
            <Td>{a.registered.length}/{a.capacity}{a.waitlist.length > 0 && <span className="text-xs text-muted"> (+{a.waitlist.length})</span>}</Td><Td>{a.leaderName ?? '—'}</Td><Td><StatusBadge status={a.status} /></Td>
            <Td className="text-right whitespace-nowrap">
              {a.status === 'proposed' && <><Button size="sm" className="mr-1" onClick={() => set.mutate([a.id, 'approved'])}>Approve</Button><Button size="sm" variant="outline" onClick={() => set.mutate([a.id, 'rejected'])}>Reject</Button></>}
              {a.status === 'approved' && <Button size="sm" variant="soft" onClick={() => set.mutate([a.id, 'ongoing'])}>Mark ongoing</Button>}
            </Td></tr>))}</Table>)}</Async></Card>
    </>
  )
}

export function VolunteersPage() {
  const vols = useVolunteers()
  return (
    <>
      <PageHeader title="Volunteer management" sub="Everyone registered across your activities." />
      <Card><Async query={vols} empty={{ title: 'No volunteers yet' }}>{rows => (
        <Table head={<><Th>Volunteer</Th><Th>Activity</Th><Th>Role</Th><Th>Activity status</Th></>}>{rows.map(v => (
          <tr key={v.activityId + v.studentId}><Td className="font-medium">{v.name}</Td><Td>{v.activityTitle}</Td><Td>{v.isLeader ? <Badge tone="purple">Team leader</Badge> : 'Volunteer'}</Td><Td><StatusBadge status={v.status} /></Td></tr>))}</Table>)}</Async></Card>
    </>
  )
}

export function TeamsPage() {
  const acts = useActivities(); const vols = useVolunteers(); const assign = useAct(api.assignLeader, 'Team leader assigned.')
  return (
    <>
      <PageHeader title="Team management" sub="Assign a team leader for each activity. The role applies to that activity only." />
      <Async query={acts} empty={{ title: 'No activities' }}>{rows => (
        <div className="grid gap-4 lg:grid-cols-2">{rows.filter(a => ['approved', 'ongoing', 'rework'].includes(a.status)).map(a => (
          <Card key={a.id} className="p-5"><div className="flex items-start justify-between"><div><h3 className="font-semibold">{a.title}</h3><p className="text-sm text-muted">{fmtDate(a.date)} · {a.registered.length}/{a.capacity} volunteers</p></div><StatusBadge status={a.status} /></div>
            <label className="mt-4 block text-sm font-medium" htmlFor={`l-${a.id}`}>Team leader</label>
            <Select id={`l-${a.id}`} value={a.leaderId ?? ''} disabled={assign.isPending} onChange={e => assign.mutate([a.id, e.target.value])}>
              <option value="" disabled>Select a volunteer</option>{vols.data?.filter(v => v.activityId === a.id).map(v => <option key={v.studentId} value={v.studentId}>{v.name}</option>)}</Select></Card>))}</div>)}</Async>
    </>
  )
}
