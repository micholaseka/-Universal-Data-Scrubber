import type { DedupConfig, DedupGroup, DedupResult, DiffConfig, DiffResult, DiffPair, Row, TableData } from '../types/shared'

/** Fold a value into a comparable key: no accents, no punctuation, single spaces. */
export function normalizeKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (a.length === 0) return b.length
  if (b.length === 0) return a.length

  // Keep the shorter string in the row buffer.
  let short = a
  let long = b
  if (short.length > long.length) {
    short = b
    long = a
  }

  let previous = new Array<number>(short.length + 1)
  let current = new Array<number>(short.length + 1)
  for (let i = 0; i <= short.length; i += 1) previous[i] = i

  for (let j = 1; j <= long.length; j += 1) {
    current[0] = j
    const charLong = long.charCodeAt(j - 1)
    for (let i = 1; i <= short.length; i += 1) {
      const cost = short.charCodeAt(i - 1) === charLong ? 0 : 1
      current[i] = Math.min(previous[i] + 1, current[i - 1] + 1, previous[i - 1] + cost)
    }
    const swap = previous
    previous = current
    current = swap
  }

  return previous[short.length]
}

/**
 * Similarity score between two raw values, 0–1.
 *
 * Pure Levenshtein is unfair on short names ("Adi" vs "Ari" = 66%), so:
 * - multi-word values also get a token score (order-insensitive),
 * - the result is capped by the character score for short keys,
 * - very different lengths score 0.
 */
export function similarity(a: string, b: string): number {
  const na = normalizeKey(a)
  const nb = normalizeKey(b)
  if (!na || !nb) return na === nb ? 1 : 0
  if (na === nb) return 1

  const maxLen = Math.max(na.length, nb.length)
  const minLen = Math.min(na.length, nb.length)
  if (minLen / maxLen < 0.5) return 0

  const charScore = 1 - levenshtein(na, nb) / maxLen

  let tokenScore = charScore
  const tokensA = na.split(' ')
  const tokensB = nb.split(' ')
  if (tokensA.length > 1 && tokensB.length > 1) {
    const used = new Set<number>()
    let matched = 0
    for (const token of tokensA) {
      let best = 0
      let bestIndex = -1
      for (let i = 0; i < tokensB.length; i += 1) {
        if (used.has(i)) continue
        const candidate = tokensB[i]
        const score = 1 - levenshtein(token, candidate) / Math.max(token.length, candidate.length)
        if (score > best) {
          best = score
          bestIndex = i
        }
      }
      if (bestIndex >= 0) {
        used.add(bestIndex)
        matched += best
      }
    }
    const recall = matched / tokensA.length
    const precision = used.size / tokensB.length
    tokenScore = (recall + precision) / 2
  }

  const lengthPenalty = 0.85 + 0.15 * (minLen / maxLen)
  const score = Math.max(charScore, tokenScore) * lengthPenalty
  const cap = minLen <= 4 ? charScore : 1
  return Math.max(0, Math.min(score, cap, 1))
}

export function rowKey(row: Row, headers: string[], keys: string[]): string {
  return keys
    .map((key) => {
      const index = headers.indexOf(key)
      return index >= 0 ? (row[index] ?? '') : ''
    })
    .join(' | ')
}

/** Blocking buckets keep fuzzy matching near-linear instead of O(n²). */
function bucketsFor(key: string): string[] {
  const tokens = key.split(' ').filter(Boolean)
  if (tokens.length === 0) return []
  const buckets = new Set<string>()
  buckets.add('1:' + tokens[0].slice(0, 1))
  if (tokens.length > 1) buckets.add('1:' + tokens[tokens.length - 1].slice(0, 1))
  if (tokens.length > 1) buckets.add('2:' + tokens[0].slice(0, 2))
  return [...buckets]
}

function pairId(a: number, b: number): number {
  return a < b ? a * 100_000 + b : b * 100_000 + a
}

class UnionFind {
  private parent: Int32Array

  constructor(size: number) {
    this.parent = new Int32Array(size)
    for (let i = 0; i < size; i += 1) this.parent[i] = i
  }

  find(value: number): number {
    let root = value
    while (this.parent[root] !== root) root = this.parent[root]
    let current = value
    while (this.parent[current] !== current) {
      const next = this.parent[current]
      this.parent[current] = root
      current = next
    }
    return root
  }

  union(a: number, b: number): void {
    const rootA = this.find(a)
    const rootB = this.find(b)
    if (rootA !== rootB) this.parent[rootB] = rootA
  }
}

function completeness(row: Row): number {
  return row.reduce((total, cell) => total + cell.trim().length, 0)
}

