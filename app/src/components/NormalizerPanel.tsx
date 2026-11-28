import { RotateCcw, Wand2 } from 'lucide-react'
import type { CaseMode, CleanConfig, ColumnRule, DateMode, PhoneMode, Row } from '../types/shared'
import { defaultRule, EMPTY_RULE } from '../lib/normalizers'
import { Button, Checkbox, Select } from './ui'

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

const CASE_OPTIONS: Array<{ value: CaseMode; label: string }> = [
  { value: 'none', label: 'Biarkan' },
  { value: 'title', label: 'Title Case' },
  { value: 'upper', label: 'UPPERCASE' },
  { value: 'lower', label: 'lowercase' },
]

const PHONE_OPTIONS: Array<{ value: PhoneMode; label: string }> = [
  { value: 'none', label: 'Bukan nomor HP' },
  { value: 'local', label: '0812… (lokal)' },
  { value: 'international', label: '62812… (internasional)' },
  { value: 'digits', label: '812… (angka saja)' },
]

const DATE_OPTIONS: Array<{ value: DateMode; label: string }> = [
  { value: 'none', label: 'Bukan tanggal' },
  { value: 'iso', label: '2026-11-28' },
  { value: 'dmy', label: '28/11/2026' },
  { value: 'dmy_text', label: '28 Nov 2026' },
]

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
    <div className="space-y-4 px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => setAll({ case: 'title' })} disabled={busy}>
          <Wand2 className="size-3.5" aria-hidden />
          Title Case semua
        </Button>
        <Button variant="secondary" size="sm" onClick={() => setAll({ spaces: true, stripInvisible: true })} disabled={busy}>
          Rapikan spasi semua
        </Button>
        <Button variant="ghost" size="sm" onClick={resetAll} disabled={busy}>
          <RotateCcw className="size-3.5" aria-hidden />
          Kosongkan aturan
        </Button>
        <span className="ml-auto text-xs text-slate-500">{activeCount} kolom punya aturan</span>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {headers.map((header, index) => {
          const rule = ruleFor(header)
          const sample = sampleRows.map((row) => row[index]).find((value) => value && value.trim().length > 0)
          return (
            <div key={header} className="space-y-2 rounded-lg border border-slate-200 p-3">
              <div>
                <p className="truncate text-xs font-semibold text-slate-800" title={header}>
                  {header}
                </p>
                <p className="truncate text-[11px] text-slate-400" title={sample}>
                  Contoh: {sample || '—'}
                </p>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-500">Kapitalisasi</span>
                <Select value={rule.case} onChange={(event) => updateRule(header, { case: event.target.value as CaseMode })} disabled={busy}>
                  {CASE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-500">Nomor HP</span>
                <Select value={rule.phone} onChange={(event) => updateRule(header, { phone: event.target.value as PhoneMode })} disabled={busy}>
                  {PHONE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </label>

              {rule.phone !== 'none' && (
                <Checkbox
                  label="Tambah 0 jika diawali 8"
                  checked={rule.addLeadingZero}
                  onChange={(checked) => updateRule(header, { addLeadingZero: checked })}
                  disabled={busy}
                />
              )}

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-500">Tanggal</span>
                <Select value={rule.date} onChange={(event) => updateRule(header, { date: event.target.value as DateMode })} disabled={busy}>
                  {DATE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </label>

              <div className="flex flex-col gap-1.5 pt-1">
                <Checkbox label="Rapikan spasi ganda" checked={rule.spaces} onChange={(checked) => updateRule(header, { spaces: checked })} disabled={busy} />
                <Checkbox
                  label="Hapus karakter tak terlihat"
                  checked={rule.stripInvisible}
                  onChange={(checked) => updateRule(header, { stripInvisible: checked })}
                  disabled={busy}
                />
              </div>
            </div>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
        <p className="text-xs text-slate-500">
          {dirty ? 'Ada perubahan yang belum diterapkan.' : 'Aturan sudah diterapkan ke data.'}
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onReset} disabled={busy}>
            Kembalikan data asli
          </Button>
          <Button onClick={onApply} disabled={busy}>
            Terapkan pembersihan
          </Button>
        </div>
      </div>
    </div>
  )
}
