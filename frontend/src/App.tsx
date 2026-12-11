import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { AuthProvider, homePath, useAuth } from '@/contexts/AuthContext'
import { DashboardLayout } from '@/layouts/DashboardLayout'
import { Loading } from '@/components/ui/primitives'
import Landing from '@/pages/Landing'
import { ForgotPassword, Login, Register, RegisterCollege, VerifyCertificate } from '@/pages/Auth'
import type { Role } from '@/types'

const StudentRoutes = lazy(() => import('@/dashboards/student'))
const AdminRoutes = lazy(() => import('@/dashboards/admin'))
const SuperRoutes = lazy(() => import('@/dashboards/super'))

const qc = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false, staleTime: 15_000 } } })

function Guard({ role, children }: { role: Role; children: ReactNode }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== role) return <Navigate to={homePath(user.role)} replace />
  return <DashboardLayout>{children}</DashboardLayout>
}

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/register-college" element={<RegisterCollege />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/verify" element={<VerifyCertificate />} />
              <Route path="/student/*" element={<Guard role="student"><StudentRoutes /></Guard>} />
              <Route path="/admin/*" element={<Guard role="college_admin"><AdminRoutes /></Guard>} />
              <Route path="/super/*" element={<Guard role="super_admin"><SuperRoutes /></Guard>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
      <Toaster position="top-right" richColors />
    </QueryClientProvider>
  )
}
