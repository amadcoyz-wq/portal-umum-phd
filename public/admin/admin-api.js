/*
 * Browser bridge replacing Electron's window.api.
 * All database actions pass through the same-origin Cloudflare Worker.
 * The Apps Script URL and API key remain server-side.
 */
(() => {
  'use strict';

  const API_ROOT = '/admin/api/';

  async function callAdmin(action, data = {}) {
    try {
      const response = await fetch(API_ROOT + encodeURIComponent(action), {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: data || {} })
      });

      let result;
      try {
        result = await response.json();
      } catch (_) {
        return { success: false, message: 'Respons server tidak dapat dibaca. Periksa koneksi ADMIN WEB.' };
      }

      if (response.status === 401) {
        window.location.replace('/?admin=required');
        return { success: false, message: 'Sesi ADMIN telah berakhir. Silakan masuk kembali.' };
      }
      if (!response.ok && (!result || typeof result !== 'object')) {
        return { success: false, message: 'Permintaan ADMIN gagal (HTTP ' + response.status + ').' };
      }
      return result;
    } catch (error) {
      return { success: false, message: error && error.message ? error.message : 'Koneksi ADMIN WEB gagal.' };
    }
  }

  function previewCover(data) {
    if (!window.adminPrint || typeof window.adminPrint.preview !== 'function') {
      return { success: false, message: 'Modul cetak lembar depan map belum dimuat.' };
    }
    return window.adminPrint.preview(data);
  }

  function exportRekapPdf() {
    try {
      // Called synchronously from the click path; browser opens its native print dialog.
      window.print();
      return Promise.resolve({ success: true, browserPrint: true });
    } catch (error) {
      return Promise.resolve({ success: false, message: error && error.message ? error.message : 'Dialog cetak browser tidak dapat dibuka.' });
    }
  }

  const api = Object.freeze({
    simpanPermohonan: data => callAdmin('simpanPermohonan', data),
    editDataRegister: data => callAdmin('editDataRegister', data),
    simpanBooking: data => callAdmin('simpanBooking', data),
    editBooking: data => callAdmin('editBooking', data),
    ubahStatusBooking: data => callAdmin('ubahStatusBooking', data),
    infoPenomoranSK: data => callAdmin('infoPenomoranSK', data),
    simpanSKSelesai: data => callAdmin('simpanSKSelesai', data),
    ubahTandaTanganSK: data => callAdmin('ubahTandaTanganSK', data),
    ubahTanggalPenetapanSK: data => callAdmin('ubahTanggalPenetapanSK', data),
    ubahJudulProdukHukumSK: data => callAdmin('ubahJudulProdukHukumSK', data),
    ambilDataRegister: () => callAdmin('ambilDataRegister', {}),
    pratinjauResetDataOperasional: (data) => callAdmin('pratinjauResetDataOperasional', data || {}),
    resetDataOperasional: data => callAdmin('resetDataOperasional', data),
    pratinjauLembarMap: data => previewCover(data),
    exportRekapPDF: namaFile => exportRekapPdf(namaFile)
  });

  Object.defineProperty(window, 'api', {
    value: api,
    writable: false,
    configurable: false,
    enumerable: false
  });

  const logoutButton = document.getElementById('btnLogout');
  if (logoutButton) {
    logoutButton.addEventListener('click', async () => {
      if (!window.confirm('Keluar dari ADMIN WEB PHD?')) return;
      logoutButton.disabled = true;
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: '{}'
        });
      } finally {
        window.location.replace('/');
      }
    });
  }
})();