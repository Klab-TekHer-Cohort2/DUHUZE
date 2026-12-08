import { Search, X } from 'lucide-react'
import type { InputHTMLAttributes } from 'react'

interface SearchInputProps extends InputHTMLAttributes<HTMLInputElement> {
  onClear?: () => void
}

export function SearchInput({ onClear, className = '', value, ...props }: SearchInputProps) {
  return (
    <div className={`relative ${className}`}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
      />
      <input className="field-control pl-9" value={value} {...props} />
      {value && onClear ? (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear search"
          className="focus-ring absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-400 hover:bg-sand-100 hover:text-ink-800"
        >
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  )
}
