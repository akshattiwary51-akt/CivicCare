import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Info, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, Field, Input, Modal, PageHeader, Progress, StatusBadge, Table, Td, Textarea, Th } from '@/components/ui/primitives'
import { Async } from '@/components/Async'
import { HBar, TrendChart } from '@/components/Charts'
import { InterBoard } from '@/components/Leaderboard'
import { useAct, useAnalytics, useChallenges, useColleges, useDisputes, usePlatformSettings } from '@/hooks/queries'
import * as api from '@/services/api'
import { fmtDate } from '@/lib/utils'

const chSchema = z.object({
  title: z.string().min(5, 'Enter a title'), description: z.string().min(15, 'Describe the challenge'), month: z.string().min(1, 'Pick a month'),
  metric: z.string().min(2, 'e.g. kg plastic collected'), target: z.coerce.number().min(1, 'Target must be positive'),
})
export function Challenges() {
  const list = useChallenges(); const [open, setOpen] = useState(false); const create = useAct(api.createChallenge, 'Challenge created.')
  const f = useForm({ resolver: zodResolver(chSchema) }); const e = f.formState.errors
  return (
    <>
      <PageHeader title="Inter-college challenges" action={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />New challenge</Button>} />
      <Async query={list} empty={{ title: 'No challenges yet' }}>{rows => (
        <div className="grid gap-4 lg:grid-cols-2">{rows.map(c => (
          <Card key={c.id} className="p-5"><div className="flex items-start justify-between gap-2"><div><h3 className="font-semibold">{c.title}</h3><p className="text-xs text-muted">{c.month}</p></div><StatusBadge status={c.status} /></div>
            <p className="mt-2 text-sm text-muted">{c.description}</p>
            <div className="mt-4"><div className="mb-1 flex justify-between text-xs text-muted"><span>{c.metric}</span><span>{c.progress.toLocaleString()} / {c.target.toLocaleString()}</span></div><Progress value={c.progress / c.target * 100} /></div></Card>))}</div>)}</Async>
      <Modal open={open} onOpenChange={setOpen} title="Create a challenge" description="Colleges compete on a shared monthly goal.">
        <form noValidate className="space-y-3" onSubmit={f.handleSubmit(async v => { await create.mutateAsync([v as never]); f.reset(); setOpen(false) })}>
          <Field label="Title" id="t" error={e.title?.message}><Input id="t" {...f.register('title')} /></Field>
          <Field label="Description" id="d" error={e.description?.message}><Textarea id="d" {...f.register('description')} /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Month" id="m" error={e.month?.message}><Input id="m" type="month" {...f.register('month')} /></Field><Field label="Target" id="g" error={e.target?.message}><Input id="g" type="number" {...f.register('target')} /></Field></div>
          <Field label="Metric" id="mt" error={e.metric?.message}><Input id="mt" {...f.register('metric')} /></Field>
          <div className="flex justify-end"><Button disabled={create.isPending}>Create challenge</Button></div></form></Modal>
    </>
  )
}

export function Rankings() { return (<><PageHeader title="Inter-college rankings" /><InterBoard /></>) }

export function PlatformAnalytics() {
  const an = useAnalytics(); const cols = useColleges()
  return (
    <>
      <PageHeader title="Platform analytics" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title="Participation trend" /><div className="p-4"><Async query={an}>{a => <TrendChart data={a.monthly} keys={[{ key: 'participation', label: 'Participations' }, { key: 'reports', label: 'Reports' }]} />}</Async></div></Card>
        <Card><CardHeader title="Reports by category" /><div className="p-4"><Async query={an}>{a => <HBar data={a.byCategory} />}</Async></div></Card>
        <Card className="lg:col-span-2"><CardHeader title="Activities per college" /><div className="p-4"><Async query={cols}>{c => <HBar height={220} data={c.filter(x => x.status === 'active').map(x => ({ name: x.name, value: x.activities }))} />}</Async></div></Card>
      </div>
      <p className="mt-3 text-xs text-muted">Report data shown is from the demo dataset; monthly trends are modelled from current totals.</p>
    </>
  )
}

export function Disputes() {
  const d = useDisputes(); const res = useAct(api.resolveDispute, 'Marked as resolved.')
  return (
    <>
      <PageHeader title="Reports & disputes" />
      <Card><Async query={d} empty={{ title: 'No disputes' }}>{rows => (
        <Table head={<><Th>Subject</Th><Th>College</Th><Th>Raised by</Th><Th>Date</Th><Th>Status</Th><Th /></>}>{rows.map(x => (
          <tr key={x.id}><Td><div className="font-medium">{x.subject}</div><div className="text-xs text-muted">{x.detail}</div></Td><Td>{x.college}</Td><Td>{x.raisedBy}</Td><Td className="whitespace-nowrap">{fmtDate(x.at)}</Td><Td><StatusBadge status={x.status} /></Td>
            <Td className="text-right">{x.status === 'open' && <Button size="sm" variant="outline" onClick={() => res.mutate([x.id])}>Resolve</Button>}</Td></tr>))}</Table>)}</Async></Card>
    </>
  )
}

export function PlatformSettings() {
  const s = usePlatformSettings(); const save = useAct(api.savePlatformSettings, 'Platform settings saved.'); const [v, setV] = useState<NonNullable<typeof s.data> | null>(null)
  useEffect(() => { if (s.data && !v) setV(s.data) }, [s.data, v])
  const T = ({ k, label, hint }: { k: 'allowRegistrations' | 'requireEmailDomain' | 'maintenance'; label: string; hint: string }) => (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-3"><span><span className="block text-sm font-medium">{label}</span><span className="text-xs text-muted">{hint}</span></span>
      <input type="checkbox" role="switch" className="mt-1 h-5 w-5 accent-[var(--color-brand-600)]" checked={!!v?.[k]} onChange={e => setV(x => x && { ...x, [k]: e.target.checked })} /></label>)
  return (
    <>
      <PageHeader title="Platform settings" />
      <Async query={s}>{() => v && (
        <Card className="max-w-2xl p-5"><div className="divide-y divide-line">
          <T k="allowRegistrations" label="Accept new college registrations" hint="Turn off to pause applications from new institutions." />
          <T k="requireEmailDomain" label="Require institutional email domain" hint="Students must register with their college's email domain." />
          <T k="maintenance" label="Maintenance mode" hint="Shows a notice to all users." /></div>
          <div className="mt-4 max-w-xs"><Field label="Max image upload size (MB)" id="u"><Input id="u" type="number" min={1} max={20} value={v.maxUploadMb} onChange={e => setV(x => x && { ...x, maxUploadMb: +e.target.value })} /></Field></div>
          <p className="mt-3 flex items-start gap-2 text-xs text-muted"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />In this frontend-only prototype these settings are stored in memory; the real backend will enforce them.</p>
          <Button className="mt-4" disabled={save.isPending} onClick={() => save.mutate([v])}>Save settings</Button></Card>)}</Async>
    </>
  )
}
