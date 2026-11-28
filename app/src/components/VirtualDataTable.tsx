import { useVirtualizer } from '@tanstack/react-virtual'
import { useRef } from 'react'
import type { Row } from '../types/shared'
import { cx } from './ui'

interface VirtualDataTableProps {
  headers: string[]
  rows: Row[]
  height?: number
  emptyLabel?: string
  highlightRows?: Set<number>
}

const ROW_HEIGHT = 34

export function VirtualDataTable({ headers, rows, height = 420, emptyLabel = 'Belum ada data.', highlightRows }: VirtualDataTableProps) {
  const parentRef = useRef<HTMLDivElement>(null)
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 8,
  })

  if (headers.length === 0) {
    return <p className="px-5 py-8 text-center text-sm text-slate-500">{emptyLabel}</p>
  }

  const template = `3.5rem repeat(${headers.length}, minmax(9rem, 1fr))`

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200">
      <div ref={parentRef} className="overflow-auto bg-white" style={{ height }}>
        <div className="min-w-full" style={{ width: `max(100%, ${headers.length * 9 + 3.5}rem)` }}>
          <div
            className="sticky top-0 z-10 grid border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"
            style={{ gridTemplateColumns: template }}
          >
            <div className="px-2 py-2 text-right tabular-nums">#</div>
            {headers.map((header, index) => (
              <div key={`${header}-${index}`} className="truncate border-l border-slate-200 px-3 py-2" title={header}>
                {header}
              </div>
            ))}
          </div>

          <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
            {virtualizer.getVirtualItems().map((item) => {
              const row = rows[item.index]
              const highlighted = highlightRows?.has(item.index)
              return (
                <div
                  key={item.key}
                  className={cx(
                    'absolute left-0 top-0 grid w-full border-b border-slate-100 text-xs',
                    highlighted ? 'bg-amber-50' : item.index % 2 === 1 ? 'bg-slate-50/50' : 'bg-white',
                  )}
                  style={{ gridTemplateColumns: template, height: item.size, transform: `translateY(${item.start}px)` }}
                >
                  <div className="px-2 py-2 text-right font-mono text-[11px] tabular-nums text-slate-400">{item.index + 1}</div>
                  {headers.map((_, column) => {
                    const value = row[column] ?? ''
                    return (
                      <div key={column} className="truncate border-l border-slate-100 px-3 py-2 text-slate-700" title={value}>
                        {value || <span className="text-slate-300">—</span>}
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-500">
        <span>
          {rows.length.toLocaleString('id-ID')} baris · {headers.length} kolom
        </span>
        <span>Virtual scroll aktif</span>
      </div>
    </div>
  )
}
