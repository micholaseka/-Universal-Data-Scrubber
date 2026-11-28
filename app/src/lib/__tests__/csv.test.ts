import { describe, expect, it } from 'vitest'
import { parseSource } from '../csv'

describe('parseSource (text)', () => {
  it('detects semicolon delimiters from Indonesian Excel exports', () => {
    const result = parseSource({ kind: 'text', text: 'Nama;No HP\nBudi;08123\nSiti;08124', name: 'x' }, 0)
    expect(result.delimiter).toBe(';')
    expect(result.table.headers).toEqual(['Nama', 'No HP'])
    expect(result.table.rows).toEqual([
      ['Budi', '08123'],
      ['Siti', '08124'],
    ])
    expect(result.totalRows).toBe(2)
  })

  it('detects tab delimiters from pasted spreadsheet data', () => {
    const result = parseSource({ kind: 'text', text: 'Nama\tKota\nBudi\tBandung', name: 'x' }, 0)
    expect(result.delimiter).toBe('\t')
    expect(result.table.rows).toEqual([['Budi', 'Bandung']])
  })

  it('strips a UTF-8 BOM from the first header', () => {
    const result = parseSource({ kind: 'text', text: '\uFEFFNama,Kota\nBudi,Bandung', name: 'x' }, 0)
    expect(result.table.headers[0]).toBe('Nama')
  })

  it('honours a custom header row and drops empty rows above it', () => {
    const result = parseSource({ kind: 'text', text: '\n\nLaporan Peserta\nNama,Kota\nBudi,Bandung', name: 'x' }, 1)
    expect(result.table.headers).toEqual(['Nama', 'Kota'])
    expect(result.table.rows).toEqual([['Budi', 'Bandung']])
    expect(result.skippedRows).toBeGreaterThan(0)
  })

  it('makes blank and duplicate headers unique', () => {
    const result = parseSource({ kind: 'text', text: 'Nama,Nama,,Kota\nA,B,C,D', name: 'x' }, 0)
    expect(result.table.headers).toEqual(['Nama', 'Nama (2)', 'Kolom 3', 'Kota'])
  })

  it('pads short rows and truncates long ones', () => {
    const result = parseSource({ kind: 'text', text: 'A,B,C\n1\n1,2,3,4', name: 'x' }, 0)
    expect(result.table.rows).toEqual([
      ['1', '', ''],
      ['1', '2', '3'],
    ])
  })

  it('returns an empty table for blank input', () => {
    const result = parseSource({ kind: 'text', text: '   \n\n', name: 'x' }, 0)
    expect(result.table.headers).toEqual([])
    expect(result.table.rows).toEqual([])
  })
})
