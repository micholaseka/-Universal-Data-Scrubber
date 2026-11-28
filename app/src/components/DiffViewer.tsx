import { ArrowRightLeft, Check, SplitSquareHorizontal } from 'lucide-react'
import { useState } from 'react'
import type { DiffConfig, TableData } from '../types/shared'
import { pairKey, type DiffViewData } from '../lib/diffView'
import { VirtualDataTable } from './VirtualDataTable'
import { Badge, Button, EmptyState } from './ui'

export type DiffTab = 'exact' | 'fuzzy' | 'onlyA' | 'onlyB'

interface DiffViewerProps {
  a: TableData
  b: TableData
  config: DiffConfig
  onChange: (config: DiffConfig) => void
  view: DiffViewData | null
  onOverride: (pairKey: string, value: 'match' | 'split' | null) => void
  onRun: () => void
  onExport: (tab: DiffTab) => void
  busy: boolean
}

const PAGE_SIZE = 20

function KeyPicker({
  label,
  headers,
  selected,
  onToggle,
  disabled,
}: {
  label: string
  headers: string[]
  selected: string[]
  onToggle: (header: string) => void
  disabled: boolean
}) {
  return (
    <div>
      <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {headers.map((header) => (
          <label
            key={header}
            className={`flex cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
              selected.includes(header) ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <input type="checkbox" className="sr-only" checked={selected.includes(header)} onChange={() => onToggle(header)} disabled={disabled} />
            {header}
          </label>
        ))}
      </div>
    </div>
  )
}

export function DiffViewer({ a, b, config, onChange, view, onOverride, onRun, onExport, busy }: DiffViewerProps) {
  const [tab, setTab] = useState<DiffTab>('fuzzy')
  const [visible, setVisible] = useState(PAGE_SIZE)

  function toggleKey(side: 'A' | 'B', header: string) {
    if (side === 'A') {
      const keysA = config.keysA.includes(header) ? config.keysA.filter((key) => key !== header) : [...config.keysA, header]
      onChange({ ...config, keysA })
    } else {
      const keysB = config.keysB.includes(header) ? config.keysB.filter((key) => key !== header) : [...config.keysB, header]
      onChange({ ...config, keysB })
    }
  }

  const tabs: Array<{ id: DiffTab; label: string; count: number; tone: 'emerald' | 'amber' | 'slate' }> = [
    { id: 'exact', label: 'Cocok persis', count: view?.exact.length ?? 0, tone: 'emerald' },
    { id: 'fuzzy', label: 'Mirip / perlu cek', count: view?.fuzzy.length ?? 0, tone: 'amber' },
    { id: 'onlyA', label: 'Hanya di A', count: view?.onlyA.length ?? 0, tone: 'slate' },
    { id: 'onlyB', label: 'Hanya di B', count: view?.onlyB.length ?? 0, tone: 'slate' },
  ]

  const activePairs = tab === 'exact' ? view?.exact ?? [] : tab === 'fuzzy' ? view?.fuzzy ?? [] : []
  const activeIndices = tab === 'onlyA' ? view?.onlyA ?? [] : tab === 'onlyB' ? view?.onlyB ?? [] : []
  const sourceTable = tab === 'onlyB' ? b : a

  return (
    <div className="space-y-4 px-5 py-4">
      <div className="grid gap-4 md:grid-cols-2">
        <KeyPicker label="Kunci Daftar A" headers={a.headers} selected={config.keysA} onToggle={(header) => toggleKey('A', header)} disabled={busy} />
        <KeyPicker label="Kunci Daftar B" headers={b.headers} selected={config.keysB} onToggle={(header) => toggleKey('B', header)} disabled={busy} />
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <label className="min-w-56 flex-1 space-y-1">
          <span className="flex items-center justify-between text-[11px] font-medium text-slate-500">
            Ambang "mirip"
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
        </label>
        <Button onClick={onRun} disabled={busy || config.keysA.length === 0 || config.keysB.length === 0}>
          <ArrowRightLeft className="size-3.5" aria-hidden />
          Bandingkan daftar
        </Button>
      </div>

      {view && (
        <>
          <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id)
                  setVisible(PAGE_SIZE)
                }}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                  tab === item.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {item.label}
                <span className={`rounded-full px-1.5 text-[10px] ${tab === item.id ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-600'}`}>
                  {item.count.toLocaleString('id-ID')}
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500">
              {tab === 'fuzzy'
                ? 'Konfirmasi manual: anggap cocok, atau pisahkan ke daftar masing-masing.'
                : tab === 'exact'
                  ? 'Baris A yang punya pasangan persis di B.'
                  : `Baris yang hanya ada di Daftar ${tab === 'onlyA' ? 'A' : 'B'}.`}
            </p>
            <Button variant="secondary" size="sm" onClick={() => onExport(tab)}>
              Ekspor tab ini
            </Button>
          </div>

          {tab === 'fuzzy' ? (
            view.fuzzy.length === 0 ? (
              <EmptyState title="Tidak ada pasangan mirip" description="Semua pasangan masuk kategori cocok persis, atau tidak ada yang melewati ambang." />
            ) : (
              <div className="space-y-3">
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
                        <th className="px-3 py-2 font-medium">Daftar A</th>
                        <th className="px-3 py-2 font-medium">Daftar B</th>
                        <th className="w-20 px-3 py-2 font-medium">Skor</th>
                        <th className="w-56 px-3 py-2 font-medium">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {view.fuzzy.slice(0, visible).map((pair) => (
                        <tr key={pairKey(pair)} className="border-t border-slate-100">
                          <td className="px-3 py-2 align-top text-slate-700">
                            <div className="font-medium">{config.keysA.map((key) => a.rows[pair.a]?.[a.headers.indexOf(key)]).filter(Boolean).join(' · ') || '—'}</div>
                            <div className="text-[10px] text-slate-400">baris {pair.a + 1}</div>
                          </td>
                          <td className="px-3 py-2 align-top text-slate-700">
                            <div className="font-medium">{config.keysB.map((key) => b.rows[pair.b]?.[b.headers.indexOf(key)]).filter(Boolean).join(' · ') || '—'}</div>
                            <div className="text-[10px] text-slate-400">baris {pair.b + 1}</div>
                          </td>
                          <td className="px-3 py-2 align-top">
                            <Badge tone="amber">{Math.round(pair.score * 100)}%</Badge>
                          </td>
                          <td className="px-3 py-2 align-top">
                            <div className="flex flex-wrap gap-1.5">
                              <Button size="sm" variant="secondary" onClick={() => onOverride(pairKey(pair), 'match')}>
                                <Check className="size-3" aria-hidden />
                                Anggap cocok
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => onOverride(pairKey(pair), 'split')}>
                                <SplitSquareHorizontal className="size-3" aria-hidden />
                                Pisahkan
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {visible < view.fuzzy.length && (
                  <Button variant="secondary" onClick={() => setVisible((current) => current + PAGE_SIZE)}>
                    Muat {Math.min(PAGE_SIZE, view.fuzzy.length - visible)} lagi
                  </Button>
                )}
              </div>
            )
          ) : activePairs.length > 0 ? (
            <VirtualDataTable
              headers={a.headers}
              rows={activePairs.map((pair) => a.rows[pair.a] ?? [])}
            />
          ) : activeIndices.length > 0 ? (
            <VirtualDataTable headers={sourceTable.headers} rows={activeIndices.map((index) => sourceTable.rows[index] ?? [])} />
          ) : (
            <EmptyState title="Tab ini kosong" description="Tidak ada baris yang masuk kategori ini." />
          )}
        </>
      )}
    </div>
  )
}
