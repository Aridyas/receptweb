const crypto = require('crypto');
const express = require('express');
const {
  pool,
  query,
  withTransaction,
  formatDateInput,
  formatYYMMDD,
  getIsoDow,
  HARI_NAMA,
  SESI_LIST,
  isValidSesi,
} = require('../db');
const { logActivity } = require('../auth');

const router = express.Router();

function toArray(val) {
  if (Array.isArray(val)) return val;
  if (val === undefined || val === null) return [];
  return [val];
}

function defaultCustomerForm(overrides = {}) {
  return {
    id_pelanggan: overrides.id_pelanggan || '',
    nama: overrides.nama || '',
    no_hp: overrides.no_hp || '',
    usia: overrides.usia !== undefined && overrides.usia !== null ? String(overrides.usia) : '',
    jenis_kelamin: overrides.jenis_kelamin === 'P' ? 'P' : 'L',
    alamat: overrides.alamat || '',
    riwayat_penyakit: overrides.riwayat_penyakit || '',
    catatan_tambahan: overrides.catatan_tambahan || '',
  };
}

function defaultLineItem() {
  return {
    kode_layanan: '',
    nama_layanan_kustom: '',
    harga_kustom: '',
    id_terapis: '',
    quantity: 1,
    biaya_tambahan: 0,
    diskon: 0,
    catatan: '',
  };
}

async function loadFormContext(userRole, targetDateStr) {
  const todayStr = formatDateInput(new Date());
  const selectedDate = getIsoDow(targetDateStr) ? targetDateStr : todayStr;
  const hari = getIsoDow(selectedDate);

  const [pelangganRes, layananRes, availRes, bookingRes] = await Promise.all([
    query(
      `SELECT id_pelanggan, nama, no_hp, usia, jenis_kelamin, alamat,
              riwayat_penyakit, catatan_tambahan
       FROM pelanggan
       ORDER BY nama ASC`
    ),
    query('SELECT kode_layanan, nama_layanan, harga FROM layanan ORDER BY kode_layanan ASC'),
    query(
      `SELECT t.id_terapis, t.nama, j.jam_mulai, j.jam_selesai
       FROM terapis t
       JOIN jadwal_terapis j ON j.id_terapis = t.id_terapis
       WHERE j.hari = $1
       ORDER BY t.nama ASC`,
      [hari]
    ),
    query(
      `SELECT dt.id_terapis,
              COALESCE(dt.sesi, t.sesi) AS sesi,
              p.nama AS nama_pelanggan
       FROM detail_transaksi dt
       JOIN transaksi_pendapatan t ON t.kode_referensi = dt.kode_referensi
       JOIN pelanggan p ON p.id_pelanggan = t.id_pelanggan
       WHERE t.status <> 'Batal'
         AND COALESCE(t.tanggal_janji, t.tanggal::date) = $1::date
         AND COALESCE(dt.sesi, t.sesi) IS NOT NULL`,
      [selectedDate]
    ),
  ]);

  let therapists = availRes.rows;
  let noScheduledTherapist = false;
  let adminOverrideActive = false;

  if (therapists.length === 0) {
    noScheduledTherapist = true;
    if (userRole === 'Admin') {
      const allRes = await query('SELECT id_terapis, nama FROM terapis ORDER BY nama ASC');
      therapists = allRes.rows;
      adminOverrideActive = true;
    }
  }

  const therapistHours = {};
  for (const t of availRes.rows) {
    therapistHours[t.id_terapis] = {
      jam_mulai: String(t.jam_mulai).slice(0, 5),
      jam_selesai: String(t.jam_selesai).slice(0, 5),
    };
  }

  const bookedBySession = {};
  for (const b of bookingRes.rows) {
    if (!bookedBySession[b.sesi]) {
      bookedBySession[b.sesi] = {};
    }
    if (!bookedBySession[b.sesi][b.id_terapis]) {
      bookedBySession[b.sesi][b.id_terapis] = b.nama_pelanggan;
    }
  }

  return {
    todayStr,
    selectedDate,
    hari,
    namaHari: HARI_NAMA[hari] || '',
    customers: pelangganRes.rows,
    services: layananRes.rows,
    therapists,
    therapistHours,
    bookedBySession,
    noScheduledTherapist,
    adminOverrideActive,
  };
}

