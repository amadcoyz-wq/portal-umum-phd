/**
 * CETAK MAP PUBLIK TANPA LOGIN / TANPA TOKEN QR
 *
 * Pemilik sistem menetapkan bahwa semua pengunjung Portal UMUM boleh mencetak
 * lembar depan map dari permohonan yang ditampilkan pada Monitoring.
 * Nomor register hanya memilih satu record, bukan password atau token.
 *
 * Tempel fungsi ini pada Code.js. Pastikan doPost(e) tetap memeriksa API_KEY
 * sebelum dispatch action publicAmbilDataCetakMap.
 */
function publicAmbilDataCetakMap_(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Permintaan cetak tidak valid.');
  }

  const nomorRegisterDiminta = String(data.nomorRegister || '').trim();
  if (!/^[1-9]\\d*$/.test(nomorRegisterDiminta) || nomorRegisterDiminta.length > 40 ||
      /[\x00-\x1F]/.test(nomorRegisterDiminta)) {
    throw new Error('Nomor register tidak valid.');
  }

  const ss = bukaDatabasePHD_();
  const sheet = ss.getSheetByName(NAMA_TAB_PERMOHONAN);
  if (!sheet || sheet.getLastRow() < 2) {
    throw new Error('Permohonan tidak ditemukan.');
  }

  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 15).getDisplayValues();
  let rowTerpilih = null;
  let jumlahCocok = 0;

  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0] || '').trim() === nomorRegisterDiminta) {
      jumlahCocok++;
      rowTerpilih = rows[i];
    }
  }

  if (jumlahCocok !== 1 || !rowTerpilih) {
    throw new Error('Permohonan tidak ditemukan atau nomor register tidak unik.');
  }

  const row = rowTerpilih;
  const nomorRegister = String(row[0] || '').trim();
  const linkQR = String(row[9] || '').trim();

  return {
    success: true,
    data: {
      nomorRegister: nomorRegister,
      tanggalInput: String(row[1] || '').trim(),
      asalDinas: String(row[2] || '').trim(),
      tanggalSurat: String(row[3] || '').trim(),
      nomorSurat: String(row[4] || '').trim(),
      jenisPHD: String(row[5] || '').trim(),
      judulProdukHukum: String(row[6] || '').trim(),
      pemohon: String(row[7] || '').trim(),
      nomorHP: String(row[8] || '').trim(),
      linkQR: linkQR,
      status: statusPublikRegister_(ss, nomorRegister, row[10]),
      peneliti: String(row[11] || '').trim(),
      tanggalBerkasNaik: String(row[12] || '').trim()
    }
  };
}

/*
 * Pastikan cabang berikut berada di doPost(e), SETELAH validasi API_KEY:
 *
 * } else if (payload.action === 'publicAmbilDataCetakMap') {
 *   hasil = publicAmbilDataCetakMap_(payload.data);
 *
 * API_KEY tetap rahasia antara Cloudflare Worker dan Apps Script.
 * Pengunjung Portal UMUM tidak perlu login atau mengetahui API_KEY.
 */
