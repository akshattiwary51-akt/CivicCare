import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Award, Camera, CheckCircle2, Clock, Flag, LocateFixed, Star, UploadCloud } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardHeader, EmptyState, Field, Input, Loading, Modal, PageHeader, Progress, Select, StatCard, StatusBadge, Table, Td, Textarea, Th } from '@/components/ui/primitives'
import { Async } from '@/components/Async'
import { ActivityCard } from '@/components/ActivityCard'
import { MapView } from '@/components/MapView'
import { useAuth } from '@/contexts/AuthContext'
import { useAct, useActivities, useNotifications, useReports, useRewards, useVolunteers } from '@/hooks/queries'
import * as api from '@/services/api'
import { fmtDate } from '@/lib/utils'
import type { Category } from '@/types'

export const CATEGORIES: Category[] = ['Garbage accumulation', 'Plastic pollution', 'Overflowing dustbins', 'Water leakage', 'Water wastage', 'Electricity wastage', 'Poor sanitation', 'Recycling issues', 'Tree plantation requirement', 'Campus cleanliness', 'Other environmental issue']

/** Reads an image file into a data URI, enforcing the type and size limits the real upload endpoint will also enforce. */
export const readImage = (file: File, maxMb = 5): Promise<string> => new Promise((res, rej) => {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return rej(new Error('Only JPG, PNG or WebP images are allowed.'))
  if (file.size > maxMb * 1024 * 1024) return rej(new Error(`Image must be under ${maxMb} MB.`))
  const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = () => rej(new Error('Could not read the image.')); r.readAsDataURL(file)
})
export function ImagePicker({ label, value, onChange }: { label: string; value?: string; onChange: (v: string) => void }) {
  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      <label className="flex h-36 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-line bg-surface text-sm text-muted focus-within:ring-2 focus-within:ring-brand-300 hover:border-brand-400">
        {value ? <img src={value} alt={`${label} preview`} className="h-full w-full object-cover" /> : <><UploadCloud className="mb-1 h-6 w-6" />Click to upload</>}
        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={async e => {
          const f = e.target.files?.[0]; if (!f) return
          try { onChange(await readImage(f)) } catch (x) { toast.error((x as Error).message) }
        }} />
      </label>
    </div>
  )
}

export function Overview() {
  const { user } = useAuth(); const rewards = useRewards(); const acts = useActivities(); const reps = useReports(); const notes = useNotifications()
  const mine = acts.data?.filter(a => a.registered.includes(user!.id) && ['approved', 'ongoing'].includes(a.status)) ?? []
  const myReports = reps.data?.filter(r => r.reporterId === user!.id) ?? []
  return (
    <>
      <PageHeader title={`Hello, ${user!.name.split(' ')[0]} 👋`} sub="Here's your environmental impact at a glance."
        action={<Button asChild><Link to="/student/report"><Flag className="h-4 w-4" />Report an issue</Link></Button>} />
      <Async query={rewards}>{r => (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="CivicCare points" value={r.total} icon={<Star className="h-4 w-4" />} hint={r.next ? `${r.next.threshold - r.total} to ${r.next.name}` : 'Top level reached'} />
          <StatCard label="Verified hours" value={r.hours} icon={<Clock className="h-4 w-4" />} />
          <StatCard label="Activities completed" value={r.activities} icon={<CheckCircle2 className="h-4 w-4" />} />
          <StatCard label="Badges earned" value={r.badges.filter(b => b.earned).length} icon={<Award className="h-4 w-4" />} hint={`of ${r.badges.length}`} />
        </div>)}</Async>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader title="Upcoming & ongoing activities" action={<Button variant="ghost" size="sm" asChild><Link to="/student/my-activities">View all</Link></Button>} />
          <Async query={acts}>{() => mine.length === 0 ? <EmptyState title="No upcoming activities" hint="Explore activities and join a volunteer team." action={<Button size="sm" asChild><Link to="/student/explore">Explore</Link></Button>} /> : (
            <ul className="divide-y divide-line">{mine.map(a => (
              <li key={a.id} className="flex items-center justify-between gap-4 px-5 py-4"><div><div className="font-medium">{a.title}</div><div className="text-sm text-muted">{fmtDate(a.date)} · {a.time} · {a.venue}</div></div><StatusBadge status={a.status} /></li>))}</ul>)}</Async></Card>
        <Card><CardHeader title="Recent notifications" />
          <Async query={notes} empty={{ title: 'All caught up' }}>{n => (
            <ul className="divide-y divide-line">{n.slice(0, 4).map(x => (<li key={x.id} className="px-5 py-3"><div className="flex items-center gap-2 text-sm font-medium">{!x.read && <span className="h-2 w-2 rounded-full bg-brand-500" />}{x.title}</div><p className="text-xs text-muted">{x.body}</p></li>))}</ul>)}</Async></Card>
      </div>
      <Card className="mt-6"><CardHeader title="My reports" />
        <Async query={reps}>{() => myReports.length === 0 ? <EmptyState title="You haven't reported anything yet" /> : (
          <Table head={<><Th>Issue</Th><Th>Category</Th><Th>Date</Th><Th>Status</Th></>}>{myReports.map(r => (
            <tr key={r.id}><Td className="font-medium">{r.title}</Td><Td>{r.category}</Td><Td>{fmtDate(r.createdAt)}</Td><Td><StatusBadge status={r.status} /></Td></tr>))}</Table>)}</Async></Card>
    </>
  )
}

