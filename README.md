# MgoCenter

Frontend React/Vite untuk MGO Center. Aplikasi ini memakai API Center dari
`MgoApi` dan mengikuti struktur halaman Center lama di `MgoAll/center`.

## Menjalankan

```bash
cp .env.example .env
npm install
npm run dev
```

Untuk development lokal, set `VITE_API_URL=/api/center` agar proxy Vite
menuju `http://127.0.0.1:5000`. Ubah `VITE_API_PROXY_TARGET` bila MgoApi
berjalan pada alamat lain.

## Environment

- `VITE_API_URL`: base URL API, default `https://api.mgood.my.id/api/center`.
  Gunakan `/api/center` untuk development melalui proxy Vite.
- `VITE_API_PROXY_TARGET`: target proxy development.
- `VITE_RECAPTCHA_SITE_KEY`: site key reCAPTCHA production. Bila tidak diisi,
  frontend memakai site key Center production.

## Struktur

- `src/api`: client API dan token sesi.
- `src/auth`: provider autentikasi.
- `src/components`: komponen reusable, satu folder per komponen seperti
  `Button/Button.jsx` dan `Button/Button.css`.
- `src/pages`: halaman login, dashboard, dan modul Center.
- `StoresPage`, `UsersPage`, `TransactionsPage`, dan `OrderPage` memakai
  endpoint Center spesifik untuk form dan aksi CRUD.
- `src/config/modules.js`: daftar route modul yang diturunkan dari Center lama.
- `DataPreview`: menampilkan data API sebagai tabel atau ringkasan.
- `ApiAction`: menjalankan aksi POST/DELETE dengan path dan JSON body.

## Perintah

```bash
npm run dev
npm run build
npm run lint
npm run preview
```
