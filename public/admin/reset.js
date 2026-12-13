/*
 * Reset Data Operasional — ADMIN WEB PHD
 * Pratinjau read-only dan eksekusi melalui backend Apps Script.
 * Worker memverifikasi sesi ADMIN sebelum setiap aksi.
 */
(() => {
  'use strict';

  const PHRASE = 'RESET DATA OPERASIONAL';
  const dialog = document.getElementById('dialogResetDataOperasional');
  const openButton = document.getElementById('btnResetDataOperasional');
  const previewButton = document.getElementById('btnMuatPratinjauReset');
  const cancelButton = document.getElementById('btnBatalReset');
  const executeButton = document.getElementById('btnLaksanakanReset');
  const finishButton = document.getElementById('btnSelesaiReset');
  const previewBox = document.getElementById('isiPratinjauReset');
  const confirmWrap = document.getElementById('konfirmasiResetWrap');
  const confirmCheck = document.getElementById('chkKonfirmasiReset');
  const confirmText = document.getElementById('teksKonfirmasiReset');
  const status = document.getElementById('pesanResetDataOperasional');
  const resultBox = document.getElementById('hasilResetDataOperasional');

  if (!dialog || !openButton || !window.api) return;

  let latestPreview = null;
  let isBusy = false;
  let completed = false;

  function setStatus(message, isError = false) {
    status.textContent = message || '';
    status.style.color = isError ? '#b91c1c' : '#52647c';
  }

  function setBusy(value) {
    isBusy = value;
    previewButton.disabled = value;
    executeButton.disabled = value || !canExecute();
    openButton.disabled = value;
  }

  function canExecute() {
    return !!latestPreview &&
      Number(latestPreview.totalRecords || 0) > 0 &&
      confirmCheck.checked &&
      confirmText.value.trim() === PHRASE &&
      !completed;
  }

  function updateExecuteState() {
    executeButton.disabled = isBusy || !canExecute();
  }

  function makeCell(tag, value, isHeader = false) {
    const cell = document.createElement(tag);
    cell.textContent = String(value == null ? '' : value);
    if (isHeader) cell.scope = 'col';
    return cell;
  }

  function renderPreview(result) {
    previewBox.replaceChildren();

    const items = Array.isArray(result.items) ? result.items : [];
    if (!items.length) {
      previewBox.textContent = 'Backend tidak mengembalikan rincian tab. Reset tidak dapat dilanjutkan.';
      latestPreview = null;
      confirmWrap.hidden = true;
      updateExecuteState();
      return;
    }

    const table = document.createElement('table');
    table.id = 'tabelPratinjauReset';
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    headerRow.append(
      makeCell('th', 'Tab spreadsheet', true),
      makeCell('th', 'Jumlah rekaman', true)
    );
    thead.append(headerRow);
    const tbody = document.createElement('tbody');

    items.forEach(item => {
      const row = document.createElement('tr');
      row.append(
        makeCell('td', item.sheet),
        makeCell('td', Number(item.records || 0).toLocaleString('id-ID'))
      );
      tbody.append(row);
    });

    table.append(thead, tbody);
    previewBox.append(table);

    const total = document.createElement('p');
    total.style.fontWeight = '700';
    total.style.color = '#243047';
    total.textContent = 'Total rekaman yang akan dikosongkan: ' +
      Number(result.totalRecords || 0).toLocaleString('id-ID');
    previewBox.append(total);

    if (Number(result.totalRecords || 0) === 0) {
      const empty = document.createElement('p');
      empty.textContent = 'Tidak ada rekaman pada tiga tab operasional. Tidak diperlukan reset.';
      previewBox.append(empty);
    }

    latestPreview = {
      counts: result.counts || {},
      fingerprints: result.fingerprints || {},
      totalRecords: Number(result.totalRecords || 0)
    };
    confirmWrap.hidden = latestPreview.totalRecords === 0;
    confirmCheck.checked = false;
    confirmText.value = '';
    setStatus(result.message || 'Pratinjau berhasil dimuat. Periksa jumlah rekaman sebelum melanjutkan.');
    updateExecuteState();
  }

  async function loadPreview() {
    if (isBusy) return;
    latestPreview = null;
    completed = false;
    resultBox.hidden = true;
    resultBox.replaceChildren();
    confirmWrap.hidden = true;
    confirmCheck.checked = false;
    confirmText.value = '';
    setStatus('');
    previewBox.textContent = 'Mengambil jumlah rekaman dari spreadsheet...';
    setBusy(true);

    try {
      const result = await window.api.pratinjauResetDataOperasional();
      if (!result || result.success !== true) {
        throw new Error(result && result.message ? result.message : 'Pratinjau reset gagal dimuat.');
      }
      renderPreview(result);
    } catch (error) {
      previewBox.textContent = 'Pratinjau gagal dimuat. Tidak ada data yang diubah.';
      const detail = error && error.message ? error.message : 'Terjadi kesalahan saat memuat pratinjau.';
      setStatus('PENYEBAB: ' + detail, true);
      console.error('[ADMIN RESET] Gagal memuat pratinjau:', error);
    } finally {
      setBusy(false);
      updateExecuteState();
    }
  }

  function showSuccess(result) {
    completed = true;
    confirmWrap.hidden = true;
    previewButton.disabled = true;
    executeButton.hidden = true;
    cancelButton.hidden = true;
    finishButton.hidden = false;
    resultBox.hidden = false;
    resultBox.replaceChildren();

    const title = document.createElement('strong');
    title.textContent = 'Reset data operasional berhasil.';
    resultBox.append(title);

    const summary = document.createElement('p');
    summary.style.margin = '8px 0';
    const counts = result.deletedCounts || {};
    summary.textContent = Object.entries(counts)
      .map(([name, count]) => name + ': ' + Number(count || 0).toLocaleString('id-ID') + ' rekaman')
      .join(' • ');
    resultBox.append(summary);

    const backup = document.createElement('p');
    backup.style.margin = '8px 0';
    backup.append(document.createTextNode('Backup spreadsheet: '));
    if (result.backupUrl) {
      const link = document.createElement('a');
      link.href = result.backupUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = result.backupName || 'Buka backup';
      backup.append(link);
    } else {
      backup.append(document.createTextNode(result.backupName || 'Backup dibuat.'));
    }
    resultBox.append(backup);

    const note = document.createElement('p');
    note.style.margin = '8px 0 0';
    note.textContent = 'Nomor register berikutnya kembali ke 1. Baseline penomoran resmi SK yang tersimpan dalam konfigurasi tidak diubah.';
    resultBox.append(note);
    setStatus(result.message || 'Backup berhasil dibuat dan data operasional telah dikosongkan.');
  }

  async function executeReset() {
    if (!canExecute() || isBusy) return;

    const ok = window.confirm(
      'Konfirmasi terakhir: seluruh rekaman pada PERMOHONAN KOREKSI, BOOKING TANGGAL, dan SK SELESAI akan dikosongkan. Backup dibuat terlebih dahulu. Lanjutkan?'
    );
    if (!ok) return;

    setBusy(true);
    setStatus('Membuat backup spreadsheet dan menyiapkan reset. Jangan tutup halaman...');
    executeButton.textContent = 'MEMPROSES...';

    try {
      const result = await window.api.resetDataOperasional({
        confirmationPhrase: confirmText.value.trim(),
        expectedCounts: latestPreview.counts,
        expectedFingerprints: latestPreview.fingerprints
      });
      if (!result || result.success !== true) {
        throw new Error(result && result.message ? result.message : 'Reset data gagal.');
      }
      showSuccess(result);
    } catch (error) {
      setStatus((error.message || 'Reset gagal.') + ' Tidak ada perubahan yang dilanjutkan apabila backup atau pemeriksaan gagal. Muat ulang pratinjau sebelum mencoba kembali.', true);
    } finally {
      setBusy(false);
      executeButton.textContent = 'BUAT BACKUP & RESET';
      updateExecuteState();
    }
  }

  openButton.addEventListener('click', () => {
    if (typeof dialog.showModal === 'function') dialog.showModal();
    loadPreview();
  });

  previewButton.addEventListener('click', loadPreview);
  cancelButton.addEventListener('click', () => dialog.close());
  executeButton.addEventListener('click', executeReset);
  confirmCheck.addEventListener('change', updateExecuteState);
  confirmText.addEventListener('input', updateExecuteState);

  finishButton.addEventListener('click', () => {
    dialog.close();
    window.location.replace('/admin/');
  });

  dialog.addEventListener('click', event => {
    if (event.target === dialog && !isBusy) dialog.close();
  });
})();
