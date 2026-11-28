import { AlertTriangle, CopyCheck } from 'lucide-react'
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

const PAGE_SIZE = 20

export function DedupPanel({ table, config, onChange, result, keepers, onKeeperChange, onRun, onApply, busy, removedCount }: DedupPanelProps) {
  const [visible, setVisible] = useState(PAGE_SIZE)

  function toggleKey(header: string) {
    const next = config.keys.includes(header) ? config.keys.filter((key) => key !== header) : [...config.keys, header]
    onChange({ ...config, keys: next })
  }

  const groups = result?.groups ?? []
  const shown = groups.slice(0, visible)
  const duplicateRows = groups.reduce((total, group) => total + group.indices.length - 1, 0)

  return (
    <div className="space-y-4 px-5 py-4">
      <div>
        <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-slate-500">Kolom kunci pembanding</p>
        <div className="flex flex-wrap gap-2">
          {table.headers.map((header) => (
            <label
              key={header}
              className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors ${
                config.keys.includes(header) ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <input type="checkbox" className="sr-only" checked={config.keys.includes(header)} onChange={() => toggleKey(header)} disabled={busy} />
              {header}
            </label>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] text-slate-400">Pilih 1 atau lebih. Gabungan beberapa kolom membuat pencocokan lebih ketat.</p>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <label className="min-w-56 flex-1 space-y-1">
          <span className="flex items-center justify-between text-[11px] font-medium text-slate-500">
            Ambang kemiripan
            <span className="font-mono text-slate-700">{Math.round(config.threshold * 100)}%</span>
          </span>
          <input
            type="range"
            min={75}
            max={100}
            step={1}
            value={Math.round(config.threshold * 100)}
            onChange={(event) => onChange({ ...config, threshold: Number(event.target.value) / 100 })}
            className="w-full accent-slate-900"
            disabled={busy}
          />
          <span className="flex justify-between text-[10px] text-slate-400">
            <span>75% — toleran salah ketik</span>
            <span>100% — identik</span>
          </span>
        </label>
        <Button onClick={onRun} disabled={busy || config.keys.length === 0}>
          <CopyCheck className="size-3.5" aria-hidden />
          Cari duplikat
        </Button>
      </div>

      {config.keys.length === 0 && <p className="text-xs text-amber-700">Pilih minimal satu kolom kunci dulu.</p>}

      {result && groups.length === 0 && (
        <EmptyState title="Tidak ada duplikat" description="Tidak ada baris yang melewati ambang kemiripan dengan kunci yang dipilih." />
      )}

      {groups.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <Badge tone="amber">
              <AlertTriangle className="size-3" aria-hidden />
              {groups.length} kelompok duplikat
            </Badge>
            <span>{duplicateRows} baris berlebih</span>
            <span className="text-slate-400">· {result?.comparedPairs.toLocaleString('id-ID')} pasangan dibandingkan</span>
          </div>

          {shown.map((group, groupIndex) => {
            const keeper = keepers[groupIndex] ?? group.indices[0]
            return (
              <div key={group.indices.join('-')} className="overflow-hidden rounded-lg border border-slate-200">
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
                  <p className="text-xs font-semibold text-slate-700">Kelompok {groupIndex + 1}</p>
                  <div className="flex items-center gap-2">
                    <Badge tone="slate">kemiripan {Math.round(group.maxScore * 100)}%</Badge>
                    <Badge tone="emerald">{group.indices.length - 1} akan dihapus</Badge>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-white text-left text-[11px] uppercase tracking-wide text-slate-400">
                        <th className="w-24 px-3 py-1.5 font-medium">Simpan</th>
                        <th className="w-12 px-2 py-1.5 font-medium">#</th>
                        {table.headers.map((header) => (
                          <th key={header} className="whitespace-nowrap px-3 py-1.5 font-medium">
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {group.indices.map((rowIndex) => {
                        const isKeeper = rowIndex === keeper
                        return (
                          <tr key={rowIndex} className={isKeeper ? 'bg-emerald-50/60' : 'bg-white'}>
                            <td className="px-3 py-1.5">
                              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-600">
                                <input
                                  type="radio"
                                  name={`group-${groupIndex}`}
                                  checked={isKeeper}
                                  onChange={() => onKeeperChange(groupIndex, rowIndex)}
                                  className="accent-emerald-600"
                                />
                                {isKeeper ? 'Disimpan' : 'Hapus'}
                              </label>
                            </td>
                            <td className="px-2 py-1.5 font-mono text-[11px] text-slate-400">{rowIndex + 1}</td>
                            {table.headers.map((_, column) => (
                              <td key={column} className="whitespace-nowrap px-3 py-1.5 text-slate-700">
                                {table.rows[rowIndex]?.[column] || <span className="text-slate-300">—</span>}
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

          {visible < groups.length && (
            <Button variant="secondary" onClick={() => setVisible((current) => current + PAGE_SIZE)}>
              Muat {Math.min(PAGE_SIZE, groups.length - visible)} kelompok lagi
            </Button>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
            <p className="text-xs text-slate-500">
              {removedCount > 0 ? `${removedCount} baris sudah dihapus dari data kerja.` : 'Belum ada yang dihapus.'}
            </p>
            <Button onClick={onApply} disabled={busy}>
              Hapus {duplicateRows} baris duplikat
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
