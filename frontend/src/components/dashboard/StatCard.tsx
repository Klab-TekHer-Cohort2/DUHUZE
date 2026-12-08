import type { ReactNode } from 'react'

interface StatCardProps {
  label: string
  value: string
  hint?: string
  icon?: ReactNode
}

export function StatCard({ label, value, hint, icon }: StatCardProps) {
  return (
    <div className="border border-line-200 bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-400">{label}</p>
        {icon ? <span className="text-brand-800">{icon}</span> : null}
      </div>
      <p className="mt-4 text-2xl font-semibold tracking-tight text-ink-950">{value}</p>
      {hint ? <p className="mt-2 text-xs leading-5 text-ink-600">{hint}</p> : null}
    </div>
  )
}
