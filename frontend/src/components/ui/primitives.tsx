import type { HTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { forwardRef } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import * as Tabs from '@radix-ui/react-tabs'
import { AlertTriangle, Inbox, Loader2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './button'

export const Card = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('rounded-2xl border border-line bg-white shadow-[0_1px_2px_rgba(16,35,26,.04)]', className)} {...p} />
)
export const CardHeader = ({ title, action, sub }: { title: string; action?: ReactNode; sub?: string }) => (
  <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
    <div><h3 className="text-base font-semibold">{title}</h3>{sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}</div>{action}
  </div>
)

const tones: Record<string, string> = {
  green: 'bg-brand-50 text-brand-700 ring-brand-200', amber: 'bg-amber-50 text-amber-700 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200', blue: 'bg-sky-50 text-sky-700 ring-sky-200',
  gray: 'bg-slate-100 text-slate-600 ring-slate-200', purple: 'bg-violet-50 text-violet-700 ring-violet-200',
}
export const Badge = ({ tone = 'gray', children }: { tone?: keyof typeof tones; children: ReactNode }) => (
  <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset capitalize', tones[tone])}>{children}</span>
)
const statusTone: Record<string, keyof typeof tones> = {
  submitted: 'gray', under_review: 'amber', accepted: 'blue', in_progress: 'blue', resolved: 'green', rejected: 'red',
  proposed: 'amber', approved: 'green', ongoing: 'blue', awaiting_verification: 'purple', completed: 'green', rework: 'amber',
  pending: 'amber', more_evidence: 'amber', active: 'green', suspended: 'red', open: 'amber', upcoming: 'blue', ended: 'gray',
  eligible: 'blue', not_eligible: 'gray',
}
export const StatusBadge = ({ status }: { status: string }) => (
  <Badge tone={statusTone[status] ?? 'gray'}>{status.replace(/_/g, ' ')}</Badge>
)

export const Label = ({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) => (
  <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium">{children}</label>
)
const field = 'w-full rounded-lg border border-line bg-white px-3 text-sm placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200'
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, r) => (
  <input ref={r} className={cn(field, 'h-10', className)} {...p} />
))
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, r) => (
  <textarea ref={r} className={cn(field, 'min-h-24 py-2', className)} {...p} />
))
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, r) => (
  <select ref={r} className={cn(field, 'h-10 pr-8', className)} {...p} />
))
export const FieldError = ({ msg }: { msg?: string }) => msg ? <p role="alert" className="mt-1 text-xs text-red-600">{msg}</p> : null
export const Field = ({ label, error, children, id }: { label: string; error?: string; children: ReactNode; id?: string }) => (
  <div><Label htmlFor={id}>{label}</Label>{children}<FieldError msg={error} /></div>
)

export const Progress = ({ value, className }: { value: number; className?: string }) => (
  <div className={cn('h-2 w-full overflow-hidden rounded-full bg-brand-100', className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
    <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
  </div>
)

export function Modal({ open, onOpenChange, title, description, children, wide }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; children: ReactNode; wide?: boolean
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm" />
        <Dialog.Content className={cn('fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[92vw] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl', wide ? 'max-w-3xl' : 'max-w-lg')}>
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
              <Dialog.Description className={description ? 'mt-1 text-sm text-muted' : 'sr-only'}>{description ?? title}</Dialog.Description>
            </div>
            <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close"><X className="h-4 w-4" /></Button></Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export const TabsRoot = Tabs.Root
export const TabsList = ({ className, ...p }: Tabs.TabsListProps) => (
  <Tabs.List className={cn('inline-flex gap-1 rounded-xl bg-surface p-1', className)} {...p} />
)
export const TabsTrigger = ({ className, ...p }: Tabs.TabsTriggerProps) => (
  <Tabs.Trigger className={cn('cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium text-muted data-[state=active]:bg-white data-[state=active]:text-brand-700 data-[state=active]:shadow-sm', className)} {...p} />
)
export const TabsContent = Tabs.Content

export const Loading = ({ label = 'Loading…' }: { label?: string }) => (
  <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted" role="status"><Loader2 className="h-4 w-4 animate-spin" />{label}</div>
)
export const EmptyState = ({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) => (
  <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
    <div className="rounded-full bg-brand-50 p-3 text-brand-600"><Inbox className="h-6 w-6" /></div>
    <p className="font-medium">{title}</p>{hint && <p className="max-w-sm text-sm text-muted">{hint}</p>}{action}
  </div>
)
export const ErrorState = ({ message = 'Something went wrong.', retry }: { message?: string; retry?: () => void }) => (
  <div className="flex flex-col items-center gap-2 py-14 text-center" role="alert">
    <div className="rounded-full bg-red-50 p-3 text-red-600"><AlertTriangle className="h-6 w-6" /></div>
    <p className="font-medium">{message}</p>{retry && <Button variant="outline" size="sm" onClick={retry}>Try again</Button>}
  </div>
)
export const PageHeader = ({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-2xl font-bold">{title}</h1>{sub && <p className="mt-1 text-sm text-muted">{sub}</p>}</div>{action}
  </div>
)
export const StatCard = ({ label, value, icon, hint }: { label: string; value: ReactNode; icon: ReactNode; hint?: string }) => (
  <Card className="p-5">
    <div className="flex items-center justify-between"><span className="text-sm text-muted">{label}</span><span className="rounded-lg bg-brand-50 p-2 text-brand-600">{icon}</span></div>
    <div className="mt-3 text-2xl font-bold tabular-nums">{value}</div>{hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
  </Card>
)
export const Th = ({ children, className }: { children?: ReactNode; className?: string }) => (
  <th className={cn('px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted', className)}>{children}</th>
)
export const Td = ({ children, className }: { children?: ReactNode; className?: string }) => (
  <td className={cn('px-4 py-3 text-sm align-middle', className)}>{children}</td>
)
export const Table = ({ head, children }: { head: ReactNode; children: ReactNode }) => (
  <div className="overflow-x-auto"><table className="w-full min-w-[640px]">
    <thead className="border-b border-line bg-surface/70"><tr>{head}</tr></thead>
    <tbody className="divide-y divide-line">{children}</tbody>
  </table></div>
)
