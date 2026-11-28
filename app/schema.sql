CREATE TABLE IF NOT EXISTS presets (
  id TEXT PRIMARY KEY,               -- NanoID 8 karakter (contoh: 'x9k2m7p1')
  title TEXT NOT NULL,               -- Nama templat (maks 100 karakter)
  mode TEXT NOT NULL,                -- 'clean' | 'diff'
  config_json TEXT NOT NULL,         -- JSON aturan normalisasi & pemetaan kolom (maks 10KB)
  created_at INTEGER NOT NULL,       -- Unix timestamp (detik)
  access_count INTEGER DEFAULT 0     -- Statistik penggunaan ringan
);

CREATE INDEX idx_presets_created_at ON presets(created_at);
