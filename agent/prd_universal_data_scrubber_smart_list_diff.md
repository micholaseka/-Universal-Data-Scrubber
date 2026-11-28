# Product Requirements Document (PRD): Universal Data Scrubber & Smart List Diff

## 1. Ringkasan Proyek
Aplikasi web utilitas berbasis browser (*privacy-first*) yang dirancang bagi pengguna non-teknis untuk membersihkan daftar data yang berantakan, menyeragamkan format penulisan, menghapus duplikat cerdas, serta membandingkan dua daftar berbeda (*List A vs List B*) dalam hitungan detik.

Seluruh pemrosesan isi file (Excel, CSV, atau tempelan teks mentah) dilakukan **100% di perangkat pengguna (*client-side*)** menggunakan Web Worker. Server *backend* dan database hanya digunakan secara minimal untuk menyimpan dan membagikan konfigurasi aturan pembersihan (*preset rules*) tanpa pernah menyentuh data pribadi pengguna.

---

## 2. Tujuan Proyek (Goals & Non-Goals)

### Goals (Target Utama)
* **Otomatisasi 1-Klik untuk Pengguna Awam:** Menggantikan rumus Excel yang rumit dengan antarmuka visual sederhana untuk merapikan penulisan huruf, spasi, format tanggal, dan nomor telepon.
* **Pencocokan Cerdas (*Fuzzy Matching*):** Mengenali kemiripan penulisan antar-baris (misalnya `"Moh. Rizky"` dengan `"Muhammad Rizky"`) saat menghapus duplikat atau membandingkan dua daftar.
* **Privasi Mutlak (*Zero-Upload Architecture*):** File pengguna tidak pernah dikirim ke server, menghilangkan kekhawatiran kebocoran data sensitif (nama, nomor HP, alamat, inventaris).
* **Performa Tinggi pada Data Besar:** Mampu mengolah 10.000–50.000 baris data di browser tanpa membuat antarmuka pengguna membeku (*freeze*).
* **Biaya Operasional Rp0 (Gratis Permanen):** Dirancang spesifik agar berjalan sepenuhnya di dalam kuota paket gratis (*Free Tier*) Cloudflare tanpa terkena masalah *cold start* atau batas waktu CPU.

### Non-Goals (Batasan Ruang Lingkup MVP)
* **Bukan aplikasi akuntansi/keuangan khusus:** Fokus pada daftar data umum (daftar tamu, peserta, kontak, siswa, inventaris barang, hasil survei).
* **Tanpa sistem akun/login di MVP:** Pengguna dapat langsung memakai semua fitur utama dan membagikan templat aturan lewat tautan unik (*shareable URL*) tanpa registrasi.
* **Tanpa penyimpanan file pengguna di cloud:** Tidak menggunakan penyimpanan objek (S3/R2) untuk menyimpan file CSV/Excel pengguna.

---

## 3. Arsitektur Sistem & Tech Stack

| Lapisan | Teknologi | Peran & Alasan Pemilihan |
| :--- | :--- | :--- |
| **Frontend Framework** | **React 18+ & Vite (TypeScript)** | Pembangunan UI cepat, *type-safe*, menghasilkan bundel statis ringan. |
| **Styling & Ikon** | **Tailwind CSS + Lucide React** | Antarmuka bersih, responsif, dan konsisten. |
| **Table Virtualization** | **`@tanstack/react-virtual`** | Wajib digunakan agar rendering tabel berisi puluhan ribu baris tetap mulus (60 FPS) di DOM browser. |
| **Pemrosesan Latar (Client)** | **Web Workers API** | Memindahkan beban parsing dan pencocokan data ke *background thread* agar UI tidak macet. |
| **Parser File (Client)** | **PapaParse** (CSV) & **SheetJS / `xlsx`** (Excel) | Membaca dan mengekspor file `.csv`, `.xlsx`, `.xls`, serta teks *copy-paste*. |
| **Algoritma Kemiripan** | **`fast-levenshtein`** atau **`fuse.js`** | Menghitung skor kemiripan teks (0%–100%) secara deterministik di browser. |
| **Penyimpanan Lokal** | **IndexedDB (via `dexie`)** | Menyimpan riwayat sesi kerja sementara dan templat lokal di browser pengguna. |
| **Backend API** | **Hono (TypeScript)** | Framework API super ringan yang berjalan di atas Cloudflare Pages Functions. |
| **Database Server** | **Cloudflare D1 (SQLite)** | Hanya menyimpan metadata konfigurasi templat aturan pembersihan yang dibagikan pengguna. |
| **Hosting & Deploy** | **Cloudflare Pages + Wrangler CLI** | Hosting statis *bandwidth* tak terbatas + *edge functions* gratis dengan komersialisasi yang diizinkan. |

