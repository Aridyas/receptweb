const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const HARI_NAMA = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
  7: 'Minggu',
};

const SESI_LIST = [
  { key: 'Sesi 1 (07:00-09:00)', label: 'Sesi 1 (07:00 - 09:00)', start: '07:00', end: '09:00' },
  { key: 'Sesi 2 (10:00-12:00)', label: 'Sesi 2 (10:00 - 12:00)', start: '10:00', end: '12:00' },
  { key: 'Sesi 3 (13:00-15:00)', label: 'Sesi 3 (13:00 - 15:00)', start: '13:00', end: '15:00' },
  { key: 'Sesi 4 (16:00-18:00)', label: 'Sesi 4 (16:00 - 18:00)', start: '16:00', end: '18:00' },
];

function isValidSesi(sesiKey) {
  return SESI_LIST.some((s) => s.key === sesiKey);
}

function query(text, params) {
  return pool.query(text, params);
}

async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (_) {
      // Abaikan error rollback agar error asli tetap diteruskan
    }
    throw err;
  } finally {
    client.release();
  }
}

function formatRupiah(amount) {
  const num = Math.round(Number(amount || 0));
  return 'Rp ' + num.toLocaleString('id-ID');
}

function formatDateTime(value) {
  if (!value) return '-';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

function formatDateOnly(value) {
  if (!value) return '-';
  if (typeof value === 'string') {
    const m = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  }
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function formatDateInput(value = new Date()) {
  if (!value) return '';
  if (typeof value === 'string') {
    const m = value.match(/^(\d{4}-\d{2}-\d{2})/);
    if (m) return m[1];
  }
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatYYMMDD(value = new Date()) {
  const d = value instanceof Date ? value : new Date(value);
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

function getIsoDow(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return null;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (
    dt.getFullYear() !== y ||
    dt.getMonth() !== m - 1 ||
    dt.getDate() !== d
  ) {
    return null;
  }
  const day = dt.getDay();
  return day === 0 ? 7 : day;
}

module.exports = {
  pool,
  query,
  withTransaction,
  formatRupiah,
  formatDateTime,
  formatDateOnly,
  formatDateInput,
  formatYYMMDD,
  getIsoDow,
  HARI_NAMA,
  SESI_LIST,
  isValidSesi,
};
