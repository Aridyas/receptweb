require('dotenv').config();
const { withTransaction } = require('../src/db');

const THERAPISTS = [
  {
    id_terapis: 'TRP-01',
    nama: 'Abdul Gofur',
    no_hp: '085775057717',
    jenis_kelamin: 'L',
    tempat_lahir: 'Karawang',
    tanggal_lahir: '2007-05-12',
    alamat: 'Jl. Raya Klapanunggal, Bogor',
    days: [1, 2, 3, 4, 5, 6],
  },
  {
    id_terapis: 'TRP-02',
    nama: 'Nabila Pratiwi',
    no_hp: '083140848428',
    jenis_kelamin: 'P',
    tempat_lahir: 'Tegal',
    tanggal_lahir: '2005-05-06',
    alamat: 'Citra Indah City, Jonggol',
    days: [1, 2, 3, 4, 5, 6, 7],
  },
  {
    id_terapis: 'TRP-03',
    nama: 'Maulidiyawati Rohmah',
    no_hp: '085697635594',
    jenis_kelamin: 'P',
    tempat_lahir: 'Karawang',
    tanggal_lahir: '2007-04-09',
    alamat: 'Citra Indah City, Jonggol',
    days: [1, 2, 3, 4, 5, 6],
  },
  {
    id_terapis: 'TRP-04',
    nama: 'Permana Kusuma',
    no_hp: '085710726470',
    jenis_kelamin: 'L',
    tempat_lahir: 'Karawang',
    tanggal_lahir: '2008-03-22',
    alamat: 'Citra Indah City, Jonggol',
    days: [1, 2, 3, 4, 5, 6, 7],
  },
];

const SERVICES = [
  { kode_layanan: 'L1', nama_layanan: 'Bekam Sunah', harga: 75000 },
  { kode_layanan: 'L2', nama_layanan: 'Bekam Kepala', harga: 55000 },
  { kode_layanan: 'L3', nama_layanan: 'Totok Wajah - Bekam Estetika', harga: 60000 },
  { kode_layanan: 'L4', nama_layanan: 'Totok Wajah + Masker', harga: 60000 },
  { kode_layanan: 'L5', nama_layanan: 'Pijat Tradisional (60)', harga: 95000 },
  { kode_layanan: 'L6', nama_layanan: "Pijat Tradisional (90)'", harga: 142000 },
  { kode_layanan: 'L8', nama_layanan: "Totok Punggung (60)'", harga: 95000 },
  { kode_layanan: 'L12', nama_layanan: 'Infrared', harga: 25000 },
  { kode_layanan: 'P1', nama_layanan: 'Paket 1 (bekam Sunah+ Bekam Kepala+infrared)', harga: 140000 },
  {
    kode_layanan: 'P3',
    nama_layanan: 'Paket 3 (bekam Sunah + Infra Red + Totok Punggung / Pijat Tradisonal / Pijat Kering)',
    harga: 185000,
  },
];

