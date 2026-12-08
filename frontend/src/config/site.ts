const DEFAULT_CALL_NUMBER = '+250000000000'
const PHONE_STORAGE_KEY = 'duhuze.callNumber'

export const siteConfig = {
  name: 'DUHUZE',
  tagline: 'Connecting Farmers to Knowledge and Opportunities',
  email: 'hello@duhuze.example',
  location: 'Kigali, Rwanda',
  callNumberDefault: DEFAULT_CALL_NUMBER,
}

export function getCallNumber(): string {
  try {
    const saved = window.localStorage.getItem(PHONE_STORAGE_KEY)
    if (saved) return saved
  } catch {
    return import.meta.env.VITE_DUHUZE_PHONE_NUMBER?.trim() || DEFAULT_CALL_NUMBER
  }

  return import.meta.env.VITE_DUHUZE_PHONE_NUMBER?.trim() || DEFAULT_CALL_NUMBER
}

export function isDemoCallNumber(): boolean {
  return (
    getCallNumber() === DEFAULT_CALL_NUMBER &&
    !import.meta.env.VITE_DUHUZE_PHONE_NUMBER?.trim()
  )
}

export function setCallNumber(value: string): void {
  window.localStorage.setItem(PHONE_STORAGE_KEY, value.trim())
}

export function clearCallNumber(): void {
  window.localStorage.removeItem(PHONE_STORAGE_KEY)
}

export function getCallLink(): string {
  return `tel:${getCallNumber().replace(/[\s-]/g, '')}`
}

export function formatCallNumber(value: string): string {
  return isDemoCallNumber() ? '+250 000 000 000 (demo)' : value
}
