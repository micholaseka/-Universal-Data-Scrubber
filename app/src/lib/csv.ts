import Papa from 'papaparse'
import * as XLSX from 'xlsx'
import type { ParseResult, ParseSource, Row, TableData } from '../types/shared'

const BOM = /^\uFEFF/

function cleanCell(value: unknown): string {
  return String(value ?? '').trim()
}

function parseText(text: string, delimiter?: string): { grid: string[][]; delimiter: string } {
  const parsed = Papa.parse<string[]>(text.replace(BOM, ''), {
    header: false,
    ...(delimiter ? { delimiter } : {}),
  })
  const grid = parsed.data.map((row) => row.map(cleanCell))
  return { grid, delimiter: parsed.meta.delimiter || delimiter || ',' }
}

function parseExcel(buffer: ArrayBuffer): string[][] {
  const workbook = XLSX.read(new Uint8Array(buffer), { type: 'array' })
  const sheetName = workbook.SheetNames[0]
  if (!sheetName) return []
  const sheet = workbook.Sheets[sheetName]
  if (!sheet) return []
  const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: '' })
  return grid.map((row) => row.map(cleanCell))
}

function uniqueHeaders(raw: string[]): string[] {
  const used = new Set<string>()
  return raw.map((value, index) => {
    const base = value.trim() || `Kolom ${index + 1}`
    let candidate = base
    let counter = 2
    while (used.has(candidate)) {
      candidate = `${base} (${counter})`
      counter += 1
    }
    used.add(candidate)
    return candidate
  })
}

export function parseSource(source: ParseSource, headerRow: number, delimiter?: string): ParseResult {
  let grid: string[][]
  let detected = delimiter || ','

  if (source.kind === 'text') {
    const parsed = parseText(source.text, delimiter)
    grid = parsed.grid
    detected = parsed.delimiter
  } else if (source.format === 'excel') {
    grid = parseExcel(source.buffer)
  } else {
    const parsed = parseText(new TextDecoder('utf-8').decode(source.buffer), delimiter)
    grid = parsed.grid
    detected = parsed.delimiter
  }

  // Empty rows are dropped before header selection so headerRow indexes the
  // grid the user actually sees.
  const cleaned = grid.filter((row) => row.some((cell) => cell !== ''))
  const skippedRows = grid.length - cleaned.length

  if (cleaned.length === 0) {
    const empty: TableData = { headers: [], rows: [] }
    return { table: empty, delimiter: detected, totalRows: 0, skippedRows }
  }

  const requested = Number.isFinite(headerRow) ? Math.trunc(headerRow) : 0
  const headerIndex = Math.min(Math.max(requested, 0), cleaned.length - 1)
  const headers = uniqueHeaders(cleaned[headerIndex] ?? [])
  const body = cleaned.slice(headerIndex + 1)

  const rows: Row[] =
    headers.length === 0
      ? []
      : body.map((row) => {
          const next = row.slice(0, headers.length)
          while (next.length < headers.length) next.push('')
          return next
        })

  return { table: { headers, rows }, delimiter: detected, totalRows: rows.length, skippedRows }
}
