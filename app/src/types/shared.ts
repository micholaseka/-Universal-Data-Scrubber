/**
 * Types shared by the React app, the Web Worker, and the Hono API.
 * Keep this file free of runtime code so every layer can import it safely.
 */

export type Cell = string
export type Row = string[]

export interface TableData {
  headers: string[]
  rows: Row[]
}

export type CaseMode = 'none' | 'title' | 'upper' | 'lower'
export type PhoneMode = 'none' | 'local' | 'international' | 'digits'
export type DateMode = 'none' | 'iso' | 'dmy' | 'dmy_text'

export interface ColumnRule {
  case: CaseMode
  phone: PhoneMode
  date: DateMode
  spaces: boolean
  stripInvisible: boolean
  /** For phone numbers that lost their leading zero in Excel (81234... → 081234...). */
  addLeadingZero: boolean
}

export interface CleanConfig {
  columns: Record<string, ColumnRule>
}

export interface DedupConfig {
  keys: string[]
  /** 0.75 – 1 */
  threshold: number
}

export interface DiffConfig {
  keysA: string[]
  keysB: string[]
  threshold: number
}

export type AppMode = 'clean' | 'diff'

export interface PresetConfig {
  version: 1
  mode: AppMode
  clean?: CleanConfig
  dedup?: DedupConfig
  diff?: DiffConfig
}

export interface PresetRecord {
  id: string
  title: string
  mode: AppMode
  config: PresetConfig
}

export interface CreatePresetResponse {
  id: string
  url: string
}

/* ------------------------------------------------------------------ */
/* Worker protocol                                                     */
/* ------------------------------------------------------------------ */

export type ParseSource =
  | { kind: 'text'; text: string; name: string }
  | { kind: 'buffer'; buffer: ArrayBuffer; name: string; format: 'csv' | 'excel' }

export interface ParseRequest {
  source: ParseSource
  /** Zero-based index of the row that holds the column names. */
  headerRow: number
  delimiter?: string
}

export interface ParseResult {
  table: TableData
  delimiter: string
  totalRows: number
  skippedRows: number
}

export interface NormalizeRequest {
  table: TableData
  config: CleanConfig
}

export interface DedupRequest {
  table: TableData
  config: DedupConfig
}

export interface DedupGroup {
  /** Indices into table.rows. First index is the suggested keeper. */
  indices: number[]
  maxScore: number
}

export interface DedupResult {
  groups: DedupGroup[]
  comparedPairs: number
}

export interface DiffRequest {
  a: TableData
  b: TableData
  config: DiffConfig
}

export interface DiffPair {
  a: number
  b: number
  score: number
}

export interface DiffResult {
  exact: DiffPair[]
  fuzzy: DiffPair[]
  onlyA: number[]
  onlyB: number[]
}

export type WorkerRequest =
  | { id: number; type: 'parse'; payload: ParseRequest }
  | { id: number; type: 'normalize'; payload: NormalizeRequest }
  | { id: number; type: 'dedup'; payload: DedupRequest }
  | { id: number; type: 'diff'; payload: DiffRequest }

export type WorkerResultMap = {
  parse: ParseResult
  normalize: TableData
  dedup: DedupResult
  diff: DiffResult
}

export type WorkerResponse =
  | { id: number; ok: true; result: ParseResult | TableData | DedupResult | DiffResult }
  | { id: number; ok: false; error: string }
