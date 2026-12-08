import { ClipboardList, X } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { dashboardNav } from './dashboardNav'

interface SidebarProps {
  mobileOpen: boolean
  onClose: () => void
}

export function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  return (
    <>
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-ink-950/40 lg:hidden"
          onClick={onClose}
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-line-200 bg-white transition-transform lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-line-200 px-5">
          <NavLink to="/admin" onClick={onClose} className="focus-ring flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center bg-brand-800 text-white">
              <ClipboardList className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-bold tracking-[0.08em] text-brand-950">DUHUZE</span>
              <span className="block text-[10px] uppercase tracking-[0.12em] text-ink-600">Admin workspace</span>
            </span>
          </NavLink>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="focus-ring rounded p-1 text-ink-400 hover:bg-sand-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Dashboard navigation" className="flex-1 overflow-y-auto px-3 py-5">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-400">
            Manage platform
          </p>
          <div className="space-y-1">
            {dashboardNav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onClose}
                className={({ isActive }) =>
                  `focus-ring flex items-center gap-3 rounded-sm px-3 py-2.5 text-sm font-medium ${
                    isActive
                      ? 'bg-brand-50 text-brand-900'
                      : 'text-ink-600 hover:bg-sand-100 hover:text-ink-950'
                  }`
                }
              >
                <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </NavLink>
            ))}
          </div>
        </nav>

        <div className="border-t border-line-200 px-5 py-4">
          <p className="text-xs font-medium text-ink-800">Demo administrator</p>
          <p className="mt-1 text-xs text-ink-400">No real farmer records are stored.</p>
        </div>
      </aside>
    </>
  )
}
