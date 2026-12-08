import { ExternalLink, Menu } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { dashboardNav } from './dashboardNav'
import { Badge } from '../common/Badge'

interface TopbarProps {
  onOpenMenu: () => void
}

export function Topbar({ onOpenMenu }: TopbarProps) {
  const { pathname } = useLocation()
  const active = dashboardNav.find((item) =>
    item.end ? pathname === item.to : pathname.startsWith(item.to),
  )

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-line-200 bg-white px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation"
          className="focus-ring rounded-md border border-line-200 p-2 text-ink-800 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink-950">{active?.label ?? 'Dashboard'}</p>
          <p className="hidden text-xs text-ink-400 sm:block">DUHUZE platform administration</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Badge tone="amber" className="hidden sm:inline-flex">Demo data</Badge>
        <Link
          to="/"
          className="focus-ring inline-flex items-center gap-2 border border-line-200 px-3 py-2 text-xs font-medium text-ink-800 hover:border-brand-700 hover:text-brand-900"
        >
          View website
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </header>
  )
}