---

## 4. Aturan Ketat Arsitektur (AI Developer Guardrails)

Setiap AI atau developer yang menulis kode untuk proyek ini **wajib mematuhi batasan berikut**:
1. **Dilarang Mengirim Isi Data Pengguna ke Backend:** Endpoint `/api/*` tidak boleh menerima *array* baris data, file CSV/Excel, maupun informasi pribadi pengguna.
2. **Patuhi Batas CPU 10ms Cloudflare Workers:** Kode backend Hono hanya boleh melakukan validasi JSON kecil (< 10 KB) dan kueri `SELECT` / `INSERT` sederhana ke Cloudflare D1.
3. **Isolasi Komputasi Berat ke Web Worker:** Fungsi parsing file, normalisasi massal, *deduplication*, dan *list diff* dilarang dijalankan di *main thread* React.

---

## 5. Spesifikasi Fitur Inti (Functional Requirements)

### Modul 1: Input Multi-Sumber & Auto-Parser
* **Unggah File & Tempel Teks:** Mendukung *drag-and-drop* file `.csv`, `.xlsx`, `.xls`, serta mode tab **"Tempel Teks Langsung"** (untuk *copy-paste* dari tabel web, Excel, atau daftar pesan WhatsApp).
* **Deteksi Cerdas Regional:** Otomatis mendeteksi pemisah kolom koma (`,`), titik koma (`;` — standar ekspor Excel pengaturan Indonesia), atau tab (`\t`), serta menangani karakter UTF-8 BOM.
* **Pemilih Baris Header:** Pengguna dapat menentukan baris ke berapa yang menjadi nama kolom (*header*) jika file memiliki baris judul/kop kosong di bagian atas.

### Modul 2: Penyeragam Data Otomatis (*One-Click Normalizer*)
Pengguna dapat mencentang aturan pembersihan per kolom yang dipilih:
* **Pembersihan Teks:** Menghapus spasi di awal/akhir (*trim*), mengubah spasi ganda menjadi satu spasi, dan menghapus karakter tak terlihat (*zero-width space*).
* **Penyeragaman Kapitalisasi:** Pilihan `Title Case` (contoh: `"budi santoso"` $\rightarrow$ `"Budi Santoso"`), `UPPERCASE`, atau `lowercase`.
* **Penyeragaman Nomor Telepon (Standar Indonesia & Umum):** Menghapus tanda hubung/spasi/kurung, lalu mengonversi awalan nomor menjadi format seragam pilihan pengguna (misalnya mengubah `+62812...` dan `62812...` menjadi `0812...`, atau sebaliknya).
* **Penyeragaman Tanggal:** Mendeteksi berbagai format umum (`DD/MM/YYYY`, `YYYY-MM-DD`, `DD-MMM-YYYY`) dan menyeragamkannya ke satu format pilihan.

