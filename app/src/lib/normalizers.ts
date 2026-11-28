import type { CaseMode, CleanConfig, ColumnRule, DateMode, PhoneMode, TableData } from '../types/shared'

export const EMPTY_RULE: ColumnRule = {
  case: 'none',
  phone: 'none',
  date: 'none',
  spaces: false,
  stripInvisible: false,
  addLeadingZero: false,
}

/** Zero-width and other invisible characters that break exact matching. */
const INVISIBLE = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g

export function stripInvisible(value: string): string {
  return value.replace(INVISIBLE, '').replace(/\u00A0/g, ' ')
}

export function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

export function toTitleCase(value: string): string {
  return value
    .toLowerCase()
    .replace(/(^|[\s\-'’.])(\p{L})/gu, (_match, prefix: string, letter: string) => prefix + letter.toUpperCase())
}

export function applyCase(value: string, mode: CaseMode): string {
  switch (mode) {
    case 'title':
      return toTitleCase(value)
    case 'upper':
      return value.toUpperCase()
    case 'lower':
      return value.toLowerCase()
    case 'none':
      return value
  }
}

/**
 * Canonicalise an Indonesian phone number.
 *
 * - `local`         → 0812xxxx
 * - `international` → 62812xxxx
 * - `digits`        → 812xxxx (no prefix rewriting, punctuation removed)
 *
 * `addLeadingZero` repairs numbers that Excel turned into 81234… by dropping
 * the leading zero.
 */
export function normalizePhone(raw: string, mode: PhoneMode, addLeadingZero: boolean): string {
  if (mode === 'none' && !addLeadingZero) return raw

  let digits = raw.replace(/[^\d]/g, '')
  if (!digits) return raw

  // 0062… is a valid international prefix too.
  if (digits.startsWith('0062')) digits = digits.slice(2)

  const isInternational = digits.startsWith('62') && digits.length > 4
  const isLocal = digits.startsWith('0')

  let local = digits
  if (isInternational) local = '0' + digits.slice(2)
  else if (!isLocal && addLeadingZero && digits.startsWith('8')) local = '0' + digits

  switch (mode) {
    case 'local':
      return local
    case 'international':
      return local.startsWith('0') ? '62' + local.slice(1) : local
    case 'digits':
      return digits
    case 'none':
      return addLeadingZero ? local : raw
  }
}

const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const MONTH_LOOKUP: Record<string, number> = (() => {
  const map: Record<string, number> = {}
  const fullId = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember']
  const fullEn = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
  for (let i = 0; i < 12; i += 1) {
    map[MONTHS_ID[i].toLowerCase()] = i + 1
    map[MONTHS_EN[i].toLowerCase()] = i + 1
    map[fullId[i]] = i + 1
    map[fullEn[i]] = i + 1
  }
  return map
})()

function expandYear(year: number): number {
  if (year >= 100) return year
  return year >= 70 ? 1900 + year : 2000 + year
}

function isValidDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

interface ParsedDate {
  year: number
  month: number
  day: number
}

export function parseDate(raw: string): ParsedDate | null {
  const value = raw.trim()
  if (!value) return null

  // ISO: 2026-01-31 or 2026/01/31
  const iso = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:[T\s].*)?$/.exec(value)
  if (iso) {
    const year = Number(iso[1])
    const month = Number(iso[2])
    const day = Number(iso[3])
    return isValidDate(year, month, day) ? { year, month, day } : null
  }

  // Day-MonthName-Year: 31 Jan 2026, 31-Januari-2026, 31/Jan/26
  const named = /^(\d{1,2})[\s./-]+([A-Za-z]+)[\s./-]+(\d{2,4})$/.exec(value)
  if (named) {
    const month = MONTH_LOOKUP[named[2].toLowerCase()]
    const day = Number(named[1])
    const year = expandYear(Number(named[3]))
    return month && isValidDate(year, month, day) ? { year, month, day } : null
  }

  // MonthName Day, Year: Jan 31, 2026
  const namedUs = /^([A-Za-z]+)[\s./-]+(\d{1,2}),?[\s./-]+(\d{2,4})$/.exec(value)
  if (namedUs) {
    const month = MONTH_LOOKUP[namedUs[1].toLowerCase()]
    const day = Number(namedUs[2])
    const year = expandYear(Number(namedUs[3]))
    return month && isValidDate(year, month, day) ? { year, month, day } : null
  }

  // Numeric: 31/01/2026, 31-01-26, 01.31.2026
  const numeric = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/.exec(value)
  if (numeric) {
    const first = Number(numeric[1])
    const second = Number(numeric[2])
    const year = expandYear(Number(numeric[3]))
    let day = first
    let month = second
    if (second > 12 && first <= 12) {
      day = second
      month = first
    }
    return isValidDate(year, month, day) ? { year, month, day } : null
  }

  // Excel serial date (days since 1899-12-30).
  if (/^\d{5}$/.test(value)) {
    const serial = Number(value)
    if (serial > 20000 && serial < 80000) {
      const date = new Date(Date.UTC(1899, 11, 30) + serial * 86_400_000)
      return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() }
    }
  }

  return null
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

export function formatDate(date: ParsedDate, mode: DateMode): string {
  const { year, month, day } = date
  switch (mode) {
    case 'iso':
      return `${year}-${pad(month)}-${pad(day)}`
    case 'dmy':
      return `${pad(day)}/${pad(month)}/${year}`
    case 'dmy_text':
      return `${pad(day)} ${MONTHS_ID[month - 1]} ${year}`
    case 'none':
      return `${pad(day)}/${pad(month)}/${year}`
  }
}

export function normalizeDate(raw: string, mode: DateMode): string {
  if (mode === 'none') return raw
  const parsed = parseDate(raw)
  return parsed ? formatDate(parsed, mode) : raw
}

export function applyRule(value: string, rule: ColumnRule): string {
  let result = value
  if (rule.stripInvisible) result = stripInvisible(result)
  if (rule.spaces) result = collapseWhitespace(result)
  result = applyCase(result, rule.case)
  if (rule.phone !== 'none' || rule.addLeadingZero) {
    result = normalizePhone(result, rule.phone, rule.addLeadingZero)
  }
  if (rule.date !== 'none') result = normalizeDate(result, rule.date)
  return result
}

export function applyCleanConfig(table: TableData, config: CleanConfig): TableData {
  const rules = table.headers.map((header) => config.columns[header] ?? EMPTY_RULE)
  const hasAnyRule = rules.some(
    (rule) =>
      rule.case !== 'none' ||
      rule.phone !== 'none' ||
      rule.date !== 'none' ||
      rule.spaces ||
      rule.stripInvisible ||
      rule.addLeadingZero,
  )
  if (!hasAnyRule) return table

  return {
    headers: table.headers,
    rows: table.rows.map((row) => row.map((cell, index) => (rules[index] ? applyRule(cell, rules[index]) : cell))),
  }
}

export function defaultRule(): ColumnRule {
  return { ...EMPTY_RULE }
}
