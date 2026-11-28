import { ArrowRightLeft, FileSpreadsheet, ShieldCheck, X } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { DedupPanel } from './components/DedupPanel'
import { DiffViewer, type DiffTab } from './components/DiffViewer'
import { ExportBar } from './components/ExportBar'
import { FileDropzone } from './components/FileDropzone'
import { NormalizerPanel } from './components/NormalizerPanel'
import { PresetBar } from './components/PresetBar'
import { PrivacyBadge } from './components/PrivacyBadge'
import { VirtualDataTable } from './components/VirtualDataTable'
import { Badge, Button, Card, SectionHeader, cx } from './components/ui'
import { resolveDiff } from './lib/diffView'
import { copyTsvToClipboard, downloadCsv, downloadXlsx, suggestFilename } from './lib/export'
import { defaultRule } from './lib/normalizers'
import { workerClient } from './lib/workerClient'
import type {
  AppMode,
  CleanConfig,
  ColumnRule,
  DedupConfig,
  DedupResult,
  DiffConfig,
  DiffResult,
  ParseResult,
  ParseSource,
  PresetConfig,
  PresetRecord,
  TableData,
} from './types/shared'

function initCleanConfig(headers: string[]): CleanConfig {
  const columns: Record<string, ColumnRule> = {}
  for (const header of headers) columns[header] = defaultRule()
  return { columns }
}

function keyValues(table: TableData, rowIndex: number, keys: string[]): string[] {
  const row = table.rows[rowIndex] ?? []
  return keys.map((key) => row[table.headers.indexOf(key)] ?? '')
}

