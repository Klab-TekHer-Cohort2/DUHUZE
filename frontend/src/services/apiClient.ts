import axios from 'axios'

const configuredUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim() ?? ''

export const apiBaseUrl = configuredUrl.replace(/\/$/, '')
export const isBackendConfigured = apiBaseUrl.length > 0

export const apiClient = axios.create({
  baseURL: apiBaseUrl || undefined,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

export function mockRequest<T>(value: T, delay = 320): Promise<T> {
  return new Promise((resolve) => window.setTimeout(() => resolve(value), delay))
}

export function apiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.message ?? error.message ?? fallback
  }
  return fallback
}
