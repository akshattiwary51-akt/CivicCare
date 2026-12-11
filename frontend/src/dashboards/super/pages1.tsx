import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Building2, CalendarDays, Check, ShieldAlert, Star, Users, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, EmptyState, Modal, PageHeader, StatCard, StatusBadge, Table, Td, Th } from '@/components/ui/primitives'
import { Async } from '@/components/Async'
import { HBar } from '@/components/Charts'
import { useAct, useAllActivities, useColleges, useInterBoard, usePlatformStats } from '@/hooks/queries'
import * as api from '@/services/api'
import { fmtDate } from '@/lib/utils'
import type { College } from '@/types'

export function PlatformOverview() {
  const st = usePlatformStats(); const board = useInterBoard()
  return (
    <>
      <PageHeader title="Platform statistics" sub="The whole CivicCare network at a glance." />
      <Async query={st}>{s => (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard label="Active colleges" value={s.colleges} icon={<Building2 className="h-4 w-4" />} hint={`${s.pending} awaiting approval`} />
          <StatCard label="Students enrolled" value={s.students.toLocaleString()} icon={<Users className="h-4 w-4" />} />
          <StatCard label="Activities run" value={s.activities} icon={<CalendarDays className="h-4 w-4" />} />
          <StatCard label="Points awarded" value={s.points.toLocaleString()} icon={<Star className="h-4 w-4" />} />
          <StatCard label="Open disputes" value={s.openDisputes} icon={<ShieldAlert className="h-4 w-4" />} />
          <Card className="flex items-center justify-between p-5"><div><div className="text-sm text-muted">Pending approvals</div><div className="mt-1 text-2xl font-bold">{s.pending}</div></div><Button asChild><Link to="/super/approvals">Review</Link></Button></Card>
        </div>)}</Async>
      <Card className="mt-6"><CardHeader title="Top colleges" sub="Points per 100 students" /><div className="p-4"><Async query={board}>{rows => <HBar height={220} data={rows.map(r => ({ name: r.name, value: r.perCapita }))} />}</Async></div></Card>
    </>
  )
}

export function Approvals() {
  const cols = useColleges(); const set = useAct(api.setCollegeStatus, 'Decision recorded.')
  return (
    <>
      <PageHeader title="College registration approvals" />
      <Async query={cols}>{rows => { const p = rows.filter(c => c.status === 'pending'); return p.length === 0 ? <Card><EmptyState title="No pending applications" /></Card> : (
        <div className="grid gap-4 lg:grid-cols-2">{p.map(c => (
          <Card key={c.id} className="p-5"><div className="flex items-start justify-between"><div><h3 className="font-semibold">{c.name}</h3><p className="text-sm text-muted">{c.city}</p></div><StatusBadge status={c.status} /></div>
            <dl className="mt-3 space-y-1 text-sm"><div><dt className="inline text-muted">Domain: </dt><dd className="inline">@{c.domain}</dd></div><div><dt className="inline text-muted">Contact: </dt><dd className="inline">{c.contactEmail}</dd></div><div><dt className="inline text-muted">Applied: </dt><dd className="inline">{fmtDate(c.registeredOn)}</dd></div></dl>
            <div className="mt-4 flex gap-2"><Button disabled={set.isPending} onClick={() => set.mutate([c.id, 'active'])}><Check className="h-4 w-4" />Approve</Button><Button variant="outline" disabled={set.isPending} onClick={() => set.mutate([c.id, 'rejected'])}><X className="h-4 w-4" />Reject</Button></div></Card>))}</div>)}}</Async>
    </>
  )
}

export function CollegesPage() {
  const cols = useColleges(); const set = useAct(api.setCollegeStatus, 'College updated.'); const [confirm, setConfirm] = useState<College | null>(null)
  return (
    <>
      <PageHeader title="Registered colleges" />
      <Card><Async query={cols}>{rows => (
        <Table head={<><Th>College</Th><Th>Domain</Th><Th className="text-right">Students</Th><Th className="text-right">Points</Th><Th>Status</Th><Th /></>}>{rows.filter(c => c.status !== 'pending').map(c => (
          <tr key={c.id}><Td><div className="font-medium">{c.name}</div><div className="text-xs text-muted">{c.city}</div></Td><Td className="text-xs">@{c.domain}</Td><Td className="text-right tabular-nums">{c.students.toLocaleString()}</Td><Td className="text-right tabular-nums">{c.points.toLocaleString()}</Td><Td><StatusBadge status={c.status} /></Td>
            <Td className="text-right">{c.status === 'active' ? <Button size="sm" variant="outline" onClick={() => setConfirm(c)}>Suspend</Button> : <Button size="sm" variant="soft" onClick={() => set.mutate([c.id, 'active'])}>Reactivate</Button>}</Td></tr>))}</Table>)}</Async></Card>
      {confirm && <Modal open onOpenChange={o => !o && setConfirm(null)} title={`Suspend ${confirm.name}?`} description="Students and administrators will be unable to sign in until the college is reactivated.">
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setConfirm(null)}>Cancel</Button><Button variant="danger" onClick={async () => { await set.mutateAsync([confirm.id, 'suspended']); setConfirm(null) }}>Suspend college</Button></div></Modal>}
    </>
  )
}

export function StudentsOverview() {
  const cols = useColleges()
  return (
    <>
      <PageHeader title="Student overview" sub="Enrollment by college. Individual student records stay private to each college." />
      <Card><Async query={cols}>{rows => (
        <Table head={<><Th>College</Th><Th className="text-right">Students</Th><Th className="text-right">Points</Th><Th className="text-right">Avg points / student</Th></>}>{rows.filter(c => c.status === 'active').map(c => (
          <tr key={c.id}><Td className="font-medium">{c.name}</Td><Td className="text-right tabular-nums">{c.students.toLocaleString()}</Td><Td className="text-right tabular-nums">{c.points.toLocaleString()}</Td><Td className="text-right tabular-nums">{(c.points / c.students).toFixed(1)}</Td></tr>))}</Table>)}</Async></Card>
    </>
  )
}

export function PlatformActivities() {
  const acts = useAllActivities()
  return (
    <>
      <PageHeader title="Platform activities" />
      <Card><Async query={acts} empty={{ title: 'No activities' }}>{rows => (
        <Table head={<><Th>Activity</Th><Th>College</Th><Th>Date</Th><Th>Volunteers</Th><Th>Status</Th></>}>{rows.map(a => (
          <tr key={a.id}><Td className="font-medium">{a.title}</Td><Td>{a.college}</Td><Td className="whitespace-nowrap">{fmtDate(a.date)}</Td><Td>{a.registered.length}/{a.capacity}</Td><Td><StatusBadge status={a.status} /></Td></tr>))}</Table>)}</Async></Card>
    </>
  )
}