const CUSTOMERS = [
  {
    id_pelanggan: 'CUST-0001',
    nama: 'Yusuf',
    no_hp: '081280000101',
    usia: 32,
    jenis_kelamin: 'L',
    alamat: 'BOGOR',
    riwayat_penyakit: 'Pegal-pegal',
    catatan_tambahan: 'Rutin bekam & pijat',
  },
  {
    id_pelanggan: 'CUST-0002',
    nama: 'Kiki Andi',
    no_hp: '081280000102',
    usia: 30,
    jenis_kelamin: 'P',
    alamat: 'Citra Indah City',
    riwayat_penyakit: 'Kolesterol ringan',
    catatan_tambahan: 'Paket 3',
  },
  {
    id_pelanggan: 'CUST-0003',
    nama: 'Isnu - Fifi',
    no_hp: '081280000103',
    usia: 40,
    jenis_kelamin: 'P',
    alamat: 'Jonggol',
    riwayat_penyakit: 'Nyeri punggung',
    catatan_tambahan: 'Totok punggung',
  },
  {
    id_pelanggan: 'CUST-0004',
    nama: 'Adnan',
    no_hp: '081280000104',
    usia: 26,
    jenis_kelamin: 'L',
    alamat: 'Cluster Mahoni',
    riwayat_penyakit: 'Pusing ringan',
    catatan_tambahan: 'Pijat + bekam kepala',
  },
  {
    id_pelanggan: 'CUST-0005',
    nama: 'Oci Setiawaty',
    no_hp: '081280000105',
    usia: 35,
    jenis_kelamin: 'P',
    alamat: 'JONGGOL',
    riwayat_penyakit: null,
    catatan_tambahan: null,
  },
  {
    id_pelanggan: 'CUST-0006',
    nama: 'Taryono Kusumo Ferryanto',
    no_hp: '081280000106',
    usia: 47,
    jenis_kelamin: 'L',
    alamat: 'Cileungsi, Bogor',
    riwayat_penyakit: 'Alhamdulillah sehat walafiat dan gagah perkasa',
    catatan_tambahan: null,
  },
  {
    id_pelanggan: 'CUST-0007',
    nama: 'Yuyun',
    no_hp: '081280000107',
    usia: 30,
    jenis_kelamin: 'P',
    alamat: 'Puri, Cibarusah',
    riwayat_penyakit: null,
    catatan_tambahan: null,
  },
  {
    id_pelanggan: 'CUST-0008',
    nama: 'Kumala Dewi',
    no_hp: '081280000108',
    usia: 30,
    jenis_kelamin: 'P',
    alamat: 'Jakarta',
    riwayat_penyakit: null,
    catatan_tambahan: null,
  },
  {
    id_pelanggan: 'CUST-0009',
    nama: 'Sari Klp September 2026',
    no_hp: '08561494627',
    usia: 30,
    jenis_kelamin: 'P',
    alamat: 'Pesona Kahuripan',
    riwayat_penyakit: 'Tensi: 110/76',
    catatan_tambahan: null,
  },
  {
    id_pelanggan: 'CUST-0010',
    nama: 'Yanah',
    no_hp: '087749380239',
    usia: 45,
    jenis_kelamin: 'P',
    alamat: 'Cic',
    riwayat_penyakit: null,
    catatan_tambahan: null,
  },
  {
    id_pelanggan: 'CUST-0011',
    nama: 'Siti',
    no_hp: '081293946768',
    usia: 25,
    jenis_kelamin: 'P',
    alamat: 'Cic',
    riwayat_penyakit: null,
    catatan_tambahan: null,
  },
  {
    id_pelanggan: 'CUST-0012',
    nama: 'Ferdi',
    no_hp: '081287659522',
    usia: 28,
    jenis_kelamin: 'L',
    alamat: 'Cic',
    riwayat_penyakit: null,
    catatan_tambahan: null,
  },
  {
    id_pelanggan: 'CUST-0013',
    nama: 'Anisya Salsabila Hany',
    no_hp: '085718010437',
    usia: 30,
    jenis_kelamin: 'P',
    alamat: 'Citra Indah City Jonggol',
    riwayat_penyakit: null,
    catatan_tambahan: null,
  },
  {
    id_pelanggan: 'CUST-0014',
    nama: 'Asmadi',
    no_hp: '081330776319',
    usia: 50,
    jenis_kelamin: 'L',
    alamat: 'Citra Indah City Jonggol',
    riwayat_penyakit: null,
    catatan_tambahan: null,
  },
  {
    id_pelanggan: 'CUST-0015',
    nama: 'Narti',
    no_hp: '081280000115',
    usia: 45,
    jenis_kelamin: 'P',
    alamat: 'PNI, Klapanunggal',
    riwayat_penyakit: 'Kesemutan',
    catatan_tambahan: null,
  },
  {
    id_pelanggan: 'CUST-0016',
    nama: 'Niken',
    no_hp: '081280000116',
    usia: 35,
    jenis_kelamin: 'P',
    alamat: 'Cluster Gladiola',
    riwayat_penyakit: 'Mencoba bekam saja',
    catatan_tambahan: 'Keluhan: Bibir kering',
  },
  {
    id_pelanggan: 'CUST-0017',
    nama: 'Achmad Azhari',
    no_hp: '081280000117',
    usia: 35,
    jenis_kelamin: 'L',
    alamat: 'Cluster Vinus',
    riwayat_penyakit: 'Sesak',
    catatan_tambahan: 'Pegal dibagian leher',
  },
  {
    id_pelanggan: 'CUST-0018',
    nama: 'Nanda',
    no_hp: '081280000118',
    usia: 35,
    jenis_kelamin: 'P',
    alamat: 'Cibarusah',
    riwayat_penyakit: 'Asam lambung',
    catatan_tambahan: 'Gerd',
  },
  {
    id_pelanggan: 'CUST-0019',
    nama: 'Dini',
    no_hp: '081280000119',
    usia: 37,
    jenis_kelamin: 'P',
    alamat: 'Cibucil',
    riwayat_penyakit: 'Vertigo',
    catatan_tambahan: null,
  },
  {
    id_pelanggan: 'CUST-0020',
    nama: 'Bram/ifin',
    no_hp: '081280000120',
    usia: 40,
    jenis_kelamin: 'L',
    alamat: 'Citra Indah',
    riwayat_penyakit: 'Asam urat kronis',
    catatan_tambahan: null,
  },
];

