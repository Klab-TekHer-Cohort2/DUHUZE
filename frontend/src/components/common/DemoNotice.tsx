import { AlertTriangle } from 'lucide-react'
import type { ReactNode } from 'react'

export function DemoNotice({ children, title = 'Demonstration only' }: { children: ReactNode; title?: string }) {
  return (
    <div className="flex items-start gap-3 border border-amber-200 bg-warn-50 px-4 py-3 text-sm text-warn-700">
      <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        <p className="font-semibold">{title}</p>
        <div className="mt-0.5 leading-5">{children}</div>
      </div>
    </div>
  )
}
