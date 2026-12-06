ALTER TABLE detail_transaksi ALTER COLUMN kode_layanan DROP NOT NULL;
ALTER TABLE detail_transaksi ADD COLUMN IF NOT EXISTS nama_layanan_kustom VARCHAR(100);
ALTER TABLE detail_transaksi ADD COLUMN IF NOT EXISTS biaya_tambahan DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (biaya_tambahan >= 0);
ALTER TABLE detail_transaksi ADD COLUMN IF NOT EXISTS catatan TEXT;
