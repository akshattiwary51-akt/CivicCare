import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import * as api from '@/services/api'
import type { User } from '@/types'

interface Ctx { user: User | null; signIn: (e: string, p: string) => Promise<User>; signOut: () => void }
const AuthCtx = createContext<Ctx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const [user, setUser] = useState<User | null>(() => api.getSession())
  const signIn = useCallback(async (e: string, p: string) => { const u = await api.login(e, p); qc.clear(); setUser(u); return u }, [qc])
  const signOut = useCallback(() => { api.logout(); qc.clear(); setUser(null) }, [qc])
  const value = useMemo(() => ({ user, signIn, signOut }), [user, signIn, signOut])
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}
export const useAuth = () => {
  const c = useContext(AuthCtx); if (!c) throw new Error('useAuth outside AuthProvider'); return c
}
export const homePath = (r: User['role']) => r === 'student' ? '/student' : r === 'college_admin' ? '/admin' : '/super'
