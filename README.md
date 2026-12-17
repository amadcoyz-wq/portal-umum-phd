# Portal UMUM PHD — Cloudflare Worker

Proyek ini memindahkan lapisan Portal UMUM ke Cloudflare Worker. Backend ADMIN Google Apps Script dan Google Spreadsheet tetap dipakai.

## Struktur
- `public/index.html` — antarmuka Portal UMUM (tampilan dan alur lama dipertahankan; jembatan `google.script.run` diganti menjadi API same-origin).
- `src/index.js` — API Worker yang meneruskan permintaan publik ke backend ADMIN.
- `wrangler.jsonc` — konfigurasi Worker dan static assets.

## Rahasia dan variabel Cloudflare
Setelah proyek dibuat, buka **Workers & Pages → portal-umum-phd → Settings → Variables and Secrets**.

Tambahkan:
- `ADMIN_WEB_APP_URL` sebagai variable: URL Web App backend ADMIN yang berakhiran `/exec`.
- `ADMIN_API_KEY` sebagai secret: nilainya harus sama persis dengan `API_KEY` pada Script Properties proyek ADMIN.

Jangan masukkan API key ke file, HTML, GitHub, atau chat. Jangan mengubah API_KEY di proyek ADMIN untuk keperluan migrasi ini.

## Konfigurasi build Cloudflare
- Build command: kosong.
- Deploy command: `npx wrangler deploy`.
- Preview command: `npx wrangler preview`.

## Endpoint Worker
- `GET /api/health` — pemeriksaan Worker.
- `GET /api/suggestions` — rekomendasi permohonan terbaru.
- `GET /api/search?q=...` — pencarian permohonan.
- `POST /api/submit` — pengiriman permohonan baru.

Semua endpoint backend memanggil action ADMIN yang sudah dipakai Portal UMUM sebelumnya:
`publicAmbilRekomendasi`, `publicCariPermohonan`, dan `publicSimpanPermohonan`.

## QR langsung ke formulir
Gunakan URL situs Cloudflare dengan parameter `?form=1` setelah situs baru lulus pengujian.


## ADMIN — Reset Data Operasional

Versi ini menambahkan tombol **RESET DATA** pada dashboard ADMIN. Akses halaman dan kedua aksi reset tetap melewati verifikasi sesi ADMIN pada Cloudflare Worker.

**Prasyarat backend:** sebelum fitur digunakan, pasang `apps-script/RESET_DATA_OPERASIONAL_PATCH.gs` ke proyek Google Apps Script yang menjadi target `ADMIN_WEB_APP_URL`, tambahkan dua action ke `doPost(e)`, jalankan fungsi otorisasi Drive satu kali, lalu deploy ulang Web App.

Fitur akan:
1. menampilkan pratinjau jumlah rekaman pada `PERMOHONAN KOREKSI`, `BOOKING TANGGAL`, dan `SK SELESAI`;
2. menolak eksekusi jika isi data berubah setelah pratinjau;
3. membuat salinan penuh spreadsheet di Google Drive sebelum penghapusan;
4. mengosongkan isi data di bawah header pada tiga tab tersebut, tanpa menghapus header, format, atau validasi/checkbox;
5. mempertahankan tab riwayat dan tab lain yang tidak termasuk daftar reset.

Jika backup gagal, rumus ditemukan pada area data, struktur header tidak sesuai, atau ada data di luar kolom yang dikenal, reset dibatalkan. Nomor register kembali mulai dari 1; baseline penomoran resmi SK yang dikonfigurasi di Apps Script tidak diubah.

Jangan gunakan tombol reset pada database produksi sebelum backup dan cakupan penghapusan diperiksa.


## Cetak Nota Dinas dari Detail Status Permohonan
Tombol **CETAK NOTA DINAS** tersedia untuk seluruh pengunjung pada area kanan atas Detail Status Permohonan untuk SK Bupati dan SK Sekretaris Daerah. Tautan membuka `https://public-html-phd.amadcoyz.workers.dev/?register=442` (contoh) pada tab baru. Hanya nomor register diteruskan; fitur Cetak Lembar Depan Map dan sesi administrator tetap tidak berubah.
