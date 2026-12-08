import type { ReactNode } from 'react'
import { EmptyState } from './EmptyState'

export interface TableColumn<T> {
  key: string
  label: string
  render: (row: T) => ReactNode
  className?: string
  hideOnMobile?: boolean
}

interface DataTableProps<T> {
  columns: TableColumn<T>[]
  rows: T[]
  getRowKey: (row: T) => string
  label: string
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: ReactNode
}

export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  label,
  emptyTitle = 'Nothing to show',
  emptyDescription = 'There are no records matching the current filters.',
  emptyAction,
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
  }

  return (
    <div className="overflow-x-auto border border-line-200 bg-white">
      <table className="w-full min-w-[680px] border-collapse text-left text-sm">
        <caption className="sr-only">{label}</caption>
        <thead className="bg-sand-100 text-xs uppercase tracking-wide text-ink-600">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={`border-b border-line-200 px-4 py-3 font-medium ${column.className ?? ''} ${
                  column.hideOnMobile ? 'hidden md:table-cell' : ''
                }`}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line-100">
          {rows.map((row) => (
            <tr key={getRowKey(row)} className="align-top hover:bg-sand-50">
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={`px-4 py-3 text-ink-800 ${column.className ?? ''} ${
                    column.hideOnMobile ? 'hidden md:table-cell' : ''
                  }`}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
