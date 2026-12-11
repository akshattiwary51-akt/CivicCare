import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminOverview, StudentsPage, ReportsPage, ActivitiesPage, VolunteersPage, TeamsPage } from './pages1'
import { EvidencePage, RewardConfig, CertificatesPage, AcademicPage, AdminMap, AnalyticsPage, SettingsPage } from './pages2'
import { Notifications } from '../student/pages2'

export default function AdminRoutes() {
  return (
    <Routes>
      <Route index element={<AdminOverview />} />
      <Route path="students" element={<StudentsPage />} />
      <Route path="reports" element={<ReportsPage />} />
      <Route path="activities" element={<ActivitiesPage />} />
      <Route path="volunteers" element={<VolunteersPage />} />
      <Route path="teams" element={<TeamsPage />} />
      <Route path="evidence" element={<EvidencePage />} />
      <Route path="rewards" element={<RewardConfig />} />
      <Route path="certificates" element={<CertificatesPage />} />
      <Route path="academic" element={<AcademicPage />} />
      <Route path="map" element={<AdminMap />} />
      <Route path="analytics" element={<AnalyticsPage />} />
      <Route path="settings" element={<SettingsPage />} />
      <Route path="notifications" element={<Notifications />} />
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  )
}
