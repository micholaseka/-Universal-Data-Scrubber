import { Calendar, Phone, RotateCcw, Sparkles, Type, Wand2 } from 'lucide-react'
import type { CaseMode, CleanConfig, ColumnRule, DateMode, PhoneMode, Row } from '../types/shared'
import { defaultRule, EMPTY_RULE } from '../lib/normalizers'
import { Badge, Button, Checkbox, cx, Select } from './ui'

interface NormalizerPanelProps {
  headers: string[]
  sampleRows: Row[]
  config: CleanConfig
  onChange: (updater: CleanConfig | ((current: CleanConfig) => CleanConfig)) => void
  onApply: () => void
  onReset: () => void
  busy: boolean
  dirty: boolean
}

function isRuleEmpty(rule: ColumnRule): boolean {
  return (
    rule.case === 'none' &&
    rule.phone === 'none' &&
    rule.date === 'none' &&
    !rule.spaces &&
    !rule.stripInvisible &&
    !rule.addLeadingZero
  )
}

export function NormalizerPanel({ headers, sampleRows, config, onChange, onApply, onReset, busy, dirty }: NormalizerPanelProps) {
  function ruleFor(header: string): ColumnRule {
    return config.columns[header] ?? EMPTY_RULE
  }

  function updateRule(header: string, patch: Partial<ColumnRule>) {
    onChange((current) => ({
      columns: {
        ...current.columns,
        [header]: { ...(current.columns[header] ?? EMPTY_RULE), ...patch },
      },
    }))
  }

  function setAll(patch: Partial<ColumnRule>) {
    onChange((current) => {
      const columns: Record<string, ColumnRule> = {}
      for (const header of headers) {
        columns[header] = { ...(current.columns[header] ?? EMPTY_RULE), ...patch }
      }
      return { columns }
    })
  }

  function resetAll() {
    const columns: Record<string, ColumnRule> = {}
    for (const header of headers) columns[header] = defaultRule()
    onChange({ columns })
  }

  const activeCount = headers.filter((header) => !isRuleEmpty(ruleFor(header))).length

  return (
    <div className="space-y-5">
      {/* 1-Click Quick Presets */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-3 transition-colors dark:border-zinc-800 dark:bg-zinc-800/40">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wide mr-1 dark:text-zinc-400">
            Preset 1-Klik:
          </span>
          <Button variant="secondary" size="xs" onClick={() => setAll({ spaces: true, stripInvisible: true })} disabled={busy}>
            <Sparkles className="size-3 text-zinc-600 dark:text-zinc-300" />
            Rapikan spasi & karakter aneh
          </Button>
          <Button variant="secondary" size="xs" onClick={() => setAll({ case: 'title' })} disabled={busy}>
            <Wand2 className="size-3 text-zinc-600 dark:text-zinc-300" />
            Title Case semua teks
          </Button>
          <Button variant="ghost" size="xs" onClick={resetAll} disabled={busy} className="text-zinc-500 dark:text-zinc-400">
            <RotateCcw className="size-3" />
            Kosongkan aturan
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-500 font-medium dark:text-zinc-400">
            {activeCount > 0 ? (
              <Badge tone="indigo">{activeCount} kolom memiliki aturan</Badge>
            ) : (
              'Belum ada aturan dipilih'
            )}
          </span>
          {dirty && (
            <Button variant="primary" size="xs" onClick={onApply} disabled={busy}>
              Terapkan pembersihan
            </Button>
          )}
        </div>
      </div>

      {/* Columns Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {headers.map((header, index) => {
          const rule = ruleFor(header)
          const sample = sampleRows.map((row) => row[index]).find((val) => val && val.trim().length > 0)
          const hasActiveRule = !isRuleEmpty(rule)

          return (
            <div
              key={header}
              className={cx(
                'rounded-xl border p-3.5 transition-all space-y-3 bg-white dark:bg-zinc-900',
                hasActiveRule
                  ? 'border-zinc-900/40 shadow-xs dark:border-zinc-500/50 dark:shadow-sm'
                  : 'border-zinc-200/80 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-750',
              )}
            >
              <div className="flex items-start justify-between gap-2 border-b border-zinc-100 pb-2 dark:border-zinc-800">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100" title={header}>
                    {header}
                  </p>
                  <p className="truncate font-mono text-[11px] text-zinc-400 dark:text-zinc-500" title={sample}>
                    {sample ? `cth: ${sample}` : '—'}
                  </p>
                </div>
                {hasActiveRule && (
                  <Badge tone="zinc" size="xs">
                    Aktif
                  </Badge>
                )}
              </div>

              {/* Casing */}
              <div className="space-y-1">
                <span className="flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  <Type className="size-3" />
                  Kapitalisasi
                </span>
                <Select
                  value={rule.case}
                  onChange={(event) => updateRule(header, { case: event.target.value as CaseMode })}
                  disabled={busy}
                >
                  <option value="none">Biarkan seperti asli</option>
                  <option value="title">Title Case (Huruf Depan Kapital)</option>
                  <option value="upper">UPPERCASE (SEMUA KAPITAL)</option>
                  <option value="lower">lowercase (semua kecil)</option>
                </Select>
              </div>

              {/* Phone or Date */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    <Phone className="size-3" />
                    Nomor HP
                  </span>
                  <Select
                    value={rule.phone}
                    onChange={(event) => updateRule(header, { phone: event.target.value as PhoneMode })}
                    disabled={busy}
                  >
                    <option value="none">Bukan HP</option>
                    <option value="local">0812… (Lokal)</option>
                    <option value="international">62812… (Intl)</option>
                    <option value="digits">812… (Angka)</option>
                  </Select>
                </div>

                <div className="space-y-1">
                  <span className="flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    <Calendar className="size-3" />
                    Tanggal
                  </span>
                  <Select
                    value={rule.date}
                    onChange={(event) => updateRule(header, { date: event.target.value as DateMode })}
                    disabled={busy}
                  >
                    <option value="none">Bukan tgl</option>
                    <option value="dmy">28/11/2026</option>
                    <option value="dmy_text">28 Nov 2026</option>
                    <option value="iso">2026-11-28</option>
                  </Select>
                </div>
              </div>

              {/* Toggles */}
              <div className="space-y-1.5 pt-1 border-t border-zinc-100 dark:border-zinc-800">
                <Checkbox
                  label="Rapikan spasi ganda & trim"
                  checked={rule.spaces}
                  onChange={(checked) => updateRule(header, { spaces: checked })}
                  disabled={busy}
                />
                <Checkbox
                  label="Hapus karakter tersembunyi"
                  checked={rule.stripInvisible}
                  onChange={(checked) => updateRule(header, { stripInvisible: checked })}
                  disabled={busy}
                />
                {rule.phone !== 'none' && (
                  <Checkbox
                    label="Tambah 0 jika diawali 8 (fix Excel)"
                    checked={rule.addLeadingZero}
                    onChange={(checked) => updateRule(header, { addLeadingZero: checked })}
                    disabled={busy}
                  />
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Action Footer */}
      <div className="sticky bottom-0 -mx-3.5 -mb-3.5 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xs p-3.5 border-t border-zinc-200/80 dark:border-zinc-800 rounded-b-xl z-10 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {dirty ? (
            <span className="text-amber-700 font-medium dark:text-amber-400">Ada perubahan aturan yang belum diterapkan.</span>
          ) : (
            <span>Aturan sudah sinkron dengan data yang ditampilkan.</span>
          )}
        </p>

        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={onReset} disabled={busy}>
            Kembalikan data asli
          </Button>
          <Button variant="primary" size="sm" onClick={onApply} disabled={busy}>
            Terapkan pembersihan
          </Button>
        </div>
      </div>
    </div>
  )
}
