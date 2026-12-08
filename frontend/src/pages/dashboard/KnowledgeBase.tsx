import { useState, type FormEvent } from 'react'
import { FileText, Trash2, Upload } from 'lucide-react'
import { Button } from '../../components/common/Button'
import { DataTable, type TableColumn } from '../../components/common/DataTable'
import { DemoNotice } from '../../components/common/DemoNotice'
import { ErrorState, LoadingState } from '../../components/common/StateViews'
import { PageHeader } from '../../components/common/PageHeader'
import { SearchInput } from '../../components/common/SearchInput'
import { SelectField } from '../../components/common/Field'
import { DocumentStatusBadge } from '../../components/common/StatusBadge'
import { Modal } from '../../components/common/Modal'
import { documentCategories } from '../../data/documents'
import { useAsync } from '../../hooks/useAsync'
import { useDebounce } from '../../hooks/useDebounce'
import { documentService, type DocumentFilters } from '../../services/documentService'
import { isBackendConfigured } from '../../services/apiClient'
import type { KnowledgeDocument } from '../../types'
import { formatDate } from '../../utils/format'

const statuses = ['Uploaded', 'Processing', 'Ready', 'Failed']
const languages = ['Kinyarwanda', 'English', 'French'] as const

interface UploadForm {
  file: File | null
  category: string
  language: KnowledgeDocument['language']
}

const emptyUpload: UploadForm = {
  file: null,
  category: documentCategories[0],
  language: 'Kinyarwanda',
}

