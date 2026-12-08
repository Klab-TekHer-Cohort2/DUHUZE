import { demoAnalytics } from '../data/analytics'
import type { DashboardAnalytics, DashboardStats } from '../types'
import { apiClient, apiErrorMessage, isBackendConfigured, mockRequest } from './apiClient'

export const analyticsService = {
  async getOverview(): Promise<DashboardStats> {
    if (isBackendConfigured) {
      try {
        const response = await apiClient.get<DashboardStats>('/analytics/overview')
        return response.data
      } catch (error) {
        throw new Error(apiErrorMessage(error, 'Unable to load dashboard statistics.'))
      }
    }

    return mockRequest(demoAnalytics.overview)
  },

  async getDashboard(): Promise<DashboardAnalytics> {
    if (isBackendConfigured) {
      try {
        const response = await apiClient.get<DashboardAnalytics>('/analytics/dashboard')
        return response.data
      } catch (error) {
        throw new Error(apiErrorMessage(error, 'Unable to load analytics.'))
      }
    }

    return mockRequest(demoAnalytics)
  },
}
