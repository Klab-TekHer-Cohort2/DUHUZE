import { useMemo, useState } from 'react'
import { SearchInput } from '../../components/common/SearchInput'
import { EmptyState } from '../../components/common/EmptyState'
import { PageHeader } from '../../components/common/PageHeader'
import { ServiceCategoryCard } from '../../components/public/ServiceCategoryCard'
import { serviceCategories } from '../../data/services'
import { Button } from '../../components/common/Button'
import type { ServiceCategoryId } from '../../types'

export function Services() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<ServiceCategoryId | 'all'>('all')

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()

    return serviceCategories.filter((item) => {
      const matchesCategory = category === 'all' || item.id === category
      const matchesSearch =
        !query ||
        [item.name, item.description, ...item.exampleQuestions].join(' ').toLowerCase().includes(query)

      return matchesCategory && matchesSearch
    })
  }, [search, category])

  const clearFilters = () => {
    setSearch('')
    setCategory('all')
  }

  return (
    <div className="section-space">
      <div className="container-page">
        <PageHeader
          eyebrow="Agricultural services"
          title="Services connected to crop farming"
          description="Explore the kinds of help farmers can ask about through DUHUZE. Sample providers for each category are available in the directory."
        />

        <div className="mt-8 grid gap-4 border border-line-200 bg-white p-5 sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <label htmlFor="service-search" className="field-label">Search services</label>
            <SearchInput
              id="service-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onClear={() => setSearch('')}
              placeholder="Try seeds, transport, insurance…"
            />
          </div>
          <Button variant="outline" onClick={clearFilters} disabled={!search && category === 'all'}>
            Clear filters
          </Button>
        </div>

        <div className="mt-5 flex flex-wrap gap-2" aria-label="Service category filters">
          <button
            type="button"
            onClick={() => setCategory('all')}
            className={`focus-ring border px-3 py-2 text-xs font-medium ${
              category === 'all'
                ? 'border-brand-800 bg-brand-800 text-white'
                : 'border-line-200 bg-white text-ink-600 hover:border-brand-700'
            }`}
          >
            All categories
          </button>
          {serviceCategories.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setCategory(item.id)}
              className={`focus-ring border px-3 py-2 text-xs font-medium ${
                category === item.id
                  ? 'border-brand-800 bg-brand-800 text-white'
                  : 'border-line-200 bg-white text-ink-600 hover:border-brand-700'
              }`}
            >
              {item.name}
            </button>
          ))}
        </div>

        <p className="mt-6 text-xs text-ink-400" role="status">
          Showing {filtered.length} of {serviceCategories.length} service categories
        </p>

        {filtered.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              title="No matching categories"
              description="Try a different search term or clear the filters."
              action={<Button onClick={clearFilters}>Clear filters</Button>}
            />
          </div>
        ) : (
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <ServiceCategoryCard key={item.id} category={item} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
