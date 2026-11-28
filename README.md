# Universal Data Scrubber & Smart List Diff

Utilitas web untuk merapikan daftar data yang berantakan, menghapus duplikat secara cerdas, dan membandingkan dua daftar — semuanya diproses **100% di browser pengguna**.

## Kenapa Proyek Ini Ada

Orang awam biasanya merapikan data di Excel pakai rumus rumit, atau menyalin data sensitif ke layanan online yang menyimpan salinannya. Proyek ini menghilangkan keduanya:

- **Tanpa rumus.** Cukup centang aturan pembersihan.
- **Tanpa upload.** File tidak pernah dikirim ke server. Tidak ada salinan yang bisa bocor.

Server hanya dipakai untuk menyimpan **preset aturan** (resep), bukan isi data pengguna.

## Fitur Utama

1. **Input multi-sumber** — unggah `.csv`, `.xlsx`, `.xls`, atau tempel teks langsung.
2. **Normalizer 1-klik** — trim spasi, kapitalisasi, format nomor HP Indonesia, format tanggal.
3. **Fuzzy deduplication** — deteksi duplikat dengan ambang kemiripan 75%–100%, plus UI resolusi manual.
4. **Smart List Diff** — bandingkan Daftar A vs Daftar B, hasil dibagi 4 tab: cocok persis, mirip, hanya di A, hanya di B.
5. **Ekspor & share** — unduh `.xlsx`/`.csv`, salin ke clipboard (TSV), bagikan preset lewat URL.

## Stack

| Bagian | Teknologi |
| --- | --- |
| Frontend | React 19 + Vite + TypeScript |
| Styling | Tailwind CSS + Lucide React |
| Tabel besar | `@tanstack/react-virtual` |
| Pemrosesan | Web Workers |
| Parser file | PapaParse (CSV), SheetJS (Excel) |
| Fuzzy matching | `fuse.js` / `fast-levenshtein` |
| Penyimpanan lokal | IndexedDB via `dexie` |
| Backend | Hono di Cloudflare Pages Functions |
| Database | Cloudflare D1 |

## Struktur Proyek

```
.
├── agent/          # PRD & catatan proyek
├── app/            # Aplikasi React (Vite)
│   ├── src/
│   └── package.json
├── AGENT.md        # Aturan kerja untuk agent AI
├── .gitignore
└── README.md
```

## Menjalankan

Butuh Node.js 20 atau lebih baru.

```bash
cd app
npm install
npm run dev
```

Buka `http://localhost:5173`.

Perintah lain:

```bash
npm run build    # cek tipe + build produksi
npm run preview  # lihat hasil build
npm run lint     # jalankan linter
```

## Status

Tahap 1 — fondasi dan pipeline Web Worker. Fitur inti menyusul per tahap (lihat PRD di `agent/`).

## Privasi

Tidak ada isi file pengguna yang dikirim ke backend. Semua parsing, normalisasi, dan pencocokan berjalan di perangkat pengguna.
