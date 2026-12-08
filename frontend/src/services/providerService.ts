import { sampleProviders } from '../data/providers'
import type { Provider, ProviderInput } from '../types'
import { apiClient, apiErrorMessage, isBackendConfigured, mockRequest } from './apiClient'

export interface ProviderFilters {
  search?: string
  categoryId?: string
  district?: string
  providerType?: string
}

let providers: Provider[] = sampleProviders.map((provider) => ({
  ...provider,
  services: [...provider.services],
}))

function cloneProvider(provider: Provider): Provider {
  return { ...provider, services: [...provider.services] }
}

function filterProviders(items: Provider[], filters: ProviderFilters): Provider[] {
  const search = filters.search?.trim().toLowerCase() ?? ''

  return items.filter((provider) => {
    const matchesSearch =
      !search ||
      [provider.name, provider.description, provider.district, provider.address, ...provider.services]
        .join(' ')
        .toLowerCase()
        .includes(search)
    const matchesCategory = !filters.categoryId || provider.categoryId === filters.categoryId
    const matchesDistrict = !filters.district || provider.district === filters.district
    const matchesType = !filters.providerType || provider.providerType === filters.providerType

    return matchesSearch && matchesCategory && matchesDistrict && matchesType
  })
}

function sortProviders(items: Provider[]): Provider[] {
  return [...items].sort((a, b) => a.name.localeCompare(b.name))
}

export const providerService = {
  async list(filters: ProviderFilters = {}): Promise<Provider[]> {
    if (isBackendConfigured) {
      try {
        const response = await apiClient.get<Provider[]>('/providers', { params: filters })
        return response.data
      } catch (error) {
        throw new Error(apiErrorMessage(error, 'Unable to load service providers.'))
      }
    }

    return mockRequest(sortProviders(filterProviders(providers, filters)))
  },

  async getById(id: string): Promise<Provider | undefined> {
    if (isBackendConfigured) {
      try {
        const response = await apiClient.get<Provider>(`/providers/${id}`)
        return response.data
      } catch (error) {
        throw new Error(apiErrorMessage(error, 'Unable to load this provider.'))
      }
    }

    const provider = providers.find((item) => item.id === id)
    return mockRequest(provider ? cloneProvider(provider) : undefined)
  },

  async create(input: ProviderInput): Promise<Provider> {
    const payload: Provider = {
      ...input,
      id: `p-${Date.now()}`,
      isSample: true,
      verified: false,
    }

    if (isBackendConfigured) {
      try {
        const response = await apiClient.post<Provider>('/providers', input)
        return response.data
      } catch (error) {
        throw new Error(apiErrorMessage(error, 'Unable to add this provider.'))
      }
    }

    providers = [cloneProvider(payload), ...providers]
    return mockRequest(cloneProvider(payload))
  },

  async update(id: string, input: ProviderInput): Promise<Provider> {
    if (isBackendConfigured) {
      try {
        const response = await apiClient.put<Provider>(`/providers/${id}`, input)
        return response.data
      } catch (error) {
        throw new Error(apiErrorMessage(error, 'Unable to update this provider.'))
      }
    }

    const existing = providers.find((provider) => provider.id === id)
    if (!existing) throw new Error('Provider not found.')

    const updated: Provider = { ...existing, ...input, services: [...input.services] }
    providers = providers.map((provider) => (provider.id === id ? updated : provider))
    return mockRequest(cloneProvider(updated))
  },

  async remove(id: string): Promise<void> {
    if (isBackendConfigured) {
      try {
        await apiClient.delete(`/providers/${id}`)
        return
      } catch (error) {
        throw new Error(apiErrorMessage(error, 'Unable to delete this provider.'))
      }
    }

    providers = providers.filter((provider) => provider.id !== id)
    await mockRequest(undefined)
  },

  async resetDemoData(): Promise<void> {
    providers = sampleProviders.map((provider) => ({
      ...provider,
      services: [...provider.services],
    }))
    await mockRequest(undefined)
  },
}
