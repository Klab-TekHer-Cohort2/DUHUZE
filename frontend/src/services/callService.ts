import { sampleCalls } from '../data/calls'
import type { CallRecord, CallStatus } from '../types'
import { apiClient, apiErrorMessage, isBackendConfigured, mockRequest } from './apiClient'

export interface CallFilters {
  dateRange?: 'today' | '7days' | 'all'
  topic?: string
  status?: CallStatus | ''
}

function withinRange(value: string, range: CallFilters['dateRange']): boolean {
  if (!range || range === 'all') return true

  const date = new Date(value).getTime()
  const now = Date.now()
  const windowMs = range === 'today' ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000

  return date >= now - windowMs && date <= now
}

export const callService = {
  async list(filters: CallFilters = {}): Promise<CallRecord[]> {
    if (isBackendConfigured) {
      try {
        const response = await apiClient.get<CallRecord[]>('/calls', { params: filters })
        return response.data
      } catch (error) {
        throw new Error(apiErrorMessage(error, 'Unable to load call activity.'))
      }
    }

    const rows = sampleCalls.filter((call) => {
      const matchesDate = withinRange(call.dateTime, filters.dateRange)
      const matchesTopic = !filters.topic || call.topic === filters.topic
      const matchesStatus = !filters.status || call.status === filters.status
      return matchesDate && matchesTopic && matchesStatus
    })

    return mockRequest(rows)
  },

  async getById(id: string): Promise<CallRecord | undefined> {
    if (isBackendConfigured) {
      try {
        const response = await apiClient.get<CallRecord>(`/calls/${id}`)
        return response.data
      } catch (error) {
        throw new Error(apiErrorMessage(error, 'Unable to load this call.'))
      }
    }

    return mockRequest(sampleCalls.find((call) => call.id === id))
  },
}
