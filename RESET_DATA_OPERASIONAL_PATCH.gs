/*
 * PATCH BACKEND GOOGLE APPS SCRIPT
 * Fitur: Reset Data Operasional untuk ADMIN WEB PHD
 *
 * Target kompatibilitas: Code.gs yang memiliki konstanta:
 * NAMA_TAB_PERMOHONAN, HEADER_PERMOHONAN,
 * NAMA_TAB_SELESAI, HEADER_SK_SELESAI,
 * NAMA_TAB_BOOKING, HEADER_BOOKING, dan bukaDatabasePHD_().
 *
 * LANGKAH PEMASANGAN:
 * 1. Tempel seluruh fungsi di bawah ini di bagian paling bawah Code.gs.
 * 2. Tambahkan dua cabang action pada doPost(e) sesuai potongan setelah fungsi.
 * 3. Jalankan otorisasiBackupResetDataOperasional() satu kali dari editor Apps Script.
 * 4. Deploy ulang Web App dengan versi baru (Execute as: Me).
 *
 * Jangan menjalankan reset dari editor. Reset hanya dipanggil melalui ADMIN WEB
 * setelah sesi ADMIN diverifikasi oleh Cloudflare Worker.
 */

function konfigurasiTabResetDataOperasional_() {
  return [
    {
      nama: NAMA_TAB_PERMOHONAN,
      header: HEADER_PERMOHONAN
    },
    {
      nama: NAMA_TAB_BOOKING,
      header: HEADER_BOOKING
    },
    {
      nama: NAMA_TAB_SELESAI,
      header: HEADER_SK_SELESAI
    }
  ];
}

/**
 * Membaca dan memvalidasi tiga tab operasional.
 * Rumus pada area data dan data tambahan di luar kolom resmi akan membuat
 * proses ditolak agar reset tidak menghapus rumus/kolom yang tidak dikenal.
 */
function ambilRingkasanResetDataOperasional_() {
  const ss = bukaDatabasePHD_();
  const konfigurasi = konfigurasiTabResetDataOperasional_();
  const items = [];
  const counts = {};
  const fingerprints = {};
  let totalRecords = 0;

  konfigurasi.forEach(function(item) {
    const sheet = ss.getSheetByName(item.nama);
    if (!sheet) {
      throw new Error('Tab "' + item.nama + '" tidak ditemukan. Reset dibatalkan.');
    }

    const jumlahKolom = item.header.length;
    if (sheet.getMaxColumns() < jumlahKolom) {
      throw new Error('Struktur kolom tab "' + item.nama + '" tidak lengkap. Reset dibatalkan.');
    }

    const headerAktual = sheet.getRange(1, 1, 1, jumlahKolom)
      .getDisplayValues()[0]
      .map(function(v) { return String(v || '').trim().toUpperCase(); });

    const headerSesuai = item.header.every(function(v, i) {
      return headerAktual[i] === String(v).trim().toUpperCase();
    });

    if (!headerSesuai) {
      throw new Error('Header tab "' + item.nama + '" tidak sesuai. Tidak ada data yang diubah.');
    }

    const lastRow = sheet.getLastRow();
    const lastColumn = sheet.getLastColumn();

    // Jangan menyentuh data tambahan yang tidak tercantum pada struktur resmi.
    if (lastColumn > jumlahKolom && lastRow >= 1) {
      const extra = sheet.getRange(1, jumlahKolom + 1, lastRow, lastColumn - jumlahKolom)
        .getDisplayValues();
      const adaDataTambahan = extra.some(function(row) {
        return row.some(function(value) { return String(value || '').trim() !== ''; });
      });
      if (adaDataTambahan) {
        throw new Error('Tab "' + item.nama + '" memiliki data di luar kolom resmi. Reset dibatalkan agar data tambahan aman.');
      }
    }

    let values = [];
    let displayValues = [];
    let formulas = [];
    let records = 0;

    if (lastRow >= 2) {
      const dataRange = sheet.getRange(2, 1, lastRow - 1, jumlahKolom);
      values = dataRange.getValues();
      displayValues = dataRange.getDisplayValues();
      formulas = dataRange.getFormulas();

      const adaRumus = formulas.some(function(row) {
        return row.some(function(formula) { return String(formula || '').trim() !== ''; });
      });
      if (adaRumus) {
        throw new Error(
          'Rumus ditemukan pada area data tab "' + item.nama +
          '". Reset dibatalkan agar rumus tidak hilang.'
        );
      }

      records = displayValues.filter(function(row) {
        return row.some(function(value) { return String(value || '').trim() !== ''; });
      }).length;
    }

    // Fingerprint mencegah reset jika data berubah setelah pratinjau ditampilkan.
    const fingerprintBytes = Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      JSON.stringify(displayValues)
    );
    const fingerprint = Utilities.base64EncodeWebSafe(fingerprintBytes).replace(/=+$/g, '');

    counts[item.nama] = records;
    fingerprints[item.nama] = fingerprint;
    totalRecords += records;
    items.push({
      sheet: item.nama,
      records: records
    });
  });

  return {
    spreadsheetId: ss.getId(),
    items: items,
    counts: counts,
    fingerprints: fingerprints,
    totalRecords: totalRecords
  };
}

