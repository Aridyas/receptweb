const express = require('express');
const { query, withTransaction, formatDateInput, getIsoDow, HARI_NAMA, SESI_LIST } = require('../db');
const { requireAdmin, logActivity } = require('../auth');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const rawDate = (req.query.tanggal || '').trim();
    const defaultDate = formatDateInput(new Date());
    const tanggal = getIsoDow(rawDate) ? rawDate : defaultDate;
    const hari = getIsoDow(tanggal);

    const [availRes, bookingRes] = await Promise.all([
      query(
        `SELECT t.id_terapis, t.nama, t.no_hp, t.jenis_kelamin, t.alamat,
                j.id_jadwal, j.hari, j.jam_mulai, j.jam_selesai
         FROM terapis t
         JOIN jadwal_terapis j ON j.id_terapis = t.id_terapis
         WHERE j.hari = $1
         ORDER BY j.jam_mulai ASC, t.nama ASC`,
        [hari]
      ),
      query(
        `SELECT dt.id_terapis,
                COALESCE(dt.sesi, t.sesi) AS sesi,
                t.kode_referensi,
                t.status,
                p.nama AS nama_pelanggan
         FROM detail_transaksi dt
         JOIN transaksi_pendapatan t ON t.kode_referensi = dt.kode_referensi
         JOIN pelanggan p ON p.id_pelanggan = t.id_pelanggan
         WHERE t.status <> 'Batal'
           AND COALESCE(t.tanggal_janji, t.tanggal::date) = $1::date
           AND COALESCE(dt.sesi, t.sesi) IS NOT NULL
         ORDER BY t.tanggal ASC`,
        [tanggal]
      ),
    ]);

    const sessionBookings = {};
    for (const row of bookingRes.rows) {
      if (!sessionBookings[row.id_terapis]) {
        sessionBookings[row.id_terapis] = {};
      }
      if (!sessionBookings[row.id_terapis][row.sesi]) {
        sessionBookings[row.id_terapis][row.sesi] = row;
      }
    }

    const therapists = availRes.rows.map((t) => {
      const jamMulai = String(t.jam_mulai).slice(0, 5);
      const jamSelesai = String(t.jam_selesai).slice(0, 5);
      const bookingsForT = sessionBookings[t.id_terapis] || {};
      const sessions = SESI_LIST.map((s) => {
        const inSchedule = jamMulai <= s.start && jamSelesai >= s.end;
        const booking = bookingsForT[s.key] || null;
        return {
          ...s,
          inSchedule,
          booking,
          available: inSchedule && !booking,
        };
      });
      return {
        ...t,
        sessions,
      };
    });

    let allTherapists = [];
    let schedules = [];
    if (req.session.user && req.session.user.role === 'Admin') {
      const [tRes, jRes] = await Promise.all([
        query('SELECT id_terapis, nama FROM terapis ORDER BY nama ASC'),
        query(
          `SELECT j.id_jadwal, j.id_terapis, t.nama AS nama_terapis, j.hari, j.jam_mulai, j.jam_selesai
           FROM jadwal_terapis j
           JOIN terapis t ON t.id_terapis = j.id_terapis
           ORDER BY j.hari ASC, j.jam_mulai ASC, t.nama ASC`
        ),
      ]);
      allTherapists = tRes.rows;
      schedules = jRes.rows;
    }

    return res.render('terapis', {
      title: 'Ketersediaan Terapis',
      tanggal,
      hari,
      namaHari: HARI_NAMA[hari] || '',
      therapists,
      sessionBookings,
      allTherapists,
      schedules,
      dateError: rawDate && !getIsoDow(rawDate) ? 'Format tanggal tidak valid, menampilkan jadwal hari ini.' : null,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/jadwal', requireAdmin, async (req, res, next) => {
  try {
    const idTerapis = (req.body.id_terapis || '').trim();
    const hari = Number(req.body.hari);
    const jamMulai = (req.body.jam_mulai || '').trim();
    const jamSelesai = (req.body.jam_selesai || '').trim();

    if (!idTerapis) {
      req.session.flash = { type: 'error', text: 'Terapis wajib dipilih.' };
      return res.redirect('/terapis');
    }
    if (!Number.isInteger(hari) || hari < 1 || hari > 7) {
      req.session.flash = { type: 'error', text: 'Hari tidak valid (1 sampai 7).' };
      return res.redirect('/terapis');
    }
    if (!/^\d{2}:\d{2}(:\d{2})?$/.test(jamMulai) || !/^\d{2}:\d{2}(:\d{2})?$/.test(jamSelesai)) {
      req.session.flash = { type: 'error', text: 'Format jam mulai dan jam selesai tidak valid.' };
      return res.redirect('/terapis');
    }
    if (jamSelesai <= jamMulai) {
      req.session.flash = { type: 'error', text: 'Jam selesai harus lebih besar daripada jam mulai.' };
      return res.redirect('/terapis');
    }

    const terapisCheck = await query('SELECT id_terapis FROM terapis WHERE id_terapis = $1', [idTerapis]);
    if (terapisCheck.rows.length === 0) {
      req.session.flash = { type: 'error', text: 'Terapis tidak ditemukan.' };
      return res.redirect('/terapis');
    }

    await withTransaction(async (client) => {
      await client.query(
        `INSERT INTO jadwal_terapis (id_terapis, hari, jam_mulai, jam_selesai)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (id_terapis, hari)
         DO UPDATE SET jam_mulai = EXCLUDED.jam_mulai, jam_selesai = EXCLUDED.jam_selesai`,
        [idTerapis, hari, jamMulai, jamSelesai]
      );
      await logActivity(client, req, 'Mengatur Jadwal Terapis', {
        id_terapis: idTerapis,
        hari,
        jam_mulai: jamMulai,
        jam_selesai: jamSelesai,
      });
    });

    req.session.flash = { type: 'success', text: 'Jadwal terapis berhasil disimpan.' };
    return res.redirect('/terapis');
  } catch (err) {
    return next(err);
  }
});

router.post('/jadwal/:id_jadwal/hapus', requireAdmin, async (req, res, next) => {
  try {
    const idJadwal = Number(req.params.id_jadwal);
    if (!Number.isInteger(idJadwal) || idJadwal <= 0) {
      req.session.flash = { type: 'error', text: 'ID jadwal tidak valid.' };
      return res.redirect('/terapis');
    }

    await withTransaction(async (client) => {
      const delRes = await client.query('DELETE FROM jadwal_terapis WHERE id_jadwal = $1', [idJadwal]);
      if (delRes.rowCount > 0) {
        await logActivity(client, req, 'Menghapus Jadwal Terapis', { id_jadwal: idJadwal });
      }
    });

    req.session.flash = { type: 'success', text: 'Jadwal terapis berhasil dihapus.' };
    return res.redirect('/terapis');
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
