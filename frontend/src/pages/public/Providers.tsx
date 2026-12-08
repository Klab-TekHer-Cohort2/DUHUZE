import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button } from '../../components/common/Button'
import { DemoNotice } from '../../components/common/DemoNotice'
import { EmptyState } from '../../components/common/EmptyState'
import { ErrorState } from '../../components/common/StateViews'
import { LoadingState } from '../../components/common/StateViews'
import { PageHeader } from '../../components/common/PageHeader'
import { SearchInput } from '../../components/common/SearchInput'
import { SelectField } from '../../components/common/Field'
import { ProviderCard } from '../../components/providers/ProviderCard'
import { ProviderContactDialog } from '../../components/providers/ProviderContactDialog'
import { serviceCategories } from '../../data/services'
import { districts } from '../../data/locations'
import { useAsync } from '../../hooks/useAsync'
import { useDebounce } from '../../hooks/useDebounce'
import { providerService } from '../../services/providerService'
import type { Provider } from '../../types'

const providerTypes = [
  'Supplier',
  'Cooperative',
  'Equipment provider',
  'Transport provider',
  'Service provider',
  'Buyer',
  'Financial institution',
  'Insurance provider',
  'Support organization',
]

export function Providers() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState(searchParams.get('search') ?? '')
  const [category, setCategory] = useState(searchParams.get('category') ?? '')
  const [district, setDistrict] = useState('')
  const [providerType, setProviderType] = useState('')
  const [contactProvider, setContactProvider] = useState<Provider | null>(null)
  const debouncedSearch = useDebounce(search)

  useEffect(() => {
    const next: Record<string, string> = {}
    if (category) next.category = category
    if (debouncedSearch) next.search = debouncedSearch
    setSearchParams(next, { replace: true })
  }, [category, debouncedSearch, setSearchParams])

  const { data, loading, error, reload } = useAsync(
    () =>
      providerService.list({
        search: debouncedSearch,
        categoryId: category,
        district,
        providerType,
      }),
    `${debouncedSearch}|${category}|${district}|${providerType}`,
  )

  const clearFilters = () => {
    setSearch('')
    setCategory('')
    setDistrict('')
    setProviderType('')
  }

  const hasFilters = Boolean(search || category || district || providerType)

  return (
    <div className="section-space">
      <div className="container-page">
        <PageHeader
          eyebrow="Provider directory"
          title="Find agricultural service providers"
          description="Browse sample providers by category, district and type. All entries below are clearly marked as demonstration data."
        />

        <div className="mt-6">
          <DemoNotice>
            These are fictional sample providers with masked contact numbers. None of them are verified real businesses. Real provider records will come from the backend after verification.
          </DemoNotice>
        </div>

        <div className="mt-6 grid gap-4 border border-line-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <label htmlFor="provider-search" className="field-label">Search providers</label>
            <SearchInput
              id="provider-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onClear={() => setSearch('')}
              placeholder="Name, service, district…"
            />
          </div>
          <SelectField
            label="Category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            options={[
              { value: '', label: 'All categories' },
              ...serviceCategories.map((item) => ({ value: item.id, label: item.name })),
            ]}
          />
          <SelectField
            label="District"
            value={district}
            onChange={(event) => setDistrict(event.target.value)}
            options={[
              { value: '', label: 'All districts' },
              ...districts.map((item) => ({ value: item, label: item })),
            ]}
          />
          <SelectField
            label="Provider type"
            value={providerType}
            onChange={(event) => setProviderType(event.target.value)}
            options={[
              { value: '', label: 'All types' },
              ...providerTypes.map((item) => ({ value: item, label: item })),
            ]}
          />
          <div className="sm:col-span-2 lg:col-span-4">
            <Button variant="outline" onClick={clearFilters} disabled={!hasFilters}>
              Clear all filters
            </Button>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <p className="text-xs text-ink-400" role="status">
            {loading ? 'Loading providers…' : `${data?.length ?? 0} provider${data?.length === 1 ? '' : 's'} found`}
          </p>
        </div>

        {loading ? (
          <div className="mt-3"><LoadingState label="Loading sample providers…" /></div>
        ) : error ? (
          <div className="mt-3"><ErrorState message={error} onRetry={() => void reload()} /></div>
        ) : data && data.length > 0 ? (
          <div className="mt-3 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.map((provider) => (
              <ProviderCard key={provider.id} provider={provider} onContact={setContactProvider} />
            ))}
          </div>
        ) : (
          <div className="mt-3">
            <EmptyState
              title="No providers found"
              description="Try another search term, district, category or provider type."
              action={<Button onClick={clearFilters}>Clear all filters</Button>}
            />
          </div>
        )}
      </div>

      <ProviderContactDialog provider={contactProvider} onClose={() => setContactProvider(null)} />
    </div>
  )
}
