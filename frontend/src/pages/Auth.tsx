import { useState, type ReactNode } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { CheckCircle2, Search, ShieldCheck, Sprout } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, Field, Input, Select } from '@/components/ui/primitives'
import { homePath, useAuth } from '@/contexts/AuthContext'
import { usePublicColleges } from '@/hooks/queries'
import * as api from '@/services/api'
import { fmtDate } from '@/lib/utils'

function Shell({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden bg-gradient-to-br from-brand-700 to-brand-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Link to="/" className="flex items-center gap-2"><span className="rounded-lg bg-white/15 p-1.5"><Sprout className="h-5 w-5" /></span><span className="font-display text-lg font-bold">CivicCare</span></Link>
        <div><h2 className="text-4xl font-bold leading-tight">Small actions.<br />Verified impact.</h2><p className="mt-4 max-w-sm text-brand-100">Report problems, volunteer for clean-ups and earn recognition that your college can stand behind.</p></div>
        <p className="text-xs text-brand-200">Each college's data stays private to its own administrators and students.</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <h1 className="text-2xl font-bold">{title}</h1><p className="mb-6 mt-1 text-sm text-muted">{sub}</p>{children}
        </div>
      </div>
    </div>
  )
}

const loginSchema = z.object({ email: z.string().email('Enter a valid email'), password: z.string().min(1, 'Enter your password') })
export function Login() {
  const { user, signIn } = useAuth(); const nav = useNavigate(); const [err, setErr] = useState('')
  const f = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) })
  if (user) return <Navigate to={homePath(user.role)} replace />
  const demo = (email: string, password: string) => { f.setValue('email', email); f.setValue('password', password) }
  return (
    <Shell title="Welcome back" sub="Sign in to your CivicCare account.">
      <form className="space-y-4" noValidate onSubmit={f.handleSubmit(async v => {
        setErr(''); try { const u = await signIn(v.email, v.password); nav(homePath(u.role)) } catch (e) { setErr((e as Error).message) }
      })}>
        <Field label="Email" id="email" error={f.formState.errors.email?.message}><Input id="email" type="email" autoComplete="email" {...f.register('email')} /></Field>
        <Field label="Password" id="password" error={f.formState.errors.password?.message}><Input id="password" type="password" autoComplete="current-password" {...f.register('password')} /></Field>
        {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        <Button className="w-full" disabled={f.formState.isSubmitting}>{f.formState.isSubmitting ? 'Signing in…' : 'Sign in'}</Button>
        <div className="flex justify-between text-sm"><Link to="/forgot-password" className="text-brand-700 hover:underline">Forgot password?</Link><Link to="/register" className="text-brand-700 hover:underline">Create account</Link></div>
      </form>
      {!api.isBackendConfigured && <Card className="mt-8 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Demo accounts (mock data)</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="soft" onClick={() => demo('ananya@git.edu.in', 'student123')}>Student</Button>
          <Button type="button" size="sm" variant="soft" onClick={() => demo('admin@git.edu.in', 'college123')}>College admin</Button>
          <Button type="button" size="sm" variant="soft" onClick={() => demo('super@civiccare.org', 'super123')}>Super admin</Button>
        </div>
      </Card>}
    </Shell>
  )
}