export function KnowledgeBase() {
  const [filters, setFilters] = useState<DocumentFilters>({ search: '', status: '', category: '' })
  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploadForm, setUploadForm] = useState<UploadForm>(emptyUpload)
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({})
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [documentToDelete, setDocumentToDelete] = useState<KnowledgeDocument | null>(null)
  const [deleting, setDeleting] = useState(false)
  const debouncedSearch = useDebounce(filters.search ?? '')

  const { data, loading, error, reload } = useAsync(
    () => documentService.list({ search: debouncedSearch, status: filters.status, category: filters.category }),
    `${debouncedSearch}|${filters.status}|${filters.category}`,
  )

  const clearFilters = () => setFilters({ search: '', status: '', category: '' })

  const handleUpload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}
    const file = uploadForm.file

    if (!file) {
      nextErrors.file = 'Choose a PDF, TXT or DOCX file.'
    } else {
      const extension = file.name.split('.').pop()?.toLowerCase()
      if (!extension || !['pdf', 'txt', 'docx'].includes(extension)) {
        nextErrors.file = 'Only PDF, TXT and DOCX files are supported.'
      }
    }

    setUploadErrors(nextErrors)
    if (!file || Object.keys(nextErrors).length > 0) return

    setUploading(true)
    setMessage(null)
    try {
      await documentService.upload({ file, category: uploadForm.category, language: uploadForm.language })
      setMessage({
        tone: 'success',
        text: isBackendConfigured
          ? 'Document uploaded. Processing status will be updated by the backend.'
          : 'Document added to the local demo list with status Uploaded. No processing has started.',
      })
      setUploadOpen(false)
      setUploadForm(emptyUpload)
      await reload()
    } catch (uploadError) {
      setMessage({
        tone: 'error',
        text: uploadError instanceof Error ? uploadError.message : 'Unable to upload this document.',
      })
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async () => {
    if (!documentToDelete) return
    setDeleting(true)
    setMessage(null)
    try {
      await documentService.remove(documentToDelete.id)
      setMessage({ tone: 'success', text: 'Document removed.' })
      setDocumentToDelete(null)
      await reload()
    } catch (deleteError) {
      setMessage({
        tone: 'error',
        text: deleteError instanceof Error ? deleteError.message : 'Unable to remove this document.',
      })
    } finally {
      setDeleting(false)
    }
  }

  const columns: TableColumn<KnowledgeDocument>[] = [
    {
      key: 'name',
      label: 'Document',
      render: (document) => (
        <div className="flex items-start gap-2">
          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-brand-800" aria-hidden="true" />
          <div>
            <p className="font-medium text-ink-950">{document.name}</p>
            <p className="text-xs text-ink-400">{document.id} · {document.sizeKb} KB</p>
          </div>
        </div>
      ),
    },
    { key: 'category', label: 'Category', render: (document) => document.category },
    { key: 'source', label: 'Source', render: (document) => document.source, hideOnMobile: true },
    { key: 'language', label: 'Language', render: (document) => document.language, hideOnMobile: true },
    { key: 'uploaded', label: 'Uploaded', render: (document) => formatDate(document.uploadedAt), hideOnMobile: true },
    { key: 'status', label: 'Status', render: (document) => <DocumentStatusBadge status={document.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (document) => (
        <Button variant="danger" size="sm" onClick={() => setDocumentToDelete(document)}>
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          Delete
        </Button>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Knowledge base"
        title="Documents used for answers"
        description="Manage the source documents that the RAG system will retrieve from when answering farmer questions."
        actions={<Button onClick={() => setUploadOpen(true)}><Upload className="h-4 w-4" /> Upload document</Button>}
      />

      <div className="mt-5">
        <DemoNotice>
          {isBackendConfigured
            ? 'The backend is configured. Uploads will be sent to the document API; processing status depends on backend updates.'
            : 'No backend is connected. Uploads are added to a local demo list with status Uploaded only. No PDF, TXT or DOCX content is parsed or processed.'}
        </DemoNotice>
      </div>

      {message ? (
        <div className={`mt-4 border px-4 py-3 text-sm ${message.tone === 'success' ? 'border-brand-200 bg-brand-50 text-brand-900' : 'border-red-200 bg-red-50 text-red-700'}`} role="status">
          {message.text}
        </div>
      ) : null}

      <div className="mt-6 grid gap-4 border border-line-200 bg-white p-5 sm:grid-cols-3">
        <div className="sm:col-span-1">
          <label htmlFor="document-search" className="field-label">Search documents</label>
          <SearchInput
            id="document-search"
            value={filters.search ?? ''}
            onChange={(event) => setFilters((previous) => ({ ...previous, search: event.target.value }))}
            onClear={() => setFilters((previous) => ({ ...previous, search: '' }))}
            placeholder="Name, source or category…"
          />
        </div>
        <SelectField
          label="Status"
          value={filters.status ?? ''}
          onChange={(event) => setFilters((previous) => ({ ...previous, status: event.target.value }))}
          options={[{ value: '', label: 'All statuses' }, ...statuses.map((status) => ({ value: status, label: status }))]}
        />
        <SelectField
          label="Category"
          value={filters.category ?? ''}
          onChange={(event) => setFilters((previous) => ({ ...previous, category: event.target.value }))}
          options={[{ value: '', label: 'All categories' }, ...documentCategories.map((category) => ({ value: category, label: category }))]}
        />
        <div className="sm:col-span-3">
          <Button variant="outline" onClick={clearFilters} disabled={!filters.search && !filters.status && !filters.category}>Clear filters</Button>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <p className="text-xs text-ink-400" role="status">
          {loading ? 'Loading documents…' : `${data?.length ?? 0} document${data?.length === 1 ? '' : 's'} found`}
        </p>
      </div>

      {loading ? (
        <div className="mt-3"><LoadingState label="Loading knowledge base…" /></div>
      ) : error ? (
        <div className="mt-3"><ErrorState message={error} onRetry={() => void reload()} /></div>
      ) : (
        <div className="mt-3">
          <DataTable
            columns={columns}
            rows={data ?? []}
            getRowKey={(document) => document.id}
            label="Knowledge base documents"
            emptyTitle="No documents found"
            emptyDescription="Try another search term or clear the filters."
            emptyAction={<Button onClick={clearFilters}>Clear filters</Button>}
          />
        </div>
      )}

      <Modal
        open={uploadOpen}
        onClose={() => { setUploadOpen(false); setUploadErrors({}) }}
        title="Upload document"
        description="Add a source file to the knowledge base."
        footer={
          <>
            <Button variant="outline" onClick={() => { setUploadOpen(false); setUploadErrors({}) }}>Cancel</Button>
            <Button type="submit" form="upload-document-form" disabled={uploading}>
              {uploading ? 'Uploading…' : 'Upload'}
            </Button>
          </>
        }
      >
        <form id="upload-document-form" onSubmit={handleUpload} className="grid gap-5">
          <div>
            <label htmlFor="document-file" className="field-label">File</label>
            <input
              id="document-file"
              type="file"
              accept=".pdf,.txt,.docx,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(event) => setUploadForm((previous) => ({ ...previous, file: event.target.files?.[0] ?? null }))}
              className="field-control"
            />
            {uploadErrors.file ? <p className="mt-1 text-xs text-red-600">{uploadErrors.file}</p> : <p className="mt-1 text-xs text-ink-400">PDF, TXT or DOCX only.</p>}
          </div>
          <SelectField
            label="Document category"
            value={uploadForm.category}
            onChange={(event) => setUploadForm((previous) => ({ ...previous, category: event.target.value }))}
            options={documentCategories.map((category) => ({ value: category, label: category }))}
          />
          <SelectField
            label="Language"
            value={uploadForm.language}
            onChange={(event) => setUploadForm((previous) => ({ ...previous, language: event.target.value as KnowledgeDocument['language'] }))}
            options={languages.map((language) => ({ value: language, label: language }))}
          />
        </form>
      </Modal>

      <Modal
        open={Boolean(documentToDelete)}
        onClose={() => setDocumentToDelete(null)}
        title="Delete document"
        description={documentToDelete?.name}
        footer={
          <>
            <Button variant="outline" onClick={() => setDocumentToDelete(null)}>Cancel</Button>
            <Button variant="danger" onClick={() => void handleDelete()} disabled={deleting}>{deleting ? 'Deleting…' : 'Delete document'}</Button>
          </>
        }
      >
        <p className="text-sm leading-6 text-ink-700">
          This removes the record from the current demo list. In production, confirm how deleted documents should affect indexed answers.
        </p>
      </Modal>
    </div>
  )
}
