import type { ReactNode } from 'react'

interface ChartFrameProps {
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
}

export function ChartFrame({ title, description, children, footer }: ChartFrameProps) {
  return (
    <section className="border border-line-200 bg-white">
      <div className="border-b border-line-200 px-5 py-4">
        <h2 className="text-sm font-semibold text-ink-950">{title}</h2>
        {description ? <p className="mt-1 text-xs text-ink-600">{description}</p> : null}
      </div>
      <div className="px-3 py-4 sm:px-5">{children}</div>
      {footer ? <div className="border-t border-line-200 px-5 py-3 text-xs text-ink-400">{footer}</div> : null}
    </section>
  )
}