function parseTransactionBody(body) {
  const idPelangganRaw = (body.id_pelanggan || '').trim();
  const namaPelanggan = (body.nama_pelanggan || '').trim();
  const noHpPelanggan = (body.no_hp_pelanggan || '').trim();
  const usiaRaw = (body.usia_pelanggan || '').trim();
  const jkRaw = (body.jenis_kelamin_pelanggan || '').trim();
  const alamatPelanggan = (body.alamat_pelanggan || '').trim();
  const riwayatPelanggan = (body.riwayat_penyakit_pelanggan || '').trim();
  const catatanPelanggan = (body.catatan_tambahan_pelanggan || '').trim();
  const tanggalJanji = (body.tanggal_janji || '').trim();
  const sesi = (body.sesi || '').trim();
  const metodePembayaran = (body.metode_pembayaran || '').trim();

  const kodeArr = toArray(body.kode_layanan).map((v) => String(v || '').trim());
  const customNameArr = toArray(body.nama_layanan_kustom).map((v) => String(v || '').trim());
  const customPriceArr = toArray(body.harga_kustom);
  const terapisArr = toArray(body.id_terapis).map((v) => String(v || '').trim());
  const qtyArr = toArray(body.quantity);
  const extraArr = toArray(body.biaya_tambahan);
  const diskonArr = toArray(body.diskon);
  const catatanArr = toArray(body.catatan).map((v) => String(v || '').trim());

  const customerForm = defaultCustomerForm({
    id_pelanggan: idPelangganRaw,
    nama: namaPelanggan,
    no_hp: noHpPelanggan,
    usia: usiaRaw,
    jenis_kelamin: jkRaw || 'L',
    alamat: alamatPelanggan,
    riwayat_penyakit: riwayatPelanggan,
    catatan_tambahan: catatanPelanggan,
  });

  const lineCount = kodeArr.length;
  const submittedLines =
    lineCount > 0
      ? kodeArr.map((kode, idx) => ({
          kode_layanan: kode,
          nama_layanan_kustom: customNameArr[idx] || '',
          harga_kustom: customPriceArr[idx] !== undefined ? customPriceArr[idx] : '',
          id_terapis: terapisArr[idx] || '',
          quantity: qtyArr[idx] || 1,
          biaya_tambahan: extraArr[idx] !== undefined ? extraArr[idx] : 0,
          diskon: diskonArr[idx] || 0,
          catatan: catatanArr[idx] || '',
        }))
      : [defaultLineItem()];

  const parsedLines = [];
  let error = null;
  let usiaNum = null;

  if (!namaPelanggan) {
    error = 'Nama pelanggan wajib diisi.';
  } else if (!noHpPelanggan) {
    error = 'Nomor HP pelanggan wajib diisi.';
  } else if (!usiaRaw || !/^\d+$/.test(usiaRaw)) {
    error = 'Usia pelanggan wajib diisi dengan angka bulat minimal 0.';
  } else {
    usiaNum = Number(usiaRaw);
    if (!Number.isInteger(usiaNum) || usiaNum < 0) {
      error = 'Usia pelanggan tidak boleh kurang dari 0.';
    }
  }

  if (!error && jkRaw !== 'L' && jkRaw !== 'P') {
    error = 'Jenis kelamin wajib dipilih (L atau P).';
  }
  if (!error && (!tanggalJanji || !getIsoDow(tanggalJanji))) {
    error = 'Tanggal janji temu wajib diisi dengan format YYYY-MM-DD.';
  }
  if (!error && !isValidSesi(sesi)) {
    error = 'Sesi janji temu wajib dipilih.';
  }
  if (!error && !metodePembayaran) {
    error = 'Metode pembayaran wajib dipilih.';
  }
  if (
    !error &&
    (lineCount === 0 ||
      terapisArr.length !== lineCount ||
      qtyArr.length !== lineCount ||
      diskonArr.length !== lineCount)
  ) {
    error = 'Minimal harus ada 1 baris layanan yang lengkap.';
  }

  if (!error) {
    for (let i = 0; i < lineCount; i++) {
      const isCustom = kodeArr[i] === '__CUSTOM__';
      const customName = customNameArr[i] || '';
      const customPriceRaw = String(
        customPriceArr[i] !== undefined ? customPriceArr[i] : ''
      ).trim();
      const customPrice = Number(customPriceRaw);
      const qtyRaw = String(qtyArr[i] || '').trim();
      const qty = Number(qtyRaw);
      const extraRaw = String(extraArr[i] !== undefined ? extraArr[i] : '0').trim() || '0';
      const extraPrice = Number(extraRaw);
      const diskonRaw = String(diskonArr[i] || '0').trim() || '0';
      const diskon = Number(diskonRaw);
      const catatan = catatanArr[i] || null;

      if (isCustom) {
        if (!customName) {
          error = `Nama layanan kustom pada baris ${i + 1} wajib diisi.`;
          break;
        }
        if (customName.length > 100) {
          error = `Nama layanan kustom pada baris ${i + 1} maksimal 100 karakter.`;
          break;
        }
        if (customPriceRaw === '' || !Number.isFinite(customPrice) || customPrice < 0) {
          error = `Harga layanan kustom pada baris ${i + 1} harus berupa angka minimal 0.`;
          break;
        }
      } else if (!kodeArr[i]) {
        error = `Layanan pada baris ${i + 1} wajib dipilih.`;
        break;
      }

      if (!terapisArr[i]) {
        error = `Terapis pada baris ${i + 1} wajib dipilih.`;
        break;
      }
      if (!/^\d+$/.test(qtyRaw) || !Number.isInteger(qty) || qty < 1) {
        error = `Jumlah (qty) pada baris ${i + 1} harus bilangan bulat minimal 1.`;
        break;
      }
      if (!Number.isFinite(extraPrice) || extraPrice < 0) {
        error = `Biaya tambahan pada baris ${i + 1} tidak boleh negatif.`;
        break;
      }
      if (!Number.isFinite(diskon) || diskon < 0) {
        error = `Diskon pada baris ${i + 1} tidak boleh negatif.`;
        break;
      }

      parsedLines.push({
        isCustom,
        kode_layanan: isCustom ? null : kodeArr[i],
        nama_layanan_kustom: isCustom ? customName : null,
        harga_kustom: isCustom ? customPrice : null,
        id_terapis: terapisArr[i],
        quantity: qty,
        biaya_tambahan: extraPrice,
        diskon,
        catatan,
      });
    }
  }

  return {
    error,
    customerForm,
    customerData: {
      id_pelanggan: idPelangganRaw,
      nama: namaPelanggan,
      no_hp: noHpPelanggan,
      usia: usiaNum,
      jenis_kelamin: jkRaw,
      alamat: alamatPelanggan || null,
      riwayat_penyakit: riwayatPelanggan || null,
      catatan_tambahan: catatanPelanggan || null,
    },
    tanggalJanji,
    sesi,
    metodePembayaran,
    parsedLines,
    submittedLines,
  };
}

