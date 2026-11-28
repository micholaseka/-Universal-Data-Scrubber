import { describe, expect, it } from 'vitest'
import { applyCleanConfig, collapseWhitespace, normalizeDate, normalizePhone, stripInvisible, toTitleCase } from '../normalizers'
import type { CleanConfig } from '../../types/shared'

describe('text helpers', () => {
  it('strips zero-width characters and non-breaking spaces', () => {
    expect(stripInvisible('Bu\u200Bdi\u00A0Santoso')).toBe('Budi Santoso')
  })

  it('collapses repeated whitespace and trims', () => {
    expect(collapseWhitespace('  Budi   Santoso  ')).toBe('Budi Santoso')
  })

  it('title-cases names including hyphens and apostrophes', () => {
    expect(toTitleCase('budi santoso')).toBe('Budi Santoso')
    expect(toTitleCase('siti-aminah')).toBe('Siti-Aminah')
    expect(toTitleCase("o'neil")).toBe("O'Neil")
  })
})

describe('phone normalisation', () => {
  it('converts +62 to local format', () => {
    expect(normalizePhone('+62 812-3456-7890', 'local', false)).toBe('081234567890')
  })

  it('converts 62 prefix to local format', () => {
    expect(normalizePhone('6281234567890', 'local', false)).toBe('081234567890')
  })

  it('converts local to international', () => {
    expect(normalizePhone('0812-3456-7890', 'international', false)).toBe('6281234567890')
  })

  it('repairs numbers that lost their leading zero', () => {
    expect(normalizePhone('8123456789', 'local', true)).toBe('08123456789')
  })

  it('keeps digits only when asked', () => {
    expect(normalizePhone('+62 (812) 3456-7890', 'digits', false)).toBe('6281234567890')
  })
})

describe('date normalisation', () => {
  it('parses Indonesian day-first dates', () => {
    expect(normalizeDate('31/01/2026', 'iso')).toBe('2026-01-31')
    expect(normalizeDate('31-01-26', 'iso')).toBe('2026-01-31')
  })

  it('parses ISO dates into day-first format', () => {
    expect(normalizeDate('2026-01-31', 'dmy')).toBe('31/01/2026')
  })

  it('parses named months in Indonesian and English', () => {
    expect(normalizeDate('31 Januari 2026', 'iso')).toBe('2026-01-31')
    expect(normalizeDate('31 Jan 2026', 'iso')).toBe('2026-01-31')
  })

  it('detects US month-first when the second number cannot be a month', () => {
    expect(normalizeDate('01/31/2026', 'iso')).toBe('2026-01-31')
  })

  it('returns the original value when it cannot parse', () => {
    expect(normalizeDate('bukan tanggal', 'iso')).toBe('bukan tanggal')
    expect(normalizeDate('45/13/2026', 'iso')).toBe('45/13/2026')
  })
})

describe('applyCleanConfig', () => {
  it('applies per-column rules and leaves other columns untouched', () => {
    const config: CleanConfig = {
      columns: {
        Nama: { case: 'title', phone: 'none', date: 'none', spaces: true, stripInvisible: true, addLeadingZero: false },
        HP: { case: 'none', phone: 'local', date: 'none', spaces: false, stripInvisible: false, addLeadingZero: true },
      },
    }
    const result = applyCleanConfig(
      {
        headers: ['Nama', 'HP', 'Catatan'],
        rows: [['  budi   santoso ', '8123456789', '  apa adanya  ']],
      },
      config,
    )
    expect(result.rows[0]).toEqual(['Budi Santoso', '08123456789', '  apa adanya  '])
  })
})
