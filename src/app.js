require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const { ensureCsrf, verifyCsrf, requireAuth } = require('./auth');

const authRoutes = require('./routes/auth');
const pelangganRoutes = require('./routes/pelanggan');
const terapisRoutes = require('./routes/terapis');
const transaksiRoutes = require('./routes/transaksi');
const hargaRoutes = require('./routes/harga');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'dev-secret-ganti-di-env',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
    },
  })
);

app.use(ensureCsrf);
app.use(verifyCsrf);

app.get('/', (req, res) => {
  if (req.session && req.session.user) {
    return res.redirect('/transaksi');
  }
  return res.redirect('/login');
});

app.use('/', authRoutes);
app.use('/pelanggan', requireAuth, pelangganRoutes);
app.use('/terapis', requireAuth, terapisRoutes);
app.use('/', requireAuth, transaksiRoutes);
app.use('/harga', requireAuth, hargaRoutes);

app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Halaman Tidak Ditemukan',
    message: 'Halaman yang Anda cari tidak tersedia.',
  });
});

app.use((err, req, res, _next) => {
  console.error('Terjadi kesalahan server:', err.message);
  res.status(500).render('error', {
    title: 'Kesalahan Server',
    message: 'Terjadi kesalahan pada server. Silakan coba kembali.',
  });
});

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => {
    console.log(`Server Afdhol Bekam & Therapy berjalan di http://localhost:${port}`);
  });
}

module.exports = app;
