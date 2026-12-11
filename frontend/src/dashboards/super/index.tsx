import { Navigate, Route, Routes } from 'react-router-dom'
import { PlatformOverview, Approvals, CollegesPage, StudentsOverview, PlatformActivities } from './pages1'
import { Challenges, Rankings, PlatformAnalytics, Disputes, PlatformSettings } from './pages2'
import { Notifications } from '../student/pages2'

export default function SuperRoutes() {
  return (
    <Routes>
      <Route index element={<PlatformOverview />} />
      <Route path="approvals" element={<Approvals />} />
      <Route path="colleges" element={<CollegesPage />} />
      <Route path="students" element={<StudentsOverview />} />
      <Route path="activities" element={<PlatformActivities />} />
      <Route path="challenges" element={<Challenges />} />
      <Route path="rankings" element={<Rankings />} />
      <Route path="analytics" element={<PlatformAnalytics />} />
      <Route path="disputes" element={<Disputes />} />
      <Route path="settings" element={<PlatformSettings />} />
      <Route path="notifications" element={<Notifications />} />
      <Route path="*" element={<Navigate to="/super" replace />} />
    </Routes>
  )
}
