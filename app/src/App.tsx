import { ArrowRightLeft, CheckCircle2, Cpu, FileSpreadsheet, RefreshCw, Share2, ShieldCheck, Sparkles, Wand2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { DedupPanel } from './components/DedupPanel'
import { DiffViewer, type DiffTab } from './components/DiffViewer'
import { ExportBar } from './components/ExportBar'
import { FileDropzone } from './components/FileDropzone'
import { NormalizerPanel } from './components/NormalizerPanel'
import { PresetModal, usePresetAutoLoader } from './components/PresetBar'
import { PrivacyBadge } from './components/PrivacyBadge'
import { ThemeToggle } from './components/ThemeToggle'
import { VirtualDataTable } from './components/VirtualDataTable'
import { Badge, Button, Card, Tabs } from './components/ui'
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

type WorkspaceView = 'table' | 'rules' | 'dedup'

const SAMPLE_CSV_B = `Nama;No HP;Tanggal
Budi S.;081234567890;31/01/2026
M. Rizky;08123456789;01/02/2026
Siti Aminah;081298765432;15/03/2026
Dewi Lestari;081399998888;10/05/2026`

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
  const [activeView, setActiveView] = useState<WorkspaceView>('table')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [isPresetModalOpen, setIsPresetModalOpen] = useState(false)

  // Clean mode state
  const [original, setOriginal] = useState<TableData | null>(null)
  const [table, setTable] = useState<TableData | null>(null)
  const [fileName, setFileName] = useState('')
  const [cleanConfig, setCleanConfig] = useState<CleanConfig>({ columns: {} })
  const [dirty, setDirty] = useState(false)
  const [dedupConfig, setDedupConfig] = useState<DedupConfig>({ keys: [], threshold: 0.85 })
  const [dedupResult, setDedupResult] = useState<DedupResult | null>(null)
  const [keepers, setKeepers] = useState<Record<number, number>>({})
  const [removedCount, setRemovedCount] = useState(0)

  // Diff mode state
  const [tableA, setTableA] = useState<TableData | null>(null)
  const [tableB, setTableB] = useState<TableData | null>(null)
  const [nameA, setNameA] = useState('')
  const [nameB, setNameB] = useState('')
  const [diffConfig, setDiffConfig] = useState<DiffConfig>({ keysA: [], keysB: [], threshold: 0.85 })
  const [diffResult, setDiffResult] = useState<DiffResult | null>(null)
  const [overrides, setOverrides] = useState<Record<string, 'match' | 'split'>>({})

  const diffView = useMemo(() => (diffResult ? resolveDiff(diffResult, overrides) : null), [diffResult, overrides])

  // Count active normalizer rules
  const activeRulesCount = useMemo(() => {
    return Object.values(cleanConfig.columns).filter(
      (rule) =>
        rule.case !== 'none' ||
        rule.phone !== 'none' ||
        rule.date !== 'none' ||
        rule.spaces ||
        rule.stripInvisible ||
        rule.addLeadingZero,
    ).length
  }, [cleanConfig])

  // Preset auto loader from ?preset= URL param
  const loadPreset = useCallback((preset: PresetRecord) => {
    setMode(preset.mode)
    if (preset.config.clean) setCleanConfig(preset.config.clean)
    if (preset.config.dedup) setDedupConfig(preset.config.dedup)
    if (preset.config.diff) setDiffConfig(preset.config.diff)
  }, [])

  const { loadedTitle, dismiss: dismissPresetNotice } = usePresetAutoLoader(loadPreset)

  // Auto-dismiss notice notification after 4 seconds
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  async function run<T>(task: () => Promise<T>): Promise<T | null> {
    setBusy(true)
    setError(null)
    try {
      return await task()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Terjadi kesalahan sistem.')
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
      setDedupConfig({ keys: [parsed.table.headers[0] || ''], threshold: 0.85 })
      setDedupResult(null)
      setKeepers({})
      setRemovedCount(0)
      setDirty(false)
      setActiveView('table')
      setNotice(`${parsed.totalRows.toLocaleString('id-ID')} baris data siap diolah.`)
    } else if (target === 'A') {
      setTableA(parsed.table)
      setNameA(source.name)
      setDiffConfig((current) => ({ ...current, keysA: [parsed.table.headers[0] || ''] }))
      setDiffResult(null)
      setOverrides({})
    } else {
      setTableB(parsed.table)
      setNameB(source.name)
      setDiffConfig((current) => ({ ...current, keysB: [parsed.table.headers[0] || ''] }))
      setDiffResult(null)
      setOverrides({})
    }
  }

  async function applyClean(): Promise<TableData | null> {
    if (!original) return null
    const result = await run(() => workerClient.request<TableData>('normalize', { table: original, config: cleanConfig }))
    if (!result) return null
    setTable(result)
    setDirty(false)
    setDedupResult(null)
    setKeepers({})
    setRemovedCount(0)
    setNotice('Pembersihan data berhasil diterapkan.')
    return result
  }

  function resetClean() {
    setTable(original)
    setDirty(false)
    setDedupResult(null)
    setKeepers({})
    setRemovedCount(0)
    setNotice('Data dikembalikan ke bentuk asli.')
  }

  async function findDuplicates() {
    if (!table) return
    const result = await run(() => workerClient.request<DedupResult>('dedup', { table, config: dedupConfig }))
    if (!result) return
    setDedupResult(result)
    setKeepers({})
    setNotice(
      result.groups.length === 0
        ? 'Pencarian selesai: Tidak ada duplikat.'
        : `${result.groups.length} kelompok baris duplikat terdeteksi.`,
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
    setNotice(`${remove.size} baris duplikat berhasil dihapus.`)
  }

  async function runDiff() {
    if (!tableA || !tableB) return
    const result = await run(() => workerClient.request<DiffResult>('diff', { a: tableA, b: tableB, config: diffConfig }))
    if (!result) return
    setDiffResult(result)
    setOverrides({})
    setNotice('Perbandingan selesai.')
  }

  async function exportClean(format: 'csv' | 'xlsx' | 'copy') {
    if (!table) return
    let currentTable = table
    if (dirty) {
      const cleaned = await applyClean()
      if (cleaned) currentTable = cleaned
    }
    const base = suggestFilename('data-bersih', format === 'xlsx' ? 'xlsx' : 'csv')
    if (format === 'csv') {
      downloadCsv(base, currentTable.headers, currentTable.rows)
      setNotice(dirty ? 'File CSV diunduh (aturan terbaru diterapkan).' : 'File CSV diunduh.')
    } else if (format === 'xlsx') {
      void downloadXlsx(base, [{ name: 'Data Bersih', headers: currentTable.headers, rows: currentTable.rows }])
      setNotice(dirty ? 'File Excel diunduh (aturan terbaru diterapkan).' : 'File Excel diunduh.')
    } else {
      void copyTsvToClipboard(currentTable.headers, currentTable.rows).then((ok) =>
        setNotice(ok ? (dirty ? 'Data disalin (aturan terbaru diterapkan).' : 'Data disalin ke clipboard.') : 'Gagal menyalin.'),
      )
    }
  }

  function handleReplaceFile() {
    if (window.confirm('Ganti file? Data yang sedang diolah pada sesi ini akan ditutup.')) {
      setTable(null)
      setOriginal(null)
      setDedupResult(null)
      setKeepers({})
      setRemovedCount(0)
      setDirty(false)
    }
  }

  function diffTabData(tab: DiffTab): { headers: string[]; rows: string[][] } {
    if (!tableA || !tableB || !diffView) return { headers: [], rows: [] }
    if (tab === 'exact') return { headers: tableA.headers, rows: diffView.exact.map((pair) => tableA.rows[pair.a] ?? []) }
    if (tab === 'onlyA') return { headers: tableA.headers, rows: diffView.onlyA.map((index) => tableA.rows[index] ?? []) }
    if (tab === 'onlyB') return { headers: tableB.headers, rows: diffView.onlyB.map((index) => tableB.rows[index] ?? []) }
    return {
      headers: [...diffConfig.keysA.map((k) => `A · ${k}`), ...diffConfig.keysB.map((k) => `B · ${k}`), 'Skor'],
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
      void copyTsvToClipboard(data.headers, data.rows).then((ok) => setNotice(ok ? 'TSV disalin.' : 'Gagal menyalin.'))
    }
  }

  function exportAllDiff() {
    if (!diffView) return
    const tabs: DiffTab[] = ['exact', 'fuzzy', 'onlyA', 'onlyB']
    const sheets = tabs.map((tab) => {
      const data = diffTabData(tab)
      const name = { exact: 'Cocok Persis', fuzzy: 'Perlu Cek', onlyA: 'Hanya di A', onlyB: 'Hanya di B' }[tab]
      return { name, headers: data.headers.length > 0 ? data.headers : ['(kosong)'], rows: data.rows }
    })
    void downloadXlsx(suggestFilename('hasil-perbandingan', 'xlsx'), sheets)
    setNotice('Semua tab diunduh ke satu file Excel.')
  }

  const buildConfig = useCallback(
    (): PresetConfig => ({ version: 1, mode, clean: cleanConfig, dedup: dedupConfig, diff: diffConfig }),
    [mode, cleanConfig, dedupConfig, diffConfig],
  )

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/70 text-zinc-900 transition-colors dark:bg-zinc-950 dark:text-zinc-100">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-300 bg-white/95 backdrop-blur-md transition-colors dark:border-zinc-700 dark:bg-zinc-950/95">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 sm:py-3">
          {/* Logo & Title */}
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-xl bg-zinc-900 text-white transition-colors dark:bg-zinc-100 dark:text-zinc-900">
              <FileSpreadsheet className="size-4" />
            </div>
            <div>
              <span className="text-xs font-semibold tracking-tight text-zinc-900 block leading-tight dark:text-zinc-100">
                Universal Data Scrubber
              </span>
              <span className="text-[10px] text-zinc-500 block leading-tight dark:text-zinc-400">
                Pembersih & Pembanding Data Mandiri
              </span>
            </div>
          </div>

          {/* Mode Switcher */}
          <div className="order-3 w-full sm:order-2 sm:w-auto">
            <Tabs
              tabs={[
                { id: 'clean', label: 'Bersihkan Data' },
                { id: 'diff', label: 'Bandingkan 2 Daftar', icon: <ArrowRightLeft className="size-3" /> },
              ]}
              active={mode}
              onChange={(m) => {
                setMode(m)
                setError(null)
                setNotice(null)
              }}
            />
          </div>

          {/* Right Controls */}
          <div className="order-2 sm:order-3 flex items-center gap-2">
            <PrivacyBadge />
            <ThemeToggle />
            <Button
              variant="secondary"
              size="xs"
              onClick={() => setIsPresetModalOpen(true)}
              title="Simpan atau bagikan aturan pembersihan ini"
            >
              <Share2 className="size-3 text-zinc-600 dark:text-zinc-300" />
              <span className="hidden sm:inline">Bagikan Aturan</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Preset Loaded Alert */}
      {loadedTitle && (
        <div className="bg-indigo-50 border-b border-indigo-100 px-4 py-2 text-xs text-indigo-900 flex items-center justify-between dark:bg-indigo-950/40 dark:border-indigo-900/60 dark:text-indigo-300">
          <span>
            Preset aturan <strong>"{loadedTitle}"</strong> berhasil dimuat secara otomatis.
          </span>
          <button type="button" onClick={dismissPresetNotice} className="text-indigo-500 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-200">
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {/* Notifications */}
      <div className="mx-auto w-full max-w-6xl px-4 pt-3 sm:px-6">
        {error && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50/90 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-200">
              <X className="size-3.5" />
            </button>
          </div>
        )}
        {notice && !error && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-xs text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} className="text-zinc-400 hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300">
              <X className="size-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-4 sm:px-6 space-y-4">
        {mode === 'clean' ? (
          !table ? (
            /* Upload Screen */
            <div className="mx-auto max-w-2xl py-6 space-y-6">
              <div className="text-center space-y-1.5">
                <h2 className="text-base font-semibold text-zinc-900 tracking-tight dark:text-zinc-100">
                  Mulai Rapikan Data Anda
                </h2>
                <p className="text-xs text-zinc-500 max-w-md mx-auto dark:text-zinc-400">
                  Unggah file Excel/CSV atau tempel daftar teks. Pemrosesan dilakukan 100% lokal di browser Anda.
                </p>
              </div>

              <Card className="p-6">
                <FileDropzone
                  onParse={(source, headerRow) => void handleParse('clean', source, headerRow)}
                  onError={setError}
                  busy={busy}
                />
              </Card>

              {/* Informative Value Cards — Anti-Slop / Purposeful Craft */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="rounded-xl border border-zinc-300 bg-white p-3.5 space-y-1.5 transition-colors dark:border-zinc-700 dark:bg-zinc-900">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>100% Privat</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                    Data tidak pernah dikirim ke internet. Komputasi dijalankan via browser Web Worker.
                  </p>
                </div>

                <div className="rounded-xl border border-zinc-300 bg-white p-3.5 space-y-1.5 transition-colors dark:border-zinc-700 dark:bg-zinc-900">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    <Cpu className="size-3.5 text-zinc-700 dark:text-zinc-300" />
                    <span>Deduplikasi Fuzzy</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                    Mendeteksi nama salah ketik atau nomor HP bermiripan dengan ambang toleransi terukur.
                  </p>
                </div>

                <div className="rounded-xl border border-zinc-300 bg-white p-3.5 space-y-1.5 transition-colors dark:border-zinc-700 dark:bg-zinc-900">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    <CheckCircle2 className="size-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>Normalisasi 1-Klik</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                    Perbaiki awalan HP hilang di Excel, konversi format tanggal, dan rapikan spasi berlebih.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* Active Workspace Screen */
            <div className="space-y-4">
              {/* Workspace Top Toolbar */}
              <div className="flex flex-col gap-3 rounded-2xl border border-zinc-300 bg-white p-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between dark:border-zinc-700 dark:bg-zinc-900">
                {/* File info pill */}
                <div className="flex items-center gap-2 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-zinc-900 truncate max-w-44 dark:text-zinc-100" title={fileName}>
                      {fileName}
                    </span>
                    <Badge tone="zinc">
                      {table.rows.length.toLocaleString('id-ID')} baris
                    </Badge>
                    {removedCount > 0 && (
                      <Badge tone="amber">-{removedCount} duplikat</Badge>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={handleReplaceFile}
                    title="Ganti ke file lain"
                  >
                    <RefreshCw className="size-3 text-zinc-400" />
                    Ganti
                  </Button>
                </div>

                {/* Sub-view switcher */}
                <Tabs
                  tabs={[
                    { id: 'table', label: 'Tabel Data' },
                    {
                      id: 'rules',
                      label: 'Aturan Pembersihan',
                      badge: activeRulesCount > 0 ? activeRulesCount : undefined,
                    },
                    {
                      id: 'dedup',
                      label: 'Duplikat Cerdas',
                      badge: dedupResult && dedupResult.groups.length > 0 ? dedupResult.groups.length : undefined,
                    },
                  ]}
                  active={activeView}
                  onChange={setActiveView}
                />

                {/* Export bar */}
                <ExportBar
                  rowCount={table.rows.length}
                  onCsv={() => exportClean('csv')}
                  onXlsx={() => exportClean('xlsx')}
                  onCopy={() => copyTsvToClipboard(table.headers, table.rows)}
                  disabled={busy}
                />
              </div>

              {/* Sub-view Content */}
              {activeView === 'table' && (
                <Card className="p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-2 dark:border-zinc-800">
                    <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Pratinjau Data Langsung</span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => setActiveView('rules')}
                      >
                        <Wand2 className="size-3 text-zinc-500 dark:text-zinc-400" />
                        Atur Pembersihan Kolom
                      </Button>
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => setActiveView('dedup')}
                      >
                        <Sparkles className="size-3 text-zinc-500 dark:text-zinc-400" />
                        Periksa Duplikat
                      </Button>
                    </div>
                  </div>

                  <VirtualDataTable headers={table.headers} rows={table.rows} height={460} />
                </Card>
              )}

              {activeView === 'rules' && (
                <Card className="p-5">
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
              )}

              {activeView === 'dedup' && (
                <Card className="p-5">
                  <DedupPanel
                    table={table}
                    config={dedupConfig}
                    onChange={setDedupConfig}
                    result={dedupResult}
                    keepers={keepers}
                    onKeeperChange={(groupIndex, rowIndex) =>
                      setKeepers((prev) => ({ ...prev, [groupIndex]: rowIndex }))
                    }
                    onRun={() => void findDuplicates()}
                    onApply={applyDedup}
                    busy={busy}
                    removedCount={removedCount}
                  />
                </Card>
              )}
            </div>
          )
        ) : (
          /* Diff Mode Screen */
          <div className="space-y-4">
            {/* Upload boxes for List A and List B */}
            <div className="grid gap-4 md:grid-cols-2">
              <Card className="p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-zinc-200 pb-2 dark:border-zinc-800">
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Daftar A {nameA && <span className="font-normal text-zinc-500 dark:text-zinc-400">· {nameA}</span>}
                  </span>
                  {tableA && (
                    <Button variant="ghost" size="xs" onClick={() => setTableA(null)}>
                      Ganti
                    </Button>
                  )}
                </div>

                {tableA ? (
                  <VirtualDataTable headers={tableA.headers} rows={tableA.rows} height={200} />
                ) : (
                  <FileDropzone
                    compact
                    sampleLabel="Gunakan Data A"
                    onParse={(source, headerRow) => void handleParse('A', source, headerRow)}
                    onError={setError}
                    busy={busy}
                  />
                )}
              </Card>

              <Card className="p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-zinc-200 pb-2 dark:border-zinc-800">
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Daftar B {nameB && <span className="font-normal text-zinc-500 dark:text-zinc-400">· {nameB}</span>}
                  </span>
                  {tableB && (
                    <Button variant="ghost" size="xs" onClick={() => setTableB(null)}>
                      Ganti
                    </Button>
                  )}
                </div>

                {tableB ? (
                  <VirtualDataTable headers={tableB.headers} rows={tableB.rows} height={200} />
                ) : (
                  <FileDropzone
                    compact
                    sampleLabel="Gunakan Data B"
                    sampleText={SAMPLE_CSV_B}
                    sampleName="data-contoh-b.csv"
                    onParse={(source, headerRow) => void handleParse('B', source, headerRow)}
                    onError={setError}
                    busy={busy}
                  />
                )}
              </Card>
            </div>

            {/* Comparison results */}
            {tableA && tableB && (
              <Card className="p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Hasil Analisis Perbandingan</h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Mencocokkan baris antar-daftar menggunakan algoritma fuzzy matching.
                    </p>
                  </div>
                  {diffView && (
                    <Button variant="secondary" size="xs" onClick={exportAllDiff}>
                      Ekspor Semua Tab ke Excel
                    </Button>
                  )}
                </div>

                <DiffViewer
                  a={tableA}
                  b={tableB}
                  config={diffConfig}
                  onChange={setDiffConfig}
                  view={diffView}
                  onOverride={(key, val) =>
                    setOverrides((prev) => {
                      const next = { ...prev }
                      if (val === null) delete next[key]
                      else next[key] = val
                      return next
                    })
                  }
                  onRun={() => void runDiff()}
                  onExport={(tab) => exportDiff(tab, 'csv')}
                  busy={busy}
                />
              </Card>
            )}
          </div>
        )}
      </main>

      {/* Preset Modal */}
      <PresetModal
        isOpen={isPresetModalOpen}
        onClose={() => setIsPresetModalOpen(false)}
        mode={mode}
        buildConfig={buildConfig}
      />

      {/* Minimalist Footer */}
      <footer className="border-t border-zinc-300 bg-white py-3 px-6 text-center text-[11px] text-zinc-500 transition-colors dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400">
        Data tidak pernah diunggah ke server · Diproses secara privat di perangkat Anda
      </footer>
    </div>
  )
}
