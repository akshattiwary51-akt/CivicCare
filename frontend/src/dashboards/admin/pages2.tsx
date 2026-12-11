import { useEffect, useState } from 'react'
import { Download, Info } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardHeader, EmptyState, Field, Input, Modal, PageHeader, Progress, Select, StatCard, StatusBadge, Table, Td, Textarea, Th } from '@/components/ui/primitives'
import { Async } from '@/components/Async'
import { CertificateModal } from '@/components/CertificateView'
import { HBar, TrendChart } from '@/components/Charts'
import { MapView } from '@/components/MapView'
import { useAcademic, useAct, useAllCerts, useAnalytics, useCollegeSettings, useEvidence, useMapData, usePolicy } from '@/hooks/queries'
import * as api from '@/services/api'
import { download, fmtDate } from '@/lib/utils'
import type { Evidence, EvidenceStatus, RewardPolicy } from '@/types'

export function EvidencePage() {
  const ev = useEvidence(); const [sel, setSel] = useState<string | null>(null)
  return (
    <>
      <PageHeader title="Evidence verification" sub="Review before/during/after photographs and approve each participant individually." />
      <Card><Async query={ev} empty={{ title: 'No evidence submitted' }}>{rows => (
        <Table head={<><Th>Activity</Th><Th>Submitted by</Th><Th>Date</Th><Th>Attended</Th><Th>Status</Th><Th /></>}>{rows.map(e => (
          <tr key={e.id}><Td className="font-medium">{e.activityTitle}</Td><Td>{e.submittedBy}</Td><Td>{fmtDate(e.submittedAt)}</Td><Td>{e.participants.filter(p => p.attended).length}/{e.participants.length}</Td><Td><StatusBadge status={e.status} /></Td>
            <Td className="text-right"><Button size="sm" variant={e.status === 'pending' ? 'primary' : 'outline'} onClick={() => setSel(e.id)}>{e.status === 'pending' ? 'Review' : 'View'}</Button></Td></tr>))}</Table>)}</Async></Card>
      {sel && ev.data && <ReviewModal e={ev.data.find(x => x.id === sel)!} onClose={() => setSel(null)} />}
    </>
  )
}

function ReviewModal({ e, onClose }: { e: Evidence; onClose: () => void }) {
  const [approved, setApproved] = useState<string[]>(e.participants.filter(p => p.attended).map(p => p.studentId)); const [note, setNote] = useState('')
  const review = useAct(api.reviewEvidence, 'Decision recorded.'); const locked = e.status !== 'pending'
  const decide = async (d: EvidenceStatus) => { if (d !== 'approved' && !note.trim()) return toast.error('Add a note explaining your decision.'); await review.mutateAsync([e.id, d, approved, note]); onClose() }
  return (
    <Modal open onOpenChange={o => !o && onClose()} wide title={e.activityTitle} description={`Submitted by ${e.submittedBy} · ${fmtDate(e.submittedAt)}`}>
      <div className="grid gap-3 sm:grid-cols-3">{(['before', 'during', 'after'] as const).map(k => (
        <figure key={k}><img src={e[k]} alt={`${k} evidence`} className="h-32 w-full rounded-xl object-cover" /><figcaption className="mt-1 text-center text-xs capitalize text-muted">{k}</figcaption></figure>))}</div>
      <p className="mt-4 rounded-lg bg-surface p-3 text-sm">{e.description}</p>
      <p className="mt-3 flex items-start gap-2 rounded-lg bg-sky-50 p-3 text-xs text-sky-800"><Info className="mt-0.5 h-4 w-4 shrink-0" />Automated image checks are only suggestions. Points and certificates are issued solely to participants you approve below.</p>
      {e.aiRecommendation && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Visual review suggestion{e.visualSimilarity !== null && e.visualSimilarity !== undefined ? ` (${e.visualSimilarity}% similarity)` : ''}: {e.aiRecommendation}</p>}
      <fieldset className="mt-4"><legend className="mb-2 text-sm font-medium">Participants</legend>
        <div className="divide-y divide-line rounded-xl border border-line">{e.participants.map(p => (
          <label key={p.studentId} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
            <span className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[var(--color-brand-600)]" disabled={!p.attended || locked} checked={locked ? p.approved : approved.includes(p.studentId)}
              onChange={x => setApproved(s => x.target.checked ? [...s, p.studentId] : s.filter(i => i !== p.studentId))} />{p.name}</span>
            {p.attended ? <Badge tone="green">Attended</Badge> : <Badge tone="gray">Absent</Badge>}</label>))}</div></fieldset>
      {locked ? <p className="mt-4 text-sm text-muted">Decision: <StatusBadge status={e.status} />{e.reviewerNote && ` — ${e.reviewerNote}`}</p> : <>
        <div className="mt-4"><Textarea aria-label="Reviewer note" placeholder="Note to the team (required unless approving)" value={note} onChange={x => setNote(x.target.value)} /></div>
        <div className="mt-4 flex flex-wrap justify-end gap-2"><Button variant="danger" disabled={review.isPending} onClick={() => decide('rejected')}>Reject</Button>
          <Button variant="outline" disabled={review.isPending} onClick={() => decide('rework')}>Request rework</Button>
          <Button disabled={review.isPending || approved.length === 0} onClick={() => decide('approved')}>Approve {approved.length} participant{approved.length === 1 ? '' : 's'}</Button></div></>}
    </Modal>
  )
}