const regSchema = z.object({
  name: z.string().min(2, 'Enter your full name'), collegeId: z.string().min(1, 'Select your college'),
  email: z.string().email('Enter a valid email'), usn: z.string().regex(api.USN_RE, 'Format like 1GI22CS014'),
  branch: z.string().min(1, 'Select a branch'), semester: z.coerce.number().min(1).max(8),
  password: z.string().min(10, 'At least 10 characters'), confirm: z.string(),
}).refine(v => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' })
export function Register() {
  const cols = usePublicColleges(); const [done, setDone] = useState(false); const [err, setErr] = useState('')
  const f = useForm({ resolver: zodResolver(regSchema), defaultValues: { semester: 3 } as never })
  const e = f.formState.errors
  if (done) return (
    <Shell title="Registration received" sub="">
      <div className="rounded-2xl bg-brand-50 p-6 text-center"><CheckCircle2 className="mx-auto h-10 w-10 text-brand-600" />
        <p className="mt-3 font-medium">Your college administrator must approve your account.</p><p className="mt-1 text-sm text-muted">You'll be able to sign in once approved.</p>
        <Button className="mt-5" asChild><Link to="/login">Back to sign in</Link></Button></div>
    </Shell>)
  return (
    <Shell title="Create your student account" sub="Use your institutional email and USN.">
      <form className="space-y-4" noValidate onSubmit={f.handleSubmit(async v => {
        setErr(''); try { await api.registerStudent(v as never); setDone(true) } catch (x) { setErr((x as Error).message) }
      })}>
        <Field label="Full name" id="name" error={e.name?.message}><Input id="name" {...f.register('name')} /></Field>
        <Field label="College" id="college" error={e.collegeId?.message}>
          <Select id="college" {...f.register('collegeId')} defaultValue=""><option value="" disabled>Select college</option>{cols.data?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Field label="Institutional email" id="email" error={e.email?.message}><Input id="email" type="email" {...f.register('email')} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="USN" id="usn" error={e.usn?.message}><Input id="usn" className="uppercase" placeholder="1GI22CS014" {...f.register('usn')} /></Field>
          <Field label="Semester" id="sem" error={e.semester?.message}><Select id="sem" {...f.register('semester')}>{[1, 2, 3, 4, 5, 6, 7, 8].map(n => <option key={n} value={n}>{n}</option>)}</Select></Field>
        </div>
        <Field label="Branch" id="branch" error={e.branch?.message}>
          <Select id="branch" {...f.register('branch')} defaultValue=""><option value="" disabled>Select branch</option>{['CSE', 'ISE', 'ECE', 'EEE', 'Mechanical', 'Civil', 'Biotech'].map(b => <option key={b}>{b}</option>)}</Select></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Password" id="pw" error={e.password?.message}><Input id="pw" type="password" autoComplete="new-password" {...f.register('password')} /></Field>
          <Field label="Confirm" id="cf" error={e.confirm?.message}><Input id="cf" type="password" autoComplete="new-password" {...f.register('confirm')} /></Field>
        </div>
        {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        <Button className="w-full" disabled={f.formState.isSubmitting}>{f.formState.isSubmitting ? 'Submitting…' : 'Register'}</Button>
        <p className="text-center text-sm text-muted">Already registered? <Link to="/login" className="text-brand-700 hover:underline">Sign in</Link></p>
      </form>
    </Shell>
  )
}

const collegeSchema = z.object({
  name: z.string().min(3, 'Enter the college name'), city: z.string().min(2, 'Enter the city'),
  domain: z.string().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i, 'e.g. mycollege.edu.in'), contactEmail: z.string().email('Enter a valid email'),
})
export function RegisterCollege() {
  const [done, setDone] = useState(false); const [err, setErr] = useState('')
  const f = useForm<z.infer<typeof collegeSchema>>({ resolver: zodResolver(collegeSchema) }); const e = f.formState.errors
  if (done) return (
    <Shell title="Application submitted" sub="">
      <div className="rounded-2xl bg-brand-50 p-6 text-center"><CheckCircle2 className="mx-auto h-10 w-10 text-brand-600" />
        <p className="mt-3 font-medium">A platform administrator will review your college.</p><Button className="mt-5" asChild><Link to="/">Back to home</Link></Button></div>
    </Shell>)
  return (
    <Shell title="Register your college" sub="Applications are reviewed by the CivicCare platform team.">
      <form className="space-y-4" noValidate onSubmit={f.handleSubmit(async v => { setErr(''); try { await api.registerCollege(v); setDone(true) } catch (x) { setErr((x as Error).message) } })}>
        <Field label="College name" id="n" error={e.name?.message}><Input id="n" {...f.register('name')} /></Field>
        <Field label="City" id="c" error={e.city?.message}><Input id="c" {...f.register('city')} /></Field>
        <Field label="Institutional email domain" id="d" error={e.domain?.message}><Input id="d" placeholder="mycollege.edu.in" {...f.register('domain')} /></Field>
        <Field label="Administrator contact email" id="m" error={e.contactEmail?.message}><Input id="m" type="email" {...f.register('contactEmail')} /></Field>
        {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        <Button className="w-full" disabled={f.formState.isSubmitting}>{f.formState.isSubmitting ? 'Submitting…' : 'Submit application'}</Button>
      </form>
    </Shell>
  )
}

export function ForgotPassword() {
  const [sent, setSent] = useState(false)
  const f = useForm<{ email: string }>({ resolver: zodResolver(z.object({ email: z.string().email('Enter a valid email') })) })
  return (
    <Shell title="Reset your password" sub="We'll email you a reset link.">
      {sent ? <p className="rounded-xl bg-brand-50 p-4 text-sm">If an account exists for that email, a reset link is on its way.</p> : (
        <form className="space-y-4" noValidate onSubmit={f.handleSubmit(async v => { await api.requestPasswordReset(v.email); setSent(true) })}>
          <Field label="Email" id="e" error={f.formState.errors.email?.message}><Input id="e" type="email" {...f.register('email')} /></Field>
          <Button className="w-full" disabled={f.formState.isSubmitting}>Send reset link</Button>
        </form>)}
      <p className="mt-6 text-center text-sm"><Link to="/login" className="text-brand-700 hover:underline">Back to sign in</Link></p>
    </Shell>
  )
}

export function VerifyCertificate() {
  const [code, setCode] = useState(new URLSearchParams(location.search).get('code') ?? ''); const [res, setRes] = useState<Awaited<ReturnType<typeof api.verifyCertificate>> | 'none' | null>(null)
  const check = async () => { const r = await api.verifyCertificate(code); setRes(r ?? 'none'); if (!r) toast.error('Certificate not found') }
  return (
    <Shell title="Verify a certificate" sub="Enter the certificate ID printed on the document or scan its QR code.">
      <div className="flex gap-2"><Input value={code} onChange={e => setCode(e.target.value)} placeholder="CC-2026-GIT-00412" aria-label="Certificate ID" />
        <Button onClick={check}><Search className="h-4 w-4" />Verify</Button></div>
      {res === 'none' && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">No certificate matches that ID.</p>}
      {res && res !== 'none' && (
        <Card className="mt-4 p-5"><div className="flex items-center gap-2 font-semibold text-brand-700"><ShieldCheck className="h-5 w-5" />Valid certificate</div>
          <dl className="mt-3 space-y-1 text-sm"><div><dt className="inline text-muted">Awarded to: </dt><dd className="inline font-medium">{res.studentName}</dd></div>
            <div><dt className="inline text-muted">College: </dt><dd className="inline">{res.college}</dd></div><div><dt className="inline text-muted">For: </dt><dd className="inline">{res.title}</dd></div>
            <div><dt className="inline text-muted">Issued: </dt><dd className="inline">{fmtDate(res.issuedAt)}</dd></div></dl></Card>)}
      <p className="mt-6 text-center text-sm"><Link to="/" className="text-brand-700 hover:underline">Back to home</Link></p>
    </Shell>
  )
}
