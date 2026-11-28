import { ClipboardCopy, Download, FileSpreadsheet } from 'lucide-react'
import { Button } from './ui'

interface ExportBarProps {
  rowCount: number
  onCsv: () => void
  onXlsx: () => void
  onCopy: () => void
  disabled?: boolean
  status?: string | null
}

export function ExportBar({ rowCount, onCsv, onXlsx, onCopy, disabled, status }: ExportBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" size="sm" onClick={onCsv} disabled={disabled}>
        <Download className="size-3.5" aria-hidden />
        CSV
      </Button>
      <Button variant="secondary" size="sm" onClick={onXlsx} disabled={disabled}>
        <FileSpreadsheet className="size-3.5" aria-hidden />
        Excel
      </Button>
      <Button variant="secondary" size="sm" onClick={onCopy} disabled={disabled}>
        <ClipboardCopy className="size-3.5" aria-hidden />
        Salin TSV
      </Button>
      <span className="text-[11px] text-slate-400">
        {status ?? `${rowCount.toLocaleString('id-ID')} baris siap diekspor`}
      </span>
    </div>
  )
}
