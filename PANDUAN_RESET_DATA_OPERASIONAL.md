# Panduan pemasangan RESET DATA OPERASIONAL — ADMIN WEB PHD

## Isi perubahan

- Tombol **RESET DATA** ditambahkan ke dashboard ADMIN.
- Pratinjau hanya membaca jumlah rekaman; belum mengubah spreadsheet.
- Eksekusi memerlukan centang persetujuan dan frasa `RESET DATA OPERASIONAL`.
- Worker hanya menerima dua action baru dari sesi ADMIN yang valid.
- Backend membuat backup penuh spreadsheet di Google Drive sebelum mengosongkan data.
- Pratinjau diverifikasi ulang dengan jumlah dan fingerprint; perubahan setelah pratinjau akan membatalkan reset.

## Cakupan reset

Isi data di bawah header dikosongkan pada tiga tab berikut:
1. `PERMOHONAN KOREKSI`
2. `BOOKING TANGGAL`
3. `SK SELESAI`

Tab `RIWAYAT PERUBAHAN SK`, `RIWAYAT PERUBAHAN JUDUL SK`, dan tab lainnya tidak diubah. Header, format sel, serta validasi/checkbox pada tiga tab target dipertahankan. Jika ditemukan rumus pada area data atau data di luar struktur kolom resmi, sistem menolak reset.

Rekap SK pada dashboard dihitung dari data `SK SELESAI`; setelah data SK selesai dikosongkan, rekap terkait akan kosong mengikuti sumber datanya. Baseline nomor SK yang disimpan dalam konfigurasi Apps Script tidak direset. Nomor register baru kembali ke 1. Untuk konfigurasi baseline tahun 2026 yang saat ini ada di Code.gs, nomor SK Bupati berikutnya mengikuti baseline Bupati dan nomor SK Sekda tetap mengikuti baseline Sekda.

## Langkah pemasangan

### A. Perbarui Google Apps Script

1. Buka proyek Google Apps Script yang menjadi backend `ADMIN_WEB_APP_URL`.
2. Buka file `apps-script/RESET_DATA_OPERASIONAL_PATCH.gs` dari ZIP ini.
3. Tempel seluruh fungsi di file patch ke bagian paling bawah `Code.gs`.
4. Di dalam `doPost(e)`, tambahkan dua cabang action yang tertulis di bagian akhir file patch, tepat sebelum `else` terakhir.
5. Simpan proyek.
6. Pilih fungsi `otorisasiBackupResetDataOperasional` pada editor Apps Script, lalu klik **Run**.
7. Selesaikan permintaan izin Google Drive. Fungsi otorisasi ini hanya memeriksa akses dan tidak membuat backup atau mengubah data.
8. Deploy > Manage deployments > Edit deployment Web App > pilih **New version** > Deploy. Pertahankan URL deployment yang saat ini dipakai Cloudflare.
9. Pastikan eksekusi Web App tetap menggunakan akun pemilik/pengelola yang mempunyai akses ke spreadsheet dan Google Drive.

### B. Perbarui Cloudflare Worker

1. Ekstrak ZIP hasil pembaruan ini.
2. Commit dan push isi proyek ke branch yang dipantau Cloudflare.
3. Tunggu deployment Worker selesai.
4. Jangan mengubah atau menghapus `ADMIN_PASSWORD`, `ADMIN_API_KEY`, atau `ADMIN_WEB_APP_URL`.
5. `ADMIN_API_KEY` tetap harus sama dengan Script Property `API_KEY` di Apps Script.

### C. Pengujian aman

1. Masuk ke Portal UMUM, lalu klik ADMIN dan login menggunakan PIN yang sudah dikonfigurasi.
2. Buka menu **RESET DATA**.
3. Periksa pratinjau jumlah data pada ketiga tab.
4. Pastikan backup Drive dapat dibuat oleh akun eksekusi Web App.
5. Jangan konfirmasi reset jika angka pratinjau tidak sesuai dengan data simulasi.
6. Setelah reset berhasil, buka tautan backup yang ditampilkan dan pastikan salinan spreadsheet tersedia.
7. Muat ulang dashboard ADMIN dan pastikan tiga tab target kosong sementara header/format tetap ada.
8. Pastikan riwayat perubahan dan tab lainnya masih tersedia.
9. Uji satu permohonan baru untuk memastikan nomor register dimulai kembali dari 1.

## Perilaku gagal-aman

- Backup tidak berhasil dibuat: reset tidak dimulai.
- Header tidak cocok, ada rumus di area data, atau ditemukan data di luar kolom resmi: reset ditolak.
- Data berubah setelah pratinjau: reset ditolak dan pratinjau harus dimuat ulang.
- Kegagalan saat pengosongan: backend mencoba memulihkan isi data dari snapshot proses; backup Drive tetap tersedia.
- Reset memakai ScriptLock agar penyimpanan data baru yang menggunakan ScriptLock tidak berjalan bersamaan.

## Catatan

Fitur ini tidak otomatis mengubah baseline penomoran resmi dalam `DASAR_PENOMORAN_TAHUNAN`. Jangan mengubah baseline tersebut hanya untuk menghapus data simulasi. Pastikan backup dan cakupan reset benar sebelum digunakan pada database produksi.
