import type { ContactMessage, ProviderInput } from '../types'

export interface FieldErrors {
  [field: string]: string
}

export function validateContact(values: ContactMessage): FieldErrors {
  const errors: FieldErrors = {}

  if (values.name.trim().length < 2) {
    errors.name = 'Enter your name (at least 2 characters).'
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errors.email = 'Enter a valid email address.'
  }

  if (values.message.trim().length < 10) {
    errors.message = 'Write at least 10 characters so we can understand your message.'
  }

  return errors
}

export function validateProvider(values: ProviderInput): FieldErrors {
  const errors: FieldErrors = {}

  if (values.name.trim().length < 3) errors.name = 'Enter a provider name.'
  if (values.description.trim().length < 20) {
    errors.description = 'Write a description of at least 20 characters.'
  }
  if (!values.categoryId) errors.categoryId = 'Choose a service category.'
  if (!values.district) errors.district = 'Choose a district.'
  if (values.address.trim().length < 3) errors.address = 'Enter an address.'
  if (values.phone.trim().length < 7) errors.phone = 'Enter a contact number.'
  if (values.services.length === 0) errors.services = 'Add at least one service.'
  if (!values.providerType) errors.providerType = 'Choose a provider type.'

  return errors
}

export function validatePhoneNumber(value: string): string | null {
  if (!value.trim()) return 'Enter the DUHUZE phone number.'
  if (!/^\+?[0-9][0-9\s-]{8,}$/.test(value.trim())) {
    return 'Use an international format, for example +250 7XX XXX XXX.'
  }
  return null
}
