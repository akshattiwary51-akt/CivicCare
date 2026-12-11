import { Link } from 'react-router-dom'
import { ArrowRight, Award, BadgeCheck, Camera, ClipboardCheck, Droplets, Leaf, MapPin, Recycle, ShieldCheck, Sprout, Trash2, TreePine, Trophy, Users, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/primitives'
import { useAuth, homePath } from '@/contexts/AuthContext'
import { useInterBoard, usePublicColleges } from '@/hooks/queries'
import { Async } from '@/components/Async'

const steps = [
  { icon: Camera, t: 'Report', d: 'Snap a photo, pin the location and flag an environmental problem on campus.' },
  { icon: ClipboardCheck, t: 'Review', d: 'Your college administrator reviews, merges duplicates and approves action.' },
  { icon: Users, t: 'Volunteer', d: 'Join a team, respect capacity limits and show up on the day.' },
  { icon: BadgeCheck, t: 'Verify', d: 'Before / after evidence and attendance are verified by a human reviewer.' },
  { icon: Award, t: 'Earn', d: 'Verified participants receive points, badges and QR-verifiable certificates.' },
]
const initiatives = [
  { icon: Trash2, t: 'Waste & cleanliness', c: 'bg-amber-50 text-amber-700' }, { icon: Recycle, t: 'Recycling drives', c: 'bg-sky-50 text-sky-700' },
  { icon: TreePine, t: 'Tree plantation', c: 'bg-brand-50 text-brand-700' }, { icon: Droplets, t: 'Water conservation', c: 'bg-cyan-50 text-cyan-700' },
  { icon: Zap, t: 'Energy saving', c: 'bg-yellow-50 text-yellow-700' }, { icon: Leaf, t: 'Sanitation', c: 'bg-violet-50 text-violet-700' },
]
const badges = ['Green Beginner', 'Clean Campus Hero', 'Tree Guardian', 'Eco Warrior', 'Sustainability Champion', 'Green Leader', 'Campus Legend']

export default function Landing() {
  const { user } = useAuth()
  const cols = usePublicColleges(); const board = useInterBoard()
  return (
    <div className="bg-white">
      <header className="sticky top-0 z-30 border-b border-line bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-2"><span className="rounded-lg bg-brand-600 p-1.5 text-white"><Sprout className="h-5 w-5" /></span><span className="font-display text-lg font-bold">CivicCare</span></Link>
          <nav className="hidden gap-7 text-sm font-medium text-muted md:flex" aria-label="Site">
            <a href="#how" className="hover:text-ink">How it works</a><a href="#initiatives" className="hover:text-ink">Initiatives</a>
            <a href="#rewards" className="hover:text-ink">Rewards</a><a href="#colleges" className="hover:text-ink">Colleges</a><a href="#leaderboard" className="hover:text-ink">Leaderboard</a>
          </nav>
          <div className="flex items-center gap-2">
            {user ? <Button asChild><Link to={homePath(user.role)}>Open dashboard</Link></Button> : <>
              <Button variant="ghost" asChild><Link to="/login">Sign in</Link></Button><Button asChild><Link to="/register">Join now</Link></Button></>}
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden bg-gradient-to-b from-brand-50 via-white to-white">
        <div aria-hidden className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-200/50 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 lg:grid-cols-2 lg:py-28">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-brand-700 ring-1 ring-brand-200"><Sprout className="h-3.5 w-3.5" />Campus Green Network</span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] sm:text-6xl">Turn every campus into a <span className="text-brand-600">greener</span> one — together.</h1>
            <p className="mt-5 max-w-xl text-lg text-muted">CivicCare connects colleges, students and volunteers to spot environmental problems, take action, and earn verified recognition for the work they do.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" asChild><Link to="/register">Join as a student <ArrowRight className="h-4 w-4" /></Link></Button>
              <Button size="lg" variant="outline" asChild><Link to="/register-college">Register your college</Link></Button>
            </div>
            <dl className="mt-10 grid max-w-md grid-cols-3 gap-6">
              {[[String(cols.data?.length ?? '–'), 'Colleges live'], [(cols.data?.reduce((n, c) => n + c.students, 0) ?? 0).toLocaleString(), 'Students'], [String(cols.data?.reduce((n, c) => n + c.activities, 0) ?? '–'), 'Activities']].map(([v, l]) => (
                <div key={l}><dt className="text-xs text-muted">{l}</dt><dd className="text-2xl font-bold">{v}</dd></div>))}
            </dl>
          </div>
          <Card className="relative p-5 shadow-xl shadow-brand-900/5">
            <div className="flex items-center justify-between"><div className="font-semibold">This week on campus</div><span className="text-xs text-brand-700">Example feed</span></div>
            <ul className="mt-4 space-y-3">
              {[[MapPin, 'Overflowing bins reported near canteen', 'In progress', 'bg-sky-50 text-sky-700'], [Users, 'Canteen Clean-up Drive · 5/15 volunteers', 'Open', 'bg-brand-50 text-brand-700'],
                [BadgeCheck, 'Hostel Water Audit — evidence verified', '+40 pts', 'bg-violet-50 text-violet-700'], [Trophy, 'Greenfield climbs to #1 on the leaderboard', 'New', 'bg-amber-50 text-amber-700']].map(([Icon, t, b, c], k) => {
                const I = Icon as typeof MapPin
                return <li key={k} className="flex items-center gap-3 rounded-xl border border-line p-3"><span className="rounded-lg bg-surface p-2 text-brand-600"><I className="h-4 w-4" /></span>
                  <span className="flex-1 text-sm">{t as string}</span><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${c}`}>{b as string}</span></li>
              })}
            </ul>
          </Card>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-20">
        <div className="grid gap-10 lg:grid-cols-2">
          <div><h2 className="text-3xl font-bold">About CivicCare</h2>
            <p className="mt-4 text-muted">A shared platform where each college keeps its own private data, yet all of them compete and learn from one another. Students raise the issues, administrators make the decisions, and rewards only follow verified participation — never just a photo upload.</p></div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {[[ShieldCheck, 'Institution-isolated', 'Each college sees only its own students and reports.'], [BadgeCheck, 'Human-verified', 'Administrators approve evidence and participation.'],
              [Trophy, 'Fair rankings', 'Colleges are compared per 100 students.'], [Award, 'Trusted certificates', 'Unique IDs with QR verification.']].map(([I, t, d]) => {
              const Ic = I as typeof ShieldCheck
              return <li key={t as string} className="rounded-2xl border border-line p-4"><Ic className="h-5 w-5 text-brand-600" /><div className="mt-2 font-semibold">{t as string}</div><p className="mt-1 text-sm text-muted">{d as string}</p></li>
            })}
          </ul>
        </div>
      </section>

      <section id="how" className="bg-surface py-20">
        <div className="mx-auto max-w-7xl px-5">
          <h2 className="text-3xl font-bold">How it works</h2><p className="mt-2 text-muted">From a photo to a certificate in five steps.</p>
          <ol className="mt-10 grid gap-4 md:grid-cols-5">
            {steps.map((s, n) => (
              <li key={s.t} className="relative rounded-2xl border border-line bg-white p-5">
                <span className="absolute -top-3 left-5 rounded-full bg-brand-600 px-2 text-xs font-bold text-white">{n + 1}</span>
                <s.icon className="h-6 w-6 text-brand-600" /><div className="mt-3 font-semibold">{s.t}</div><p className="mt-1 text-sm text-muted">{s.d}</p>
              </li>))}
          </ol>
        </div>
      </section>

      <section id="initiatives" className="mx-auto max-w-7xl px-5 py-20">
        <h2 className="text-3xl font-bold">Environmental initiatives</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {initiatives.map(i => (<div key={i.t} className="flex items-center gap-4 rounded-2xl border border-line p-5 transition-shadow hover:shadow-md"><span className={`rounded-xl p-3 ${i.c}`}><i.icon className="h-6 w-6" /></span><span className="font-semibold">{i.t}</span></div>))}
        </div>
      </section>

      <section id="rewards" className="bg-brand-900 py-20 text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold">Rewards &amp; recognition</h2>
            <p className="mt-4 text-brand-100">Points flow from an auditable ledger and are only credited when an administrator verifies your participation. Collect badges as you level up and download certificates that anyone can verify by QR code.</p>
            <p className="mt-3 text-sm text-brand-200">Academic recognition, where offered, follows each institution's own policy.</p>
          </div>
          <ul className="flex flex-wrap content-start gap-2">{badges.map(b => <li key={b} className="rounded-full bg-white/10 px-4 py-2 text-sm ring-1 ring-white/20">{b}</li>)}</ul>
        </div>
      </section>

      <section id="colleges" className="mx-auto max-w-7xl px-5 py-20">
        <h2 className="text-3xl font-bold">Participating colleges</h2>
        <Async query={cols}>{rows => (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {rows.map(c => (<Card key={c.id} className="p-5"><div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-700">{c.name[0]}</div>
              <div className="font-semibold leading-snug">{c.name}</div><div className="mt-1 text-sm text-muted">{c.city}</div>
              <div className="mt-3 text-xs text-muted">{c.activities} activities · {c.students.toLocaleString()} students</div></Card>))}
          </div>)}</Async>
      </section>

      <section className="bg-surface py-16">
        <div className="mx-auto max-w-7xl px-5">
          <h2 className="text-3xl font-bold">Environmental impact</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[['1,240', 'Issues reported'], ['86%', 'Resolution rate'], ['3.1 t', 'Plastic collected'], ['9,800', 'Volunteer hours']].map(([v, l]) => (
              <Card key={l} className="p-6"><div className="text-3xl font-extrabold text-brand-700">{v}</div><div className="mt-1 text-sm text-muted">{l}</div></Card>))}
          </div>
          <p className="mt-3 text-xs text-muted">Illustrative demo figures for this prototype.</p>
        </div>
      </section>

      <section id="leaderboard" className="mx-auto max-w-4xl px-5 py-20">
        <h2 className="text-3xl font-bold">Leaderboard preview</h2><p className="mt-2 text-muted">Ranked by points per 100 students, so size doesn't decide the winner.</p>
        <Async query={board}>{rows => (
          <ol className="mt-8 space-y-3">{rows.slice(0, 4).map(r => (
            <li key={r.id} className="flex items-center gap-4 rounded-2xl border border-line p-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 font-bold text-brand-700">{r.rank}</span>
              <div className="flex-1"><div className="font-semibold">{r.name}</div><div className="text-xs text-muted">{r.city}</div></div>
              <div className="text-right"><div className="font-bold tabular-nums">{r.perCapita}</div><div className="text-xs text-muted">score</div></div>
            </li>))}</ol>)}</Async>
      </section>

      <section className="px-5 pb-20">
        <div className="mx-auto max-w-5xl rounded-3xl bg-gradient-to-br from-brand-600 to-brand-800 p-10 text-center text-white sm:p-16">
          <h2 className="text-3xl font-bold sm:text-4xl">Ready to make your campus greener?</h2>
          <p className="mx-auto mt-3 max-w-xl text-brand-100">Register your institution or join as a student volunteer in minutes.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button size="lg" className="bg-white text-brand-800 hover:bg-brand-50" asChild><Link to="/register">Join as a student</Link></Button>
            <Button size="lg" variant="outline" className="border-white/40 bg-transparent text-white hover:bg-white/10" asChild><Link to="/register-college">Register a college</Link></Button>
          </div>
        </div>
      </section>
      <footer className="border-t border-line py-8 text-center text-sm text-muted">© 2026 CivicCare — Campus Green Network</footer>
    </div>
  )
}
