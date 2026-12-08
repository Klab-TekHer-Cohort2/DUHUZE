import { apiClient, apiErrorMessage, isBackendConfigured, mockRequest } from './apiClient'

export interface DemoUser {
  id: string
  name: string
  role: 'admin'
}

export const authService = {
  async login(email: string, password: string): Promise<{ token: string; user: DemoUser }> {
    if (isBackendConfigured) {
      try {
        const response = await apiClient.post<{ token: string; user: DemoUser }>('/auth/login', {
          email,
          password,
        })
        return response.data
      } catch (error) {
        throw new Error(apiErrorMessage(error, 'Sign in failed. Check your details and try again.'))
      }
    }

    return mockRequest({
      token: 'demo-token',
      user: { id: 'demo-admin', name: 'Demo administrator', role: 'admin' as const },
    })
  },

  async me(): Promise<DemoUser | null> {
    if (isBackendConfigured) {
      try {
        const response = await apiClient.get<DemoUser>('/auth/me')
        return response.data
      } catch {
        return null
      }
    }

    return mockRequest<DemoUser | null>(null)
  },
}
