import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { buttonStyles } from '../../components/common/buttonStyles'
import { DemoNotice } from '../../components/common/DemoNotice'
import { PageHeader } from '../../components/common/PageHeader'
import { serviceCategories } from '../../data/services'
import { sampleProviders } from '../../data/providers'
import { ServiceIcon } from '../../components/common/ServiceIcon'

export function ServicesAdmin() {
  return (
    <div>
      <PageHeader
        eyebrow="Agricultural services"
        title="Service catalogue"
        description="Categories that shape the farmer experience and the provider directory. The catalogue is currently maintained in the frontend sample data."
      />

      <div className="mt-5"><DemoNotice>No service catalogue API is connected. Editing categories requires changing src/data/services.ts until the backend is ready.</DemoNotice></div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {serviceCategories.map((category) => {
          const count = sampleProviders.filter((provider) => provider.categoryId === category.id).length

          return (
            <section key={category.id} className="border border-line-200 bg-white p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-brand-50 text-brand-800">
                    <ServiceIcon icon={category.icon} className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-base font-semibold text-ink-950">{category.name}</h2>
                    <p className="mt-1 text-xs text-ink-400">{count} sample provider{count === 1 ? '' : 's'}</p>
                  </div>
                </div>
                <Link to={`/providers?category=${category.id}`} className={buttonStyles('outline', 'sm')}>
                  View providers
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <p className="mt-4 text-sm leading-6 text-ink-600">{category.description}</p>

              <div className="mt-5 border-t border-line-100 pt-4">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-400">Example farmer questions</p>
                <ul className="mt-3 space-y-2 text-sm text-ink-700">
                  {category.exampleQuestions.map((question) => (
                    <li key={question} className="flex gap-2">
                      <span className="text-brand-800" aria-hidden="true">·</span>
                      {question}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