const reportSchema = z.object({
  title: z.string().min(5, 'Give the issue a short title'), category: z.string().min(1, 'Select a category'),
  description: z.string().min(15, 'Describe the problem in a little more detail'), locationLabel: z.string().min(2, 'Name the place'),
})
export function ReportIssue() {
  const nav = useNavigate(); const [img, setImg] = useState(''); const [pin, setPin] = useState<[number, number] | null>(null); const [geoBusy, setGeoBusy] = useState(false)
  const f = useForm<z.infer<typeof reportSchema>>({ resolver: zodResolver(reportSchema), defaultValues: { category: '' } }); const e = f.formState.errors
  const cat = f.watch('category') as Category
  const similar = useAct(api.similarReports)
  const create = useAct(api.createReport, 'Report submitted. Your administrator will review it.')
  const locate = () => {
    if (!navigator.geolocation) return toast.error('Location is not supported on this device.')
    setGeoBusy(true)
    navigator.geolocation.getCurrentPosition(p => { setPin([p.coords.latitude, p.coords.longitude]); setGeoBusy(false) },
      () => { setGeoBusy(false); toast.error('Location permission denied. Tap the map to drop a pin instead.') }, { timeout: 8000 })
  }
  const place = (lat: number, lng: number) => { setPin([lat, lng]); if (cat) similar.mutate([cat, lat, lng]) }
  return (
    <>
      <PageHeader title="Report an environmental issue" sub="Photo and location help your college act faster." />
      <form noValidate className="grid gap-6 lg:grid-cols-2" onSubmit={f.handleSubmit(async v => {
        if (!img) return toast.error('Please add a photograph of the issue.')
        if (!pin) return toast.error('Please set the location on the map.')
        await create.mutateAsync([{ ...v, category: v.category as Category, lat: pin[0], lng: pin[1], image: img }]); nav('/student')
      })}>
        <Card className="space-y-4 p-5">
          <Field label="Title" id="t" error={e.title?.message}><Input id="t" {...f.register('title')} /></Field>
          <Field label="Category" id="c" error={e.category?.message}><Select id="c" {...f.register('category')}><option value="" disabled>Select category</option>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</Select></Field>
          <Field label="Description" id="d" error={e.description?.message}><Textarea id="d" {...f.register('description')} /></Field>
          <Field label="Location name" id="l" error={e.locationLabel?.message}><Input id="l" placeholder="e.g. Main canteen" {...f.register('locationLabel')} /></Field>
          <ImagePicker label="Photograph" value={img} onChange={setImg} />
          <p className="text-xs text-muted">JPG, PNG or WebP, up to 5 MB.</p>
        </Card>
        <div className="space-y-4">
          <Card className="overflow-hidden"><CardHeader title="Location" sub="Tap the map to drop a pin, or use your current location."
            action={<Button type="button" size="sm" variant="outline" onClick={locate} disabled={geoBusy}><LocateFixed className="h-4 w-4" />{geoBusy ? 'Locating…' : 'Use my location'}</Button>} />
            <MapView height={320} onPick={place} pin={pin} />
            <p className="px-5 py-3 text-xs text-muted">{pin ? `Pinned at ${pin[0].toFixed(5)}, ${pin[1].toFixed(5)}` : 'No location set yet.'}</p></Card>
          {similar.isPending && <Loading label="Checking for similar reports…" />}
          {similar.data && similar.data.length > 0 && (
            <Card className="border-amber-200 bg-amber-50 p-4"><p className="text-sm font-medium text-amber-800">Similar open reports nearby</p>
              <ul className="mt-2 space-y-1 text-sm text-amber-900">{similar.data.map(r => <li key={r.id}>• {r.title} <span className="text-amber-700">({r.status.replace('_', ' ')})</span></li>)}</ul>
              <p className="mt-2 text-xs text-amber-700">This looks like a possible duplicate. You can still submit — your administrator will decide.</p></Card>)}
          <Button className="w-full" size="lg" disabled={create.isPending}><Camera className="h-4 w-4" />{create.isPending ? 'Submitting…' : 'Submit report'}</Button>
        </div>
      </form>
    </>
  )
}

