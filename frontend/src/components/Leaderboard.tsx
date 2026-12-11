import { Crown, Medal } from 'lucide-react'
import { Badge, Card, CardHeader, Table, Td, Th } from '@/components/ui/primitives'
import { Async } from '@/components/Async'
import { useAuth } from '@/contexts/AuthContext'
import { useCollegeBoard, useInterBoard } from '@/hooks/queries'
import { cn } from '@/lib/utils'

const medal = (r: number) => r <= 3 ? <Medal className={cn('h-4 w-4', r === 1 ? 'text-amber-500' : r === 2 ? 'text-slate-400' : 'text-orange-600')} aria-label={`Rank ${r}`} /> : null

export function StudentBoard() {
  const { user } = useAuth(); const query = useCollegeBoard()
  return (
    <Card>
      <CardHeader title="Your college leaderboard" sub="Ranked by verified CivicCare points" />
      <Async query={query} empty={{ title: 'No ranked students yet' }}>{rows => (
        <Table head={<><Th>Rank</Th><Th>Student</Th><Th>Branch</Th><Th className="text-right">Activities</Th><Th className="text-right">Points</Th></>}>
          {rows.map(r => (
            <tr key={r.id} className={cn(r.id === user?.id && 'bg-brand-50')}>
              <Td><span className="inline-flex items-center gap-1.5 font-semibold tabular-nums">{medal(r.rank)}{r.rank}</span></Td>
              <Td className="font-medium">{r.name}{r.id === user?.id && <span className="ml-2 text-xs text-brand-700">(you)</span>}</Td>
              <Td>{r.branch}</Td><Td className="text-right tabular-nums">{r.activities}</Td><Td className="text-right font-semibold tabular-nums">{r.points}</Td>
            </tr>
          ))}
        </Table>
      )}</Async>
    </Card>
  )
}

export function InterBoard() {
  const query = useInterBoard()
  return (
    <Card>
      <CardHeader title="Inter-college ranking" sub="Scored by points per 100 students so larger colleges aren't automatically ahead" />
      <Async query={query} empty={{ title: 'No colleges ranked yet' }}>{rows => (
        <>
          <Table head={<><Th>Rank</Th><Th>College</Th><Th className="text-right">Students</Th><Th className="text-right">Total points</Th><Th className="text-right">Score / 100 students</Th></>}>
            {rows.map(r => (
              <tr key={r.id}>
                <Td><span className="inline-flex items-center gap-1.5 font-semibold">{r.rank === 1 ? <Crown className="h-4 w-4 text-amber-500" /> : null}{r.rank}</span></Td>
                <Td><div className="font-medium">{r.name}</div><div className="text-xs text-muted">{r.city}</div></Td>
                <Td className="text-right tabular-nums">{r.students.toLocaleString()}</Td><Td className="text-right tabular-nums">{r.points.toLocaleString()}</Td>
                <Td className="text-right"><Badge tone="green">{r.perCapita}</Badge></Td>
              </tr>
            ))}
          </Table>
          <p className="border-t border-line px-5 py-3 text-xs text-muted">Methodology: score = total verified points ÷ enrolled students × 100. Points are only credited after an administrator verifies participation.</p>
        </>
      )}</Async>
    </Card>
  )
}
