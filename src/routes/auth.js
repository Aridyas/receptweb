const express = require('express');
const bcrypt = require('bcrypt');
const { pool } = require('../db');
const { logActivity } = require('../auth');

const router = express.Router();

router.get('/login', (req, res) => {
  if (req.session && req.session.user) {
    return res.redirect('/transaksi');
  }
  return res.render('login', {
    title: 'Masuk',
    error: null,
    no_hp: '',
  });
});

router.post('/login', async (req, res, next) => {
  try {
    const noHp = (req.body.no_hp || '').trim();
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!noHp || !password) {
      return res.status(400).render('login', {
        title: 'Masuk',
        error: 'Nomor HP dan kata sandi wajib diisi.',
        no_hp: noHp,
      });
    }

    const result = await pool.query(
      'SELECT id_pengguna, nama, role, password_hash FROM pengguna WHERE no_hp = $1',
      [noHp]
    );
    const user = result.rows[0];

    if (!user || !user.password_hash) {
      return res.status(401).render('login', {
        title: 'Masuk',
        error: 'Nomor HP atau kata sandi salah.',
        no_hp: noHp,
      });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).render('login', {
        title: 'Masuk',
        error: 'Nomor HP atau kata sandi salah.',
        no_hp: noHp,
      });
    }

    req.session.user = {
      id_pengguna: user.id_pengguna,
      nama: user.nama,
      role: user.role,
    };

    await logActivity(pool, req, 'Berhasil Masuk', null, req.session.user);
    return res.redirect('/transaksi');
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const actor = req.session && req.session.user ? { ...req.session.user } : null;
    if (actor) {
      await logActivity(pool, req, 'Keluar', null, actor);
    }
    return req.session.destroy(() => {
      res.redirect('/login');
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
