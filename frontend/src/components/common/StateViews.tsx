import { AlertCircle } from 'lucide-react'
import { Button } from './Button'

export function LoadingState({ label = 'Loading data…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 border border-line-200 bg-white px-5 py-12 text-sm text-ink-600">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-200 border-t-brand-800" />
      {label}
    </div>
  )
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string
  onRetry?: () => void
}) {
  return (
    <div className="flex flex-col items-start gap-3 border border-red-200 bg-red-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
        <div>
          <p className="text-sm font-medium text-red-800">Could not load this section</p>
          <p className="text-sm text-red-700">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <Button variant="danger" size="sm" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  )
}
