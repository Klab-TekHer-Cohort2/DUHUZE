import { ArrowLeft, MapPin, Phone } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge } from '../../components/common/Badge'
import { Button } from '../../components/common/Button'
import { DemoNotice } from '../../components/common/DemoNotice'
import { ErrorState, LoadingState } from '../../components/common/StateViews'
import { ProviderContactDialog } from '../../components/providers/ProviderContactDialog'
import { getCategoryName } from '../../data/services'
import { useAsync } from '../../hooks/useAsync'
import { providerService } from '../../services/providerService'

export function ProviderDetail() {
  const { id = '' } = useParams()
  const [contactOpen, setContactOpen] = useState(false)
  const { data: provider, loading, error, reload } = useAsync(
    () => providerService.getById(id),
    id,
  )

  return (
    <div className="section-space">
      <div className="container-page">
        <Link to="/providers" className="focus-ring inline-flex items-center gap-2 text-sm font-medium text-brand-800 hover:text-brand-950">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to directory
        </Link>

        {loading ? (
          <div className="mt-8"><LoadingState label="Loading provider details…" /></div>
        ) : error ? (
          <div className="mt-8"><ErrorState message={error} onRetry={() => void reload()} /></div>
        ) : !provider ? (
          <div className="mt-8 border border-line-200 bg-white p-10 text-center">
            <h1 className="text-xl font-semibold text-ink-950">Provider not found</h1>
            <p className="mt-2 text-sm text-ink-600">This sample provider does not exist or was removed from the demo directory.</p>
            <Link to="/providers" className="mt-5 inline-flex border border-brand-800 px-4 py-2 text-sm font-medium text-brand-800">
              Browse providers
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <Badge tone="amber">Sample provider</Badge>
                  <Badge tone="gray">Not verified</Badge>
                </div>
                <h1 className="mt-4 text-3xl font-semibold tracking-tight text-ink-950">{provider.name}</h1>
                <p className="mt-4 max-w-3xl text-base leading-7 text-ink-700">{provider.description}</p>

                <div className="mt-8 border-t border-line-200 pt-6">
                  <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-400">Services offered</h2>
                  <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                    {provider.services.map((service) => (
                      <li key={service} className="border border-line-200 bg-white px-4 py-3 text-sm text-ink-800">
                        {service}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8 grid gap-5 border-t border-line-200 pt-6 sm:grid-cols-2">
                  <div>
                    <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-400">Category</h2>
                    <p className="mt-2 text-sm text-ink-800">{getCategoryName(provider.categoryId)}</p>
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-400">Provider type</h2>
                    <p className="mt-2 text-sm text-ink-800">{provider.providerType}</p>
                  </div>
                </div>
              </div>

              <aside className="h-fit border border-line-200 bg-white p-6">
                <h2 className="text-base font-semibold text-ink-950">Location and contact</h2>
                <div className="mt-5 flex items-start gap-3 text-sm text-ink-700">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-800" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-ink-950">{provider.district}</p>
                    <p className="mt-1">{provider.address}</p>
                  </div>
                </div>
                <div className="mt-5 flex items-start gap-3 text-sm text-ink-700">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-brand-800" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-ink-950">{provider.phone}</p>
                    <p className="mt-1">Masked in demonstration data.</p>
                  </div>
                </div>
                <Button variant="primary" className="mt-6 w-full" onClick={() => setContactOpen(true)}>
                  Contact provider
                </Button>
                <Link
                  to="/providers"
                  className="mt-6 inline-flex w-full items-center justify-center border border-line-200 px-4 py-2.5 text-sm font-medium text-ink-800 hover:border-brand-700 hover:text-brand-900"
                >
                  See other providers
                </Link>
              </aside>
            </div>

            <div className="mt-8 max-w-4xl">
              <DemoNotice>
                This provider is fictional. Contact details are masked and no service claim has been verified. The real directory should only show approved records returned by the backend.
              </DemoNotice>
            </div>

            <ProviderContactDialog
              provider={contactOpen ? provider : null}
              onClose={() => setContactOpen(false)}
            />
          </>
        )}
      </div>
    </div>
  )
}
