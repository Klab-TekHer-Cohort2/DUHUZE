import type { ReactNode } from 'react'

export type BadgeTone = 'green' | 'gray' | 'amber' | 'red' | 'blue'

const tones: Record<BadgeTone, string> = {
  green: 'bg-brand-50 text-brand-800 border-brand-200',
  gray: 'bg-sand-100 text-ink-600 border-line-200',
  amber: 'bg-warn-50 text-warn-700 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
}

interface BadgeProps {
  children: ReactNode
  tone?: BadgeTone
  className?: string
}

export function Badge({ children, tone = 'gray', className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  )
}