export function Explore() {
  const { user } = useAuth(); const acts = useActivities(); const [cat, setCat] = useState('')
  const join = useAct(api.joinActivity, r => r.waitlisted ? 'Activity is full — you were added to the waiting list.' : 'You joined the team!')
  const leave = useAct(api.withdrawActivity, 'Registration withdrawn.')
  return (
    <>
      <PageHeader title="Explore activities" sub="Join an approved activity in your college." action={
        <Select aria-label="Filter by category" value={cat} onChange={e => setCat(e.target.value)} className="w-56"><option value="">All categories</option>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</Select>} />
      <Async query={acts} empty={{ title: 'No activities yet' }}>{rows => {
        const list = rows.filter(a => ['approved', 'ongoing'].includes(a.status) && (!cat || a.category === cat))
        if (!list.length) return <EmptyState title="No open activities match" hint="Try another category, or propose your own." />
        return <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{list.map(a => {
          const joined = a.registered.includes(user!.id), wl = a.waitlist.includes(user!.id), full = a.registered.length >= a.capacity
          return <ActivityCard key={a.id} a={a} footer={joined || wl
            ? <Button size="sm" variant="outline" disabled={leave.isPending} onClick={() => leave.mutate([a.id])}>{wl ? 'Leave waitlist' : 'Withdraw'}</Button>
            : <Button size="sm" disabled={join.isPending} onClick={() => join.mutate([a.id])}>{full ? 'Join waitlist' : 'Join team'}</Button>} />
        })}</div>
      }}</Async>
    </>
  )
}

