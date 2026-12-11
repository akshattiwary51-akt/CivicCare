import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import * as api from '@/services/api'

/** Query hook factory: key doubles as the cache bucket invalidated by mutations. */
const q = <T,>(key: string, fn: () => Promise<T>) => () => useQuery({ queryKey: [key], queryFn: fn })
export const useReports = q('reports', api.listReports)
export const useActivities = q('activities', api.listActivities)
export const useEvidence = q('evidence', api.listEvidence)
export const useStudents = q('students', api.listStudents)
export const useVolunteers = q('volunteers', api.listVolunteers)
export const useRewards = q('rewards', api.myRewards)
export const useMyCerts = q('myCerts', api.myCertificates)
export const useAllCerts = q('allCerts', api.allCertificates)
export const usePolicy = q('policy', api.getPolicy)
export const useCollegeBoard = q('collegeBoard', api.collegeLeaderboard)
export const useInterBoard = q('interBoard', api.interCollegeRanking)
export const useChallenges = q('challenges', api.challengeList)
export const useAcademic = q('academic', api.listAcademic)
export const useNotifications = q('notifications', api.listNotifications)
export const useColleges = q('colleges', api.listColleges)
export const useDisputes = q('disputes', api.listDisputes)
export const usePlatformSettings = q('platformSettings', api.platformSettings)
export const useCollegeSettings = q('collegeSettings', api.collegeSettings)
export const useAnalytics = q('analytics', api.analytics)
export const usePlatformStats = q('platformStats', api.platformStats)
export const useMapData = q('mapData', api.mapData)
export const useAllActivities = q('allActivities', api.allActivities)
export const useMyProfile = q('myProfile', api.myProfile)
export const usePublicColleges = q('publicColleges', api.publicColleges)

/** Mutation helper: toasts success/failure and refreshes all cached data (cheap with mock data). */
export function useAct<A extends unknown[], R>(fn: (...a: A) => Promise<R>, success?: string | ((r: R) => string)) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (a: A) => fn(...a),
    onSuccess: r => { qc.invalidateQueries(); if (success) toast.success(typeof success === 'function' ? success(r) : success) },
    onError: (e: Error) => toast.error(e.message),
  })
}
