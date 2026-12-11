# MgoCenter

Frontend React/Vite untuk MGO Center. Aplikasi ini memakai API Center dari
`MgoApi` dan mengikuti struktur halaman Center lama di `MgoAll/center`.

## Menjalankan

```bash
cp .env.example .env
npm install
npm run dev
```

Development memakai proxy Vite ke `http://127.0.0.1:5000`. Ubah
`VITE_API_PROXY_TARGET` bila MgoApi berjalan pada alamat lain.

## Environment

- `VITE_API_URL`: base URL API, default `/api/center`.
- `VITE_API_PROXY_TARGET`: target proxy development.
- `VITE_RECAPTCHA_SITE_KEY`: site key reCAPTCHA production. Kosongkan untuk
  localhost.

## Struktur

- `src/api`: client API dan token sesi.
- `src/auth`: provider autentikasi.
- `src/components`: komponen reusable; komponen dengan CSS memakai pasangan
  `Nama.jsx` dan `Nama.css`.
- `src/pages`: halaman login, dashboard, dan modul Center.
- `src/config/modules.js`: daftar route modul yang diturunkan dari Center lama.

## Perintah

```bash
npm run dev
npm run build
npm run lint
npm run preview
```
