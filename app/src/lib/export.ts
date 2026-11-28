import Papa from 'papaparse'

export function toCsv(headers: string[], rows: string[][]): string {
  return Papa.unparse([headers, ...rows])
}

function escapeTsvCell(value: string): string {
  if (/[\t\n\r"]/.test(value)) return '"' + value.replace(/"/g, '""') + '"'
  return value
}

export function toTsv(headers: string[], rows: string[][]): string {
  return [headers, ...rows].map((row) => row.map(escapeTsvCell).join('\t')).join('\n')
}

export function downloadCsv(filename: string, headers: string[], rows: string[][]): void {
  // The BOM keeps Excel from mangling Indonesian characters.
  const blob = new Blob(['\uFEFF' + toCsv(headers, rows)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  try {
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.rel = 'noopener'
    document.body.appendChild(link)
    link.click()
    link.remove()
  } finally {
    URL.revokeObjectURL(url)
  }
}

function sanitizeSheetNames(names: string[]): string[] {
  const used = new Set<string>()
  return names.map((name, index) => {
    const base = (name.replace(/[[\]:*?/\\]/g, ' ').trim() || `Sheet${index + 1}`).slice(0, 31)
    let candidate = base
    let counter = 2
    // Excel treats sheet names as case-insensitive.
    while (used.has(candidate.toLowerCase())) {
      const suffix = ` (${counter})`
      candidate = base.slice(0, 31 - suffix.length) + suffix
      counter += 1
    }
    used.add(candidate.toLowerCase())
    return candidate
  })
}

export async function downloadXlsx(
  filename: string,
  sheets: { name: string; headers: string[]; rows: string[][] }[],
): Promise<void> {
  // SheetJS is ~350 kB; load it only when the user actually exports Excel.
  const XLSX = await import('xlsx')
  const workbook = XLSX.utils.book_new()
  const names = sanitizeSheetNames(sheets.map((sheet) => sheet.name))

  if (sheets.length === 0) {
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([[]]), 'Sheet1')
  } else {
    sheets.forEach((sheet, index) => {
      const worksheet = XLSX.utils.aoa_to_sheet([sheet.headers, ...sheet.rows])
      XLSX.utils.book_append_sheet(workbook, worksheet, names[index])
    })
  }

  XLSX.writeFile(workbook, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`)
}

export async function copyTsvToClipboard(headers: string[], rows: string[][]): Promise<boolean> {
  const text = toTsv(headers, rows)

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Clipboard API can reject without focus or permission; try the legacy path.
  }

  let textarea: HTMLTextAreaElement | null = null
  try {
    textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.top = '-9999px'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    textarea?.remove()
  }
}

export function suggestFilename(prefix: string, ext: string): string {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  const cleanPrefix = prefix.trim() || 'data'
  const cleanExt = ext.replace(/^\.+/, '').trim() || 'csv'
  return `${cleanPrefix}-${stamp}.${cleanExt}`
}
