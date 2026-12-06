# Afdhol Bekam & Therapy - Aplikasi Resepsionis

## Langkah Menjalankan

1. Pasang dependensi:
   ```bash
   npm install
   ```
2. Salin konfigurasi lingkungan dan sesuaikan nilai `.env` (terutama `DATABASE_URL`, `SESSION_SECRET`, dan `INITIAL_PASSWORD`):
   ```bash
   cp .env.example .env
   ```
3. Jalankan migrasi database (aman dijalankan berulang kali):
   ```bash
   npm run migrate
   ```
4. Isi password awal pengguna dan riwayat harga awal:
   ```bash
   npm run seed
   ```
5. Jalankan server aplikasi:
   ```bash
   npm start
   ```
6. Buka browser ke `http://localhost:3000`.
