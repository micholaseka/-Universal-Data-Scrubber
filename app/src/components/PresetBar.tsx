import { Link2, Loader2, Save } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { AppMode, PresetConfig, PresetRecord } from '../types/shared'
import { Button, TextInput } from './ui'

interface PresetBarProps {
  mode: AppMode
  buildConfig: () => PresetConfig
  onLoad: (preset: PresetRecord) => void
  disabled?: boolean
}

export function PresetBar({ mode, buildConfig, onLoad, disabled }: PresetBarProps) {
  const [title, setTitle] = useState('')
  const [saving, setSaving] = useState(false)
  const [shareUrl, setShareUrl] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const loadedRef = useRef(false)

  useEffect(() => {
    if (loadedRef.current) return
    loadedRef.current = true
    const id = new URLSearchParams(window.location.search).get('preset')
    if (!id) return

    let cancelled = false
    fetch(`/api/presets/${id}`)
      .then(async (response) => {
        if (!response.ok) throw new Error(response.status === 404 ? 'Preset tidak ditemukan.' : 'Gagal memuat preset.')
        return (await response.json()) as PresetRecord
      })
      .then((preset) => {
        if (cancelled) return
        onLoad(preset)
        setMessage(`Preset "${preset.title}" dimuat.`)
      })
      .catch((reason: unknown) => {
        if (cancelled) return
        setError(reason instanceof Error ? reason.message : 'Gagal memuat preset.')
      })

    return () => {
      cancelled = true
    }
  }, [onLoad])

  async function save() {
    if (title.trim().length < 3) {
      setError('Nama preset minimal 3 karakter.')
      return
    }
    setSaving(true)
    setError(null)
    setMessage(null)
    try {
      const response = await fetch('/api/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim(), mode, config: buildConfig() }),
      })
      if (!response.ok) throw new Error('Gagal menyimpan preset. Backend mungkin belum berjalan.')
      const data = (await response.json()) as { id: string; url: string }
      const share = data.url.startsWith('http') ? data.url : `${window.location.origin}${data.url}`
      setShareUrl(share)
      setMessage('Preset tersimpan. Bagikan tautannya.')
      setTitle('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal menyimpan preset.')
    } finally {
      setSaving(false)
    }
  }

  async function copyLink() {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      setMessage('Tautan disalin.')
    } catch {
      setError('Gagal menyalin. Salin manual dari kotak tautan.')
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1.5">
        <TextInput
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Nama preset aturan…"
          maxLength={100}
          className="w-52 py-1.5 text-xs"
          disabled={disabled || saving}
        />
        <Button variant="secondary" size="sm" onClick={save} disabled={disabled || saving}>
          {saving ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Save className="size-3.5" aria-hidden />}
          Simpan
        </Button>
      </div>

      {shareUrl && (
        <button
          type="button"
          onClick={copyLink}
          className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] text-emerald-800 hover:bg-emerald-100"
          title="Klik untuk menyalin"
        >
          <Link2 className="size-3" aria-hidden />
          {shareUrl}
        </button>
      )}

      {message && <span className="text-[11px] text-emerald-700">{message}</span>}
      {error && <span className="text-[11px] text-red-600">{error}</span>}
    </div>
  )
}