/**
 * API pratinjau. Tidak mengubah spreadsheet.
 */
function pratinjauResetDataOperasional() {
  const ringkasan = ambilRingkasanResetDataOperasional_();
  return {
    success: true,
    items: ringkasan.items,
    counts: ringkasan.counts,
    fingerprints: ringkasan.fingerprints,
    totalRecords: ringkasan.totalRecords,
    message: 'Pratinjau berhasil. Periksa jumlah rekaman sebelum melakukan reset.'
  };
}

/**
 * Membuat salinan penuh spreadsheet di Google Drive.
 * Reset tidak akan dimulai jika backup gagal dibuat.
 */
function buatBackupSebelumResetDataOperasional_(ss) {
  const zonaWaktu = ss.getSpreadsheetTimeZone() || Session.getScriptTimeZone();
  const waktu = Utilities.formatDate(new Date(), zonaWaktu, 'yyyyMMdd_HHmmss');
  const suffix = Utilities.getUuid().replace(/-/g, '').slice(0, 8);
  const namaBackup = 'BACKUP_SEBELUM_RESET_DATA_OPERASIONAL_' + waktu + '_' + suffix;
  const fileAsli = DriveApp.getFileById(ss.getId());
  const fileBackup = fileAsli.makeCopy(namaBackup);

  if (!fileBackup || !fileBackup.getId()) {
    throw new Error('Backup spreadsheet tidak berhasil dibuat. Tidak ada data yang dihapus.');
  }

  return {
    id: fileBackup.getId(),
    name: fileBackup.getName(),
    url: fileBackup.getUrl()
  };
}

/**
 * Eksekusi reset. Dijalankan dengan ScriptLock agar penyimpanan baru tidak
 * memperoleh nomor register saat proses reset sedang berlangsung.
 */
