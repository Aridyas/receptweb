ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS password_hash TEXT;

CREATE TABLE IF NOT EXISTS jadwal_terapis (
  id_jadwal SERIAL PRIMARY KEY,
  id_terapis VARCHAR(10) NOT NULL REFERENCES terapis(id_terapis),
  hari SMALLINT NOT NULL CHECK (hari BETWEEN 1 AND 7),
  jam_mulai TIME NOT NULL,
  jam_selesai TIME NOT NULL CHECK (jam_selesai > jam_mulai),
  UNIQUE (id_terapis, hari)
);

CREATE TABLE IF NOT EXISTS riwayat_harga (
  id_riwayat SERIAL PRIMARY KEY,
  kode_layanan VARCHAR(10) NOT NULL REFERENCES layanan(kode_layanan),
  harga_lama DECIMAL(12,2),
  harga_baru DECIMAL(12,2) NOT NULL,
  tanggal TIMESTAMP NOT NULL DEFAULT now(),
  id_pengguna VARCHAR(10) REFERENCES pengguna(id_pengguna)
);

ALTER TABLE detail_transaksi ADD COLUMN IF NOT EXISTS harga_satuan DECIMAL(12,2);
