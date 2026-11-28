import { ArrowRightLeft, Check, Download, SplitSquareHorizontal, Wand2 } from 'lucide-react'
import { useState } from 'react'
import type { DiffConfig, TableData } from '../types/shared'
import { pairKey, type DiffViewData } from '../lib/diffView'
import { VirtualDataTable } from './VirtualDataTable'
import { Badge, Button, EmptyState, Tabs } from './ui'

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

function KeySelector({
  title,
  headers,
  selected,
  onToggle,
  disabled,
}: {
  title: string
  headers: string[]
  selected: string[]
  onToggle: (header: string) => void
  disabled: boolean
}) {
  return (
    <div>
      <span className="block text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mb-2 dark:text-zinc-400">
        {title}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {headers.map((header) => {
          const isSelected = selected.includes(header)
          return (
            <button
              key={header}
              type="button"
              onClick={() => onToggle(header)}
              disabled={disabled}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-all ${
                isSelected
                  ? 'border-zinc-900 bg-zinc-900 text-white shadow-xs dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                  : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:bg-zinc-700'
              }`}
            >
              {header}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function DiffViewer({ a, b, config, onChange, view, onOverride, onRun, onExport, busy }: DiffViewerProps) {
  const [tab, setTab] = useState<DiffTab>('fuzzy')
  const [visible, setVisible] = useState(PAGE_SIZE)

  function toggleKey(side: 'A' | 'B', header: string) {
    if (side === 'A') {
      const keysA = config.keysA.includes(header)
        ? config.keysA.filter((key) => key !== header)
        : [...config.keysA, header]
      onChange({ ...config, keysA })
    } else {
      const keysB = config.keysB.includes(header)
        ? config.keysB.filter((key) => key !== header)
        : [...config.keysB, header]
      onChange({ ...config, keysB })
    }
  }

  function autoMatchKeys() {
    const common = a.headers.filter((hA) =>
      b.headers.some((hB) => hB.toLowerCase().trim() === hA.toLowerCase().trim()),
    )
    if (common.length > 0) {
      const matchB = common.map(
        (cA) => b.headers.find((hB) => hB.toLowerCase().trim() === cA.toLowerCase().trim())!,
      )
      onChange({ ...config, keysA: common, keysB: matchB })
    }
  }

  const tabs: Array<{ id: DiffTab; label: string; badge: number }> = [
    { id: 'exact', label: 'Cocok Persis', badge: view?.exact.length ?? 0 },
    { id: 'fuzzy', label: 'Perlu Cek (Mirip)', badge: view?.fuzzy.length ?? 0 },
    { id: 'onlyA', label: 'Hanya di A', badge: view?.onlyA.length ?? 0 },
    { id: 'onlyB', label: 'Hanya di B', badge: view?.onlyB.length ?? 0 },
  ]

  const activePairs = tab === 'exact' ? view?.exact ?? [] : tab === 'fuzzy' ? view?.fuzzy ?? [] : []
  const activeIndices = tab === 'onlyA' ? view?.onlyA ?? [] : tab === 'onlyB' ? view?.onlyB ?? [] : []
  const sourceTable = tab === 'onlyB' ? b : a

  return (
    <div className="space-y-6">
      {/* Key Mapping Box */}
      <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/40 p-4 space-y-4 transition-colors dark:border-zinc-800 dark:bg-zinc-800/40">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200/60 pb-2.5 dark:border-zinc-750">
          <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Pilih Kolom Pembanding (Kunci)</span>
          <Button variant="secondary" size="xs" onClick={autoMatchKeys} disabled={busy}>
            <Wand2 className="size-3 text-zinc-500 dark:text-zinc-400" />
            Samakan Kunci Otomatis
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <KeySelector
            title="Kunci Daftar A"
            headers={a.headers}
            selected={config.keysA}
            onToggle={(h) => toggleKey('A', h)}
            disabled={busy}
          />
          <KeySelector
            title="Kunci Daftar B"
            headers={b.headers}
            selected={config.keysB}
            onToggle={(h) => toggleKey('B', h)}
            disabled={busy}
          />
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-zinc-200/60 pt-3 dark:border-zinc-750">
          <div className="max-w-xs flex-1 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">Ambang Kemiripan</span>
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
              onChange={(e) => onChange({ ...config, threshold: Number(e.target.value) / 100 })}
              className="w-full accent-zinc-900 cursor-pointer dark:accent-zinc-100"
              disabled={busy}
            />
          </div>

          <Button
            size="sm"
            onClick={onRun}
            disabled={busy || config.keysA.length === 0 || config.keysB.length === 0}
          >
            <ArrowRightLeft className="size-3.5" />
            Bandingkan Sekarang
          </Button>
        </div>
      </div>

      {/* Tabs and Views */}
      {view && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 pb-2 dark:border-zinc-800">
            <Tabs tabs={tabs} active={tab} onChange={(t) => { setTab(t); setVisible(PAGE_SIZE); }} />

            <Button variant="secondary" size="xs" onClick={() => onExport(tab)}>
              <Download className="size-3" />
              Ekspor Tab {tab === 'exact' ? 'Cocok' : tab === 'fuzzy' ? 'Perlu Cek' : tab === 'onlyA' ? 'Hanya A' : 'Hanya B'}
            </Button>
          </div>

          {tab === 'fuzzy' ? (
            view.fuzzy.length === 0 ? (
              <EmptyState
                title="Tidak ada data perlu konfirmasi"
                description="Semua data antara Daftar A dan B sudah terklasifikasi sebagai cocok persis atau berdiri sendiri."
              />
            ) : (
              <div className="space-y-3">
                <div className="overflow-hidden rounded-xl border border-zinc-200/90 bg-white transition-colors dark:border-zinc-800 dark:bg-zinc-900">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-zinc-100 bg-zinc-50/70 text-[10px] uppercase tracking-wider text-zinc-400 dark:border-zinc-800 dark:bg-zinc-850/80 dark:text-zinc-500">
                        <th className="px-4 py-2.5 font-medium">Baris di Daftar A</th>
                        <th className="px-4 py-2.5 font-medium">Baris di Daftar B</th>
                        <th className="w-20 px-3 py-2.5 font-medium text-center">Skor</th>
                        <th className="w-48 px-4 py-2.5 font-medium text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {view.fuzzy.slice(0, visible).map((pair) => (
                        <tr key={pairKey(pair)} className="hover:bg-zinc-50/50 transition-colors dark:hover:bg-zinc-800/40">
                          <td className="px-4 py-3 align-top">
                            <div className="font-semibold text-zinc-800 dark:text-zinc-200">
                              {config.keysA.map((key) => a.rows[pair.a]?.[a.headers.indexOf(key)]).filter(Boolean).join(' · ') || '—'}
                            </div>
                            <div className="text-[10px] text-zinc-400 font-mono mt-0.5 dark:text-zinc-500">Baris #{pair.a + 1}</div>
                          </td>
                          <td className="px-4 py-3 align-top">
                            <div className="font-semibold text-zinc-800 dark:text-zinc-200">
                              {config.keysB.map((key) => b.rows[pair.b]?.[b.headers.indexOf(key)]).filter(Boolean).join(' · ') || '—'}
                            </div>
                            <div className="text-[10px] text-zinc-400 font-mono mt-0.5 dark:text-zinc-500">Baris #{pair.b + 1}</div>
                          </td>
                          <td className="px-3 py-3 align-top text-center">
                            <Badge tone="amber">{Math.round(pair.score * 100)}%</Badge>
                          </td>
                          <td className="px-4 py-3 align-top text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                size="xs"
                                variant="secondary"
                                onClick={() => onOverride(pairKey(pair), 'match')}
                                title="Anggap cocok persis"
                              >
                                <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                                Cocok
                              </Button>
                              <Button
                                size="xs"
                                variant="ghost"
                                onClick={() => onOverride(pairKey(pair), 'split')}
                                title="Pisahkan (bukan orang yang sama)"
                              >
                                <SplitSquareHorizontal className="size-3 text-zinc-500 dark:text-zinc-400" />
                                Pisah
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {visible < view.fuzzy.length && (
                  <div className="text-center pt-2">
                    <Button variant="secondary" size="sm" onClick={() => setVisible((prev) => prev + PAGE_SIZE)}>
                      Tampilkan {Math.min(PAGE_SIZE, view.fuzzy.length - visible)} lainnya
                    </Button>
                  </div>
                )}
              </div>
            )
          ) : activePairs.length > 0 ? (
            <VirtualDataTable
              headers={a.headers}
              rows={activePairs.map((pair) => a.rows[pair.a] ?? [])}
            />
          ) : activeIndices.length > 0 ? (
            <VirtualDataTable
              headers={sourceTable.headers}
              rows={activeIndices.map((index) => sourceTable.rows[index] ?? [])}
            />
          ) : (
            <EmptyState title="Tab ini kosong" description="Tidak ada baris data yang cocok dengan kriteria ini." />
          )}
        </div>
      )}
    </div>
  )
}
