const express = require('express');
const { query, withTransaction } = require('../db');
const { requireAdmin, logActivity } = require('../auth');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const [servicesRes, historyRes] = await Promise.all([
      query('SELECT kode_layanan, nama_layanan, harga FROM layanan ORDER BY kode_layanan ASC'),
      query(
        `SELECT r.id_riwayat, r.kode_layanan, l.nama_layanan, r.harga_lama, r.harga_baru,
                r.tanggal, u.nama AS nama_pengguna
         FROM riwayat_harga r
         JOIN layanan l ON l.kode_layanan = r.kode_layanan
         LEFT JOIN pengguna u ON u.id_pengguna = r.id_pengguna
         ORDER BY r.tanggal DESC, r.id_riwayat DESC`
      ),
    ]);

    return res.render('harga', {
      title: 'Daftar & Riwayat Harga',
      services: servicesRes.rows,
      history: historyRes.rows,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/riwayat/hapus-semua', requireAdmin, async (req, res, next) => {
  try {
    const count = await withTransaction(async (client) => {
      const delRes = await client.query('DELETE FROM riwayat_harga');
      await logActivity(client, req, 'Menghapus Semua Riwayat Harga', {
        jumlah_dihapus: delRes.rowCount,
      });
      return delRes.rowCount;
    });

    req.session.flash = {
      type: 'success',
      text: `Semua riwayat perubahan harga (${count} data) berhasil dihapus.`,
    };
    return res.redirect('/harga');
  } catch (err) {
    return next(err);
  }
});

router.post('/riwayat/:id_riwayat/hapus', requireAdmin, async (req, res, next) => {
  try {
    const idRiwayat = Number(req.params.id_riwayat);
    if (!Number.isInteger(idRiwayat) || idRiwayat <= 0) {
      req.session.flash = { type: 'error', text: 'ID riwayat harga tidak valid.' };
      return res.redirect('/harga');
    }

    const deleted = await withTransaction(async (client) => {
      const delRes = await client.query('DELETE FROM riwayat_harga WHERE id_riwayat = $1', [
        idRiwayat,
      ]);
      if (delRes.rowCount === 0) return false;
      await logActivity(client, req, 'Menghapus Riwayat Harga', { id_riwayat: idRiwayat });
      return true;
    });

    req.session.flash = deleted
      ? { type: 'success', text: 'Satu riwayat perubahan harga berhasil dihapus.' }
      : { type: 'error', text: 'Riwayat harga tidak ditemukan.' };
    return res.redirect('/harga');
  } catch (err) {
    return next(err);
  }
});

router.post('/:kode_layanan', requireAdmin, async (req, res, next) => {
  try {
    const { kode_layanan } = req.params;
    const hargaBaruRaw = (req.body.harga_baru || '').trim();
    const hargaBaru = Number(hargaBaruRaw);

    if (!hargaBaruRaw || !Number.isFinite(hargaBaru) || hargaBaru <= 0) {
      req.session.flash = {
        type: 'error',
        text: 'Harga baru harus berupa angka lebih dari 0.',
      };
      return res.redirect('/harga');
    }

    const result = await withTransaction(async (client) => {
      const svcRes = await client.query(
        'SELECT kode_layanan, nama_layanan, harga FROM layanan WHERE kode_layanan = $1 FOR UPDATE',
        [kode_layanan]
      );
      const current = svcRes.rows[0];
      if (!current) return null;

      await client.query(
        `INSERT INTO riwayat_harga (kode_layanan, harga_lama, harga_baru, tanggal, id_pengguna)
         VALUES ($1, $2, $3, now(), $4)`,
        [kode_layanan, current.harga, hargaBaru, req.session.user.id_pengguna]
      );

      await client.query('UPDATE layanan SET harga = $1 WHERE kode_layanan = $2', [
        hargaBaru,
        kode_layanan,
      ]);

      await logActivity(client, req, 'Mengubah Harga Layanan', {
        kode_layanan,
        harga_lama: Number(current.harga),
        harga_baru: hargaBaru,
      });

      return current.nama_layanan;
    });

    if (!result) {
      req.session.flash = { type: 'error', text: 'Layanan tidak ditemukan.' };
      return res.redirect('/harga');
    }

    req.session.flash = {
      type: 'success',
      text: `Harga layanan "${result}" berhasil diperbarui.`,
    };
    return res.redirect('/harga');
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
