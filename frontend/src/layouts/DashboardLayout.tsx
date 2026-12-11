import { useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  BarChart3, Bell, Building2, CalendarDays, CheckCircle2, ClipboardCheck, Flag, GraduationCap, LayoutDashboard,
  LogOut, Map, Medal, Menu, PlusCircle, Settings, ShieldAlert, Sprout, Swords, Trophy, User as UserIcon, Users, UsersRound, X, Gift, ScrollText, Globe2,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useNotifications, usePublicColleges } from '@/hooks/queries'
import { cn, initials } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import type { Role } from '@/types'

type Item = { to: string; label: string; icon: ReactNode; end?: boolean }
const i = 'h-4 w-4'
const NAV: Record<Role, Item[]> = {
  student: [
    { to: '/student', label: 'Overview', icon: <LayoutDashboard className={i} />, end: true },
    { to: '/student/report', label: 'Report an issue', icon: <Flag className={i} /> },
    { to: '/student/explore', label: 'Explore activities', icon: <Globe2 className={i} /> },
    { to: '/student/my-activities', label: 'My activities', icon: <CalendarDays className={i} /> },
    { to: '/student/create-activity', label: 'Create an activity', icon: <PlusCircle className={i} /> },
    { to: '/student/teams', label: 'Volunteer teams', icon: <UsersRound className={i} /> },
    { to: '/student/rewards', label: 'My rewards', icon: <Gift className={i} /> },
    { to: '/student/certificates', label: 'Certificates', icon: <ScrollText className={i} /> },
    { to: '/student/academic', label: 'Academic recognition', icon: <GraduationCap className={i} /> },
    { to: '/student/map', label: 'Environmental map', icon: <Map className={i} /> },
    { to: '/student/leaderboard', label: 'Leaderboard', icon: <Trophy className={i} /> },
    { to: '/student/notifications', label: 'Notifications', icon: <Bell className={i} /> },
    { to: '/student/profile', label: 'Profile', icon: <UserIcon className={i} /> },
  ],
  college_admin: [
    { to: '/admin', label: 'Overview', icon: <LayoutDashboard className={i} />, end: true },
    { to: '/admin/students', label: 'Student management', icon: <Users className={i} /> },
    { to: '/admin/reports', label: 'Environmental reports', icon: <Flag className={i} /> },
    { to: '/admin/activities', label: 'Activity management', icon: <CalendarDays className={i} /> },
    { to: '/admin/volunteers', label: 'Volunteer management', icon: <UsersRound className={i} /> },
    { to: '/admin/teams', label: 'Team management', icon: <Medal className={i} /> },
    { to: '/admin/evidence', label: 'Evidence verification', icon: <ClipboardCheck className={i} /> },
    { to: '/admin/rewards', label: 'Reward configuration', icon: <Gift className={i} /> },
    { to: '/admin/certificates', label: 'Certificate management', icon: <ScrollText className={i} /> },
    { to: '/admin/academic', label: 'Academic recognition', icon: <GraduationCap className={i} /> },
    { to: '/admin/map', label: 'Environmental map', icon: <Map className={i} /> },
    { to: '/admin/analytics', label: 'Analytics & reports', icon: <BarChart3 className={i} /> },
    { to: '/admin/settings', label: 'College settings', icon: <Settings className={i} /> },
  ],
  super_admin: [
    { to: '/super', label: 'Platform statistics', icon: <LayoutDashboard className={i} />, end: true },
    { to: '/super/approvals', label: 'College approvals', icon: <CheckCircle2 className={i} /> },
    { to: '/super/colleges', label: 'Registered colleges', icon: <Building2 className={i} /> },
    { to: '/super/students', label: 'Student overview', icon: <Users className={i} /> },
    { to: '/super/activities', label: 'Platform activities', icon: <CalendarDays className={i} /> },
    { to: '/super/challenges', label: 'Challenges', icon: <Swords className={i} /> },
    { to: '/super/rankings', label: 'Inter-college rankings', icon: <Trophy className={i} /> },
    { to: '/super/analytics', label: 'Platform analytics', icon: <BarChart3 className={i} /> },
    { to: '/super/disputes', label: 'Reports & disputes', icon: <ShieldAlert className={i} /> },
    { to: '/super/settings', label: 'Platform settings', icon: <Settings className={i} /> },
  ],
}
const TITLE: Record<Role, string> = { student: 'Student', college_admin: 'College Admin', super_admin: 'Super Admin' }

export function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth(); const nav = useNavigate(); const [open, setOpen] = useState(false)
  const notes = useNotifications()
  const colleges = usePublicColleges()
  if (!user) return null
  const unread = notes.data?.filter(n => !n.read).length ?? 0
  const items = NAV[user.role]
  const base = items[0].to
  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2 px-5">
        <span className="rounded-lg bg-brand-600 p-1.5 text-white"><Sprout className="h-5 w-5" /></span>
        <div className="leading-tight"><div className="font-display text-base font-bold">CivicCare</div><div className="text-[11px] text-muted">{TITLE[user.role]} console</div></div>
      </div>
      <nav aria-label="Primary" className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
        {items.map(it => (
          <NavLink key={it.to} to={it.to} end={it.end} onClick={() => setOpen(false)}
            className={({ isActive }) => cn('flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors', isActive ? 'bg-brand-50 text-brand-700' : 'text-muted hover:bg-surface hover:text-ink')}>
            {it.icon}<span className="flex-1">{it.label}</span>
            {it.label === 'Notifications' && unread > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-[10px] font-semibold text-white">{unread}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-line p-3">
        <div className="flex items-center gap-3 rounded-lg p-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700">{initials(user.name)}</div>
          <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{user.name}</div><div className="truncate text-xs text-muted">{user.email}</div></div>
          <Button variant="ghost" size="icon" aria-label="Sign out" onClick={() => { signOut(); nav('/') }}><LogOut className="h-4 w-4" /></Button>
        </div>
      </div>
    </div>
  )
  return (
    <div className="min-h-screen bg-surface">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-white lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-white shadow-xl">
            <Button variant="ghost" size="icon" className="absolute right-2 top-3" aria-label="Close menu" onClick={() => setOpen(false)}><X className="h-4 w-4" /></Button>
            {sidebar}
          </aside>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-line bg-white/90 px-4 backdrop-blur lg:px-8">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu className="h-5 w-5" /></Button>
          <div className="hidden text-sm text-muted lg:block">{user.role === 'super_admin' ? 'All colleges' : colleges.data?.find(c => c.id === user.collegeId)?.name ?? ''}</div>
          <NavLink to={`${base}/notifications`} className="relative rounded-lg p-2 text-muted hover:bg-surface" aria-label={`Notifications, ${unread} unread`}>
            <Bell className="h-5 w-5" />{unread > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-red-500" />}
          </NavLink>
        </header>
        <main className="mx-auto max-w-7xl p-4 lg:p-8">{children}</main>
      </div>
    </div>
  )
}