export function RewardConfig() {
  const pol = usePolicy(); const save = useAct(api.savePolicy, 'Reward policy saved.'); const [v, setV] = useState<RewardPolicy | null>(null)
  useEffect(() => { if (pol.data && !v) setV(pol.data) }, [pol.data, v])
  const num = (k: keyof RewardPolicy) => <Input type="number" min={0} value={v?.[k] ?? 0} onChange={e => setV(s => s && { ...s, [k]: +e.target.value })} />
  return (
    <>
      <PageHeader title="Reward configuration" sub="Set how many CivicCare points verified work earns." />
      <Async query={pol}>{() => v && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4 p-5">
            <Field label="Points per verified hour" id="a">{num('basePerHour')}</Field>
            <Field label="Team leader bonus" id="b">{num('leaderBonus')}</Field>
            <Field label="Points when a student's report is resolved" id="c">{num('reportResolvedBonus')}</Field>
            <Field label="Minimum attendance for rewards (%)" id="d">{num('minAttendancePct')}</Field>
            <Button disabled={save.isPending} onClick={() => save.mutate([v])}>{save.isPending ? 'Saving…' : 'Save policy'}</Button>
          </Card>
          <Card className="p-5"><h3 className="font-semibold">Example</h3>
            <p className="mt-2 text-sm text-muted">A 3-hour activity currently gives each verified volunteer <b className="text-ink">{3 * v.basePerHour}</b> points, and the team leader <b className="text-ink">{3 * v.basePerHour + v.leaderBonus}</b>.</p>
            <p className="mt-3 text-sm text-muted">Points are written to an append-only ledger. A student can earn from the same activity only once, and never for uploading photographs alone.</p></Card>
        </div>)}</Async>
    </>
  )
}

export function CertificatesPage() {
  const certs = useAllCerts(); const [open, setOpen] = useState<string | null>(null)
  return (
    <>
      <PageHeader title="Certificate management" sub="Certificates are generated automatically when participation is approved." />
      <Card><Async query={certs} empty={{ title: 'No certificates issued yet' }}>{rows => (
        <Table head={<><Th>Certificate ID</Th><Th>Student</Th><Th>For</Th><Th>Issued</Th><Th /></>}>{rows.map(c => (
          <tr key={c.id}><Td className="font-mono text-xs">{c.code}</Td><Td className="font-medium">{c.studentName}</Td><Td>{c.title}</Td><Td>{fmtDate(c.issuedAt)}</Td><Td className="text-right"><Button size="sm" variant="outline" onClick={() => setOpen(c.id)}>Preview</Button>
            {open === c.id && <CertificateModal cert={c} name={c.studentName} onClose={() => setOpen(null)} />}</Td></tr>))}</Table>)}</Async></Card>
    </>
  )
}

export function AcademicPage() {
  const acad = useAcademic(); const settings = useCollegeSettings(); const approve = useAct(api.approveAcademic, 'Recognition approved.')
  return (
    <>
      <PageHeader title="Academic recognition" sub="Review eligibility from verified hours." action={
        <Button variant="outline" onClick={() => acad.data && download('academic-recognition.csv', acad.data.map(r => ({ Name: r.name, USN: r.usn, Semester: r.semester, VerifiedHours: r.hours, RequiredHours: r.required, Status: r.status })))}><Download className="h-4 w-4" />Export report</Button>} />
      <p className="mb-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><Info className="mt-0.5 h-4 w-4 shrink-0" />Approval here only records recognition. It does not change subject attendance or award academic credits — that stays with your institution's own process.</p>
      <Card><Async query={acad} empty={{ title: 'No records' }}>{rows => (
        <Table head={<><Th>Student</Th><Th>Sem</Th><Th className="w-56">Verified hours</Th><Th>Status</Th><Th /></>}>{rows.map(r => (
          <tr key={`${r.studentId}-${r.semester}`}><Td><div className="font-medium">{r.name}</div><div className="font-mono text-xs text-muted">{r.usn}</div></Td><Td>{r.semester}</Td>
            <Td><div className="flex items-center gap-2"><Progress value={r.hours / r.required * 100} className="flex-1" /><span className="text-xs tabular-nums">{r.hours}/{r.required}</span></div></Td><Td><StatusBadge status={r.status} /></Td>
            <Td className="text-right">{r.status === 'eligible' && <Button size="sm" disabled={approve.isPending} onClick={() => approve.mutate([r.studentId, r.semester])}>Approve</Button>}</Td></tr>))}</Table>)}</Async></Card>
      {settings.data && <p className="mt-3 text-xs text-muted">Required verified hours per semester: {settings.data.requiredHours} (change in College settings).</p>}
    </>
  )
}

