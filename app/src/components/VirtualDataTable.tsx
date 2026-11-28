import { useVirtualizer } from '@tanstack/react-virtual'
import { Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Row } from '../types/shared'
import { cx } from './ui'

interface VirtualDataTableProps {
  headers: string[]
  rows: Row[]
  height?: number
  emptyLabel?: string
  highlightRows?: Set<number>
  searchable?: boolean
  searchQuery?: string
  onSearchChange?: (query: string) => void
}

const ROW_HEIGHT = 36

export function VirtualDataTable({
  headers,
  rows,
  height = 440,
  emptyLabel = 'Belum ada data.',
  highlightRows,
  searchable = true,
  searchQuery: externalSearchQuery,
  onSearchChange,
}: VirtualDataTableProps) {
  const [internalQuery, setInternalQuery] = useState('')
  const query = externalSearchQuery !== undefined ? externalSearchQuery : internalQuery

  const handleQueryChange = (val: string) => {
    if (externalSearchQuery === undefined) {
      setInternalQuery(val)
    }
    onSearchChange?.(val)
  }

  const filteredRows = useMemo(() => {
    const trimmed = query.trim().toLowerCase()
    if (!trimmed) {
      return rows.map((row, index) => ({ row, originalIndex: index }))
    }
    return rows
      .map((row, index) => ({ row, originalIndex: index }))
      .filter(({ row }) =>
        row.some((cell) => (cell ?? '').toLowerCase().includes(trimmed)),
      )
  }, [rows, query])

  const parentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    parentRef.current?.scrollTo({ top: 0 })
  }, [query])

  const virtualizer = useVirtualizer({
    count: filteredRows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 10,
  })

  if (headers.length === 0) {
    return <p className="px-5 py-12 text-center text-xs text-zinc-400 dark:text-zinc-500">{emptyLabel}</p>
  }

  const template = `3.5rem repeat(${headers.length}, minmax(10rem, 1fr))`

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200/90 bg-white transition-colors dark:border-zinc-800 dark:bg-zinc-900">
      {searchable && (
        <div className="flex items-center justify-end border-b border-zinc-100 bg-zinc-50/40 px-3 py-1.5 transition-colors dark:border-zinc-800 dark:bg-zinc-900/40">
          <div className="relative w-64 max-w-full">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="Cari di tabel…"
              className="w-full rounded-lg border border-zinc-200 bg-white py-1.5 pr-8 pl-8 text-xs text-zinc-800 placeholder:text-zinc-400 transition-colors focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:border-zinc-700/80 dark:bg-zinc-800/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-300 dark:focus:ring-zinc-300"
            />
            {query && (
              <button
                type="button"
                onClick={() => handleQueryChange('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-zinc-400 hover:text-zinc-600 focus:outline-none dark:text-zinc-500 dark:hover:text-zinc-300"
                aria-label="Bersihkan pencarian"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      <div ref={parentRef} className="overflow-auto" style={{ height }}>
        <div className="min-w-full" style={{ width: `max(100%, ${headers.length * 10 + 3.5}rem)` }}>
          {/* Header */}
          <div
            className="sticky top-0 z-10 grid border-b border-zinc-200 bg-zinc-50/95 backdrop-blur-xs text-[11px] font-semibold text-zinc-600 uppercase tracking-wider transition-colors dark:border-zinc-800 dark:bg-zinc-900/95 dark:text-zinc-400"
            style={{ gridTemplateColumns: template }}
          >
            <div className="px-2.5 py-2.5 text-right font-mono text-zinc-400 dark:text-zinc-500">#</div>
            {headers.map((header, index) => (
              <div key={`${header}-${index}`} className="truncate border-l border-zinc-200/60 px-3.5 py-2.5 dark:border-zinc-800" title={header}>
                {header}
              </div>
            ))}
          </div>

          {/* Virtual body */}
          {filteredRows.length === 0 ? (
            <div className="px-5 py-12 text-center text-xs text-zinc-400 dark:text-zinc-500">
              {query.trim() ? 'Tidak ada data yang cocok dengan pencarian.' : emptyLabel}
            </div>
          ) : (
            <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
              {virtualizer.getVirtualItems().map((item) => {
                const { row, originalIndex } = filteredRows[item.index]
                const highlighted = highlightRows?.has(originalIndex) || highlightRows?.has(item.index)
                return (
                  <div
                    key={item.key}
                    className={cx(
                      'absolute left-0 top-0 grid w-full border-b border-zinc-100 text-xs transition-colors hover:bg-zinc-50/80 dark:border-zinc-800/60 dark:hover:bg-zinc-800/50',
                      highlighted
                        ? 'bg-amber-50/80 dark:bg-amber-950/40'
                        : item.index % 2 === 1
                          ? 'bg-zinc-50/30 dark:bg-zinc-900/40'
                          : 'bg-white dark:bg-zinc-900',
                    )}
                    style={{ gridTemplateColumns: template, height: item.size, transform: `translateY(${item.start}px)` }}
                  >
                    <div className="px-2.5 py-2 text-right font-mono text-[11px] tabular-nums text-zinc-400 select-none dark:text-zinc-500">
                      {originalIndex + 1}
                    </div>
                    {headers.map((_, column) => {
                      const value = row[column] ?? ''
                      return (
                        <div
                          key={column}
                          className="truncate border-l border-zinc-100 px-3.5 py-2 text-zinc-800 dark:border-zinc-800/60 dark:text-zinc-200"
                          title={value}
                        >
                          {value || <span className="text-zinc-300 font-light dark:text-zinc-600">—</span>}
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Footer info */}
      <div className="flex items-center justify-between border-t border-zinc-100 bg-zinc-50/50 px-4 py-2 text-[11px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
        <span className="font-medium">
          {query.trim()
            ? `${filteredRows.length.toLocaleString('id-ID')} dari ${rows.length.toLocaleString('id-ID')} baris cocok · ${headers.length} kolom`
            : `${rows.length.toLocaleString('id-ID')} baris · ${headers.length} kolom`}
        </span>
        <span className="text-zinc-400 text-[10px] dark:text-zinc-500">
          Rendering virtual aktif (60 FPS)
        </span>
      </div>
    </div>
  )
}
