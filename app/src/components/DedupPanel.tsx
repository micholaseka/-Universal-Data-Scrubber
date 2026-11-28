import { CheckCircle2, CopyCheck, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { DedupConfig, DedupResult, TableData } from '../types/shared'
import { Badge, Button, EmptyState } from './ui'

interface DedupPanelProps {
  table: TableData
  config: DedupConfig
  onChange: (config: DedupConfig) => void
  result: DedupResult | null
  keepers: Record<number, number>
  onKeeperChange: (groupIndex: number, rowIndex: number) => void
  onRun: () => void
  onApply: () => void
  busy: boolean
  removedCount: number
}

const PAGE_SIZE = 15

export function DedupPanel({
  table,
  config,
  onChange,
  result,
  keepers,
  onKeeperChange,
  onRun,
  onApply,
  busy,
  removedCount,
}: DedupPanelProps) {
  const [visible, setVisible] = useState(PAGE_SIZE)

  function toggleKey(header: string) {
    const next = config.keys.includes(header)
      ? config.keys.filter((key) => key !== header)
      : [...config.keys, header]
    onChange({ ...config, keys: next })
  }

  const groups = result?.groups ?? []
  const shown = groups.slice(0, visible)
  const duplicateRows = groups.reduce((total, group) => total + group.indices.length - 1, 0)

  return (
    <div className="space-y-6">
      {/* Configuration Box */}
      <div className="rounded-xl border border-zinc-300 bg-zinc-50 p-4 space-y-4 transition-colors dark:border-zinc-700 dark:bg-zinc-850/60">
        {/* Keys Selection */}
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600 mb-2 dark:text-zinc-300">
            Kolom Kunci Pembanding
          </label>
          <div className="flex flex-wrap gap-1.5">
            {table.headers.map((header) => {
              const isSelected = config.keys.includes(header)
              return (
                <button
                  key={header}
                  type="button"
                  onClick={() => toggleKey(header)}
                  disabled={busy}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                    isSelected
                      ? 'border-zinc-900 bg-zinc-900 text-white shadow-xs dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                      : 'border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:bg-zinc-700'
                  }`}
                >
                  <span>{header}</span>
                  {isSelected && <CheckCircle2 className="size-3 text-white dark:text-zinc-900" />}
                </button>
              )
            })}
          </div>
          <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            Pilih kolom identitas (misal Nama atau No HP). Duplikat dicari berdasarkan kolom ini.
          </p>
        </div>

        {/* Threshold Slider + Action */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-zinc-200 pt-3 dark:border-zinc-700">
          <div className="max-w-xs flex-1 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">Toleransi Kemiripan</span>
              <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                {Math.round(config.threshold * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={75}
              max={100}
              step={1}
              value={Math.round(config.threshold * 100)}
              onChange={(event) => onChange({ ...config, threshold: Number(event.target.value) / 100 })}
              className="w-full accent-zinc-900 cursor-pointer dark:accent-zinc-100"
              disabled={busy}
            />
            <div className="flex justify-between text-[10px] text-zinc-400 dark:text-zinc-500">
              <span>75% (Toleran Typo)</span>
              <span>100% (Identik)</span>
            </div>
          </div>

          <Button onClick={onRun} disabled={busy || config.keys.length === 0} size="sm">
            <CopyCheck className="size-3.5" />
            Cari Duplikat
          </Button>
        </div>
      </div>

      {/* Results View */}
      {result && groups.length === 0 && (
        <EmptyState
          title="Tidak ada duplikat ditemukan"
          description={`Tidak ada baris yang memiliki kemiripan di atas ${Math.round(config.threshold * 100)}% pada kolom terpilih.`}
        />
      )}

      {groups.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-2 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <Badge tone="amber">{groups.length} kelompok duplikat</Badge>
              <Badge tone="zinc">{duplicateRows} baris berlebih</Badge>
            </div>
            <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
              {result?.comparedPairs.toLocaleString('id-ID')} pasang data dianalisis
            </span>
          </div>

          {/* Groups list */}
          <div className="space-y-3">
            {shown.map((group, groupIndex) => {
              const keeper = keepers[groupIndex] ?? group.indices[0]
              return (
                <div key={group.indices.join('-')} className="overflow-hidden rounded-xl border border-zinc-300 bg-white transition-colors dark:border-zinc-700 dark:bg-zinc-900">
                  <div className="flex items-center justify-between border-b border-zinc-300 bg-zinc-50 px-4 py-2 dark:border-zinc-700 dark:bg-zinc-850">
                    <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                      Kelompok #{groupIndex + 1}
                    </span>
                    <Badge tone="zinc" size="xs">
                      Kemiripan {Math.round(group.maxScore * 100)}%
                    </Badge>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="border-b border-zinc-300 bg-zinc-100/60 text-[10px] uppercase tracking-wider text-zinc-600 dark:border-zinc-700 dark:bg-zinc-850/60 dark:text-zinc-400">
                          <th className="w-24 px-4 py-2 font-medium">Keputusan</th>
                          <th className="w-12 px-2 py-2 font-mono">#</th>
                          {table.headers.map((header) => (
                            <th key={header} className="px-3 py-2 font-medium">
                              {header}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {group.indices.map((rowIndex) => {
                          const isKeeper = rowIndex === keeper
                          return (
                            <tr
                              key={rowIndex}
                              className={`border-b border-zinc-200 transition-colors ${
                                isKeeper
                                  ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                                  : 'bg-white hover:bg-zinc-100/60 dark:bg-zinc-900 dark:hover:bg-zinc-800/60'
                              } dark:border-zinc-800`}
                            >
                              <td className="px-4 py-2">
                                <label className="flex items-center gap-2 cursor-pointer text-xs font-medium">
                                  <input
                                    type="radio"
                                    name={`group-${groupIndex}`}
                                    checked={isKeeper}
                                    onChange={() => onKeeperChange(groupIndex, rowIndex)}
                                    className="accent-zinc-900 dark:accent-zinc-100"
                                  />
                                  <span className={isKeeper ? 'text-emerald-800 dark:text-emerald-300' : 'text-zinc-500 dark:text-zinc-400'}>
                                    {isKeeper ? 'Pertahankan' : 'Hapus'}
                                  </span>
                                </label>
                              </td>
                              <td className="px-2 py-2 font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                                {rowIndex + 1}
                              </td>
                              {table.headers.map((_, col) => (
                                <td key={col} className="px-3 py-2 text-zinc-800 dark:text-zinc-200">
                                  {table.rows[rowIndex]?.[col] || <span className="text-zinc-300 font-light dark:text-zinc-600">—</span>}
                                </td>
                              ))}
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            })}
          </div>

          {visible < groups.length && (
            <div className="text-center pt-2">
              <Button variant="secondary" size="sm" onClick={() => setVisible((prev) => prev + PAGE_SIZE)}>
                Tampilkan {Math.min(PAGE_SIZE, groups.length - visible)} kelompok lainnya
              </Button>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200/80 pt-4 dark:border-zinc-800">
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              {removedCount > 0 ? (
                <span className="text-emerald-700 font-medium dark:text-emerald-400">{removedCount} baris telah dihapus dari tabel kerja.</span>
              ) : (
                'Data asli di memori belum berkurang sebelum Anda klik tombol.'
              )}
            </span>

            <Button variant="danger" size="sm" onClick={onApply} disabled={busy || duplicateRows === 0}>
              <Trash2 className="size-3.5" />
              Hapus {duplicateRows} Baris Duplikat
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
