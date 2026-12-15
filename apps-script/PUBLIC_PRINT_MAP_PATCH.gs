/**
 * PATCH: DATA CETAK LEMBAR DEPAN MAP UNTUK PORTAL UMUM
 *
 * Pasang fungsi ini pada Code.gs, lalu tambahkan cabang action yang ditunjukkan
 * di bawah ke doPost(e). Token QR diverifikasi terhadap kolom N (TOKEN QR).
 * Data pemohon/nomor HP hanya dikembalikan setelah token valid.
 */
function publicAmbilDataCetakMap_(data) {
  const token = String(data && data.token || '').trim();
  if (!/^[a-f0-9]{32}$/i.test(token)) throw new Error('Token cetak tidak valid.');

  const ss = bukaDatabasePHD_();
  const sheet = ss.getSheetByName(NAMA_TAB_PERMOHONAN);
  if (!sheet || sheet.getLastRow() < 2) throw new Error('Data permohonan tidak ditemukan.');

  const jumlah = sheet.getLastRow() - 1;
  const tokens = sheet.getRange(2, 14, jumlah, 1).getDisplayValues();
  let baris = 0;
  for (let i = 0; i < tokens.length; i++) {
    if (String(tokens[i][0] || '').trim().toLowerCase() === token.toLowerCase()) {
      if (baris) throw new Error('Token cetak tidak unik. Hubungi administrator.');
      baris = i + 2;
    }
  }
  if (!baris) throw new Error('Permohonan tidak ditemukan atau token tidak valid.');

  const r = sheet.getRange(baris, 1, 1, 15).getDisplayValues()[0];
  return {
    success: true,
    data: {
      nomorRegister: r[0],
      tanggalInput: r[1],
      asalDinas: r[2],
      tanggalSurat: r[3],
      nomorSurat: r[4],
      jenisPHD: r[5],
      judulProdukHukum: r[6],
      pemohon: r[7],
      nomorHP: r[8],
      linkQR: r[9],
      peneliti: r[11],
      tanggalBerkasNaik: r[12]
    }
  };
}

/*
 * TAMBAHKAN CABANG INI DI DALAM doPost(e), sebelum cabang else terakhir:
 *
 * } else if (payload.action === 'publicAmbilDataCetakMap') {
 *   hasil = publicAmbilDataCetakMap_(payload.data);
 *
 * Pastikan cabang tersebut berada dalam doPost utama yang memverifikasi API_KEY.
 * Setelah menyimpan Code.gs, deploy Web App sebagai versi baru (Execute as: Me).
 */
