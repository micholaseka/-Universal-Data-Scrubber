import { Check, Copy, Loader2, Share2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { AppMode, PresetConfig, PresetRecord } from '../types/shared'
import { Button, TextInput } from './ui'

interface PresetModalProps {
  isOpen: boolean
  onClose: () => void
  mode: AppMode
  buildConfig: () => PresetConfig
}

export function PresetModal({ isOpen, onClose, mode, buildConfig }: PresetModalProps) {
  const [title, setTitle] = useState('')
  const [saving, setSaving] = useState(false)
  const [shareUrl, setShareUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!isOpen) return null

  async function handleSave() {
    if (title.trim().length < 3) {
      setError('Nama preset minimal 3 karakter.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const response = await fetch('/api/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim(), mode, config: buildConfig() }),
      })
      if (!response.ok) throw new Error('Gagal menyimpan ke server Cloudflare D1.')
      const data = (await response.json()) as { id: string; url: string }
      const share = data.url.startsWith('http') ? data.url : `${window.location.origin}${data.url}`
      setShareUrl(share)
      setTitle('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan preset.')
    } finally {
      setSaving(false)
    }
  }

  async function copyUrl() {
    if (!shareUrl) return
    await navigator.clipboard.writeText(shareUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex size-7 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
              <Share2 className="size-4" />
            </div>
            <h3 className="text-sm font-semibold text-zinc-900">Bagikan Aturan Pembersihan</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-600 transition-colors"
          >
            <X className="size-4" />
          </button>
        </div>

        <p className="text-xs text-zinc-500 leading-relaxed">
          Simpan konfigurasi aturan (kolom, format tanggal, pembersih spasi) ke database Cloudflare D1 agar bisa dibagikan lewat tautan unik.
          <strong> Data pribadi Anda tidak pernah disimpan.</strong>
        </p>

        {!shareUrl ? (
          <div className="space-y-3 pt-1">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-zinc-700">Nama Preset</label>
              <TextInput
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Format Daftar Peserta Acara"
                className="w-full text-xs"
                disabled={saving}
                autoFocus
              />
            </div>

            {error && <p className="text-xs text-red-600">{error}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" size="sm" onClick={onClose} disabled={saving}>
                Batal
              </Button>
              <Button size="sm" onClick={handleSave} disabled={saving || !title.trim()}>
                {saving ? <Loader2 className="size-3.5 animate-spin" /> : 'Buat Tautan'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 pt-1">
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3 space-y-2">
              <span className="text-[11px] font-medium text-emerald-800">
                Tautan preset berhasil dibuat:
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 font-mono text-[11px] text-zinc-800 focus:outline-none"
                />
                <Button size="sm" onClick={copyUrl}>
                  {copied ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
                  {copied ? 'Tersalin' : 'Salin'}
                </Button>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="secondary" size="sm" onClick={onClose}>
                Tutup
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export function usePresetAutoLoader(onLoad: (preset: PresetRecord) => void) {
  const loadedRef = useRef(false)
  const [loadedTitle, setLoadedTitle] = useState<string | null>(null)

  useEffect(() => {
    if (loadedRef.current) return
    loadedRef.current = true
    const id = new URLSearchParams(window.location.search).get('preset')
    if (!id) return

    fetch(`/api/presets/${id}`)
      .then(async (res) => {
        if (!res.ok) throw new Error()
        return (await res.json()) as PresetRecord
      })
      .then((preset) => {
        onLoad(preset)
        setLoadedTitle(preset.title)
      })
      .catch(() => undefined)
  }, [onLoad])

  return { loadedTitle, dismiss: () => setLoadedTitle(null) }
}
