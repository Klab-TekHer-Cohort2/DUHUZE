import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getCategoryName } from '../../data/services'
import type { Provider } from '../../types'
import { Badge } from '../common/Badge'
import { Button } from '../common/Button'
import { Card } from '../common/Card'
import { ServiceIcon } from '../common/ServiceIcon'

interface ProviderCardProps {
  provider: Provider
  onContact: (provider: Provider) => void
}

export function ProviderCard({ provider, onContact }: ProviderCardProps) {
  return (
    <Card className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-brand-100 bg-brand-50 text-brand-800">
            <ServiceIcon icon={provider.categoryId} className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-base font-semibold leading-5 text-ink-950">{provider.name}</h3>
            <p className="mt-1 text-xs text-ink-600">{getCategoryName(provider.categoryId)} · {provider.district}</p>
          </div>
        </div>
        <Badge tone="amber">Sample</Badge>
      </div>

      <p className="mt-4 text-sm leading-6 text-ink-600">{provider.description}</p>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {provider.services.map((service) => (
          <span key={service} className="border border-line-200 bg-sand-50 px-2 py-1 text-xs text-ink-600">
            {service}
          </span>
        ))}
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-line-100 pt-4">
        <Link
          to={`/providers/${provider.id}`}
          className="focus-ring inline-flex items-center gap-1.5 px-1 py-2 text-sm font-medium text-brand-800 hover:text-brand-950"
        >
          View details
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <Button variant="outline" size="sm" onClick={() => onContact(provider)}>
          Contact provider
        </Button>
      </div>
    </Card>
  )
}
