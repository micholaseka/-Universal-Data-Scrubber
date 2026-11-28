import { ClipboardPaste, FileSpreadsheet, UploadCloud } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ParseSource } from '../types/shared'
import { Button, cx, Spinner, TextInput } from './ui'

interface FileDropzoneProps {
  onParse: (source: ParseSource, headerRow: number) => void
  onError: (message: string) => void
  busy: boolean
  compact?: boolean
}

type Tab = 'file' | 'text'

function formatFromName(name: string): 'csv' | 'excel' {
  return /\.(xlsx|xls)$/i.test(name) ? 'excel' : 'csv'
}

export function FileDropzone({ onParse, onError, busy, compact = false }: FileDropzoneProps) {
  const [tab, setTab] = useState<Tab>('file')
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
    reader.onerror = () => onError('Gagal membaca file. Coba file lain.')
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

  function handleText() {
    if (!text.trim()) {
      onError('Teks masih kosong. Tempel data dulu.')
      return
    }
    onParse({ kind: 'text', text, name: 'tempelan-teks' }, headerIndex)
  }

  const dropClasses = cx(
    'flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 text-center transition-colors',
    compact ? 'py-6' : 'py-10',
    dragActive ? 'border-slate-900 bg-slate-50' : 'border-slate-300 bg-slate-50/50',
  )

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setTab('file')}
          className={cx(
            'flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
            tab === 'file' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700',
          )}
        >
          <UploadCloud className="size-3.5" aria-hidden />
          Unggah file
        </button>
        <button
          type="button"
          onClick={() => setTab('text')}
          className={cx(
            'flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
            tab === 'text' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700',
          )}
        >
          <ClipboardPaste className="size-3.5" aria-hidden />
          Tempel teks
        </button>
      </div>

      {tab === 'file' ? (
        <div
          className={dropClasses}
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
          <FileSpreadsheet className="size-6 text-slate-400" aria-hidden />
          <p className="text-sm font-medium text-slate-700">Tarik file ke sini</p>
          <p className="text-xs text-slate-500">CSV, XLSX, atau XLS</p>
          <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()} disabled={busy}>
            Pilih file
          </Button>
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
        <div className="space-y-2">
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={compact ? 5 : 8}
            spellCheck={false}
            placeholder={'Tempel dari Excel, Google Sheets, atau WhatsApp…\nNama,No HP\nBudi,08123456789'}
            className="w-full resize-y rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-slate-500 focus:outline-none"
          />
          <Button onClick={handleText} disabled={busy} className="w-full">
            Gunakan teks ini
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">Punya baris judul di atas? Ubah nomor baris header.</p>
        <label className="flex items-center gap-1.5 text-xs text-slate-500">
          Baris header ke-
          <TextInput
            type="number"
            min={1}
            value={headerRow}
            onChange={(event) => setHeaderRow(event.target.value)}
            className="w-16 py-1 text-xs"
          />
        </label>
      </div>

      {busy && <Spinner label="Membaca file…" />}
    </div>
  )
}