export function MyActivities() {
  const { user } = useAuth(); const acts = useActivities()
  const start = useAct(api.startActivity, 'Activity started.')
  const [ev, setEv] = useState<string | null>(null)
  return (
    <>
      <PageHeader title="My activities" sub="Everything you've joined, proposed or are leading." />
      <Async query={acts}>{rows => {
        const mine = rows.filter(a => a.registered.includes(user!.id) || a.waitlist.includes(user!.id) || a.createdById === user!.id)
        if (!mine.length) return <EmptyState title="Nothing here yet" hint="Join an activity from Explore." action={<Button size="sm" asChild><Link to="/student/explore">Explore activities</Link></Button>} />
        return <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{mine.map(a => (
          <ActivityCard key={a.id} a={a} footer={<div className="flex items-center gap-2">
            {a.leaderId === user!.id && <Badge tone="purple">Team leader</Badge>}
            {a.waitlist.includes(user!.id) && <Badge tone="amber">Waitlisted</Badge>}
            {a.leaderId === user!.id && a.status === 'approved' && <Button size="sm" onClick={() => start.mutate([a.id])}>Start</Button>}
            {a.leaderId === user!.id && ['ongoing', 'rework'].includes(a.status) && <Button size="sm" onClick={() => setEv(a.id)}>Submit evidence</Button>}
          </div>} />))}</div>
      }}</Async>
      {ev && <EvidenceModal activityId={ev} onClose={() => setEv(null)} />}
    </>
  )
}

function EvidenceModal({ activityId, onClose }: { activityId: string; onClose: () => void }) {
  const acts = useActivities(); const vols = useVolunteers()
  const [imgs, setImgs] = useState({ before: '', during: '', after: '' }); const [desc, setDesc] = useState(''); const [att, setAtt] = useState<string[]>([])
  const submit = useAct(api.submitEvidence, 'Evidence submitted for verification.')
  const a = acts.data?.find(x => x.id === activityId)
  const people = vols.data?.filter(v => v.activityId === activityId) ?? []
  return (
    <Modal open onOpenChange={o => !o && onClose()} wide title="Submit completion evidence" description={a?.title}>
      <div className="grid gap-3 sm:grid-cols-3">
        {(['before', 'during', 'after'] as const).map(k => <ImagePicker key={k} label={`${k[0].toUpperCase()}${k.slice(1)} photo`} value={imgs[k]} onChange={v => setImgs(s => ({ ...s, [k]: v }))} />)}
      </div>
      <div className="mt-4"><Field label="What was done?" id="ed"><Textarea id="ed" value={desc} onChange={e => setDesc(e.target.value)} placeholder="Describe the work completed, quantities, outcomes…" /></Field></div>
      <fieldset className="mt-4"><legend className="mb-2 text-sm font-medium">Attendance — who showed up?</legend>
        <div className="grid gap-2 sm:grid-cols-2">{people.map(p => (
          <label key={p.studentId} className="flex cursor-pointer items-center gap-2 rounded-lg border border-line p-2.5 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-[var(--color-brand-600)]" checked={att.includes(p.studentId)} onChange={e => setAtt(s => e.target.checked ? [...s, p.studentId] : s.filter(x => x !== p.studentId))} />{p.name}
          </label>))}</div>
        <p className="mt-2 text-xs text-muted">Your administrator verifies attendance — points are never awarded for photos alone.</p></fieldset>
      <div className="mt-6 flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button disabled={submit.isPending} onClick={async () => {
          if (!imgs.before || !imgs.during || !imgs.after) return toast.error('Add before, during and after photographs.')
          if (desc.trim().length < 20) return toast.error('Add a short completion description (20+ characters).')
          await submit.mutateAsync([{ activityId, ...imgs, description: desc, attended: att }]); onClose()
        }}>{submit.isPending ? 'Submitting…' : 'Submit for review'}</Button></div>
    </Modal>
  )
}

