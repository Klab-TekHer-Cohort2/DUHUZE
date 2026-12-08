import { HelpCircle, Home, Menu, Monitor, Phone, Smartphone, Sprout, Users, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { siteConfig } from '../../config/site'
import { CallButton } from '../common/CallButton'
import { Logo } from '../common/Logo'

const currentYear = new Date().getFullYear()

const links = [
  { to: '/', label: 'Home', end: true },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/services', label: 'Services' },
  { to: '/providers', label: 'Providers' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
]

const bottomTabs = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/services', label: 'Services', icon: Sprout },
  { to: '/providers', label: 'Providers', icon: Users },
  { to: '/how-it-works', label: 'Guide', icon: HelpCircle },
]

export function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [desktopMode, setDesktopMode] = useState(false)

  return (
    <div className={desktopMode ? 'min-h-screen bg-sand-50' : 'min-h-screen bg-[#e7efe9] sm:py-4'}>
      <div
        className={
          desktopMode
            ? 'flex min-h-screen flex-col bg-sand-50'
            : 'mx-auto flex min-h-screen w-full max-w-[440px] flex-col bg-sand-50 sm:min-h-[calc(100vh-2rem)] sm:overflow-hidden sm:rounded-[30px] sm:border sm:border-brand-200 sm:shadow-[0_24px_60px_rgba(11,47,28,0.18)]'
        }
      >
        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">
          Skip to content
        </a>

        {/* Mobile App Top Bar */}
        <header className="sticky top-0 z-30 border-b border-brand-800 bg-brand-900 text-white shadow-sm">
          <div className="flex h-14 items-center justify-between gap-2 px-4">
            <div className="flex items-center gap-2.5">
              <div className="rounded-lg bg-white px-2 py-1">
                <Logo />
              </div>
            </div>

            {desktopMode ? (
              <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
                {links.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.end}
                    className={({ isActive }) =>
                      `rounded-md px-3 py-1.5 text-sm font-medium ${
                        isActive ? 'bg-white/15 text-white' : 'text-brand-100 hover:bg-white/10'
                      }`
                    }
                  >
                    {link.label}
                  </NavLink>
                ))}
              </nav>
            ) : null}

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDesktopMode((v) => !v)}
                className="hidden rounded-full border border-white/20 bg-white/10 p-2 text-brand-100 hover:bg-white/20 sm:inline-flex"
                title={desktopMode ? 'Switch to Mobile App View' : 'Switch to Desktop View'}
                aria-label="Toggle mobile or desktop view"
              >
                {desktopMode ? <Smartphone className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
              </button>

              <CallButton
                size="sm"
                label="Call"
                variant="secondary"
                className="rounded-full bg-white text-brand-950 hover:bg-brand-50"
              />

              <button
                type="button"
                className={`rounded-full border border-white/20 bg-white/10 p-2 text-white hover:bg-white/20 ${
                  desktopMode ? 'lg:hidden' : ''
                }`}
                aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
              >
                {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {menuOpen ? (
            <nav aria-label="App drawer navigation" className="border-t border-brand-800 bg-brand-950 px-4 py-3">
              <div className="grid gap-1">
                {links.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.end}
                    className={({ isActive }) =>
                      `rounded-lg px-3 py-2 text-sm font-medium ${
                        isActive ? 'bg-brand-800 text-white' : 'text-brand-100 hover:bg-brand-900'
                      }`
                    }
                    onClick={() => setMenuOpen(false)}
                  >
                    {link.label}
                  </NavLink>
                ))}
                <Link
                  to="/admin"
                  onClick={() => setMenuOpen(false)}
                  className="mt-1 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-brand-200 hover:bg-brand-900"
                >
                  Admin Dashboard
                </Link>
              </div>
            </nav>
          ) : null}
        </header>

        <main id="main-content" className={desktopMode ? 'flex-1' : 'flex-1 pb-20'}>
          <Outlet />
        </main>

        {desktopMode ? (
          <footer className="border-t border-line-200 bg-white px-6 py-8 text-xs text-ink-500">
            <div className="container-page flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span>© {currentYear} {siteConfig.name} — {siteConfig.tagline}</span>
              <Link to="/admin" className="font-medium text-brand-800 underline underline-offset-2">
                Admin dashboard
              </Link>
            </div>
          </footer>
        ) : null}

        {/* Mobile Bottom Tab Bar */}
        {!desktopMode ? (
          <nav
            aria-label="Bottom app tabs"
            className="sticky bottom-0 z-30 mt-auto grid grid-cols-5 border-t border-line-200 bg-white/95 px-1 py-1.5 backdrop-blur-md"
          >
            {bottomTabs.map((tab) => {
              const Icon = tab.icon
              return (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  end={tab.end}
                  className={({ isActive }) =>
                    `flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-medium transition ${
                      isActive ? 'text-brand-800' : 'text-ink-400 hover:text-ink-800'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className={`rounded-full px-3 py-1 ${isActive ? 'bg-brand-100 text-brand-900' : ''}`}>
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span>{tab.label}</span>
                    </>
                  )}
                </NavLink>
              )
            })}

            <NavLink
              to="/call"
              className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold text-brand-800"
            >
              <span className="rounded-full bg-brand-800 px-3 py-1 text-white shadow-sm">
                <Phone className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>Call</span>
            </NavLink>
          </nav>
        ) : null}
      </div>
    </div>
  )
}
