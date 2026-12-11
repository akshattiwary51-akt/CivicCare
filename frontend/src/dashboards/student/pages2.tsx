import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BellRing, Award, Crown, Flame, GraduationCap, Leaf, Shield, Sprout, Star, TreePine, Trophy, Wind } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge, Card, CardHeader, PageHeader, Progress, StatusBadge, Table, Td, Th } from '@/components/ui/primitives'
import { Async } from '@/components/Async'
import { CertificateModal } from '@/components/CertificateView'
import { MapView } from '@/components/MapView'
import { InterBoard, StudentBoard } from '@/components/Leaderboard'
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from '@/components/ui/primitives'
import { useAuth } from '@/contexts/AuthContext'
import { useAcademic, useAct, useMapData, useMyCerts, useMyProfile, useNotifications, useRewards } from '@/hooks/queries'
import * as api from '@/services/api'
import { cn, fmtDate, fmtDateTime } from '@/lib/utils'

const badgeIcon: Record<string, typeof Star> = { sprout: Sprout, broom: Wind, tree: TreePine, shield: Shield, trophy: Trophy, crown: Crown, star: Star }

export function Rewards() {
  const rewards = useRewards()
  return (
    <>
      <PageHeader title="My rewards" sub="Points are credited only after your administrator verifies participation." />
      <Async query={rewards}>{r => (
        <>
          <Card className="p-6"><div className="flex flex-wrap items-end justify-between gap-4">
            <div><div className="text-sm text-muted">Total points</div><div className="text-4xl font-extrabold text-brand-700 tabular-nums">{r.total}</div></div>
            {r.next ? <div className="w-full max-w-sm"><div className="mb-1 flex justify-between text-xs text-muted"><span>Next: {r.next.name}</span><span>{r.total}/{r.next.threshold}</span></div><Progress value={r.total / r.next.threshold * 100} /></div> : <Badge tone="green">All badges earned</Badge>}
          </div></Card>
          <h2 className="mb-3 mt-8 text-lg font-semibold">Badges</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{r.badges.map(b => { const I = badgeIcon[b.icon] ?? Award; return (
            <Card key={b.id} className={cn('p-4', !b.earned && 'opacity-55')}>
              <span className={cn('inline-flex rounded-xl p-2.5', b.earned ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-slate-500')}><I className="h-5 w-5" /></span>
              <div className="mt-3 font-semibold">{b.name}</div><p className="text-xs text-muted">{b.description}</p>
              <div className="mt-2 text-xs font-medium">{b.earned ? <span className="text-brand-700">Earned</span> : <span className="text-muted">Locked · {b.threshold} pts</span>}</div>
            </Card>) })}</div>
          <Card className="mt-8"><CardHeader title="Reward history" sub="Immutable ledger of every points transaction" />
            <Table head={<><Th>Date</Th><Th>Reason</Th><Th className="text-right">Points</Th></>}>{r.tx.map(t => (
              <tr key={t.id}><Td className="whitespace-nowrap">{fmtDate(t.at)}</Td><Td>{t.reason}</Td><Td className={cn('text-right font-semibold tabular-nums', t.delta >= 0 ? 'text-brand-700' : 'text-red-600')}>{t.delta > 0 ? '+' : ''}{t.delta}</Td></tr>))}</Table></Card>
        </>)}</Async>
    </>
  )
}

export function Certificates() {
  const { user } = useAuth(); const certs = useMyCerts(); const [open, setOpen] = useState<string | null>(null)
  return (
    <>
      <PageHeader title="Certificates" sub="Each certificate has a unique ID and QR code anyone can verify." action={<Button variant="outline" asChild><Link to="/verify">Verify a certificate</Link></Button>} />
      <Async query={certs} empty={{ title: 'No certificates yet', hint: 'Certificates are issued after your participation is verified.' }}>{rows => (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{rows.map(c => (
          <Card key={c.id} className="p-5"><span className="inline-flex rounded-xl bg-brand-100 p-2.5 text-brand-700"><Award className="h-5 w-5" /></span>
            <h3 className="mt-3 font-semibold">{c.title}</h3><p className="mt-1 text-sm text-muted">Issued {fmtDate(c.issuedAt)} · {c.hours} h</p><p className="mt-1 font-mono text-xs text-muted">{c.code}</p>
            <Button size="sm" variant="soft" className="mt-4" onClick={() => setOpen(c.id)}>View & download</Button>
            {open === c.id && <CertificateModal cert={c} name={user!.name} onClose={() => setOpen(null)} />}</Card>))}</div>)}</Async>
    </>
  )
}

export function Academic() {
  const acad = useAcademic()
  return (
    <>
      <PageHeader title="Academic recognition" sub="Based on verified participation hours." />
      <Async query={acad} empty={{ title: 'No record yet' }}>{rows => { const r = rows[0]; return (
        <Card className="max-w-2xl p-6">
          <div className="flex items-center justify-between"><div className="flex items-center gap-3"><span className="rounded-xl bg-brand-100 p-3 text-brand-700"><GraduationCap className="h-6 w-6" /></span><div><div className="font-semibold">Semester {r.semester}</div><div className="text-sm text-muted">{r.usn}</div></div></div><StatusBadge status={r.status} /></div>
          <div className="mt-6"><div className="mb-1 flex justify-between text-sm"><span>Verified hours</span><span className="font-semibold">{r.hours} / {r.required}</span></div><Progress value={r.hours / r.required * 100} /></div>
          <p className="mt-5 rounded-lg bg-surface p-3 text-sm text-muted">{r.status === 'approved' ? 'Your college administrator has approved your recognition for this semester.' : r.status === 'eligible' ? 'You meet the hours requirement. Your college administrator will review and approve it.' : `${Math.max(0, r.required - r.hours)} more verified hours needed to become eligible.`}</p>
          <p className="mt-3 text-xs text-muted">Academic recognition is subject to your institution's own policy. CivicCare never changes subject attendance or grants credits automatically.</p>
        </Card>)}}</Async>
    </>
  )
}

export function MapPage() {
  const data = useMapData(); const [show, setShow] = useState({ reports: true, activities: true, resolved: true })
  return (
    <>
      <PageHeader title="Environmental map" sub="Reports and activities around your campus." />
      <Card className="overflow-hidden">
        <div className="flex flex-wrap gap-4 border-b border-line px-5 py-3 text-sm">
          {([['reports', 'Open issues'], ['resolved', 'Resolved issues'], ['activities', 'Activities']] as const).map(([k, l]) => (
            <label key={k} className="flex cursor-pointer items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[var(--color-brand-600)]" checked={show[k]} onChange={e => setShow(s => ({ ...s, [k]: e.target.checked }))} />{l}</label>))}
          <span className="ml-auto flex gap-3 text-xs text-muted"><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#e5484d]" />Open</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-brand-500" />Resolved</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-blue-600" />Activity</span></span>
        </div>
        <Async query={data}>{d => <MapView height={520}
          reports={d.reports.filter(r => r.status === 'resolved' ? show.resolved : show.reports)} activities={show.activities ? d.activities : []} />}</Async>
      </Card>
    </>
  )
}

export function LeaderboardPage() {
  return (
    <>
      <PageHeader title="Leaderboard" />
      <TabsRoot defaultValue="college"><TabsList><TabsTrigger value="college">My college</TabsTrigger><TabsTrigger value="inter">Inter-college</TabsTrigger></TabsList>
        <TabsContent value="college" className="mt-4"><StudentBoard /></TabsContent><TabsContent value="inter" className="mt-4"><InterBoard /></TabsContent></TabsRoot>
    </>
  )
}

export function Notifications() {
  const notes = useNotifications(); const mark = useAct(api.markRead)
  return (
    <>
      <PageHeader title="Notifications" action={<Button variant="outline" size="sm" onClick={() => mark.mutate([])}>Mark all as read</Button>} />
      <Card><Async query={notes} empty={{ title: 'No notifications' }}>{rows => (
        <ul className="divide-y divide-line">{rows.map(n => (
          <li key={n.id} className={cn('flex items-start gap-3 px-5 py-4', !n.read && 'bg-brand-50/50')}>
            <span className="mt-0.5 rounded-lg bg-surface p-2 text-brand-600">{n.kind === 'reward' ? <Flame className="h-4 w-4" /> : n.kind === 'certificate' ? <Award className="h-4 w-4" /> : n.kind === 'reminder' ? <BellRing className="h-4 w-4" /> : <Leaf className="h-4 w-4" />}</span>
            <div className="flex-1"><div className="font-medium">{n.title}</div><p className="text-sm text-muted">{n.body}</p><p className="mt-1 text-xs text-muted">{fmtDateTime(n.at)}</p></div>
            {!n.read && <Button size="sm" variant="ghost" onClick={() => mark.mutate([n.id])}>Mark read</Button>}</li>))}</ul>)}</Async></Card>
    </>
  )
}

export function Profile() {
  const { user } = useAuth(); const prof = useMyProfile()
  const me = prof.data
  return (
    <>
      <PageHeader title="Profile" />
      <Card className="max-w-2xl p-6"><dl className="grid gap-5 sm:grid-cols-2">
        {[['Name', user!.name], ['Email', user!.email], ['USN', user!.usn ?? '—'], ['Branch', me?.branch ?? '—'], ['Semester', me?.semester ?? '—'], ['Account status', me?.status ?? '—']].map(([k, v]) => (
          <div key={k as string}><dt className="text-xs uppercase tracking-wide text-muted">{k}</dt><dd className="mt-1 font-medium">{String(v)}</dd></div>))}
      </dl><p className="mt-6 text-xs text-muted">Profile details are managed by your college administrator.</p></Card>
    </>
  )
}
