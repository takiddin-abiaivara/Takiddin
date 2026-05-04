# takiddin-links

## Apa ini?

takiddin-links adalah microsite link pribadi untuk Dr. Takiddin, M.Pd. Proyek ini berupa file static HTML, CSS, dan JavaScript vanilla sehingga bisa dipublish gratis tanpa terminal, tanpa npm, tanpa npx, tanpa Node, dan tanpa build tools.

Rekomendasi deploy paling mudah saat ini: **GitHub Pages**.

## Fitur

- Banyak halaman pribadi: `takiddin`, `profil`, `publikasi`, `riset`, `buku`, `perkuliahan`, `bimbingan`, `youtube`, `materi-kuliah`, `jurnal-scopus`.
- URL aman untuk GitHub Pages memakai `?page=...`.
- Admin memakai `?admin=true`.
- Link Utama dan Sub-Link.
- CRUD halaman dan link dari Admin Panel.
- Mode Demo Lokal jika Apps Script belum dihubungkan.
- Kompatibel dengan GitHub Pages, Netlify, dan Vercel.
- Google Apps Script dan Google Sheets tetap tersedia sebagai penyimpanan online opsional.

## Struktur Folder

```text
takiddin-links/
├── index.html
├── style.css
├── script.js
├── config.js
├── 404.html
├── vercel.json
├── _redirects
├── README.md
├── quick-start.md
├── checklist-deploy.md
├── panduan-admin.md
├── data-awal.md
├── google-sheets-template.md
├── deploy-github-pages.md
└── apps-script/
    └── Code.gs
```

## Cara Setup Cepat GitHub Pages

1. Ekstrak ZIP `takiddin-links-github-pages-ready.zip`.
2. Upload isi folder ke repository GitHub `takiddin-links`.
3. Pastikan `index.html` ada di root repository.
4. Aktifkan GitHub Pages dari `Settings > Pages`.
5. Buka URL GitHub Pages.
6. Buka Admin dengan `?admin=true`.

Panduan lengkap ada di [deploy-github-pages.md](deploy-github-pages.md).

## URL GitHub Pages

Halaman utama:

```text
https://USERNAME.github.io/takiddin-links/
```

Halaman Takiddin:

```text
https://USERNAME.github.io/takiddin-links/?page=takiddin
```

Halaman Profil:

```text
https://USERNAME.github.io/takiddin-links/?page=profil
```

Admin:

```text
https://USERNAME.github.io/takiddin-links/?admin=true
```

## Konfigurasi

File `config.js` berisi:

```js
const APP_CONFIG = {
  API_URL: "PASTE_APPS_SCRIPT_WEB_APP_URL_HERE",
  ADMIN_PIN: "GANTI_PIN_PRIBADI_TAKIDDIN",
  APP_NAME: "Takiddin Links",
  DEFAULT_SLUG: "takiddin",
  DEMO_MODE_ENABLED: true,
  BASE_PATH: "/takiddin-links/"
};
```

Catatan:

- Untuk GitHub Pages repository `takiddin-links`, biarkan `BASE_PATH: "/takiddin-links/"`.
- Untuk Netlify atau Vercel root domain, `BASE_PATH` boleh diganti menjadi `"/"`.
- Jika `API_URL` belum diganti, aplikasi tetap tampil dalam Mode Demo Lokal.

## Cara Deploy Apps Script

Bagian ini opsional jika ingin data tersimpan ke Google Sheets.

1. Buat Google Sheet baru.
2. Buka `Extensions > Apps Script`.
3. Paste isi `apps-script/Code.gs`.
4. Jalankan `setupSheets`.
5. Deploy sebagai Web App.
6. Set akses Web App: `Anyone`.
7. Salin URL Web App.
8. Ganti `API_URL` di `config.js`.
9. Ganti `ADMIN_PIN` di `config.js` dan `apps-script/Code.gs`.
10. Commit ulang ke GitHub.

Tes Apps Script:

- `URL_WEB_APP?action=health`
- `URL_WEB_APP?action=listProjects`

## Kompatibilitas Hosting

- GitHub Pages: memakai `404.html` dan URL `?page=...`.
- Netlify: tetap memakai `_redirects`.
- Vercel: tetap memakai `vercel.json`.

## Troubleshooting GitHub Pages

### /takiddin 404

Gunakan:

```text
https://USERNAME.github.io/takiddin-links/?page=takiddin
```

### CSS tidak muncul

Pastikan `index.html` memakai `./style.css`, bukan `/style.css`.

### Hanya muncul Memuat halaman...

Periksa:

1. `config.js` ada di root repository.
2. `config.js` dimuat sebelum `script.js`.
3. `script.js` ada di root repository.
4. Jika Apps Script belum siap, Mode Demo Lokal tetap harus tampil.

### Admin tidak muncul

Gunakan:

```text
https://USERNAME.github.io/takiddin-links/?admin=true
```

## Checklist Sebelum Dipakai

- [ ] ZIP sudah diekstrak.
- [ ] Repository GitHub sudah dibuat.
- [ ] Isi folder sudah diupload.
- [ ] `index.html` ada di root repository.
- [ ] GitHub Pages aktif.
- [ ] URL utama bisa dibuka.
- [ ] `?page=takiddin` bisa dibuka.
- [ ] `?admin=true` bisa dibuka.
- [ ] `API_URL` sudah diisi jika memakai Google Sheets.
- [ ] `ADMIN_PIN` sudah diganti.
- [ ] Apps Script health test sukses jika memakai Google Sheets.
- [ ] Data dari Google Sheets tampil jika memakai Google Sheets.

## Catatan Privasi

Proyek ini terpisah dari Lab FITK, SIPENA, dan `labfitk-links`.
