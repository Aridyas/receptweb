const crypto = require('crypto');
const { pool, formatRupiah, formatDateTime, formatDateOnly, formatDateInput, HARI_NAMA, SESI_LIST } = require('./db');

const SENSITIVE_KEYS = new Set(['password', 'password_hash', '_csrf']);

function sanitizePayload(value) {
  if (value === null || value === undefined) return null;
  if (Array.isArray(value)) return value.map(sanitizePayload);
  if (typeof value === 'object') {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) continue;
      clean[key] = sanitizePayload(val);
    }
    return clean;
  }
  return value;
}

function ensureCsrf(req, res, next) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  res.locals.csrfToken = req.session.csrfToken;
  res.locals.user = req.session.user || null;
  res.locals.formatRupiah = formatRupiah;
  res.locals.formatDateTime = formatDateTime;
  res.locals.formatDateOnly = formatDateOnly;
  res.locals.formatDateInput = formatDateInput;
  res.locals.HARI_NAMA = HARI_NAMA;
  res.locals.SESI_LIST = SESI_LIST;
  res.locals.currentPath = req.path;

  res.locals.flash = req.session.flash || null;
  delete req.session.flash;

  next();
}

function verifyCsrf(req, res, next) {
  if (req.method !== 'POST') return next();

  const bodyToken = req.body && typeof req.body._csrf === 'string' ? req.body._csrf : '';
  const sessionToken =
    req.session && typeof req.session.csrfToken === 'string' ? req.session.csrfToken : '';

  if (!bodyToken || !sessionToken) {
    return res.status(403).render('error', {
      title: 'Akses Ditolak',
      message: 'Token keamanan (CSRF) tidak valid. Silakan muat ulang halaman.',
    });
  }

  const a = Buffer.from(bodyToken, 'utf8');
  const b = Buffer.from(sessionToken, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(403).render('error', {
      title: 'Akses Ditolak',
      message: 'Token keamanan (CSRF) tidak valid. Silakan muat ulang halaman.',
    });
  }

  return next();
}

function requireAuth(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.redirect('/login');
  }
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.redirect('/login');
  }
  if (req.session.user.role !== 'Admin') {
    return res.status(403).render('error', {
      title: 'Akses Ditolak',
      message: 'Akses ditolak. Fitur ini hanya untuk Admin.',
    });
  }
  return next();
}

async function logActivity(dbOrClient, req, keterangan, payload = null, userOverride = null) {
  const actor = userOverride || (req.session && req.session.user) || null;
  const idPengguna = actor ? actor.id_pengguna : null;
  const namaPengguna = actor ? actor.nama : 'Sistem';
  const ipAddress = req.ip || (req.socket && req.socket.remoteAddress) || null;
  const userAgent = req.get('user-agent') || null;
  const cleanPayload = sanitizePayload(payload);
  const payloadText = cleanPayload !== null ? JSON.stringify(cleanPayload) : null;
  const isClient = dbOrClient !== pool;

  for (let attempt = 0; attempt < 5; attempt++) {
    if (isClient) {
      await dbOrClient.query('SAVEPOINT sp_log_aktivitas');
    }
    try {
      const nextRes = await dbOrClient.query(
        "SELECT COALESCE(MAX(CAST(SUBSTRING(id_log FROM 5) AS INTEGER)), 0) + 1 AS next_num FROM log_aktivitas WHERE id_log ~ '^LOG-[0-9]+$'"
      );
      const idLog = `LOG-${nextRes.rows[0].next_num}`;
      await dbOrClient.query(
        `INSERT INTO log_aktivitas
          (id_log, id_pengguna, nama_pengguna, tanggal, ip_address, user_agent, payload, keterangan)
         VALUES ($1, $2, $3, now(), $4, $5, $6, $7)`,
        [idLog, idPengguna, namaPengguna, ipAddress, userAgent, payloadText, keterangan]
      );
      if (isClient) {
        await dbOrClient.query('RELEASE SAVEPOINT sp_log_aktivitas');
      }
      return idLog;
    } catch (err) {
      if (isClient) {
        await dbOrClient.query('ROLLBACK TO SAVEPOINT sp_log_aktivitas');
      }
      if (err.code === '23505' && attempt < 4) {
        continue;
      }
      throw err;
    }
  }
  throw new Error('Gagal membuat id_log unik.');
}

module.exports = {
  ensureCsrf,
  verifyCsrf,
  requireAuth,
  requireAdmin,
  logActivity,
};