function resetDataOperasional(data) {
  data = data || {};

  if (String(data.confirmationPhrase || '').trim() !== 'RESET DATA OPERASIONAL') {
    throw new Error('Frasa konfirmasi tidak sesuai. Reset dibatalkan.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const ss = bukaDatabasePHD_();
    const ringkasan = ambilRingkasanResetDataOperasional_();
    const expectedCounts = data.expectedCounts || {};
    const expectedFingerprints = data.expectedFingerprints || {};

    // Pastikan data yang akan dihapus persis sama dengan pratinjau terakhir.
    Object.keys(ringkasan.counts).forEach(function(namaTab) {
      if (Number(expectedCounts[namaTab]) !== ringkasan.counts[namaTab]) {
        throw new Error('Jumlah data pada tab "' + namaTab + '" berubah setelah pratinjau. Muat ulang pratinjau sebelum reset.');
      }
      if (String(expectedFingerprints[namaTab] || '') !== ringkasan.fingerprints[namaTab]) {
        throw new Error('Isi data pada tab "' + namaTab + '" berubah setelah pratinjau. Muat ulang pratinjau sebelum reset.');
      }
    });

    if (ringkasan.totalRecords < 1) {
      throw new Error('Tidak ada rekaman operasional yang perlu direset.');
    }

    // Ambil snapshot di memori untuk pemulihan jika terjadi kegagalan saat clear.
    const konfigurasi = konfigurasiTabResetDataOperasional_();
    const snapshots = konfigurasi.map(function(item) {
      const sheet = ss.getSheetByName(item.nama);
      const lastRow = sheet.getLastRow();
      const rows = Math.max(0, lastRow - 1);
      return {
        nama: item.nama,
        sheet: sheet,
        jumlahKolom: item.header.length,
        rows: rows,
        values: rows > 0
          ? sheet.getRange(2, 1, rows, item.header.length).getValues()
          : []
      };
    });

    // Backup penuh harus berhasil sebelum satu sel pun dikosongkan.
    const backup = buatBackupSebelumResetDataOperasional_(ss);

    try {
      snapshots.forEach(function(snapshot) {
        if (snapshot.rows > 0) {
          // clearContent mempertahankan format sel dan data validation/checkbox.
          snapshot.sheet.getRange(2, 1, snapshot.rows, snapshot.jumlahKolom).clearContent();
        }
      });

      SpreadsheetApp.flush();

      snapshots.forEach(function(snapshot) {
        if (snapshot.sheet.getLastRow() > 1) {
          throw new Error('Verifikasi gagal: masih ada isi pada tab "' + snapshot.nama + '".');
        }
      });
    } catch (resetError) {
      let pemulihanBerhasil = true;
      snapshots.forEach(function(snapshot) {
        try {
          if (snapshot.rows > 0) {
            snapshot.sheet.getRange(2, 1, snapshot.rows, snapshot.jumlahKolom)
              .setValues(snapshot.values);
          }
        } catch (restoreError) {
          pemulihanBerhasil = false;
        }
      });
      SpreadsheetApp.flush();

      if (!pemulihanBerhasil) {
        throw new Error(
          'Reset gagal dan pemulihan otomatis tidak sepenuhnya berhasil. Segera gunakan backup: ' +
          backup.url + '. Detail: ' + resetError.message
        );
      }
      throw new Error(
        'Reset gagal. Data aktif telah dipulihkan dari snapshot proses. Backup tambahan tersedia: ' +
        backup.url + '. Detail: ' + resetError.message
      );
    }

    return {
      success: true,
      deletedCounts: ringkasan.counts,
      totalDeleted: ringkasan.totalRecords,
      backupName: backup.name,
      backupUrl: backup.url,
      nextRegisterNumber: 1,
      numberingBaselinePreserved: true,
      message: 'Backup spreadsheet berhasil dibuat dan data pada tiga tab operasional berhasil dikosongkan. Header, format, dan validasi sel dipertahankan; tab riwayat tidak diubah.'
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Jalankan satu kali secara manual dari editor Apps Script untuk memberikan
 * izin Drive kepada proyek. Fungsi ini hanya memeriksa akses dan tidak membuat
 * backup atau mengubah data.
 */
function otorisasiBackupResetDataOperasional() {
  const ss = bukaDatabasePHD_();
  const file = DriveApp.getFileById(ss.getId());
  Logger.log('Otorisasi Drive siap untuk spreadsheet: ' + file.getName());
}

/*
 * TAMBAHKAN DUA CABANG BERIKUT DI DALAM doPost(e), SETELAH CABANG
 * ubahJudulProdukHukumSK DAN SEBELUM else TERAKHIR:
 *
 * } else if (payload.action === 'pratinjauResetDataOperasional') {
 *
 *   hasil = pratinjauResetDataOperasional(payload.data);
 *
 * } else if (payload.action === 'resetDataOperasional') {
 *
 *   hasil = resetDataOperasional(payload.data);
 *
 */
