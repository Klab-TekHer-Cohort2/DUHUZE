import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { ServiceCategory } from '../../types'
import { Card } from '../common/Card'
import { ServiceIcon } from '../common/ServiceIcon'

export function ServiceCategoryCard({ category }: { category: ServiceCategory }) {
  return (
    <Card className="flex h-full flex-col">
      <ServiceIcon icon={category.icon} className="h-5 w-5 text-brand-800" />
      <h3 className="mt-4 text-base font-semibold text-ink-950">{category.name}</h3>
      <p className="mt-2 text-sm leading-6 text-ink-600">{category.description}</p>
      <Link
        to={`/providers?category=${category.id}`}
        className="focus-ring mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-medium text-brand-800 hover:text-brand-950"
      >
        Explore providers
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </Card>
  )
}