export function AdminMap() {
  const data = useMapData(); const an = useAnalytics(); const [cat, setCat] = useState(''); const [status, setStatus] = useState(''); const [days, setDays] = useState('')
  return (
    <>
      <PageHeader title="Environmental map" sub="Reports, activities and recurring hotspots." />
      <Card className="overflow-hidden">
        <div className="flex flex-wrap gap-3 border-b border-line p-4">
          <Select aria-label="Category" className="w-52" value={cat} onChange={e => setCat(e.target.value)}><option value="">All categories</option>{[...new Set(data.data?.reports.map(r => r.category))].map(c => <option key={c}>{c}</option>)}</Select>
          <Select aria-label="Status" className="w-44" value={status} onChange={e => setStatus(e.target.value)}><option value="">All statuses</option>{['submitted', 'under_review', 'accepted', 'in_progress', 'resolved'].map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</Select>
          <Select aria-label="Date range" className="w-44" value={days} onChange={e => setDays(e.target.value)}><option value="">Any time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option></Select>
        </div>
        <Async query={data}>{d => <MapView height={520} hotspots={an.data?.hotspots ?? []} activities={d.activities}
          reports={d.reports.filter(r => (!cat || r.category === cat) && (!status || r.status === status) && (!days || Date.now() - +new Date(r.createdAt) <= +days * 86400000))} />}</Async>
      </Card>
      <p className="mt-3 text-xs text-muted">Amber halos mark places with two or more reports — recurring hotspots worth a permanent fix.</p>
    </>
  )
}

export function AnalyticsPage() {
  const an = useAnalytics()
  return (
    <>
      <PageHeader title="Analytics & reports" action={<Button variant="outline" disabled={!an.data} onClick={() => an.data && download('college-summary.csv', [{ Reports: an.data.totals.reports, Resolved: an.data.totals.resolved, ResolutionRate: `${an.data.totals.resolutionRate}%`, Activities: an.data.totals.activities, Completed: an.data.totals.completed, Volunteers: an.data.totals.volunteers, VerifiedHours: an.data.totals.hours }])}><Download className="h-4 w-4" />Download summary</Button>} />
      <Async query={an}>{a => (
        <>
          <div className="grid gap-4 sm:grid-cols-3"><StatCard label="Resolution rate" value={`${a.totals.resolutionRate}%`} icon={<Info className="h-4 w-4" />} /><StatCard label="Completed activities" value={a.totals.completed} icon={<Info className="h-4 w-4" />} /><StatCard label="Verified hours" value={a.totals.hours} icon={<Info className="h-4 w-4" />} /></div>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card><CardHeader title="Participation trend" /><div className="p-4"><TrendChart data={a.monthly} keys={[{ key: 'participation', label: 'Volunteer participations' }]} /></div></Card>
            <Card><CardHeader title="Reports by category" /><div className="p-4"><HBar data={a.byCategory} /></div></Card>
          </div>
          <Card className="mt-6"><CardHeader title="Recurring locations" sub="Locations ranked by number of reports" />
            {a.hotspots.length === 0 ? <EmptyState title="No data" /> : <Table head={<><Th>Location</Th><Th className="text-right">Reports</Th></>}>{a.hotspots.map(h => <tr key={h.label}><Td>{h.label}</Td><Td className="text-right tabular-nums">{h.count}</Td></tr>)}</Table>}</Card>
          <p className="mt-3 text-xs text-muted">Monthly trend figures are modelled from current totals in this prototype; live history arrives with the backend.</p>
        </>)}</Async>
    </>
  )
}

export function SettingsPage() {
  const s = useCollegeSettings(); const save = useAct(api.saveCollegeSettings, 'Settings saved.'); const [v, setV] = useState<NonNullable<typeof s.data> | null>(null)
  useEffect(() => { if (s.data && !v) setV(s.data) }, [s.data, v])
  const Toggle = ({ k, label, hint }: { k: 'allowProposals' | 'autoWaitlist' | 'academicRecognition'; label: string; hint: string }) => (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-3"><span><span className="block text-sm font-medium">{label}</span><span className="text-xs text-muted">{hint}</span></span>
      <input type="checkbox" role="switch" className="mt-1 h-5 w-5 accent-[var(--color-brand-600)]" checked={!!v?.[k]} onChange={e => setV(x => x && { ...x, [k]: e.target.checked })} /></label>)
  return (
    <>
      <PageHeader title="College settings" />
      <Async query={s}>{() => v && (
        <Card className="max-w-2xl p-5"><div className="divide-y divide-line">
          <Toggle k="allowProposals" label="Allow student activity proposals" hint="Students can propose new activities for your approval." />
          <Toggle k="autoWaitlist" label="Automatic waiting lists" hint="Students join a waiting list when an activity is full." />
          <Toggle k="academicRecognition" label="Enable academic recognition" hint="Track verified hours for recognition, subject to your policy." /></div>
          <div className="mt-4 max-w-xs"><Field label="Verified hours required per semester" id="h"><Input id="h" type="number" min={1} value={v.requiredHours} onChange={e => setV(x => x && { ...x, requiredHours: +e.target.value })} /></Field></div>
          <Button className="mt-5" disabled={save.isPending} onClick={() => save.mutate([v])}>Save settings</Button></Card>)}</Async>
    </>
  )
}