export default function App() {
  const [mode, setMode] = useState<AppMode>('clean')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Clean mode
  const [original, setOriginal] = useState<TableData | null>(null)
  const [table, setTable] = useState<TableData | null>(null)
  const [fileName, setFileName] = useState('')
  const [showDropzone, setShowDropzone] = useState(true)
  const [cleanConfig, setCleanConfig] = useState<CleanConfig>({ columns: {} })
  const [dirty, setDirty] = useState(false)
  const [dedupConfig, setDedupConfig] = useState<DedupConfig>({ keys: [], threshold: 0.85 })
  const [dedupResult, setDedupResult] = useState<DedupResult | null>(null)
  const [keepers, setKeepers] = useState<Record<number, number>>({})
  const [removedCount, setRemovedCount] = useState(0)

  // Diff mode
  const [tableA, setTableA] = useState<TableData | null>(null)
  const [tableB, setTableB] = useState<TableData | null>(null)
  const [nameA, setNameA] = useState('')
  const [nameB, setNameB] = useState('')
  const [diffConfig, setDiffConfig] = useState<DiffConfig>({ keysA: [], keysB: [], threshold: 0.85 })
  const [diffResult, setDiffResult] = useState<DiffResult | null>(null)
  const [overrides, setOverrides] = useState<Record<string, 'match' | 'split'>>({})

  const diffView = useMemo(() => (diffResult ? resolveDiff(diffResult, overrides) : null), [diffResult, overrides])

  async function run<T>(task: () => Promise<T>): Promise<T | null> {
    setBusy(true)
    setError(null)
    try {
      return await task()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Terjadi kesalahan yang tidak diketahui.')
      return null
    } finally {
      setBusy(false)
    }
  }

  async function handleParse(target: 'clean' | 'A' | 'B', source: ParseSource, headerRow: number) {
    const parsed = await run(() => workerClient.request<ParseResult>('parse', { source, headerRow }))
    if (!parsed) return

    if (target === 'clean') {
      setOriginal(parsed.table)
      setTable(parsed.table)
      setFileName(source.name)
      setCleanConfig(initCleanConfig(parsed.table.headers))
      setDedupConfig({ keys: [], threshold: 0.85 })
      setDedupResult(null)
      setKeepers({})
      setRemovedCount(0)
      setDirty(false)
      setShowDropzone(false)
      setNotice(`${parsed.totalRows.toLocaleString('id-ID')} baris dimuat dari ${source.name}.`)
    } else if (target === 'A') {
      setTableA(parsed.table)
      setNameA(source.name)
      setDiffConfig((current) => ({ ...current, keysA: [] }))
      setDiffResult(null)
      setOverrides({})
      setNotice(`Daftar A: ${parsed.totalRows.toLocaleString('id-ID')} baris.`)
    } else {
      setTableB(parsed.table)
      setNameB(source.name)
      setDiffConfig((current) => ({ ...current, keysB: [] }))
      setDiffResult(null)
      setOverrides({})
      setNotice(`Daftar B: ${parsed.totalRows.toLocaleString('id-ID')} baris.`)
    }
  }

  async function applyClean() {
    if (!original) return
    const result = await run(() => workerClient.request<TableData>('normalize', { table: original, config: cleanConfig }))
    if (!result) return
    setTable(result)
    setDirty(false)
    setDedupResult(null)
    setKeepers({})
    setRemovedCount(0)
    setNotice('Aturan pembersihan diterapkan.')
  }

  function resetClean() {
    setTable(original)
    setDirty(false)
    setDedupResult(null)
    setKeepers({})
    setRemovedCount(0)
    setNotice('Data dikembalikan ke kondisi asli.')
  }

  async function findDuplicates() {
    if (!table) return
    const result = await run(() => workerClient.request<DedupResult>('dedup', { table, config: dedupConfig }))
    if (!result) return
    setDedupResult(result)
    setKeepers({})
    setNotice(
      result.groups.length === 0
        ? 'Tidak ada duplikat ditemukan.'
        : `${result.groups.length} kelompok duplikat ditemukan.`,
    )
  }

  function applyDedup() {
    if (!table || !dedupResult) return
    const remove = new Set<number>()
    dedupResult.groups.forEach((group, groupIndex) => {
      const keeper = keepers[groupIndex] ?? group.indices[0]
      for (const index of group.indices) if (index !== keeper) remove.add(index)
    })
    if (remove.size === 0) return
    setTable({ headers: table.headers, rows: table.rows.filter((_, index) => !remove.has(index)) })
    setRemovedCount((current) => current + remove.size)
    setDedupResult(null)
    setKeepers({})
    setNotice(`${remove.size} baris duplikat dihapus.`)
  }

  async function runDiff() {
    if (!tableA || !tableB) return
    const result = await run(() => workerClient.request<DiffResult>('diff', { a: tableA, b: tableB, config: diffConfig }))
    if (!result) return
    setDiffResult(result)
    setOverrides({})
    setNotice('Perbandingan selesai.')
  }

  function exportClean(format: 'csv' | 'xlsx' | 'copy') {
    if (!table) return
    const base = suggestFilename('hasil-bersih', format === 'xlsx' ? 'xlsx' : 'csv')
    if (format === 'csv') {
      downloadCsv(base, table.headers, table.rows)
      setNotice('CSV diunduh.')
    } else if (format === 'xlsx') {
      void downloadXlsx(base, [{ name: 'Hasil', headers: table.headers, rows: table.rows }])
      setNotice('Excel diunduh.')
    } else {
      void copyTsvToClipboard(table.headers, table.rows).then((ok) => setNotice(ok ? 'TSV disalin ke clipboard.' : 'Gagal menyalin.'))
    }
  }

  function diffTabData(tab: DiffTab): { headers: string[]; rows: string[][] } {
    if (!tableA || !tableB || !diffView) return { headers: [], rows: [] }
    if (tab === 'exact') return { headers: tableA.headers, rows: diffView.exact.map((pair) => tableA.rows[pair.a] ?? []) }
    if (tab === 'onlyA') return { headers: tableA.headers, rows: diffView.onlyA.map((index) => tableA.rows[index] ?? []) }
    if (tab === 'onlyB') return { headers: tableB.headers, rows: diffView.onlyB.map((index) => tableB.rows[index] ?? []) }
    return {
      headers: [...diffConfig.keysA.map((key) => `A · ${key}`), ...diffConfig.keysB.map((key) => `B · ${key}`), 'Skor'],
      rows: diffView.fuzzy.map((pair) => [
        ...keyValues(tableA, pair.a, diffConfig.keysA),
        ...keyValues(tableB, pair.b, diffConfig.keysB),
        `${Math.round(pair.score * 100)}%`,
      ]),
    }
  }

  function exportDiff(tab: DiffTab, format: 'csv' | 'xlsx' | 'copy') {
    const data = diffTabData(tab)
    if (data.headers.length === 0) return
    const label = { exact: 'cocok-persis', fuzzy: 'mirip', onlyA: 'hanya-A', onlyB: 'hanya-B' }[tab]
    if (format === 'csv') {
      downloadCsv(suggestFilename(label, 'csv'), data.headers, data.rows)
      setNotice('CSV diunduh.')
    } else if (format === 'xlsx') {
      void downloadXlsx(suggestFilename(label, 'xlsx'), [{ name: label, headers: data.headers, rows: data.rows }])
      setNotice('Excel diunduh.')
    } else {
      void copyTsvToClipboard(data.headers, data.rows).then((ok) => setNotice(ok ? 'TSV disalin ke clipboard.' : 'Gagal menyalin.'))
    }
  }

  function exportAllDiff() {
    if (!diffView) return
    const tabs: DiffTab[] = ['exact', 'fuzzy', 'onlyA', 'onlyB']
    const sheets = tabs.map((tab) => {
      const data = diffTabData(tab)
      const name = { exact: 'Cocok persis', fuzzy: 'Mirip', onlyA: 'Hanya A', onlyB: 'Hanya B' }[tab]
      return { name, headers: data.headers.length > 0 ? data.headers : ['(kosong)'], rows: data.rows }
    })
    void downloadXlsx(suggestFilename('perbandingan', 'xlsx'), sheets)
    setNotice('Semua tab diunduh dalam satu file Excel.')
  }

  const buildConfig = useCallback(
    (): PresetConfig => ({ version: 1, mode, clean: cleanConfig, dedup: dedupConfig, diff: diffConfig }),
    [mode, cleanConfig, dedupConfig, diffConfig],
  )

  const loadPreset = useCallback((preset: PresetRecord) => {
    setMode(preset.mode)
    if (preset.config.clean) setCleanConfig(preset.config.clean)
    if (preset.config.dedup) setDedupConfig(preset.config.dedup)
    if (preset.config.diff) setDiffConfig(preset.config.diff)
    setNotice(`Preset "${preset.title}" dimuat.`)
  }, [])

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-lg bg-slate-900 text-white">
              <FileSpreadsheet className="size-5" aria-hidden />
            </span>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-slate-900">Universal Data Scrubber</h1>
              <p className="text-xs text-slate-500">Rapikan, deduplikasi, dan bandingkan daftar — tanpa upload.</p>
            </div>
          </div>
          <PrivacyBadge />
        </div>

        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-2.5">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode('clean')}
              className={cx(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                mode === 'clean' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700',
              )}
            >
              Bersihkan data
            </button>
            <button
              type="button"
              onClick={() => setMode('diff')}
              className={cx(
                'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                mode === 'diff' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700',
              )}
            >
              <ArrowRightLeft className="size-3.5" aria-hidden />
              Bandingkan 2 daftar
            </button>
          </div>
          <PresetBar mode={mode} buildConfig={buildConfig} onLoad={loadPreset} disabled={busy} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-4 px-4 py-6">
        {error && (
          <div className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} aria-label="Tutup pesan error">
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
        )}
        {notice && !error && (
          <div className="flex items-start justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} aria-label="Tutup pesan">
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
        )}

        {mode === 'clean' ? (
          <>
            <Card>
              <SectionHeader
                step={1}
                title="Sumber data"
                description="File atau teks diproses di browser ini. Tidak ada yang dikirim ke server."
                action={
                  table && !showDropzone ? (
                    <Button variant="ghost" size="sm" onClick={() => setShowDropzone(true)}>
                      Ganti file
                    </Button>
                  ) : undefined
                }
              />
              <div className="px-5 py-4">
                {table && !showDropzone ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    <span>
                      <strong className="font-semibold text-slate-800">{fileName}</strong> · {table.rows.length.toLocaleString('id-ID')} baris ·{' '}
                      {table.headers.length} kolom
                    </span>
                    <div className="flex items-center gap-2">
                      {removedCount > 0 && <Badge tone="amber">{removedCount} baris dihapus</Badge>}
                      <Badge tone="emerald">
                        <ShieldCheck className="size-3" aria-hidden />
                        lokal
                      </Badge>
                    </div>
                  </div>
                ) : (
                  <FileDropzone onParse={(source, headerRow) => void handleParse('clean', source, headerRow)} onError={setError} busy={busy} />
                )}
              </div>
            </Card>

            {table && (
              <>
                <Card>
                  <SectionHeader
                    step={2}
                    title="Pratinjau data"
                    description="Tabel virtual: hanya baris yang terlihat yang dirender, jadi ribuan baris tetap mulus."
                    action={<ExportBar rowCount={table.rows.length} onCsv={() => exportClean('csv')} onXlsx={() => exportClean('xlsx')} onCopy={() => exportClean('copy')} />}
                  />
                  <div className="px-5 py-4">
                    <VirtualDataTable headers={table.headers} rows={table.rows} height={360} />
                  </div>
                </Card>

                <Card>
                  <SectionHeader step={3} title="Aturan pembersihan" description="Pilih aturan per kolom, lalu terapkan. Data asli tetap tersimpan untuk dikembalikan." />
                  <NormalizerPanel
                    headers={table.headers}
                    sampleRows={table.rows.slice(0, 5)}
                    config={cleanConfig}
                    onChange={(updater) => {
                      setCleanConfig(updater)
                      setDirty(true)
                    }}
                    onApply={() => void applyClean()}
                    onReset={resetClean}
                    busy={busy}
                    dirty={dirty}
                  />
                </Card>

                <Card>
                  <SectionHeader
                    step={4}
                    title="Duplikat cerdas"
                    description="Pilih kolom kunci dan ambang kemiripan. Sistem mengelompokkan baris yang mirip, kamu yang memutuskan mana yang disimpan."
                  />
                  <DedupPanel
                    table={table}
                    config={dedupConfig}
                    onChange={setDedupConfig}
                    result={dedupResult}
                    keepers={keepers}
                    onKeeperChange={(groupIndex, rowIndex) => setKeepers((current) => ({ ...current, [groupIndex]: rowIndex }))}
                    onRun={() => void findDuplicates()}
                    onApply={applyDedup}
                    busy={busy}
                    removedCount={removedCount}
                  />
                </Card>
              </>
            )}
          </>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <SectionHeader
                  step={1}
                  title="Daftar A"
                  description={tableA ? `${nameA} · ${tableA.rows.length.toLocaleString('id-ID')} baris` : 'Misalnya daftar undangan.'}
                  action={
                    tableA ? (
                      <Button variant="ghost" size="sm" onClick={() => setTableA(null)}>
                        Ganti
                      </Button>
                    ) : undefined
                  }
                />
                <div className="px-4 py-4">
                  {tableA ? (
                    <VirtualDataTable headers={tableA.headers} rows={tableA.rows} height={220} />
                  ) : (
                    <FileDropzone compact onParse={(source, headerRow) => void handleParse('A', source, headerRow)} onError={setError} busy={busy} />
                  )}
                </div>
              </Card>

              <Card>
                <SectionHeader
                  step={2}
                  title="Daftar B"
                  description={tableB ? `${nameB} · ${tableB.rows.length.toLocaleString('id-ID')} baris` : 'Misalnya daftar hadir.'}
                  action={
                    tableB ? (
                      <Button variant="ghost" size="sm" onClick={() => setTableB(null)}>
                        Ganti
                      </Button>
                    ) : undefined
                  }
                />
                <div className="px-4 py-4">
                  {tableB ? (
                    <VirtualDataTable headers={tableB.headers} rows={tableB.rows} height={220} />
                  ) : (
                    <FileDropzone compact onParse={(source, headerRow) => void handleParse('B', source, headerRow)} onError={setError} busy={busy} />
                  )}
                </div>
              </Card>
            </div>

            {tableA && tableB && (
              <Card>
                <SectionHeader
                  step={3}
                  title="Bandingkan"
                  description="Petakan kolom kunci di kedua daftar. Hasil dibagi ke empat tab dengan jumlah baris."
                  action={
                    diffView ? (
                      <Button variant="secondary" size="sm" onClick={exportAllDiff}>
                        Ekspor semua tab
                      </Button>
                    ) : undefined
                  }
                />
                <DiffViewer
                  a={tableA}
                  b={tableB}
                  config={diffConfig}
                  onChange={setDiffConfig}
                  view={diffView}
                  onOverride={(key, value) =>
                    setOverrides((current) => {
                      const next = { ...current }
                      if (value === null) delete next[key]
                      else next[key] = value
                      return next
                    })
                  }
                  onRun={() => void runDiff()}
                  onExport={(tab) => exportDiff(tab, 'csv')}
                  busy={busy}
                />
              </Card>
            )}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3 text-[11px] text-slate-400">
          <span>Semua isi file diproses di perangkat kamu. Server hanya menyimpan preset aturan.</span>
          <span>Universal Data Scrubber · MVP</span>
        </div>
      </footer>
    </div>
  )
}