const SAMPLE_TRANSACTIONS = [
  {
    kode_referensi: 'INV-260925-0001',
    id_pelanggan: 'CUST-0001',
    tanggal: '2026-09-25 08:30:00',
    tanggal_janji: '2026-09-25',
    sesi: 'Sesi 1 (07:00-09:00)',
    metode_pembayaran: 'Cash',
    lines: [
      { id_detail: 'DTL-900001', kode_layanan: 'L1', id_terapis: 'TRP-01', quantity: 1, harga_satuan: 75000 },
      { id_detail: 'DTL-900002', kode_layanan: 'L5', id_terapis: 'TRP-01', quantity: 1, harga_satuan: 95000 },
    ],
  },
  {
    kode_referensi: 'INV-260925-0002',
    id_pelanggan: 'CUST-0002',
    tanggal: '2026-09-25 10:15:00',
    tanggal_janji: '2026-09-25',
    sesi: 'Sesi 2 (10:00-12:00)',
    metode_pembayaran: 'Bank Transfer',
    lines: [
      { id_detail: 'DTL-900003', kode_layanan: 'P3', id_terapis: 'TRP-02', quantity: 1, harga_satuan: 185000 },
    ],
  },
  {
    kode_referensi: 'INV-260926-0003',
    id_pelanggan: 'CUST-0003',
    tanggal: '2026-09-26 07:45:00',
    tanggal_janji: '2026-09-26',
    sesi: 'Sesi 1 (07:00-09:00)',
    metode_pembayaran: 'Cash',
    lines: [
      { id_detail: 'DTL-900004', kode_layanan: 'L8', id_terapis: 'TRP-03', quantity: 1, harga_satuan: 95000 },
    ],
  },
  {
    kode_referensi: 'INV-260926-0004',
    id_pelanggan: 'CUST-0004',
    tanggal: '2026-09-26 13:20:00',
    tanggal_janji: '2026-09-26',
    sesi: 'Sesi 3 (13:00-15:00)',
    metode_pembayaran: 'EDC BRI',
    lines: [
      { id_detail: 'DTL-900005', kode_layanan: 'L5', id_terapis: 'TRP-04', quantity: 1, harga_satuan: 95000 },
      { id_detail: 'DTL-900006', kode_layanan: 'L2', id_terapis: 'TRP-04', quantity: 1, harga_satuan: 55000 },
    ],
  },
  {
    kode_referensi: 'INV-260927-0005',
    id_pelanggan: 'CUST-0006',
    tanggal: '2026-09-27 10:30:00',
    tanggal_janji: '2026-09-27',
    sesi: 'Sesi 2 (10:00-12:00)',
    metode_pembayaran: 'Cash',
    lines: [
      { id_detail: 'DTL-900007', kode_layanan: 'P1', id_terapis: 'TRP-02', quantity: 1, harga_satuan: 140000 },
    ],
  },
  {
    kode_referensi: 'INV-260928-0006',
    id_pelanggan: 'CUST-0009',
    tanggal: '2026-09-28 08:00:00',
    tanggal_janji: '2026-09-28',
    sesi: 'Sesi 1 (07:00-09:00)',
    metode_pembayaran: 'Cash',
    lines: [
      { id_detail: 'DTL-900008', kode_layanan: 'L3', id_terapis: 'TRP-03', quantity: 1, harga_satuan: 60000 },
      { id_detail: 'DTL-900009', kode_layanan: 'L12', id_terapis: 'TRP-03', quantity: 1, harga_satuan: 25000 },
    ],
  },
  {
    kode_referensi: 'INV-261205-0007',
    id_pelanggan: 'CUST-0016',
    tanggal: '2026-12-05 10:10:00',
    tanggal_janji: '2026-12-05',
    sesi: 'Sesi 2 (10:00-12:00)',
    metode_pembayaran: 'Cash',
    lines: [
      { id_detail: 'DTL-900010', kode_layanan: 'L1', id_terapis: 'TRP-03', quantity: 1, harga_satuan: 75000 },
    ],
  },
  {
    kode_referensi: 'INV-261205-0008',
    id_pelanggan: 'CUST-0020',
    tanggal: '2026-12-05 16:05:00',
    tanggal_janji: '2026-12-05',
    sesi: 'Sesi 4 (16:00-18:00)',
    metode_pembayaran: 'Bank Transfer',
    lines: [
      { id_detail: 'DTL-900011', kode_layanan: 'P3', id_terapis: 'TRP-04', quantity: 1, harga_satuan: 185000 },
    ],
  },
];

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL belum diatur di file .env.');
    process.exit(1);
  }

  const summary = await withTransaction(async (client) => {
    await client.query(`
      DELETE FROM detail_transaksi
      WHERE kode_referensi IN (
        SELECT tp.kode_referensi
        FROM transaksi_pendapatan tp
        JOIN pelanggan p ON p.id_pelanggan = tp.id_pelanggan
        WHERE p.nama LIKE 'Budi Santoso%'
           OR p.nama = 'Rina Marlina'
           OR p.id_pelanggan IN ('CUST-01', 'CUST-02')
      )
    `);
    await client.query(`
      DELETE FROM transaksi_pendapatan
      WHERE id_pelanggan IN (
        SELECT id_pelanggan FROM pelanggan
        WHERE nama LIKE 'Budi Santoso%'
           OR nama = 'Rina Marlina'
           OR id_pelanggan IN ('CUST-01', 'CUST-02')
      )
    `);
    const cleanedRes = await client.query(`
      DELETE FROM pelanggan
      WHERE nama LIKE 'Budi Santoso%'
         OR nama = 'Rina Marlina'
         OR id_pelanggan IN ('CUST-01', 'CUST-02')
    `);

    for (const t of THERAPISTS) {
      await client.query(
        `INSERT INTO terapis
          (id_terapis, nama, no_hp, jenis_kelamin, tempat_lahir, tanggal_lahir, alamat)
         VALUES ($1, $2, $3, $4, $5, $6::date, $7)
         ON CONFLICT (id_terapis) DO UPDATE
         SET nama = EXCLUDED.nama,
             no_hp = EXCLUDED.no_hp,
             jenis_kelamin = EXCLUDED.jenis_kelamin,
             tempat_lahir = EXCLUDED.tempat_lahir,
             tanggal_lahir = EXCLUDED.tanggal_lahir,
             alamat = EXCLUDED.alamat`,
        [t.id_terapis, t.nama, t.no_hp, t.jenis_kelamin, t.tempat_lahir, t.tanggal_lahir, t.alamat]
      );

      await client.query(
        'DELETE FROM jadwal_terapis WHERE id_terapis = $1 AND NOT (hari = ANY($2))',
        [t.id_terapis, t.days]
      );

      for (const hari of t.days) {
        await client.query(
          `INSERT INTO jadwal_terapis (id_terapis, hari, jam_mulai, jam_selesai)
           VALUES ($1, $2, '07:00', '18:00')
           ON CONFLICT (id_terapis, hari) DO UPDATE
           SET jam_mulai = EXCLUDED.jam_mulai,
               jam_selesai = EXCLUDED.jam_selesai`,
          [t.id_terapis, hari]
        );
      }
    }

    for (const s of SERVICES) {
      await client.query(
        `INSERT INTO layanan (kode_layanan, nama_layanan, harga)
         VALUES ($1, $2, $3)
         ON CONFLICT (kode_layanan) DO UPDATE
         SET nama_layanan = EXCLUDED.nama_layanan,
             harga = EXCLUDED.harga`,
        [s.kode_layanan, s.nama_layanan, s.harga]
      );
    }

    const priceRes = await client.query(`
      INSERT INTO riwayat_harga (kode_layanan, harga_lama, harga_baru, tanggal, id_pengguna)
      SELECT l.kode_layanan, NULL, l.harga, now(), NULL
      FROM layanan l
      WHERE NOT EXISTS (
        SELECT 1 FROM riwayat_harga r WHERE r.kode_layanan = l.kode_layanan
      )
    `);

    for (const c of CUSTOMERS) {
      await client.query(
        `INSERT INTO pelanggan
          (id_pelanggan, nama, no_hp, usia, jenis_kelamin, alamat, riwayat_penyakit, catatan_tambahan)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id_pelanggan) DO UPDATE
         SET nama = EXCLUDED.nama,
             no_hp = EXCLUDED.no_hp,
             usia = EXCLUDED.usia,
             jenis_kelamin = EXCLUDED.jenis_kelamin,
             alamat = EXCLUDED.alamat,
             riwayat_penyakit = EXCLUDED.riwayat_penyakit,
             catatan_tambahan = EXCLUDED.catatan_tambahan`,
        [
          c.id_pelanggan,
          c.nama,
          c.no_hp,
          c.usia,
          c.jenis_kelamin,
          c.alamat,
          c.riwayat_penyakit,
          c.catatan_tambahan,
        ]
      );
    }

    let trxInserted = 0;
    for (const trx of SAMPLE_TRANSACTIONS) {
      const total = trx.lines.reduce((sum, l) => sum + l.harga_satuan * l.quantity, 0);
      const tRes = await client.query(
        `INSERT INTO transaksi_pendapatan
          (kode_referensi, id_pelanggan, id_pengguna, tanggal, tanggal_janji, sesi, metode_pembayaran, status, total_biaya)
         VALUES ($1, $2, 'USR-02', $3::timestamp, $4::date, $5, $6, 'Lunas', $7)
         ON CONFLICT (kode_referensi) DO NOTHING`,
        [
          trx.kode_referensi,
          trx.id_pelanggan,
          trx.tanggal,
          trx.tanggal_janji,
          trx.sesi,
          trx.metode_pembayaran,
          total,
        ]
      );
      trxInserted += tRes.rowCount;

      for (const l of trx.lines) {
        await client.query(
          `INSERT INTO detail_transaksi
            (id_detail, kode_referensi, kode_layanan, nama_layanan_kustom, id_terapis, sesi, quantity, diskon, biaya_tambahan, catatan, komisi, harga_satuan)
           VALUES ($1, $2, $3, NULL, $4, $5, $6, 0, 0, NULL, 0, $7)
           ON CONFLICT (id_detail) DO NOTHING`,
          [
            l.id_detail,
            trx.kode_referensi,
            l.kode_layanan,
            l.id_terapis,
            trx.sesi,
            l.quantity,
            l.harga_satuan,
          ]
        );
      }
    }

    return {
      cleaned: cleanedRes.rowCount,
      therapists: THERAPISTS.length,
      services: SERVICES.length,
      priceHistoryAdded: priceRes.rowCount,
      customers: CUSTOMERS.length,
      transactionsAdded: trxInserted,
    };
  });

  console.log('Seed mock data selesai:', JSON.stringify(summary));
}

main()
  .catch((err) => {
    console.error('Gagal menjalankan seed mock data:', err.message);
    process.exit(1);
  })
  .finally(async () => {
    const { pool } = require('../src/db');
    await pool.end();
  });
