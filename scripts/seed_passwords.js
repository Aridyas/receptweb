require('dotenv').config();
const { Pool } = require('pg');
const bcrypt = require('bcrypt');

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL belum diatur di file .env.');
    process.exit(1);
  }
  const initialPassword = process.env.INITIAL_PASSWORD;
  if (!initialPassword) {
    console.error('INITIAL_PASSWORD belum diatur di file .env.');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const usersRes = await pool.query(
      'SELECT id_pengguna FROM pengguna WHERE password_hash IS NULL'
    );

    let updatedUsers = 0;
    if (usersRes.rows.length > 0) {
      const hash = await bcrypt.hash(initialPassword, 10);
      const updateRes = await pool.query(
        'UPDATE pengguna SET password_hash = $1 WHERE password_hash IS NULL',
        [hash]
      );
      updatedUsers = updateRes.rowCount;
    }

    const priceRes = await pool.query(`
      INSERT INTO riwayat_harga (kode_layanan, harga_lama, harga_baru, tanggal, id_pengguna)
      SELECT l.kode_layanan, NULL, l.harga, now(), NULL
      FROM layanan l
      WHERE NOT EXISTS (
        SELECT 1 FROM riwayat_harga r WHERE r.kode_layanan = l.kode_layanan
      )
    `);

    console.log(
      `Seed selesai: ${updatedUsers} pengguna diperbarui, ${priceRes.rowCount} riwayat harga awal ditambahkan.`
    );
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Gagal menjalankan seed:', err.message);
  process.exit(1);
});
