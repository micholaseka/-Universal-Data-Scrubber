import { FileSpreadsheet, Sparkles, UploadCloud, ClipboardPaste } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ParseSource } from '../types/shared'
import { Button, cx, Spinner, Tabs, TextInput } from './ui'

interface FileDropzoneProps {
  onParse: (source: ParseSource, headerRow: number) => void
  onError: (message: string) => void
  busy: boolean
  compact?: boolean
  sampleLabel?: string
  sampleText?: string
  sampleName?: string
}

const SAMPLE_CSV = `Nama;No HP;Tanggal
Budi Santoso;0812-3456-7890;31/01/2026
budi  santoso;6281234567890;2026-01-31
Moh. Rizky;8123456789;1 Feb 2026
Muhammad Rizky;08123456789;01/02/2026
Siti Aminah;081298765432;15/03/2026
Adi;081200000001;20/04/2026
Ari;081200000002;21/04/2026`

function formatFromName(name: string): 'csv' | 'excel' {
  return /\.(xlsx|xls)$/i.test(name) ? 'excel' : 'csv'
}

export function FileDropzone({
  onParse,
  onError,
  busy,
  compact = false,
  sampleLabel = 'Coba data contoh',
  sampleText = SAMPLE_CSV,
  sampleName = 'data-contoh.csv',
}: FileDropzoneProps) {
  const [tab, setTab] = useState<'file' | 'text'>('file')
  const [headerRow, setHeaderRow] = useState('1')
  const [text, setText] = useState('')
  const [dragActive, setDragActive] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const headerIndex = Math.max(0, (Number(headerRow) || 1) - 1)

  function handleFile(file: File) {
    if (file.size === 0) {
      onError('File kosong.')
      return
    }
    const reader = new FileReader()
    reader.onerror = () => onError('Gagal membaca file. Pastikan format didukung.')
    reader.onload = () => {
      const buffer = reader.result
      if (!(buffer instanceof ArrayBuffer)) {
        onError('Gagal membaca file.')
        return
      }
      onParse({ kind: 'buffer', buffer, name: file.name, format: formatFromName(file.name) }, headerIndex)
    }
    reader.readAsArrayBuffer(file)
  }

  function handleTextSubmit() {
    if (!text.trim()) {
      onError('Teks masih kosong. Tempel data CSV atau spreadsheet dulu.')
      return
    }
    onParse({ kind: 'text', text, name: 'tempelan-teks' }, headerIndex)
  }

  function handleSampleData() {
    onParse({ kind: 'text', text: sampleText, name: sampleName }, 0)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          tabs={[
            { id: 'file', label: 'Unggah file', icon: <UploadCloud className="size-3.5" /> },
            { id: 'text', label: 'Tempel teks', icon: <ClipboardPaste className="size-3.5" /> },
          ]}
          active={tab}
          onChange={setTab}
        />

        <Button
          variant="ghost"
          size="xs"
          onClick={handleSampleData}
          disabled={busy}
          className="text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          <Sparkles className="size-3 text-amber-500 dark:text-amber-400" />
          {sampleLabel}
        </Button>
      </div>

      {tab === 'file' ? (
        <div
          className={cx(
            'group relative flex flex-col items-center justify-center rounded-xl border border-dashed transition-all cursor-pointer',
            compact ? 'py-8 px-4' : 'py-14 px-6',
            dragActive
              ? 'border-zinc-900 bg-zinc-100 ring-2 ring-zinc-900/10 dark:border-zinc-300 dark:bg-zinc-800 dark:ring-zinc-400/20'
              : 'border-zinc-300 hover:border-zinc-500 bg-zinc-50/50 hover:bg-zinc-100/70 dark:border-zinc-700 dark:hover:border-zinc-500 dark:bg-zinc-900 dark:hover:bg-zinc-850',
          )}
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault()
            setDragActive(true)
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragActive(false)
            const file = event.dataTransfer.files?.[0]
            if (file) handleFile(file)
          }}
        >
          <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-white border border-zinc-300 text-zinc-700 transition-transform group-hover:scale-105 dark:bg-zinc-800 dark:border-zinc-600 dark:text-zinc-200">
            <FileSpreadsheet className="size-5" />
          </div>
          <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            Pilih file atau tarik ke sini
          </p>
          <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
            Mendukung .csv, .xlsx, atau .xls
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.xlsx,.xls,text/csv"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) handleFile(file)
              event.target.value = ''
            }}
          />
        </div>
      ) : (
        <div className="space-y-3">
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={compact ? 5 : 8}
            spellCheck={false}
            placeholder={'Tempel dari Excel, Google Sheets, atau WhatsApp…\n\nNama,No HP,Tanggal\nBudi Santoso,08123456789,31/01/2026\nSiti Aminah,08129876543,15/02/2026'}
            className="w-full resize-y rounded-xl border border-zinc-300 bg-white p-3.5 font-mono text-xs leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-300 dark:focus:ring-zinc-300"
          />
          <div className="flex justify-end">
            <Button size="sm" onClick={handleTextSubmit} disabled={busy || !text.trim()}>
              Proses teks ini
            </Button>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between border-t border-zinc-200 pt-3 text-[11px] text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
        <span>Baris header (nama kolom) ada di baris ke:</span>
        <div className="flex items-center gap-1.5">
          <TextInput
            type="number"
            min={1}
            value={headerRow}
            onChange={(event) => setHeaderRow(event.target.value)}
            className="w-14 py-1 text-center font-mono text-xs"
          />
        </div>
      </div>

      {busy && (
        <div className="flex justify-center pt-2">
          <Spinner label="Memproses data…" />
        </div>
      )}
    </div>
  )
}
