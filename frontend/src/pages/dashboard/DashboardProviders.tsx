import { useState, type FormEvent } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '../../components/common/Button'
import { DataTable, type TableColumn } from '../../components/common/DataTable'
import { DemoNotice } from '../../components/common/DemoNotice'
import { ErrorState, LoadingState } from '../../components/common/StateViews'
import { PageHeader } from '../../components/common/PageHeader'
import { SearchInput } from '../../components/common/SearchInput'
import { SelectField, TextAreaField, TextField } from '../../components/common/Field'
import { Modal } from '../../components/common/Modal'
import { serviceCategories } from '../../data/services'
import { districts } from '../../data/locations'
import { useAsync } from '../../hooks/useAsync'
import { useDebounce } from '../../hooks/useDebounce'
import { providerService, type ProviderFilters } from '../../services/providerService'
import type { Provider, ProviderInput, ProviderType } from '../../types'
import { parseServices } from '../../utils/format'
import { validateProvider, type FieldErrors } from '../../utils/validation'

const providerTypes: ProviderType[] = [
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

const emptyProvider: ProviderInput = {
  name: '',
  description: '',
  categoryId: 'seeds',
  district: 'Huye',
  address: '',
  phone: '',
  providerType: 'Supplier',
  services: [],
}

export function DashboardProviders() {
  const [filters, setFilters] = useState<ProviderFilters>({ search: '', categoryId: '', district: '' })
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Provider | null>(null)
  const [form, setForm] = useState<ProviderInput>(emptyProvider)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [providerToDelete, setProviderToDelete] = useState<Provider | null>(null)
  const [deleting, setDeleting] = useState(false)
  const debouncedSearch = useDebounce(filters.search ?? '')

  const { data, loading, error, reload } = useAsync(
    () => providerService.list({ search: debouncedSearch, categoryId: filters.categoryId, district: filters.district }),
    `${debouncedSearch}|${filters.categoryId}|${filters.district}`,
  )

  const clearFilters = () => setFilters({ search: '', categoryId: '', district: '' })

  const updateForm = <K extends keyof ProviderInput>(key: K, value: ProviderInput[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }))
    setErrors((previous) => ({ ...previous, [key]: '' }))
  }

  const openCreate = () => {
    setEditing(null)
    setForm(emptyProvider)
    setErrors({})
    setMessage(null)
    setFormOpen(true)
  }

  const openEdit = (provider: Provider) => {
    setEditing(provider)
    setForm({
      name: provider.name,
      description: provider.description,
      categoryId: provider.categoryId,
      district: provider.district,
      address: provider.address,
      phone: provider.phone,
      providerType: provider.providerType,
      services: [...provider.services],
    })
    setErrors({})
    setMessage(null)
    setFormOpen(true)
  }

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextErrors = validateProvider(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSaving(true)
    setMessage(null)
    try {
      if (editing) {
        await providerService.update(editing.id, form)
        setMessage({ tone: 'success', text: 'Provider updated.' })
      } else {
        await providerService.create(form)
        setMessage({ tone: 'success', text: 'Provider added to the current list.' })
      }
      setFormOpen(false)
      await reload()
    } catch (saveError) {
      setMessage({
        tone: 'error',
        text: saveError instanceof Error ? saveError.message : 'Unable to save this provider.',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!providerToDelete) return
    setDeleting(true)
    setMessage(null)
    try {
      await providerService.remove(providerToDelete.id)
      setMessage({ tone: 'success', text: 'Provider deleted.' })
      setProviderToDelete(null)
      await reload()
    } catch (deleteError) {
      setMessage({
        tone: 'error',
        text: deleteError instanceof Error ? deleteError.message : 'Unable to delete this provider.',
      })
    } finally {
      setDeleting(false)
    }
  }

  const columns: TableColumn<Provider>[] = [
    {
      key: 'name',
      label: 'Provider',
      render: (provider) => (
        <div>
          <p className="font-medium text-ink-950">{provider.name}</p>
          <p className="text-xs text-ink-400">{provider.providerType}</p>
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      render: (provider) => serviceCategories.find((item) => item.id === provider.categoryId)?.name ?? provider.categoryId,
      hideOnMobile: true,
    },
    { key: 'district', label: 'District', render: (provider) => provider.district },
    { key: 'phone', label: 'Contact', render: (provider) => <span className="tabular-nums">{provider.phone}</span>, hideOnMobile: true },
    {
      key: 'services',
      label: 'Services',
      render: (provider) => <span className="text-xs text-ink-600">{provider.services.join(', ')}</span>,
      hideOnMobile: true,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (provider) => (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => openEdit(provider)}>
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </Button>
          <Button variant="danger" size="sm" onClick={() => setProviderToDelete(provider)}>
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Service providers"
        title="Manage service providers"
        description="Add, edit and remove providers in the directory. Changes persist in local demo memory or go to the backend when it is configured."
        actions={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Add provider</Button>}
      />

      <div className="mt-5"><DemoNotice>All providers are sample records. New records are marked as unverified demonstration data.</DemoNotice></div>

      {message ? (
        <div className={`mt-4 border px-4 py-3 text-sm ${message.tone === 'success' ? 'border-brand-200 bg-brand-50 text-brand-900' : 'border-red-200 bg-red-50 text-red-700'}`} role="status">
          {message.text}
        </div>
      ) : null}

      <div className="mt-6 grid gap-4 border border-line-200 bg-white p-5 sm:grid-cols-3">
        <div className="sm:col-span-1">
          <label htmlFor="admin-provider-search" className="field-label">Search providers</label>
          <SearchInput
            id="admin-provider-search"
            value={filters.search ?? ''}
            onChange={(event) => setFilters((previous) => ({ ...previous, search: event.target.value }))}
            onClear={() => setFilters((previous) => ({ ...previous, search: '' }))}
            placeholder="Name, service or location…"
          />
        </div>
        <SelectField
          label="Category"
          value={filters.categoryId ?? ''}
          onChange={(event) => setFilters((previous) => ({ ...previous, categoryId: event.target.value }))}
          options={[{ value: '', label: 'All categories' }, ...serviceCategories.map((item) => ({ value: item.id, label: item.name }))]}
        />
        <SelectField
          label="District"
          value={filters.district ?? ''}
          onChange={(event) => setFilters((previous) => ({ ...previous, district: event.target.value }))}
          options={[{ value: '', label: 'All districts' }, ...districts.map((district) => ({ value: district, label: district }))]}
        />
        <div className="sm:col-span-3">
          <Button variant="outline" onClick={clearFilters} disabled={!filters.search && !filters.categoryId && !filters.district}>Clear filters</Button>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <p className="text-xs text-ink-400" role="status">
          {loading ? 'Loading providers…' : `${data?.length ?? 0} provider${data?.length === 1 ? '' : 's'} found`}
        </p>
      </div>

      {loading ? (
        <div className="mt-3"><LoadingState label="Loading providers…" /></div>
      ) : error ? (
        <div className="mt-3"><ErrorState message={error} onRetry={() => void reload()} /></div>
      ) : (
        <div className="mt-3">
          <DataTable
            columns={columns}
            rows={data ?? []}
            getRowKey={(provider) => provider.id}
            label="Managed service providers"
            emptyTitle="No providers found"
            emptyDescription="Try a different search or add a new provider."
            emptyAction={<Button onClick={openCreate}>Add provider</Button>}
          />
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit provider' : 'Add provider'}
        description="Demo records are marked unverified until a backend verification process exists."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" form="provider-form" disabled={saving}>{saving ? 'Saving…' : 'Save provider'}</Button>
          </>
        }
      >
        <form id="provider-form" onSubmit={handleSave} className="grid gap-5 sm:grid-cols-2" noValidate>
          <TextField
            label="Name"
            value={form.name}
            onChange={(event) => updateForm('name', event.target.value)}
            error={errors.name}
            placeholder="Provider name"
          />
          <SelectField
            label="Category"
            value={form.categoryId}
            onChange={(event) => updateForm('categoryId', event.target.value as ProviderInput['categoryId'])}
            error={errors.categoryId}
            options={serviceCategories.map((item) => ({ value: item.id, label: item.name }))}
          />
          <div className="sm:col-span-2">
            <TextAreaField
              label="Description"
              value={form.description}
              onChange={(event) => updateForm('description', event.target.value)}
              error={errors.description}
              placeholder="Short description of the service"
            />
          </div>
          <SelectField
            label="District"
            value={form.district}
            onChange={(event) => updateForm('district', event.target.value)}
            error={errors.district}
            options={districts.map((district) => ({ value: district, label: district }))}
          />
          <SelectField
            label="Provider type"
            value={form.providerType}
            onChange={(event) => updateForm('providerType', event.target.value as ProviderType)}
            error={errors.providerType}
            options={providerTypes.map((type) => ({ value: type, label: type }))}
          />
          <TextField
            label="Contact number"
            value={form.phone}
            onChange={(event) => updateForm('phone', event.target.value)}
            error={errors.phone}
            placeholder="+250 7XX XXX XXX"
          />
          <TextField
            label="Address"
            value={form.address}
            onChange={(event) => updateForm('address', event.target.value)}
            error={errors.address}
            placeholder="Town or service point"
          />
          <div className="sm:col-span-2">
            <TextField
              label="Services offered"
              value={form.services.join(', ')}
              onChange={(event) => updateForm('services', parseServices(event.target.value))}
              error={errors.services}
              hint="Separate services with commas."
              placeholder="Certified seed, Farmer training, Delivery"
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(providerToDelete)}
        onClose={() => setProviderToDelete(null)}
        title="Delete provider"
        description={providerToDelete?.name}
        footer={
          <>
            <Button variant="outline" onClick={() => setProviderToDelete(null)}>Cancel</Button>
            <Button variant="danger" onClick={() => void handleDelete()} disabled={deleting}>{deleting ? 'Deleting…' : 'Delete provider'}</Button>
          </>
        }
      >
        <p className="text-sm leading-6 text-ink-700">This action removes the provider from the current directory list. Confirm before continuing.</p>
      </Modal>
    </div>
  )
}
