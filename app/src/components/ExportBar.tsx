import { Check, ClipboardCopy, Download, FileSpreadsheet } from 'lucide-react'
import { useState } from 'react'
import { Button } from './ui'

interface ExportBarProps {
  rowCount: number
  onCsv: () => void
  onXlsx: () => void
  onCopy: () => Promise<boolean> | void
  disabled?: boolean
}

export function ExportBar({ rowCount, onCsv, onXlsx, onCopy, disabled }: ExportBarProps) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    const res = onCopy()
    if (res instanceof Promise) {
      const ok = await res
      if (ok) {
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }
    } else {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      <Button variant="secondary" size="xs" onClick={onCsv} disabled={disabled}>
        <Download className="size-3" />
        CSV
      </Button>
      <Button variant="secondary" size="xs" onClick={onXlsx} disabled={disabled}>
        <FileSpreadsheet className="size-3" />
        Excel
      </Button>
      <Button variant="ghost" size="xs" onClick={handleCopy} disabled={disabled}>
        {copied ? <Check className="size-3 text-emerald-600 dark:text-emerald-400" /> : <ClipboardCopy className="size-3" />}
        <span>{copied ? 'Tersalin' : 'Salin TSV'}</span>
      </Button>
      <span className="text-[11px] text-zinc-400 border-l border-zinc-200/80 pl-2 ml-1 tabular-nums hidden sm:inline dark:border-zinc-800 dark:text-zinc-500">
        {rowCount.toLocaleString('id-ID')} baris
      </span>
    </div>
  )
}