export function findDuplicates(table: TableData, config: DedupConfig): DedupResult {
  const { headers, rows } = table
  const keys = config.keys.filter((key) => headers.includes(key))
  if (keys.length === 0 || rows.length < 2) return { groups: [], comparedPairs: 0 }

  const keyOf = rows.map((row) => normalizeKey(rowKey(row, headers, keys)))
  const buckets = new Map<string, number[]>()
  keyOf.forEach((key, index) => {
    for (const bucket of bucketsFor(key)) {
      const list = buckets.get(bucket)
      if (list) list.push(index)
      else buckets.set(bucket, [index])
    }
  })

  const union = new UnionFind(rows.length)
  const bestScore = new Float32Array(rows.length)
  const seen = new Set<number>()
  let comparedPairs = 0

  for (const indices of buckets.values()) {
    if (indices.length < 2) continue
    for (let i = 0; i < indices.length; i += 1) {
      const a = indices[i]
      for (let j = i + 1; j < indices.length; j += 1) {
        const b = indices[j]
        const id = pairId(a, b)
        if (seen.has(id)) continue
        seen.add(id)
        const ratio = Math.min(keyOf[a].length, keyOf[b].length) / Math.max(keyOf[a].length, keyOf[b].length)
        if (ratio < 0.5) continue
        comparedPairs += 1
        const score = similarity(keyOf[a], keyOf[b])
        if (score >= config.threshold) {
          union.union(a, b)
          if (score > bestScore[a]) bestScore[a] = score
          if (score > bestScore[b]) bestScore[b] = score
        }
      }
    }
  }

  const grouped = new Map<number, number[]>()
  for (let i = 0; i < rows.length; i += 1) {
    if (bestScore[i] === 0) continue
    const root = union.find(i)
    const list = grouped.get(root)
    if (list) list.push(i)
    else grouped.set(root, [i])
  }

  const groups: DedupGroup[] = []
  for (const indices of grouped.values()) {
    if (indices.length < 2) continue
    const keeper = indices.reduce((best, index) => (completeness(rows[index]) > completeness(rows[best]) ? index : best), indices[0])
    const ordered = [keeper, ...indices.filter((index) => index !== keeper)]
    const maxScore = indices.reduce((best, index) => Math.max(best, bestScore[index]), 0)
    groups.push({ indices: ordered, maxScore })
  }

  groups.sort((a, b) => b.maxScore - a.maxScore || a.indices[0] - b.indices[0])
  return { groups, comparedPairs }
}

export function diffTables(a: TableData, b: TableData, config: DiffConfig): DiffResult {
  const keysA = config.keysA.filter((key) => a.headers.includes(key))
  const keysB = config.keysB.filter((key) => b.headers.includes(key))
  if (keysA.length === 0 || keysB.length === 0) {
    return { exact: [], fuzzy: [], onlyA: a.rows.map((_, index) => index), onlyB: b.rows.map((_, index) => index) }
  }

  const keysOfB = b.rows.map((row) => normalizeKey(rowKey(row, b.headers, keysB)))
  const bucketsB = new Map<string, number[]>()
  keysOfB.forEach((key, index) => {
    for (const bucket of bucketsFor(key)) {
      const list = bucketsB.get(bucket)
      if (list) list.push(index)
      else bucketsB.set(bucket, [index])
    }
  })

  const exact: DiffPair[] = []
  const fuzzy: DiffPair[] = []
  const onlyA: number[] = []
  const matchedB = new Set<number>()

  a.rows.forEach((row, aIndex) => {
    const keyA = normalizeKey(rowKey(row, a.headers, keysA))
    const candidates = new Set<number>()
    for (const bucket of bucketsFor(keyA)) {
      for (const bIndex of bucketsB.get(bucket) ?? []) candidates.add(bIndex)
    }

    let bestIndex = -1
    let bestScore = 0
    for (const bIndex of candidates) {
      const score = similarity(keyA, keysOfB[bIndex])
      if (score > bestScore) {
        bestScore = score
        bestIndex = bIndex
      }
    }

    if (bestIndex >= 0 && bestScore >= 1) {
      exact.push({ a: aIndex, b: bestIndex, score: 1 })
      matchedB.add(bestIndex)
    } else if (bestIndex >= 0 && bestScore >= config.threshold) {
      fuzzy.push({ a: aIndex, b: bestIndex, score: bestScore })
      matchedB.add(bestIndex)
    } else {
      onlyA.push(aIndex)
    }
  })

  const onlyB: number[] = []
  b.rows.forEach((_, index) => {
    if (!matchedB.has(index)) onlyB.push(index)
  })

  fuzzy.sort((left, right) => right.score - left.score)
  return { exact, fuzzy, onlyA, onlyB }
}
