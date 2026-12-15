/**
 * PATCH: DATA CETAK LEMBAR DEPAN MAP UNTUK PORTAL UMUM
 *
 * Tempel fungsi ini pada Code.gs. Fungsi menggunakan helper dan konstanta
 * yang sudah ada: bukaDatabasePHD_() dan NAMA_TAB_PERMOHONAN.
 *
 * Validasi berlapis:
 * 1. Token wajib 32 karakter hexadecimal.
 * 2. Token harus cocok tepat satu kali dengan kolom N (TOKEN QR).
 * 3. Token pada kolom J (LINK QR) juga harus sama.
 * 4. LINK QR harus HTTPS dan berasal dari Google Apps Script Web App.
 * 5. Data pribadi hanya dikirim setelah seluruh pemeriksaan lolos.
 */
function publicAmbilDataCetakMap_(data) {
  const token = String(data && data.token || '').trim();
  if (!/^[a-f0-9]{32}$/i.test(token)) {
    throw new Error('Token cetak tidak valid.');
  }

  const ss = bukaDatabasePHD_();
  const sheet = ss.getSheetByName(NAMA_TAB_PERMOHONAN);
  if (!sheet || sheet.getLastRow() < 2) {
    throw new Error('Permohonan tidak ditemukan atau token tidak valid.');
  }

  const jumlah = sheet.getLastRow() - 1;
  const tokens = sheet.getRange(2, 14, jumlah, 1).getDisplayValues();
  let nomorBaris = 0;

  for (let i = 0; i < tokens.length; i++) {
    if (String(tokens[i][0] || '').trim().toLowerCase() === token.toLowerCase()) {
      if (nomorBaris) {
        throw new Error('Token tidak unik. Hubungi administrator.');
      }
      nomorBaris = i + 2;
    }
  }

  if (!nomorBaris) {
    throw new Error('Permohonan tidak ditemukan atau token tidak valid.');
  }

  const row = sheet.getRange(nomorBaris, 1, 1, 15).getDisplayValues()[0];
  const tokenKolom = String(row[13] || '').trim();
  if (tokenKolom.toLowerCase() !== token.toLowerCase()) {
    throw new Error('Token tidak cocok dengan data register.');
  }

  let linkQR;
  try {
    linkQR = new URL(String(row[9] || '').trim());
  } catch (_) {
    throw new Error('Tautan QR pada register tidak valid.');
  }

  const tokenPadaQR = String(linkQR.searchParams.get('token') || '').trim();
  if (
    linkQR.protocol !== 'https:' ||
    linkQR.hostname !== 'script.google.com' ||
    !/^\/macros\/s\/[^/]+\/exec$/.test(linkQR.pathname) ||
    tokenPadaQR.toLowerCase() !== token.toLowerCase()
  ) {
    throw new Error('Token QR tidak cocok dengan token register.');
  }

  return {
    success: true,
    data: {
      nomorRegister: String(row[0] || '').trim(),
      tanggalInput: String(row[1] || '').trim(),
      asalDinas: String(row[2] || '').trim(),
      tanggalSurat: String(row[3] || '').trim(),
      nomorSurat: String(row[4] || '').trim(),
      jenisPHD: String(row[5] || '').trim(),
      judulProdukHukum: String(row[6] || '').trim(),
      pemohon: String(row[7] || '').trim(),
      nomorHP: String(row[8] || '').trim(),
      linkQR: linkQR.toString(),
      peneliti: String(row[11] || '').trim(),
      tanggalBerkasNaik: String(row[12] || '').trim()
    }
  };
}

/*
 * TAMBAHKAN CABANG INI DI DALAM doPost(e), sebelum cabang else terakhir,
 * setelah pemeriksaan API_KEY yang sudah ada:
 *
 * } else if (payload.action === 'publicAmbilDataCetakMap') {
 *   hasil = publicAmbilDataCetakMap_(payload.data);
 *
 * Jangan membuat endpoint Apps Script publik tanpa API_KEY.
 * Setelah perubahan disimpan, deploy Web App sebagai versi baru
 * dengan Execute as: Me, mengikuti akses yang sudah digunakan Worker.
 */
