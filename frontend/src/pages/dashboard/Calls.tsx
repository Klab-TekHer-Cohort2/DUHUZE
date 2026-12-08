import { useState } from 'react'
import { Badge } from '../../components/common/Badge'
import { Button } from '../../components/common/Button'
import { DataTable, type TableColumn } from '../../components/common/DataTable'
import { DemoNotice } from '../../components/common/DemoNotice'
import { ErrorState, LoadingState } from '../../components/common/StateViews'
import { PageHeader } from '../../components/common/PageHeader'
import { CallStatusBadge } from '../../components/common/StatusBadge'
import { SelectField } from '../../components/common/Field'
import { Modal } from '../../components/common/Modal'
import { useAsync } from '../../hooks/useAsync'
import { callService, type CallFilters } from '../../services/callService'
import type { CallRecord } from '../../types'
import { formatDateTime, formatDuration } from '../../utils/format'

const statuses = ['Completed', 'Transferred', 'No answer', 'Failed'] as const
const topics = [
  'Maize planting',
  'Soil fertility',
  'Equipment hire',
  'Market prices',
  'Seed varieties',
  'Crop transport',
  'Crop insurance',
  'Compost making',
  'Agricultural finance',
  'Rice farming',
  'Extension services',
  'Bean planting',
]

export function Calls() {
  const [filters, setFilters] = useState<CallFilters>({ dateRange: 'all', topic: '', status: '' })
  const [selected, setSelected] = useState<CallRecord | null>(null)

  const { data, loading, error, reload } = useAsync(
    () => callService.list(filters),
    `${filters.dateRange}|${filters.topic}|${filters.status}`,
  )

  const clearFilters = () => setFilters({ dateRange: 'all', topic: '', status: '' })

  const columns: TableColumn<CallRecord>[] = [
    { key: 'id', label: 'Call ID', render: (call) => <span className="font-medium text-ink-950">{call.id}</span> },
    { key: 'date', label: 'Date and time', render: (call) => formatDateTime(call.dateTime), hideOnMobile: true },
    { key: 'number', label: 'Caller number', render: (call) => <span className="tabular-nums">{call.maskedNumber}</span> },
    { key: 'district', label: 'District', render: (call) => call.district ?? '—', hideOnMobile: true },
    { key: 'topic', label: 'Topic', render: (call) => call.topic },
    { key: 'duration', label: 'Duration', render: (call) => <span className="tabular-nums">{formatDuration(call.durationSeconds)}</span>, hideOnMobile: true },
    { key: 'status', label: 'Status', render: (call) => <CallStatusBadge status={call.status} /> },
    {
      key: 'actions',
      label: 'Details',
      render: (call) => (
        <Button variant="outline" size="sm" onClick={() => setSelected(call)}>
          View
        </Button>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Call activity"
        title="Farmers and call activity"
        description="Review recent calls, topics and outcomes. Caller numbers are masked and no personal farmer records are exposed."
      />

      <div className="mt-5"><DemoNotice>Call records are sample data. A live backend must apply privacy rules before real caller numbers are stored or displayed.</DemoNotice></div>

      <div className="mt-6 grid gap-4 border border-line-200 bg-white p-5 sm:grid-cols-3">
        <SelectField
          label="Date range"
          value={filters.dateRange ?? 'all'}
          onChange={(event) => setFilters((previous) => ({ ...previous, dateRange: event.target.value as CallFilters['dateRange'] }))}
          options={[
            { value: 'all', label: 'All dates' },
            { value: 'today', label: 'Today' },
            { value: '7days', label: 'Last 7 days' },
          ]}
        />
        <SelectField
          label="Topic"
          value={filters.topic ?? ''}
          onChange={(event) => setFilters((previous) => ({ ...previous, topic: event.target.value }))}
          options={[{ value: '', label: 'All topics' }, ...topics.map((topic) => ({ value: topic, label: topic }))]}
        />
        <SelectField
          label="Call status"
          value={filters.status ?? ''}
          onChange={(event) => setFilters((previous) => ({ ...previous, status: event.target.value as CallFilters['status'] }))}
          options={[{ value: '', label: 'All statuses' }, ...statuses.map((status) => ({ value: status, label: status }))]}
        />
        <div className="sm:col-span-3">
          <Button variant="outline" onClick={clearFilters} disabled={filters.dateRange === 'all' && !filters.topic && !filters.status}>
            Clear filters
          </Button>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <p className="text-xs text-ink-400" role="status">
          {loading ? 'Loading calls…' : `${data?.length ?? 0} call${data?.length === 1 ? '' : 's'} found`}
        </p>
      </div>

      {loading ? (
        <div className="mt-3"><LoadingState label="Loading call activity…" /></div>
      ) : error ? (
        <div className="mt-3"><ErrorState message={error} onRetry={() => void reload()} /></div>
      ) : (
        <div className="mt-3">
          <DataTable
            columns={columns}
            rows={data ?? []}
            getRowKey={(call) => call.id}
            label="Recent call activity"
            emptyTitle="No calls found"
            emptyDescription="No sample calls match the selected date, topic and status filters."
            emptyAction={<Button onClick={clearFilters}>Clear filters</Button>}
          />
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Call ${selected.id}` : 'Call details'}
        description={selected ? formatDateTime(selected.dateTime) : undefined}
      >
        {selected ? (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs uppercase tracking-wide text-ink-400">Status</p>
                <div className="mt-2"><CallStatusBadge status={selected.status} /></div>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-ink-400">Answer provided</p>
                <div className="mt-2"><Badge tone={selected.answerProvided ? 'green' : 'red'}>{selected.answerProvided ? 'Yes' : 'No'}</Badge></div>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-ink-400">Caller number</p>
                <p className="mt-2 text-sm tabular-nums text-ink-800">{selected.maskedNumber}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-ink-400">District</p>
                <p className="mt-2 text-sm text-ink-800">{selected.district ?? 'Not available'}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-ink-400">Duration</p>
                <p className="mt-2 text-sm tabular-nums text-ink-800">{formatDuration(selected.durationSeconds)}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-ink-400">Topic</p>
                <p className="mt-2 text-sm text-ink-800">{selected.topic}</p>
              </div>
            </div>
            <div className="border-t border-line-200 pt-5">
              <p className="text-xs uppercase tracking-wide text-ink-400">Sample question</p>
              <p className="mt-2 text-sm leading-6 text-ink-800">{selected.sampleQuestion}</p>
              <p className="mt-4 text-xs uppercase tracking-wide text-ink-400">Conversation summary</p>
              <p className="mt-2 text-sm leading-6 text-ink-700">{selected.summary}</p>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
