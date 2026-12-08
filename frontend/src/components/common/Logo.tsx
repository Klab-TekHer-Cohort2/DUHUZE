import { Sprout } from 'lucide-react'
import { Link } from 'react-router-dom'
import { siteConfig } from '../../config/site'

interface LogoProps {
  to?: string
  compact?: boolean
}

export function Logo({ to = '/', compact = false }: LogoProps) {
  return (
    <Link to={to} className="focus-ring inline-flex items-center gap-2.5 text-brand-950">
      <span className="flex h-9 w-9 items-center justify-center border border-brand-800 bg-brand-800 text-white">
        <Sprout className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="leading-none">
        <span className="block text-base font-bold tracking-[0.08em]">{siteConfig.name}</span>
        {!compact ? (
          <span className="mt-1 block text-[10px] font-medium uppercase tracking-[0.12em] text-ink-600">
            Farmer knowledge
          </span>
        ) : null}
      </span>
    </Link>
  )
}
