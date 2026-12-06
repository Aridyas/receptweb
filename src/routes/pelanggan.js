const crypto = require('crypto');
const express = require('express');
const { query, withTransaction } = require('../db');
const { logActivity } = require('../auth');

const router = express.Router();

function parseCustomerBody(body) {
  const nama = (body.nama || '').trim();
  const no_hp = (body.no_hp || '').trim();
  const jenis_kelamin = (body.jenis_kelamin || '').trim();
  const usiaRaw = (body.usia || '').trim();
  const alamat = (body.alamat || '').trim() || null;
  const riwayat_penyakit = (body.riwayat_penyakit || '').trim() || null;
  const catatan_tambahan = (body.catatan_tambahan || '').trim() || null;

  let usia = null;
  if (usiaRaw !== '') {
    if (!/^\d+$/.test(usiaRaw)) {
      return { error: 'Usia harus berupa angka bulat non-negatif.' };
    }
    usia = Number(usiaRaw);
    if (!Number.isInteger(usia) || usia < 0) {
      return { error: 'Usia tidak boleh kurang dari 0.' };
    }
  }

  if (!nama) return { error: 'Nama pelanggan wajib diisi.' };
  if (!no_hp) return { error: 'Nomor HP pelanggan wajib diisi.' };
  if (usia === null) return { error: 'Usia pelanggan wajib diisi.' };
  if (jenis_kelamin !== 'L' && jenis_kelamin !== 'P') {
    return { error: 'Jenis kelamin wajib dipilih (L atau P).' };
  }

  return {
    data: {
      nama,
      no_hp,
      usia,
      alamat,
      riwayat_penyakit,
      catatan_tambahan,
      jenis_kelamin,
    },
  };
}

