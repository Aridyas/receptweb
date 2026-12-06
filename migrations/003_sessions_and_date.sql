ALTER TABLE transaksi_pendapatan ADD COLUMN IF NOT EXISTS tanggal_janji DATE;
ALTER TABLE transaksi_pendapatan ADD COLUMN IF NOT EXISTS sesi VARCHAR(30);
ALTER TABLE detail_transaksi ADD COLUMN IF NOT EXISTS sesi VARCHAR(30);