async function resolveAndSyncCustomer(client, req, customerData) {
  let resolvedCustomerId = null;

  if (customerData.id_pelanggan) {
    const custRes = await client.query(
      'SELECT id_pelanggan, nama FROM pelanggan WHERE id_pelanggan = $1',
      [customerData.id_pelanggan]
    );
    if (
      custRes.rows.length > 0 &&
      custRes.rows[0].nama.trim().toLowerCase() === customerData.nama.toLowerCase()
    ) {
      resolvedCustomerId = custRes.rows[0].id_pelanggan;
    }
  }

  if (!resolvedCustomerId) {
    const byNameRes = await client.query(
      'SELECT id_pelanggan FROM pelanggan WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) LIMIT 1',
      [customerData.nama]
    );
    if (byNameRes.rows.length > 0) {
      resolvedCustomerId = byNameRes.rows[0].id_pelanggan;
    }
  }

  if (resolvedCustomerId) {
    await client.query(
      `UPDATE pelanggan
       SET no_hp = $1, usia = $2, jenis_kelamin = $3,
           alamat = $4, riwayat_penyakit = $5, catatan_tambahan = $6
       WHERE id_pelanggan = $7`,
      [
        customerData.no_hp,
        customerData.usia,
        customerData.jenis_kelamin,
        customerData.alamat,
        customerData.riwayat_penyakit,
        customerData.catatan_tambahan,
        resolvedCustomerId,
      ]
    );
    return resolvedCustomerId;
  }

  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = `CUST-${crypto.randomInt(1000, 10000)}`;
    await client.query('SAVEPOINT sp_cust');
    try {
      await client.query(
        `INSERT INTO pelanggan
          (id_pelanggan, nama, no_hp, usia, jenis_kelamin, alamat, riwayat_penyakit, catatan_tambahan)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          candidate,
          customerData.nama,
          customerData.no_hp,
          customerData.usia,
          customerData.jenis_kelamin,
          customerData.alamat,
          customerData.riwayat_penyakit,
          customerData.catatan_tambahan,
        ]
      );
      await client.query('RELEASE SAVEPOINT sp_cust');
      resolvedCustomerId = candidate;
      break;
    } catch (err) {
      await client.query('ROLLBACK TO SAVEPOINT sp_cust');
      if (err.code === '23505' && attempt < 9) {
        continue;
      }
      throw err;
    }
  }

  if (!resolvedCustomerId) {
    throw new Error('Gagal membuat ID pelanggan unik.');
  }

  await logActivity(client, req, 'Menambah Pelanggan', {
    id_pelanggan: resolvedCustomerId,
    nama: customerData.nama,
  });

  return resolvedCustomerId;
}

async function validateTherapistScheduleAndBooking(client, req, tanggalJanji, sesi, parsedLines) {
  const targetDow = getIsoDow(tanggalJanji);
  const sesiObj = SESI_LIST.find((s) => s.key === sesi);
  const availRes = await client.query(
    'SELECT id_terapis, jam_mulai, jam_selesai FROM jadwal_terapis WHERE hari = $1',
    [targetDow]
  );

  if (availRes.rows.length > 0) {
    const schedMap = new Map();
    for (const r of availRes.rows) {
      schedMap.set(r.id_terapis, {
        jam_mulai: String(r.jam_mulai).slice(0, 5),
        jam_selesai: String(r.jam_selesai).slice(0, 5),
      });
    }
    for (const line of parsedLines) {
      const sched = schedMap.get(line.id_terapis);
      if (!sched) {
        const err = new Error(
          `Terapis yang dipilih tidak terjadwal pada hari ${HARI_NAMA[targetDow] || ''} (${tanggalJanji}).`
        );
        err.isValidation = true;
        throw err;
      }
      if (sched.jam_mulai > sesiObj.start || sched.jam_selesai < sesiObj.end) {
        const err = new Error(
          `Jam praktik terapis (${sched.jam_mulai}-${sched.jam_selesai}) tidak mencakup ${sesiObj.key}.`
        );
        err.isValidation = true;
        throw err;
      }
    }
  } else {
    if (req.session.user.role !== 'Admin') {
      const err = new Error(
        `Tidak ada terapis yang terjadwal pada hari ${HARI_NAMA[targetDow] || ''} (${tanggalJanji}). Hubungi Admin untuk pengecualian.`
      );
      err.isValidation = true;
      throw err;
    }
    const uniqueIds = Array.from(new Set(parsedLines.map((l) => l.id_terapis)));
    const tCheck = await client.query(
      'SELECT id_terapis FROM terapis WHERE id_terapis = ANY($1)',
      [uniqueIds]
    );
    if (tCheck.rows.length !== uniqueIds.length) {
      const err = new Error('Salah satu terapis tidak ditemukan.');
      err.isValidation = true;
      throw err;
    }
  }

  const uniqueTherapists = Array.from(new Set(parsedLines.map((l) => l.id_terapis)));
  const conflictRes = await client.query(
    `SELECT dt.id_terapis, tp.nama AS nama_terapis, t.kode_referensi, p.nama AS nama_pelanggan
     FROM detail_transaksi dt
     JOIN transaksi_pendapatan t ON t.kode_referensi = dt.kode_referensi
     JOIN terapis tp ON tp.id_terapis = dt.id_terapis
     JOIN pelanggan p ON p.id_pelanggan = t.id_pelanggan
     WHERE t.status <> 'Batal'
       AND COALESCE(t.tanggal_janji, t.tanggal::date) = $1::date
       AND COALESCE(dt.sesi, t.sesi) = $2
       AND dt.id_terapis = ANY($3)
     LIMIT 1`,
    [tanggalJanji, sesi, uniqueTherapists]
  );

  if (conflictRes.rows.length > 0) {
    const c = conflictRes.rows[0];
    const err = new Error(
      `Terapis ${c.nama_terapis} sudah terisi pada ${tanggalJanji} (${sesi}) oleh ${c.nama_pelanggan} (${c.kode_referensi}). Silakan pilih terapis atau sesi lain.`
    );
    err.isValidation = true;
    throw err;
  }
}

router.get('/transaksi', async (req, res, next) => {
  try {
    const dari = getIsoDow((req.query.dari || '').trim()) ? req.query.dari.trim() : '';
    const sampai = getIsoDow((req.query.sampai || '').trim()) ? req.query.sampai.trim() : '';
    const metode = (req.query.metode || '').trim();
    const status = (req.query.status || '').trim();

    const conditions = [];
    const params = [];

    if (dari) {
      params.push(dari);
      conditions.push(`t.tanggal >= $${params.length}::date`);
    }
    if (sampai) {
      params.push(sampai);
      conditions.push(`t.tanggal < ($${params.length}::date + INTERVAL '1 day')`);
    }
    if (metode) {
      params.push(metode);
      conditions.push(`t.metode_pembayaran = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`t.status = $${params.length}`);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [trxRes, metaRes] = await Promise.all([
      query(
        `SELECT t.kode_referensi, t.tanggal, t.tanggal_janji, t.sesi,
                t.metode_pembayaran, t.status, t.total_biaya,
                p.id_pelanggan, p.nama AS nama_pelanggan,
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
         JOIN pelanggan p ON p.id_pelanggan = t.id_pelanggan
         ${whereSql}
         ORDER BY t.tanggal DESC`,
        params
      ),
      query(
        `SELECT ARRAY_AGG(DISTINCT metode_pembayaran) AS methods,
                ARRAY_AGG(DISTINCT status) AS statuses
         FROM transaksi_pendapatan`
      ),
    ]);

    const rows = trxRes.rows;
    const totalSum = rows.reduce((sum, r) => sum + Number(r.total_biaya || 0), 0);

    const dbMethods = (metaRes.rows[0] && metaRes.rows[0].methods) || [];
    const dbStatuses = (metaRes.rows[0] && metaRes.rows[0].statuses) || [];
    const metodeList = Array.from(
      new Set(['Cash', 'EDC BRI', 'Bank Transfer', ...dbMethods.filter(Boolean)])
    );
    const statusList = Array.from(new Set(['Lunas', ...dbStatuses.filter(Boolean)]));

    return res.render('transaksi_list', {
      title: 'Daftar Transaksi',
      transactions: rows,
      count: rows.length,
      totalSum,
      filters: { dari, sampai, metode, status },
      metodeList,
      statusList,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/transaksi/ketersediaan', async (req, res, next) => {
  try {
    const rawTanggal = (req.query.tanggal || '').trim();
    const ctx = await loadFormContext(req.session.user.role, rawTanggal);
    return res.json({
      selectedDate: ctx.selectedDate,
      namaHari: ctx.namaHari,
      therapists: ctx.therapists,
      therapistHours: ctx.therapistHours,
      bookedBySession: ctx.bookedBySession,
      noScheduledTherapist: ctx.noScheduledTherapist,
      adminOverrideActive: ctx.adminOverrideActive,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/transaksi/baru', async (req, res, next) => {
  try {
    const rawTanggal = (req.query.tanggal || '').trim();
    const ctx = await loadFormContext(req.session.user.role, rawTanggal);
    const selectedPelanggan = (req.query.id_pelanggan || '').trim();
    const matchedCustomer = ctx.customers.find((c) => c.id_pelanggan === selectedPelanggan);
    const rawSesi = (req.query.sesi || '').trim();
    const selectedSesi = isValidSesi(rawSesi) ? rawSesi : SESI_LIST[0].key;

    return res.render('transaksi_baru', {
      title: 'Transaksi Baru',
      ...ctx,
      error: null,
      customerForm: matchedCustomer ? defaultCustomerForm(matchedCustomer) : defaultCustomerForm(),
      selectedTanggal: ctx.selectedDate,
      selectedSesi,
      selectedMetode: 'Cash',
      submittedLines: [defaultLineItem()],
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/transaksi', async (req, res, next) => {
  const parsed = parseTransactionBody(req.body);

  const renderValidationError = async (msg) => {
    const validCtxDate = getIsoDow(parsed.tanggalJanji) ? parsed.tanggalJanji : '';
    const ctx = await loadFormContext(req.session.user.role, validCtxDate);

    return res.status(400).render('transaksi_baru', {
      title: 'Transaksi Baru',
      ...ctx,
      error: msg,
      customerForm: parsed.customerForm,
      selectedTanggal: parsed.tanggalJanji || ctx.selectedDate,
      selectedSesi: isValidSesi(parsed.sesi) ? parsed.sesi : SESI_LIST[0].key,
      selectedMetode: parsed.metodePembayaran || 'Cash',
      submittedLines: parsed.submittedLines,
    });
  };

  if (parsed.error) {
    try {
      return await renderValidationError(parsed.error);
    } catch (err) {
      return next(err);
    }
  }

  const commEnv = process.env.COMMISSION_PERCENT;
  const commPct = commEnv !== undefined && commEnv !== '' ? Number(commEnv) : 0;
  const useCommission = Number.isFinite(commPct) && commPct > 0;

  try {
    const kodeReferensi = await withTransaction(async (client) => {
      const resolvedCustomerId = await resolveAndSyncCustomer(
        client,
        req,
        parsed.customerData
      );

      await validateTherapistScheduleAndBooking(
        client,
        req,
        parsed.tanggalJanji,
        parsed.sesi,
        parsed.parsedLines
      );

      const standardCodes = Array.from(
        new Set(parsed.parsedLines.filter((l) => !l.isCustom).map((l) => l.kode_layanan))
      );
      const priceMap = new Map();
      if (standardCodes.length > 0) {
        const svcRes = await client.query(
          'SELECT kode_layanan, harga FROM layanan WHERE kode_layanan = ANY($1)',
          [standardCodes]
        );
        for (const r of svcRes.rows) {
          priceMap.set(r.kode_layanan, Number(r.harga));
        }
      }

      let totalBiaya = 0;
      const computedLines = [];

      for (let i = 0; i < parsed.parsedLines.length; i++) {
        const line = parsed.parsedLines[i];
        let hargaSatuan;
        if (line.isCustom) {
          hargaSatuan = line.harga_kustom;
        } else {
          if (!priceMap.has(line.kode_layanan)) {
            const err = new Error(`Layanan pada baris ${i + 1} tidak ditemukan.`);
            err.isValidation = true;
            throw err;
          }
          hargaSatuan = priceMap.get(line.kode_layanan);
        }

        const lineSubtotal =
          hargaSatuan * line.quantity + line.biaya_tambahan - line.diskon;
        if (lineSubtotal < 0) {
          const err = new Error(
            `Diskon pada baris ${i + 1} tidak boleh melebihi subtotal layanan dan biaya tambahan.`
          );
          err.isValidation = true;
          throw err;
        }
        const komisi = useCommission ? Math.round((lineSubtotal * commPct) / 100) : 0;
        totalBiaya += lineSubtotal;
        computedLines.push({
          ...line,
          harga_satuan: hargaSatuan,
          komisi,
        });
      }

      if (totalBiaya < 0) {
        const err = new Error('Total biaya transaksi tidak boleh negatif.');
        err.isValidation = true;
        throw err;
      }

      const datePart = formatYYMMDD(new Date());
      let refCode = null;
      for (let attempt = 0; attempt < 10; attempt++) {
        const candidate = `INV-${datePart}-${crypto.randomInt(1000, 10000)}`;
        await client.query('SAVEPOINT sp_trx');
        try {
          await client.query(
            `INSERT INTO transaksi_pendapatan
              (kode_referensi, id_pelanggan, id_pengguna, tanggal, tanggal_janji, sesi, metode_pembayaran, status, total_biaya)
             VALUES ($1, $2, $3, now(), $4::date, $5, $6, 'Lunas', $7)`,
            [
              candidate,
              resolvedCustomerId,
              req.session.user.id_pengguna,
              parsed.tanggalJanji,
              parsed.sesi,
              parsed.metodePembayaran,
              totalBiaya,
            ]
          );
          await client.query('RELEASE SAVEPOINT sp_trx');
          refCode = candidate;
          break;
        } catch (err) {
          await client.query('ROLLBACK TO SAVEPOINT sp_trx');
          if (err.code === '23505' && attempt < 9) {
            continue;
          }
          throw err;
        }
      }
      if (!refCode) {
        throw new Error('Gagal membuat kode referensi transaksi unik.');
      }

      for (const line of computedLines) {
        let detailInserted = false;
        for (let attempt = 0; attempt < 10; attempt++) {
          const idDetail = `DTL-${crypto.randomInt(100000, 1000000)}`;
          await client.query('SAVEPOINT sp_dtl');
          try {
            await client.query(
              `INSERT INTO detail_transaksi
                (id_detail, kode_referensi, kode_layanan, nama_layanan_kustom, id_terapis, sesi, quantity, diskon, biaya_tambahan, catatan, komisi, harga_satuan)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
              [
                idDetail,
                refCode,
                line.kode_layanan,
                line.nama_layanan_kustom,
                line.id_terapis,
                parsed.sesi,
                line.quantity,
                line.diskon,
                line.biaya_tambahan,
                line.catatan,
                line.komisi,
                line.harga_satuan,
              ]
            );
            await client.query('RELEASE SAVEPOINT sp_dtl');
            detailInserted = true;
            break;
          } catch (err) {
            await client.query('ROLLBACK TO SAVEPOINT sp_dtl');
            if (err.code === '23505' && attempt < 9) {
              continue;
            }
            throw err;
          }
        }
        if (!detailInserted) {
          throw new Error('Gagal membuat ID detail transaksi unik.');
        }
      }

      await logActivity(client, req, 'Membuat Transaksi', {
        kode_referensi: refCode,
        id_pelanggan: resolvedCustomerId,
        tanggal_janji: parsed.tanggalJanji,
        sesi: parsed.sesi,
        metode_pembayaran: parsed.metodePembayaran,
        total_biaya: totalBiaya,
        jumlah_layanan: computedLines.length,
      });

      return refCode;
    });

    return res.redirect(`/struk/${encodeURIComponent(kodeReferensi)}`);
  } catch (err) {
    if (err.isValidation) {
      try {
        return await renderValidationError(err.message);
      } catch (renderErr) {
        return next(renderErr);
      }
    }
    return next(err);
  }
});

router.post('/transaksi/hapus-semua', async (req, res, next) => {
  try {
    const count = await withTransaction(async (client) => {
      await client.query('DELETE FROM detail_transaksi');
      const delRes = await client.query('DELETE FROM transaksi_pendapatan');
      await logActivity(client, req, 'Menghapus Semua Riwayat Transaksi', {
        jumlah_dihapus: delRes.rowCount,
      });
      return delRes.rowCount;
    });

    req.session.flash = {
      type: 'success',
      text: `Semua riwayat transaksi (${count} data) berhasil dihapus.`,
    };
    return res.redirect('/transaksi');
  } catch (err) {
    return next(err);
  }
});

router.post('/transaksi/:kode_referensi/hapus', async (req, res, next) => {
  try {
    const { kode_referensi } = req.params;
    const rawRedirect = (req.body.redirect_to || '').trim();
    const safeRedirect =
      rawRedirect.startsWith('/pelanggan/') && !rawRedirect.startsWith('//')
        ? rawRedirect
        : '/transaksi';

    const deleted = await withTransaction(async (client) => {
      await client.query('DELETE FROM detail_transaksi WHERE kode_referensi = $1', [
        kode_referensi,
      ]);
      const delRes = await client.query(
        'DELETE FROM transaksi_pendapatan WHERE kode_referensi = $1',
        [kode_referensi]
      );
      if (delRes.rowCount === 0) return false;
      await logActivity(client, req, 'Menghapus Transaksi', { kode_referensi });
      return true;
    });

    req.session.flash = deleted
      ? { type: 'success', text: `Transaksi ${kode_referensi} berhasil dihapus.` }
      : { type: 'error', text: 'Transaksi tidak ditemukan.' };
    return res.redirect(safeRedirect);
  } catch (err) {
    return next(err);
  }
});

router.get('/struk/:kode_referensi', async (req, res, next) => {
  try {
    const { kode_referensi } = req.params;
    const trxRes = await query(
      `SELECT t.kode_referensi, t.tanggal, t.tanggal_janji, t.sesi,
              t.metode_pembayaran, t.status, t.total_biaya,
              p.nama AS nama_pelanggan, u.nama AS nama_kasir
       FROM transaksi_pendapatan t
       JOIN pelanggan p ON p.id_pelanggan = t.id_pelanggan
       LEFT JOIN pengguna u ON u.id_pengguna = t.id_pengguna
       WHERE t.kode_referensi = $1`,
      [kode_referensi]
    );
    const trx = trxRes.rows[0];
    if (!trx) {
      return res.status(404).render('error', {
        title: 'Struk Tidak Ditemukan',
        message: 'Transaksi tidak ditemukan.',
      });
    }

    const linesRes = await query(
      `SELECT dt.id_detail, dt.quantity, dt.diskon, dt.biaya_tambahan, dt.catatan, dt.harga_satuan,
              COALESCE(dt.nama_layanan_kustom, l.nama_layanan) AS nama_layanan,
              tp.nama AS nama_terapis
       FROM detail_transaksi dt
       LEFT JOIN layanan l ON l.kode_layanan = dt.kode_layanan
       JOIN terapis tp ON tp.id_terapis = dt.id_terapis
       WHERE dt.kode_referensi = $1
       ORDER BY dt.id_detail ASC`,
      [kode_referensi]
    );

    await logActivity(pool, req, 'Cetak Struk', { kode_referensi });

    return res.render('struk', {
      title: `Struk ${trx.kode_referensi}`,
      trx,
      lines: linesRes.rows,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
