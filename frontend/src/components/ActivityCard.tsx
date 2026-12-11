import { CalendarDays, Clock, MapPin, Users } from 'lucide-react'
import { Badge, Card, Progress, StatusBadge } from '@/components/ui/primitives'
import { fmtDate } from '@/lib/utils'
import type { Activity } from '@/types'
import type { ReactNode } from 'react'

export function ActivityCard({ a, footer }: { a: Activity; footer?: ReactNode }) {
  const full = a.registered.length >= a.capacity
  return (
    <Card className="flex flex-col p-5">
      <div className="flex items-start justify-between gap-2"><Badge tone="green">{a.category}</Badge><StatusBadge status={a.status} /></div>
      <h3 className="mt-3 text-base font-semibold">{a.title}</h3>
      <p className="mt-1 line-clamp-2 text-sm text-muted">{a.description}</p>
      <ul className="mt-3 space-y-1.5 text-sm text-muted">
        <li className="flex items-center gap-2"><CalendarDays className="h-4 w-4" />{fmtDate(a.date)}</li>
        <li className="flex items-center gap-2"><Clock className="h-4 w-4" />{a.time} · {a.durationHours} h</li>
        <li className="flex items-center gap-2"><MapPin className="h-4 w-4" />{a.venue}</li>
        <li className="flex items-center gap-2"><Users className="h-4 w-4" />{a.registered.length}/{a.capacity} volunteers{full && a.waitlist.length > 0 && ` · ${a.waitlist.length} waitlisted`}</li>
      </ul>
      {a.status === 'ongoing' && <div className="mt-3"><Progress value={a.progress} /><p className="mt-1 text-xs text-muted">{a.progress}% complete</p></div>}
      <div className="mt-auto flex items-center justify-between gap-2 pt-4"><span className="text-sm font-semibold text-brand-700">{a.points} pts</span>{footer}</div>
    </Card>
  )
}
