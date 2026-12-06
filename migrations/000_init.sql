DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'jenis_kelamin_enum') THEN
    CREATE TYPE jenis_kelamin_enum AS ENUM ('L', 'P');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS pengguna (
  id_pengguna VARCHAR(10) PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('Admin', 'Resepsionis')),
  no_hp VARCHAR(20) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS pelanggan (
  id_pelanggan VARCHAR(15) PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  no_hp VARCHAR(20) NOT NULL,
  usia INT CHECK (usia >= 0),
  alamat TEXT,
  riwayat_penyakit TEXT,
  catatan_tambahan TEXT,
  jenis_kelamin jenis_kelamin_enum NOT NULL
);

CREATE TABLE IF NOT EXISTS terapis (
  id_terapis VARCHAR(10) PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  no_hp VARCHAR(20) NOT NULL,
  jenis_kelamin VARCHAR(1) NOT NULL CHECK (jenis_kelamin IN ('L', 'P')),
  tempat_lahir VARCHAR(100),
  tanggal_lahir DATE,
  alamat TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS layanan (
  kode_layanan VARCHAR(10) PRIMARY KEY,
  nama_layanan VARCHAR(100) NOT NULL UNIQUE,
  harga DECIMAL(12,2) NOT NULL CHECK (harga > 0)
);

CREATE TABLE IF NOT EXISTS transaksi_pendapatan (
  kode_referensi VARCHAR(20) PRIMARY KEY,
  id_pelanggan VARCHAR(15) NOT NULL REFERENCES pelanggan(id_pelanggan),
  id_pengguna VARCHAR(10) NOT NULL REFERENCES pengguna(id_pengguna),
  tanggal TIMESTAMP NOT NULL DEFAULT now(),
  metode_pembayaran VARCHAR(50) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Lunas',
  total_biaya DECIMAL(12,2) NOT NULL CHECK (total_biaya >= 0)
);

CREATE TABLE IF NOT EXISTS detail_transaksi (
  id_detail VARCHAR(15) PRIMARY KEY,
  kode_referensi VARCHAR(20) NOT NULL REFERENCES transaksi_pendapatan(kode_referensi),
  kode_layanan VARCHAR(10) NOT NULL REFERENCES layanan(kode_layanan),
  id_terapis VARCHAR(10) NOT NULL REFERENCES terapis(id_terapis),
  quantity INT NOT NULL CHECK (quantity > 0),
  diskon DECIMAL(12,2) NOT NULL DEFAULT 0,
  komisi DECIMAL(12,2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS log_aktivitas (
  id_log VARCHAR(20) PRIMARY KEY,
  id_pengguna VARCHAR(10) REFERENCES pengguna(id_pengguna),
  nama_pengguna VARCHAR(100) NOT NULL,
  tanggal TIMESTAMP NOT NULL DEFAULT now(),
  ip_address VARCHAR(64),
  user_agent TEXT,
  payload TEXT,
  keterangan TEXT NOT NULL
);

INSERT INTO pengguna (id_pengguna, nama, role, no_hp) VALUES
  ('USR-01', 'Admin Klinik', 'Admin', '081111111111'),
  ('USR-02', 'Resepsionis Klinik', 'Resepsionis', '082222222222')
ON CONFLICT (id_pengguna) DO NOTHING;

INSERT INTO terapis (id_terapis, nama, no_hp, jenis_kelamin, tempat_lahir, tanggal_lahir, alamat) VALUES
  ('TRP-01', 'Ahmad Fauzi', '081300000001', 'L', 'Bandung', '1990-05-12', 'Jl. Melati No. 10'),
  ('TRP-02', 'Siti Rahmawati', '081300000002', 'P', 'Jakarta', '1993-08-21', 'Jl. Kenanga No. 5')
ON CONFLICT (id_terapis) DO NOTHING;

INSERT INTO layanan (kode_layanan, nama_layanan, harga) VALUES
  ('L1', 'Bekam Sunah', 75000),
  ('L2', 'Bekam Tanduk', 90000),
  ('L5', 'Pijat Tradisional', 95000)
ON CONFLICT (kode_layanan) DO NOTHING;