const actSchema = z.object({
  title: z.string().min(5, 'Enter a title'), category: z.string().min(1, 'Select a category'), description: z.string().min(20, 'Describe the plan (20+ characters)'),
  date: z.string().min(1, 'Pick a date').refine(d => d >= new Date().toISOString().slice(0, 10), 'Date must be today or later'), time: z.string().min(1, 'Pick a time'),
  durationHours: z.coerce.number().min(1, 'At least 1 hour').max(12, 'At most 12 hours'), venue: z.string().min(2, 'Enter a venue'), capacity: z.coerce.number().min(2, 'At least 2').max(200, 'At most 200'),
})
export function CreateActivity() {
  const nav = useNavigate(); const f = useForm({ resolver: zodResolver(actSchema), defaultValues: { durationHours: 2, capacity: 10, category: '' } as never }); const e = f.formState.errors
  const create = useAct(api.createActivity, 'Proposal sent to your college administrator.')
  return (
    <>
      <PageHeader title="Propose an activity" sub="Your administrator must approve it before volunteers can join." />
      <Card className="max-w-3xl p-5"><form noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={f.handleSubmit(async v => { await create.mutateAsync([v as never]); nav('/student/my-activities') })}>
        <div className="sm:col-span-2"><Field label="Title" id="t" error={e.title?.message}><Input id="t" {...f.register('title')} /></Field></div>
        <Field label="Category" id="c" error={e.category?.message}><Select id="c" {...f.register('category')}><option value="" disabled>Select category</option>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Venue" id="v" error={e.venue?.message}><Input id="v" {...f.register('venue')} /></Field>
        <div className="sm:col-span-2"><Field label="Description" id="d" error={e.description?.message}><Textarea id="d" {...f.register('description')} /></Field></div>
        <Field label="Date" id="dt" error={e.date?.message}><Input id="dt" type="date" {...f.register('date')} /></Field>
        <Field label="Start time" id="tm" error={e.time?.message}><Input id="tm" type="time" {...f.register('time')} /></Field>
        <Field label="Duration (hours)" id="du" error={e.durationHours?.message}><Input id="du" type="number" {...f.register('durationHours')} /></Field>
        <Field label="Maximum volunteers" id="cp" error={e.capacity?.message}><Input id="cp" type="number" {...f.register('capacity')} /></Field>
        <div className="sm:col-span-2 flex justify-end"><Button disabled={create.isPending}>{create.isPending ? 'Submitting…' : 'Submit proposal'}</Button></div>
      </form></Card>
    </>
  )
}

export function Teams() {
  const { user } = useAuth(); const acts = useActivities(); const [prog, setProg] = useState<Record<string, number>>({})
  const upd = useAct(api.updateProgress, 'Progress updated.')
  return (
    <>
      <PageHeader title="Volunteer teams" sub="Teams you belong to. Team leaders can update progress for their activity." />
      <Async query={acts}>{rows => {
        const mine = rows.filter(a => a.registered.includes(user!.id) && !['completed', 'rejected'].includes(a.status))
        if (!mine.length) return <EmptyState title="You're not on a team yet" action={<Button size="sm" asChild><Link to="/student/explore">Find an activity</Link></Button>} />
        return <div className="grid gap-4 lg:grid-cols-2">{mine.map(a => {
          const lead = a.leaderId === user!.id; const v = prog[a.id] ?? a.progress
          return (
            <Card key={a.id} className="p-5"><div className="flex items-start justify-between gap-2"><div><h3 className="font-semibold">{a.title}</h3><p className="text-sm text-muted">{fmtDate(a.date)} · {a.time} · {a.venue}</p></div><StatusBadge status={a.status} /></div>
              <p className="mt-3 text-sm"><span className="text-muted">Leader: </span>{a.leaderName ?? 'Not assigned yet'}{lead && <Badge tone="purple">you</Badge>}</p>
              <p className="mt-1 text-sm text-muted">{a.registered.length}/{a.capacity} team members</p>
              <div className="mt-4"><div className="mb-1 flex justify-between text-xs text-muted"><span>Progress</span><span>{v}%</span></div><Progress value={v} /></div>
              {lead && a.status === 'ongoing' && (
                <div className="mt-4 flex items-center gap-3"><input type="range" min={0} max={100} step={5} value={v} aria-label="Progress" className="flex-1 accent-[var(--color-brand-600)]" onChange={e => setProg(s => ({ ...s, [a.id]: +e.target.value }))} />
                  <Button size="sm" disabled={upd.isPending} onClick={() => upd.mutate([a.id, v])}>Save</Button></div>)}
            </Card>)
        })}</div>
      }}</Async>
    </>
  )
}
