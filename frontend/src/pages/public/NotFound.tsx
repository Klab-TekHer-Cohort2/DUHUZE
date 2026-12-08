import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { buttonStyles } from '../../components/common/buttonStyles'

export function NotFound() {
  return (
    <div className="section-space">
      <div className="container-page max-w-2xl text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-700">404</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink-950">This page could not be found</h1>
        <p className="mt-3 text-sm leading-7 text-ink-600">
          The link may be outdated. Return to the homepage or explore the services available through DUHUZE.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link to="/" className={buttonStyles('primary')}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back home
          </Link>
          <Link to="/services" className={buttonStyles('outline')}>Explore services</Link>
        </div>
      </div>
    </div>
  )
}
