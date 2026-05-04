# PANDUAN DEPLOY TAKIDDIN LINKS KE GITHUB PAGES

## A. Buat akun GitHub

1. Buka https://github.com
2. Login atau daftar akun baru.

## B. Buat repository baru

1. Klik `New repository`.
2. Nama repository: `takiddin-links`.
3. Pilih `Public`.
4. Klik `Create repository`.

## C. Upload file

1. Ekstrak ZIP `takiddin-links-github-pages-ready.zip`.
2. Buka folder hasil ekstrak.
3. Upload isi folder, bukan folder ZIP-nya.
4. Pastikan `index.html` ada di root repository.
5. Klik `Commit changes`.

## D. Aktifkan GitHub Pages

1. Buka `Settings`.
2. Klik `Pages`.
3. Source: `Deploy from a branch`.
4. Branch: `main`.
5. Folder: `/root`.
6. Klik `Save`.

## E. Tunggu link aktif

Biasanya 1 sampai 5 menit.

## F. URL akses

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

PIN awal jika belum diganti:

```text
GANTI_PIN_PRIBADI_TAKIDDIN
```

## G. Setelah Apps Script siap

1. Salin URL Web App.
2. Edit `config.js`.
3. Ganti `API_URL`.
4. Ganti `ADMIN_PIN` di `config.js`.
5. Ganti `ADMIN_PIN` di `apps-script/Code.gs`.
6. Commit changes.
7. Tunggu GitHub Pages update.

## H. Troubleshooting

### Masalah: halaman /takiddin 404

Gunakan URL query:

```text
https://USERNAME.github.io/takiddin-links/?page=takiddin
```

File `404.html` juga sudah disiapkan agar `/takiddin` diarahkan kembali ke aplikasi.

### Masalah: CSS tidak muncul

Pastikan `index.html` memakai:

```html
./style.css
```

bukan:

```html
/style.css
```

### Masalah: hanya muncul Memuat halaman...

Periksa:

1. `config.js` ada di root repository.
2. `index.html` memanggil `config.js` sebelum `script.js`.
3. `script.js` ada di root repository.
4. Jika Apps Script dipakai, pastikan `API_URL` benar.
5. Jika Apps Script belum siap, Mode Demo Lokal tetap harus tampil.

### Masalah: admin tidak muncul

Gunakan:

```text
https://USERNAME.github.io/takiddin-links/?admin=true
```

### Masalah: data tidak tersimpan ke Google Sheets

Periksa:

1. Apps Script sudah dideploy sebagai Web App.
2. Akses Web App = `Anyone`.
3. `API_URL` di `config.js` sudah benar.
4. `ADMIN_PIN` di `config.js` dan `Code.gs` sama.

Jika Google Sheets belum dipasang, data demo tetap bisa diedit di browser.