router.get('/', async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    let result;
    if (q) {
      const pattern = `%${q}%`;
      result = await query(
        `SELECT id_pelanggan, nama, no_hp, usia, jenis_kelamin, alamat
         FROM pelanggan
         WHERE nama ILIKE $1 OR no_hp ILIKE $1
         ORDER BY nama ASC`,
        [pattern]
      );
    } else {
      result = await query(
        `SELECT id_pelanggan, nama, no_hp, usia, jenis_kelamin, alamat
         FROM pelanggan
         ORDER BY nama ASC`
      );
    }
    return res.render('pelanggan_list', {
      title: 'Data Pelanggan',
      customers: result.rows,
      q,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/baru', (req, res) => {
  return res.redirect('/transaksi/baru');
});

router.post('/', async (req, res, next) => {
  const returnTo = req.body.returnTo === '/transaksi/baru' ? '/transaksi/baru' : '';
  const parsed = parseCustomerBody(req.body);

  if (parsed.error) {
    return res.status(400).render('pelanggan_form', {
      title: 'Tambah Pelanggan',
      isEdit: false,
      error: parsed.error,
      returnTo,
      customer: req.body,
    });
  }

  try {
    const d = parsed.data;
    const newId = await withTransaction(async (client) => {
      let insertedId = null;
      for (let attempt = 0; attempt < 10; attempt++) {
        const candidate = `CUST-${crypto.randomInt(1000, 10000)}`;
        await client.query('SAVEPOINT sp_cust');
        try {
          await client.query(
            `INSERT INTO pelanggan
              (id_pelanggan, nama, no_hp, usia, alamat, riwayat_penyakit, catatan_tambahan, jenis_kelamin)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
              candidate,
              d.nama,
              d.no_hp,
              d.usia,
              d.alamat,
              d.riwayat_penyakit,
              d.catatan_tambahan,
              d.jenis_kelamin,
            ]
          );
          await client.query('RELEASE SAVEPOINT sp_cust');
          insertedId = candidate;
          break;
        } catch (err) {
          await client.query('ROLLBACK TO SAVEPOINT sp_cust');
          if (err.code === '23505' && attempt < 9) {
            continue;
          }
          throw err;
        }
      }
      if (!insertedId) {
        throw new Error('Gagal membuat ID pelanggan unik.');
      }

      await logActivity(client, req, 'Menambah Pelanggan', {
        id_pelanggan: insertedId,
        nama: d.nama,
      });
      return insertedId;
    });

    req.session.flash = { type: 'success', text: 'Pelanggan baru berhasil ditambahkan.' };
    if (returnTo === '/transaksi/baru') {
      return res.redirect(`/transaksi/baru?id_pelanggan=${encodeURIComponent(newId)}`);
    }
    return res.redirect(`/pelanggan/${encodeURIComponent(newId)}`);
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const custRes = await query('SELECT * FROM pelanggan WHERE id_pelanggan = $1', [id]);
    const customer = custRes.rows[0];
    if (!customer) {
      return res.status(404).render('error', {
        title: 'Pelanggan Tidak Ditemukan',
        message: 'Data pelanggan tidak ditemukan.',
      });
    }

    const trxRes = await query(
      `SELECT t.kode_referensi, t.tanggal, t.tanggal_janji, t.sesi,
              t.metode_pembayaran, t.status, t.total_biaya,
              COALESCE(
                (
                  SELECT string_agg(
                    COALESCE(dt.nama_layanan_kustom, l.nama_layanan) ||
                    CASE WHEN dt.quantity > 1 THEN ' x' || dt.quantity::text ELSE '' END,
                    ', ' ORDER BY dt.id_detail
                  )
                  FROM detail_transaksi dt
                  LEFT JOIN layanan l ON l.kode_layanan = dt.kode_layanan
                  WHERE dt.kode_referensi = t.kode_referensi
                ),
                '-'
              ) AS layanan_list
       FROM transaksi_pendapatan t
       WHERE t.id_pelanggan = $1
       ORDER BY t.tanggal DESC`,
      [id]
    );

    const totalSpend = trxRes.rows.reduce((sum, r) => sum + Number(r.total_biaya || 0), 0);

    return res.render('pelanggan_detail', {
      title: `Pelanggan - ${customer.nama}`,
      customer,
      transactions: trxRes.rows,
      trxCount: trxRes.rows.length,
      totalSpend,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/edit', async (req, res, next) => {
  try {
    const custRes = await query('SELECT * FROM pelanggan WHERE id_pelanggan = $1', [req.params.id]);
    const customer = custRes.rows[0];
    if (!customer) {
      return res.status(404).render('error', {
        title: 'Pelanggan Tidak Ditemukan',
        message: 'Data pelanggan tidak ditemukan.',
      });
    }
    return res.render('pelanggan_form', {
      title: `Ubah Pelanggan - ${customer.nama}`,
      isEdit: true,
      error: null,
      returnTo: '',
      customer,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/edit', async (req, res, next) => {
  try {
    const { id } = req.params;
    const existingRes = await query('SELECT id_pelanggan FROM pelanggan WHERE id_pelanggan = $1', [id]);
    if (existingRes.rows.length === 0) {
      return res.status(404).render('error', {
        title: 'Pelanggan Tidak Ditemukan',
        message: 'Data pelanggan tidak ditemukan.',
      });
    }

    const parsed = parseCustomerBody(req.body);
    if (parsed.error) {
      return res.status(400).render('pelanggan_form', {
        title: 'Ubah Pelanggan',
        isEdit: true,
        error: parsed.error,
        returnTo: '',
        customer: { ...req.body, id_pelanggan: id },
      });
    }

    const d = parsed.data;
    await withTransaction(async (client) => {
      await client.query(
        `UPDATE pelanggan
         SET nama = $1, no_hp = $2, usia = $3, alamat = $4,
             riwayat_penyakit = $5, catatan_tambahan = $6, jenis_kelamin = $7
         WHERE id_pelanggan = $8`,
        [
          d.nama,
          d.no_hp,
          d.usia,
          d.alamat,
          d.riwayat_penyakit,
          d.catatan_tambahan,
          d.jenis_kelamin,
          id,
        ]
      );
      await logActivity(client, req, 'Mengubah Pelanggan', {
        id_pelanggan: id,
        nama: d.nama,
      });
    });

    req.session.flash = { type: 'success', text: 'Data pelanggan berhasil diperbarui.' };
    return res.redirect(`/pelanggan/${encodeURIComponent(id)}`);
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/hapus', async (req, res, next) => {
  try {
    const { id } = req.params;
    const countRes = await query(
      'SELECT COUNT(*)::int AS cnt FROM transaksi_pendapatan WHERE id_pelanggan = $1',
      [id]
    );
    if (countRes.rows[0].cnt > 0) {
      req.session.flash = {
        type: 'error',
        text: 'Pelanggan tidak dapat dihapus karena sudah memiliki riwayat transaksi.',
      };
      return res.redirect(`/pelanggan/${encodeURIComponent(id)}`);
    }

    const deleted = await withTransaction(async (client) => {
      const delRes = await client.query('DELETE FROM pelanggan WHERE id_pelanggan = $1', [id]);
      if (delRes.rowCount === 0) return false;
      await logActivity(client, req, 'Menghapus Pelanggan', { id_pelanggan: id });
      return true;
    });

    if (!deleted) {
      return res.status(404).render('error', {
        title: 'Pelanggan Tidak Ditemukan',
        message: 'Data pelanggan tidak ditemukan.',
      });
    }

    req.session.flash = { type: 'success', text: 'Data pelanggan berhasil dihapus.' };
    return res.redirect('/pelanggan');
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
