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

const ROW_HEIGHT = 36

export function VirtualDataTable({ headers, rows, height = 440, emptyLabel = 'Belum ada data.', highlightRows }: VirtualDataTableProps) {
  const parentRef = useRef<HTMLDivElement>(null)
  const virtualizer = useVirtualizer({
    count: rows.length,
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
          <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
            {virtualizer.getVirtualItems().map((item) => {
              const row = rows[item.index]
              const highlighted = highlightRows?.has(item.index)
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
                    {item.index + 1}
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
        </div>
      </div>

      {/* Footer info */}
      <div className="flex items-center justify-between border-t border-zinc-100 bg-zinc-50/50 px-4 py-2 text-[11px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
        <span className="font-medium">
          {rows.length.toLocaleString('id-ID')} baris · {headers.length} kolom
        </span>
        <span className="text-zinc-400 text-[10px] dark:text-zinc-500">
          Rendering virtual aktif (60 FPS)
        </span>
      </div>
    </div>
  )
}
