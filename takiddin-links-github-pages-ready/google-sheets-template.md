# Template Google Sheets takiddin-links

Code.gs dapat membuat sheet otomatis saat `setupSheets` dijalankan. Template ini disediakan agar struktur kolom mudah dicek manual.

## Sheet Projects

```text
id | slug | title | description | logo_url | theme_color | active | created_at | updated_at
```

Fungsi sheet ini adalah menyimpan data halaman.

## Sheet Links

```text
id | project_id | title | url | parent_id | icon_url | order | active | created_at | updated_at
```

Fungsi sheet ini adalah menyimpan data Link Utama dan Sub-Link.

## Catatan

- Jangan memakai Google Sheet Lab FITK.
- Jangan mencampur data proyek lain.
- Jika sheet belum ada, jalankan `setupSheets` dari Apps Script.
- Jika kolom dibuat manual, pastikan urutan kolom sama persis.
