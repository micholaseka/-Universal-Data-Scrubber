import { describe, expect, it } from 'vitest'
import { diffTables, findDuplicates, normalizeKey, similarity } from '../fuzzy'
import type { TableData } from '../../types/shared'

const guestList: TableData = {
  headers: ['Nama', 'No HP'],
  rows: [
    ['Budi Santoso', '08123456789'],
    ['Budi Santoso', '08123456789'],
    ['Budi Santosa', '08123456788'],
    ['Siti Aminah', '081298765432'],
    ['Adi', '081200000001'],
    ['Ari', '081200000002'],
  ],
}

describe('normalizeKey', () => {
  it('folds case, punctuation, and accents', () => {
    expect(normalizeKey('  Moh. Rizky ')).toBe('moh rizky')
    expect(normalizeKey('José')).toBe('jose')
  })
})

describe('similarity', () => {
  it('scores identical values as 1', () => {
    expect(similarity('Budi Santoso', 'budi santoso')).toBe(1)
  })

  it('recognises abbreviations across multiple tokens', () => {
    expect(similarity('Moh. Rizky', 'Muhammad Rizky')).toBeGreaterThanOrEqual(0.75)
  })

  it('keeps short but different names below the duplicate threshold', () => {
    expect(similarity('Adi', 'Ari')).toBeLessThan(0.75)
  })

  it('returns 0 for very different lengths', () => {
    expect(similarity('Al', 'Aloysius Widjaja Kusuma')).toBe(0)
  })
})

describe('findDuplicates', () => {
  it('groups identical and near-identical rows', () => {
    const result = findDuplicates(guestList, { keys: ['Nama'], threshold: 0.9 })
    const flat = result.groups.flatMap((group) => group.indices)
    expect(flat).toContain(0)
    expect(flat).toContain(1)
    expect(result.groups.every((group) => group.indices.length >= 2)).toBe(true)
  })

  it('does not merge different short names', () => {
    const result = findDuplicates(guestList, { keys: ['Nama'], threshold: 0.75 })
    const flat = result.groups.flatMap((group) => group.indices)
    expect(flat).not.toContain(4)
    expect(flat).not.toContain(5)
  })

  it('returns no groups when no key is selected', () => {
    expect(findDuplicates(guestList, { keys: [], threshold: 0.9 }).groups).toEqual([])
  })
})

describe('diffTables', () => {
  const a: TableData = {
    headers: ['Nama'],
    rows: [['Budi Santoso'], ['Siti Aminah'], ['Joko Widodo']],
  }
  const b: TableData = {
    headers: ['Nama'],
    rows: [['budi santoso'], ['Siti Amina'], ['Prabowo']],
  }

  it('separates exact, fuzzy, and one-sided rows', () => {
    const result = diffTables(a, b, { keysA: ['Nama'], keysB: ['Nama'], threshold: 0.85 })
    expect(result.exact).toEqual([{ a: 0, b: 0, score: 1 }])
    expect(result.fuzzy.map((pair) => pair.a)).toContain(1)
    expect(result.onlyA).toContain(2)
    expect(result.onlyB).toContain(2)
  })
})
