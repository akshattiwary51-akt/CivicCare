import type { ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { EmptyState, ErrorState, Loading } from '@/components/ui/primitives'

/** Renders loading / error / empty states around a query result. */
export function Async<T>({ query, children, empty, isEmpty }: {
  query: UseQueryResult<T>; children: (d: T) => ReactNode; empty?: { title: string; hint?: string }; isEmpty?: (d: T) => boolean
}) {
  if (query.isLoading) return <Loading />
  if (query.isError) return <ErrorState message={(query.error as Error).message} retry={() => query.refetch()} />
  const d = query.data as T
  if (empty && (isEmpty ? isEmpty(d) : Array.isArray(d) && d.length === 0)) return <EmptyState {...empty} />
  return <>{children(d)}</>
}