### Modul 3: Penghapus Duplikat Cerdas (*Fuzzy Deduplication*)
* Pengguna memilih **1 atau gabungan beberapa kolom kunci** (misalnya: `Nama` + `No HP`).
* **Slider Ambang Kemiripan (*Similarity Threshold*):** Pengaturan dari `100%` (identik persis) hingga `75%` (toleransi salah ketik/singkatan).
* **Antarmuka Resolusi:** Menampilkan kelompok data yang terdeteksi ganda secara berdampingan sehingga pengguna dapat memilih satu klik *"Pertahankan Baris Terlengkap"* atau memilih manual mana yang dihapus.

### Modul 4: Pembanding Dua Daftar (*Smart List Diff*)
* Pengguna memasukkan **Daftar A** (misalnya: *Daftar Undangan*) dan **Daftar B** (misalnya: *Daftar Hadir*), lalu memetakan kolom kunci yang dibandingkan.
* Output dibagi ke dalam **4 tab terpisah** lengkap dengan jumlah barisnya:
  1. **Cocok Persis (*Exact Match*):** Ada di Daftar A dan Daftar B dengan kecocokan 100%.
  2. **Mirip / Perlu Cek (*Fuzzy Match*):** Ada di kedua daftar namun ejaannya sedikit berbeda (menampilkan skor kemiripan, misal `88%`, serta tombol konfirmasi *"Anggap Cocok"* atau *"Pisahkan"*).
  3. **Hanya Ada di Daftar A:** Data di Daftar A yang tidak ditemukan di Daftar B.
  4. **Hanya Ada di Daftar B:** Data baru di Daftar B yang tidak ada di Daftar A.

### Modul 5: Ekspor & Berbagi Templat Aturan (*Shareable Rule Presets*)
* **Ekspor Hasil:** Unduh hasil per tab atau gabungan ke `.xlsx`, `.csv`, atau tombol **"Salin ke Clipboard"** (format TSV agar langsung rapi saat di-*paste* ke Excel/Google Sheets).
* **Simpan & Bagikan Konfigurasi:** Pengguna dapat menyimpan pengaturan aturan pembersihan mereka ke Cloudflare D1. Sistem mengembalikan URL unik (contoh: `domain.com/?preset=abc1234`) yang jika dibuka rekan kerja, otomatis memuat aturan pembersihan kolom yang sama.

---

## 6. Desain Database (Cloudflare D1) & Kontrak API

### Skema SQLite (`schema.sql`)
```sql
CREATE TABLE IF NOT EXISTS presets (
  id TEXT PRIMARY KEY,               -- NanoID 8 karakter (contoh: 'x9k2m7p1')
  title TEXT NOT NULL,               -- Nama templat (maks 100 karakter)
  mode TEXT NOT NULL,                -- 'clean' | 'diff'
  config_json TEXT NOT NULL,         -- JSON aturan normalisasi & pemetaan kolom (maks 10KB)
  created_at INTEGER NOT NULL,       -- Unix timestamp (detik)
  access_count INTEGER DEFAULT 0     -- Statistik penggunaan ringan
);

CREATE INDEX idx_presets_created_at ON presets(created_at);
```

### Kontrak API Hono (`functions/api/[[route]].ts`)
* `POST /api/presets`
  * **Validasi:** Cek `title` (string, 3–100 karakter), `mode` (`'clean'` atau `'diff'`), dan ukuran `config_json` maksimal `10240` bytes. Terapkan validasi struktur JSON ketat agar tidak disalahgunakan menyimpan data mentah.
  * **Response (`201`):** `{ "id": "x9k2m7p1", "url": "/?preset=x9k2m7p1" }`
* `GET /api/presets/:id`
  * **Proses:** Ambil konfigurasi berdasarkan `id` dan tambahkan `access_count + 1`.
  * **Response (`200`):** `{ "id": "x9k2m7p1", "title": "...", "mode": "clean", "config": { ... } }`

---

## 7. Struktur Direktori Proyek (Monorepo Cloudflare Pages)

