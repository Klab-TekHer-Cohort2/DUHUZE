import type { ContactMessage } from '../types'
import { apiClient, apiErrorMessage, isBackendConfigured, mockRequest } from './apiClient'

export interface ContactResult {
  sent: boolean
  message: string
}

export const contactService = {
  async submit(values: ContactMessage): Promise<ContactResult> {
    if (isBackendConfigured) {
      try {
        const response = await apiClient.post<ContactResult>('/contact', values)
        return response.data
      } catch (error) {
        throw new Error(apiErrorMessage(error, 'Unable to send your message. Try again later.'))
      }
    }

    return mockRequest({
      sent: false,
      message: 'Your message passed validation, but it was not sent. Connect the contact API to receive submissions.',
    })
  },
}
