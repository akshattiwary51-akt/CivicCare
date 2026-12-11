import { Navigate, Route, Routes } from 'react-router-dom'
import { Overview, ReportIssue, Explore, MyActivities, CreateActivity, Teams } from './pages1'
import { Rewards, Certificates, Academic, MapPage, LeaderboardPage, Notifications, Profile } from './pages2'

export default function StudentRoutes() {
  return (
    <Routes>
      <Route index element={<Overview />} />
      <Route path="report" element={<ReportIssue />} />
      <Route path="explore" element={<Explore />} />
      <Route path="my-activities" element={<MyActivities />} />
      <Route path="create-activity" element={<CreateActivity />} />
      <Route path="teams" element={<Teams />} />
      <Route path="rewards" element={<Rewards />} />
      <Route path="certificates" element={<Certificates />} />
      <Route path="academic" element={<Academic />} />
      <Route path="map" element={<MapPage />} />
      <Route path="leaderboard" element={<LeaderboardPage />} />
      <Route path="notifications" element={<Notifications />} />
      <Route path="profile" element={<Profile />} />
      <Route path="*" element={<Navigate to="/student" replace />} />
    </Routes>
  )
}