```text
/
├── functions/
│   └── api/
│       └── [[route]].ts          # Entry point Hono API untuk Cloudflare Pages Functions
├── public/
│   └── manifest.json             # Konfigurasi PWA agar tetap jalan saat offline
├── src/
│   ├── components/
│   │   ├── FileDropzone.tsx      # Komponen unggah file & tempel teks mentah
│   │   ├── VirtualDataTable.tsx  # Tabel pratinjau cepat dengan @tanstack/react-virtual
│   │   ├── NormalizerPanel.tsx   # Panel pengaturan aturan pembersihan per kolom
│   │   ├── DiffViewer.tsx        # Antarmuka 4 tab perbandingan Daftar A vs B
│   │   └── PrivacyBadge.tsx      # Indikator visual "100% Diproses Lokal di Browser"
│   ├── workers/
│   │   └── processor.worker.ts   # Web Worker untuk parsing, normalisasi, & fuzzy matching
│   ├── utils/
│   │   ├── normalizers.ts        # Fungsi murni pembersih teks, nomor HP, dan tanggal
│   │   └── fuzzyMatcher.ts       # Logika Levenshtein & pengelompokan duplikat
│   ├── types/
│   │   └── shared.ts             # Tipe TypeScript bersama untuk Frontend, Worker, & Hono API
│   ├── App.tsx
│   └── main.tsx
├── schema.sql                    # Skema migrasi database Cloudflare D1
├── wrangler.toml                 # Konfigurasi binding Cloudflare Pages & D1
├── package.json
└── tsconfig.json
```

---

## 8. Hal Teknis Penting yang Sering Terlewat

1. **Perangkap Memory Leak pada Web Worker:** Saat pengguna mengunggah file baru untuk menggantikan file lama, pastikan *state* array data lama di dalam Web Worker dan React dibersihkan (`null`) agar RAM browser HP/laptop spesifikasi rendah tidak penuh.
2. **Format Nomor HP Campuran:** Pengguna sering memiliki kolom nomor HP yang berawalan angka `0` hilang karena sebelumnya dibuka di Excel (misal: `8123456789` alih-alih `08123456789`). Aturan normalisasi nomor telepon harus menyertakan opsi *"Tambahkan `0` jika diawali angka `8`"*.
3. **Skor Kemiripan pada Nama Pendek:** Algoritma Levenshtein murni bisa keliru pada nama pendek (misal `"Adi"` dan `"Ari"` punya jarak 1 huruf dari 3 huruf = 66% mirip, padahal dua orang berbeda). Terapkan aturan pembobotan panjang karakter atau pencocokan berbasis token kata (*token-based matching*) untuk nama orang yang terdiri dari 2 kata atau lebih.
4. **Indikator Kepercayaan Pengguna:** Tampilkan lencana permanen di header bertuliskan *"100% Offline Processing — File Anda tidak pernah diunggah ke server"* disertai indikator status jaringan agar pengguna awam merasa aman memasukkan data penting.

---

## 9. Tahapan Pengerjaan (Implementation Milestones)

* **Tahap 1 — Fondasi & Worker Pipeline:** Inisialisasi proyek Vite + React + TypeScript + Tailwind, siapkan `shared.ts`, dan bangun komunikasi dasar antara React dengan `processor.worker.ts` untuk mem-parsing file CSV/Excel serta merendernya di `VirtualDataTable`.
* **Tahap 2 — Mesin Pembersih & Deduplikasi:** Implementasikan fungsi normalisasi (teks, nomor HP Indonesia, tanggal) dan algoritma *fuzzy deduplication* beserta UI resolusi grup duplikat.
* **Tahap 3 — Pembanding Dua Daftar & Ekspor:** Bangun alur *Smart List Diff* (Daftar A vs Daftar B) dengan tampilan 4 tab status serta fitur ekspor ke `.xlsx`, `.csv`, dan *Copy to Clipboard*.
* **Tahap 4 — Integrasi Backend Hono & Deploy Cloudflare:** Konfigurasi `wrangler.toml`, buat database D1 lokal/produksi, bangun endpoint `/api/presets` dengan Hono untuk fitur berbagi templat aturan, lalu deploy ke Cloudflare Pages.