import { sampleDocuments } from '../data/documents'
import type { KnowledgeDocument } from '../types'
import { apiClient, apiErrorMessage, isBackendConfigured, mockRequest } from './apiClient'

export interface DocumentUploadInput {
  file: File
  category: string
  language: KnowledgeDocument['language']
}

let documents: KnowledgeDocument[] = sampleDocuments.map((document) => ({ ...document }))

export interface DocumentFilters {
  search?: string
  status?: string
  category?: string
}

export const documentService = {
  async list(filters: DocumentFilters = {}): Promise<KnowledgeDocument[]> {
    if (isBackendConfigured) {
      try {
        const response = await apiClient.get<KnowledgeDocument[]>('/documents', { params: filters })
        return response.data
      } catch (error) {
        throw new Error(apiErrorMessage(error, 'Unable to load knowledge base documents.'))
      }
    }

    const search = filters.search?.trim().toLowerCase() ?? ''
    const rows = documents.filter((document) => {
      const matchesSearch =
        !search ||
        [document.name, document.source, document.category, document.language]
          .join(' ')
          .toLowerCase()
          .includes(search)
      const matchesStatus = !filters.status || document.status === filters.status
      const matchesCategory = !filters.category || document.category === filters.category
      return matchesSearch && matchesStatus && matchesCategory
    })

    return mockRequest(
      [...rows].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)),
    )
  },

  async upload(input: DocumentUploadInput): Promise<KnowledgeDocument> {
    if (isBackendConfigured) {
      try {
        const formData = new FormData()
        formData.append('file', input.file)
        formData.append('category', input.category)
        formData.append('language', input.language)
        const response = await apiClient.post<KnowledgeDocument>('/documents', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        return response.data
      } catch (error) {
        throw new Error(apiErrorMessage(error, 'Unable to upload this document.'))
      }
    }

    const entry: KnowledgeDocument = {
      id: `DOC-${Date.now()}`,
      name: input.file.name,
      category: input.category,
      source: 'Manual demo upload',
      language: input.language,
      uploadedAt: new Date().toISOString(),
      status: 'Uploaded',
      sizeKb: Math.max(1, Math.round(input.file.size / 1024)),
    }

    documents = [entry, ...documents]
    return mockRequest(entry, 500)
  },

  async remove(id: string): Promise<void> {
    if (isBackendConfigured) {
      try {
        await apiClient.delete(`/documents/${id}`)
        return
      } catch (error) {
        throw new Error(apiErrorMessage(error, 'Unable to delete this document.'))
      }
    }

    documents = documents.filter((document) => document.id !== id)
    await mockRequest(undefined)
  },
}
