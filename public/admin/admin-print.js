function escapeHtmlCetak(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatTanggalCetak(value) {
  const teks = String(value || '').trim();
  if (!teks) return '';

  const bulan = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  let cocok = teks.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (cocok) {
    const hari = Number(cocok[1]);
    const bulanKe = Number(cocok[2]);
    const tahun = Number(cocok[3]);
    if (tahun < 1901 || bulanKe < 1 || bulanKe > 12 || hari < 1 || hari > 31) return '';
    const cek = new Date(Date.UTC(tahun, bulanKe - 1, hari));
    if (cek.getUTCFullYear() !== tahun || cek.getUTCMonth() !== bulanKe - 1 || cek.getUTCDate() !== hari) return '';
    return `${hari} ${bulan[bulanKe - 1]} ${cocok[3]}`;
  }

  cocok = teks.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (cocok) {
    const tahun = Number(cocok[1]);
    const bulanKe = Number(cocok[2]);
    const hari = Number(cocok[3]);
    if (tahun < 1901 || bulanKe < 1 || bulanKe > 12 || hari < 1 || hari > 31) return '';
    const cek = new Date(Date.UTC(tahun, bulanKe - 1, hari));
    if (cek.getUTCFullYear() !== tahun || cek.getUTCMonth() !== bulanKe - 1 || cek.getUTCDate() !== hari) return '';
    return `${hari} ${bulan[bulanKe - 1]} ${cocok[1]}`;
  }

  // Nilai tanggal yang tidak dikenali tidak dicetak agar tidak muncul tanggal palsu.
  return '';
}

function formatJamCetak(value) {
  const teks = String(value || '').trim();
  if (!teks) return '';
  const m = teks.match(/(?:\s|T)(\d{1,2})[:.](\d{2})(?::\d{2})?/);
  if (!m) return '';
  const jam = Number(m[1]);
  const menit = Number(m[2]);
  if (jam < 0 || jam > 23 || menit < 0 || menit > 59) return '';
  return `${String(jam).padStart(2, '0')}.${String(menit).padStart(2, '0')} WITA`;
}

function buatHTMLLembarMap(data) {
  const namaInstansi = 'BAGIAN HUKUM • KABUPATEN HULU SUNGAI TENGAH';
  const nilai = (key) => String(data[key] == null ? '' : data[key]).trim();
  const isi = (key) => escapeHtmlCetak(nilai(key) || '—');
  const tanggalMasuk = formatTanggalCetak(nilai('tanggalInput'));
  const jamMasuk = formatJamCetak(nilai('tanggalInput'));
  const ikonJamHtml = '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin:0 3px 0 6px" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>';
  const tanggalMasukHtml = (tanggalMasuk && jamMasuk)
    ? `${escapeHtmlCetak(tanggalMasuk)} ${ikonJamHtml}${escapeHtmlCetak(jamMasuk)}`
    : escapeHtmlCetak(tanggalMasuk);
  const tanggalSurat = formatTanggalCetak(nilai('tanggalSurat'));

  // Data tanda terima mengikuti kolom PEMOHON dan NOMOR HP.
  // Tanggal diterima memakai tanggal input saat permohonan disimpan.
  // Jika identitas pengantar tidak diisi, bagian tanda terima tetap kosong.
  const namaPengantar = nilai('pemohon');
  const nomorHPPengantar = nilai('nomorHP');
  const tanggalDiterima = (namaPengantar || nomorHPPengantar)
    ? tanggalMasuk
    : '';

  let linkQR = '';
  try {
    const parsed = new URL(nilai('linkQR'));
    if (parsed.protocol === 'https:') linkQR = parsed.toString();
  } catch (_) {}

  const sumberQR = linkQR
    ? 'https://quickchart.io/qr?text=' + encodeURIComponent(linkQR) + '&size=240&margin=1'
    : '';

  const daftarPeneliti = [
    'HJ. WARNIDAH, SH',
    'SAHRUJI, SH',
    'TAHMIDILLAH, SHI',
    'MUHAMMAD SAUKANI FAHMA, SH',
    'GUSTI DHITA OKTAVINA SARI, SH',
    'AYU RAMADHANI, SH',
    'REZKI EKHWAN, SH',
    'DEVI SRI DAYANTI, SH'
  ];

  const daftarPenelitiHTML = daftarPeneliti.map((nama) => {
    const terpilih = nilai('peneliti').toUpperCase() === nama.toUpperCase();
    return `<div class="researcher">
      <span class="check ${terpilih ? 'checked' : ''}">${terpilih ? '✓' : ''}</span>
      <span>${escapeHtmlCetak(nama)}</span>
    </div>`;
  }).join('');

  const qrHTML = sumberQR
    ? `<img id="qrImage" class="qr-image" src="${escapeHtmlCetak(sumberQR)}" alt="QR Code monitoring berkas">
       <div id="qrFallback" class="qr-fallback">QR tidak dapat dimuat.<br>Periksa koneksi internet.</div>`
    : `<div class="qr-placeholder">QR CODE<br>BELUM TERSEDIA</div>`;

  // URL panjang tidak dicetak; QR tetap memuat tautan pelacakan publik.
  const linkHTML = '';

  const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lembar Depan Map - Register ${isi('nomorRegister')}</title>
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; color: #202b3a; font-family: Arial, Helvetica, sans-serif; }
  body { background: #e8edf3; }
  .toolbar {
    position: sticky; top: 0; z-index: 10; display: flex; align-items: center;
    justify-content: center; gap: 12px; padding: 12px; background: #172b4d; color: #fff;
    font: 13px Arial, sans-serif;
  }
  .toolbar button {
    border: 0; border-radius: 6px; padding: 10px 18px; font-weight: bold;
    cursor: pointer; color: #fff; background: #2459bd;
  }
  .toolbar .close { background: #64748b; }
  .toolbar span { opacity: .9; }
  .paper {
    width: 210mm; min-height: 330mm; margin: 16px auto; padding: 7mm;
    background: #fff; box-shadow: 0 3px 18px #0002; display: flex;
    flex-direction: column; gap: 2.3mm;
  }
  .heading { text-align: center; border-bottom: 1px solid #8492a3; padding-bottom: 2.5mm; }
  .agency { font-size: 9pt; font-weight: 700; letter-spacing: .25px; }
  h1 { font-size: 15pt; margin: 2mm 0 0; color: #26364b; }
  .summary { display: grid; grid-template-columns: 1fr 2fr; gap: 4mm; }
  .summary-box { border: 1px solid #aeb9c5; background: #f0f3f6; padding: 2mm 3mm; min-height: 15mm; }
  .summary-box .caption { font-size: 8pt; color: #5d6b7a; font-weight: 700; text-transform: uppercase; }
  .summary-box strong { display: block; font-size: 17pt; margin-top: 1mm; }
  .summary-box.date strong { font-size: 12pt; }
  .section { border: 1px solid #aab4bf; }
  .section-title { background: #e9eef3; border-bottom: 1px solid #aab4bf; padding: 1.6mm 2.2mm; font-size: 9pt; font-weight: 700; letter-spacing: .25px; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th, td { border: 1px solid #b8c1ca; padding: 1.4mm 1.2mm; vertical-align: middle; overflow-wrap: anywhere; }
  th { background: #f2f5f8; font-size: 7pt; line-height: 1.15; text-align: center; }
  td { font-size: 8pt; }
  .travel th { height: 12mm; }
  .travel td { height: 7mm; }
  .notes { height: 34mm; padding: 2mm 3mm; }
  .note-line { height: 6mm; border-bottom: 1px solid #d7dde4; }
  .important { margin: 1.2mm 0 0; font-size: 7.5pt; font-weight: 700; }
  .identity-layout { display: grid; grid-template-columns: 1fr 39mm; }
  .identity-table td:first-child { width: 29mm; font-weight: 700; background: #f7f9fb; }
  .identity-table td { min-height: 6mm; padding: 1.3mm 1.8mm; }
  .identity-table .long-value { line-height: 1.2; min-height: 10mm; }
  .qr-panel { border-left: 1px solid #aab4bf; padding: 2mm; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
  .qr-title { font-size: 8pt; font-weight: 700; margin-bottom: 2mm; }
  .qr-image { width: 31mm; height: 31mm; object-fit: contain; }
  .qr-fallback { display: none; font-size: 7pt; color: #8a2730; }
  .qr-placeholder { width: 31mm; height: 31mm; border: 1px dashed #8996a5; display: flex; align-items: center; justify-content: center; font-size: 8pt; color: #6b7785; }
  .qr-caption { font-size: 7pt; line-height: 1.2; margin-top: 1.5mm; }
  .researchers { display: grid; grid-template-columns: 1fr 1fr; }
  .researcher { min-height: 6.5mm; border-bottom: 1px solid #c5cdd5; display: flex; align-items: center; gap: 2mm; padding: 1mm 2mm; font-size: 8pt; }
  .researcher:nth-child(odd) { border-right: 1px solid #c5cdd5; }
  .researcher:nth-last-child(-n+2) { border-bottom: 0; }
  .check { display: inline-flex; width: 4mm; height: 4mm; border: 1px solid #344254; flex: 0 0 4mm; align-items: center; justify-content: center; font-size: 9pt; font-weight: 700; }
  .check.checked { background: #e8edf3; }
  .receipt-layout { display: grid; grid-template-columns: 1fr 48mm; }
  .receipt-fields { display: grid; grid-template-columns: 30mm 1fr; }
  .receipt-fields .label-cell { background: #f7f9fb; font-size: 8pt; font-weight: 700; border-right: 1px solid #b8c1ca; border-bottom: 1px solid #b8c1ca; padding: 1.8mm; }
  .receipt-fields .blank-cell,
  .receipt-fields .value-cell {
    min-height: 7mm;
    border-bottom: 1px solid #b8c1ca;
    padding: 1.8mm;
    font-size: 8pt;
    overflow-wrap: anywhere;
  }
  .signature { border-left: 1px solid #b8c1ca; min-height: 29mm; padding: 2mm; display: flex; flex-direction: column; justify-content: space-between; align-items: center; font-size: 8pt; font-weight: 700; }
  .signature-line { width: 80%; border-bottom: 1px solid #667384; height: 16mm; }
  .footer { text-align: center; font-size: 6.5pt; color: #687586; margin-top: auto; padding-top: 1mm; }
  @media print {
    @page { size: 210mm 330mm; margin: 0; }
    html, body { width: 210mm; height: 330mm; background: #fff; }
    .toolbar { display: none !important; }
    .paper { width: 210mm; height: 330mm; min-height: 330mm; margin: 0; padding: 7mm; box-shadow: none; gap: 2.1mm; }
    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  }
</style>
</head>
<body>
  <div class="toolbar">
    <button type="button" onclick="cetakSekarang()">CETAK LEMBAR DEPAN MAP</button>
    <button type="button" class="close" onclick="window.close()">TUTUP</button>
    <span>Ukuran kertas F4/Folio • 210 × 330 mm</span>
  </div>

  <main class="paper">
    <header class="heading">
      <div class="agency">${escapeHtmlCetak(namaInstansi)}</div>
      <h1>CHECKLIST PENELITIAN KONSEP PRODUK HUKUM</h1>
    </header>

    <div class="summary">
      <div class="summary-box">
        <div class="caption">Nomor Register</div>
        <strong>${isi('nomorRegister')}</strong>
      </div>
      <div class="summary-box date">
        <div class="caption">Tanggal Masuk</div>
        <strong>${tanggalMasukHtml}</strong>
      </div>
    </div>

    <section class="section">
      <div class="section-title">01 &nbsp; RIWAYAT PERJALANAN BERKAS</div>
      <table class="travel">
        <thead><tr>
          <th>Masuk ke<br>Bagian Hukum</th>
          <th>Koreksi oleh<br>Bagian Hukum</th>
          <th>SKPD telah<br>dihubungi</th>
          <th>Tindak lanjut SKPD /<br>tayang di Bagian Hukum</th>
          <th>Paraf<br>koordinasi</th>
          <th>Selesai di Bagian Hukum /<br>lanjut hierarki</th>
          <th>Penomoran</th>
        </tr></thead>
        <tbody>
          <tr><td>${escapeHtmlCetak(tanggalMasuk)}</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>
          <tr><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>
          <tr><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>
          <tr><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>
        </tbody>
      </table>
    </section>

    <section class="section">
      <div class="section-title">02 &nbsp; CATATAN ATASAN / HASIL PENELITIAN</div>
      <div class="notes">
        <div class="note-line"></div><div class="note-line"></div>
        <div class="note-line"></div><div class="note-line"></div>
        <div class="note-line"></div>
      </div>
    </section>
    <p class="important">PENTING: Semua SK, Perbup dan Perda wajib menggunakan telaahan.</p>

    <section class="section">
      <div class="section-title">03 &nbsp; IDENTITAS PERMOHONAN</div>
      <div class="identity-layout">
        <table class="identity-table">
          <tbody>
            <tr><td>Asal dinas</td><td>${isi('asalDinas')}</td></tr>
            <tr><td>Tanggal surat</td><td>${escapeHtmlCetak(tanggalSurat)}</td></tr>
            <tr><td>Nomor surat</td><td>${isi('nomorSurat')}</td></tr>
            <tr><td>Jenis PHD</td><td>${isi('jenisPHD')}</td></tr>
            <tr><td>Tentang</td><td class="long-value">${isi('judulProdukHukum')}</td></tr>
          </tbody>
        </table>
        <aside class="qr-panel">
          <div class="qr-title">MONITORING BERKAS</div>
          ${qrHTML}
          <div class="qr-caption">Pindai untuk melihat<br>status terbaru</div>
          ${linkHTML}
        </aside>
      </div>
    </section>

    <section class="section">
      <div class="section-title">04 &nbsp; PENUNJUKAN PETUGAS PENELITI</div>
      <div class="researchers">${daftarPenelitiHTML}</div>
    </section>

    <section class="section">
      <div class="section-title">05 &nbsp; TANDA TERIMA / PETUGAS PENGANTAR BERKAS</div>
      <div class="receipt-layout">
        <div class="receipt-fields">
          <div class="label-cell">Nama pengantar</div>
          <div class="value-cell">${escapeHtmlCetak(namaPengantar)}</div>
          <div class="label-cell">Nomor HP</div>
          <div class="value-cell">${escapeHtmlCetak(nomorHPPengantar)}</div>
          <div class="label-cell">Tanggal diterima</div>
          <div class="value-cell">${escapeHtmlCetak(tanggalDiterima)}</div>
        </div>
        <div class="signature">
          <div>TANDA TANGAN</div>
          <div class="signature-line"></div>
        </div>
      </div>
    </section>

    <div class="footer">LEMBAR KONTROL BERKAS • CETAK UKURAN F4 / FOLIO (210 × 330 mm)</div>
  </main>

<script>
async function cetakSekarang() {
  const gambar = document.getElementById('qrImage');
  const fallback = document.getElementById('qrFallback');
  if (gambar) {
    if (!gambar.complete) {
      await new Promise(resolve => {
        gambar.onload = resolve;
        gambar.onerror = resolve;
        setTimeout(resolve, 7000);
      });
    }
    if (!gambar.naturalWidth) {
      gambar.style.display = 'none';
      if (fallback) fallback.style.display = 'block';
    }
  }
  window.print();
}
</script>
</body>
</html>`;

  return html;
}

// Browser equivalent of Electron's print:preview handler.
window.adminPrint = Object.freeze({
  preview(data, targetWindow) {
    try {
      if (!data || typeof data !== 'object' || !String(data.nomorRegister || '').trim()) {
        return { success: false, message: 'Data register tidak lengkap untuk dicetak.' };
      }
      const html = buatHTMLLembarMap(data);
      const previewWindow = targetWindow && !targetWindow.closed ? targetWindow : window.open('', '_blank');
      if (!previewWindow) {
        return { success: false, message: 'Popup diblokir browser. Izinkan popup untuk alamat ADMIN WEB, lalu coba lagi.' };
      }
      previewWindow.document.open();
      previewWindow.document.write(html);
      previewWindow.document.close();
      return { success: true };
    } catch (error) {
      return { success: false, message: error && error.message ? error.message : 'Pratinjau cetak gagal dibuka.' };
    }
  }
});