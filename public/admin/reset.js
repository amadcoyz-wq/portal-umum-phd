/*
 * Reset Data & Tutup Buku 2026 — ADMIN WEB PHD
 * Mendukung 3 mode: desember, aktif, dan total.
 */
(() => {
  'use strict';

  const TAHUN_ARSIP = 2026;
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
  const phraseLabel = document.getElementById('frasaKonfirmasiResetLabel');
  const suffixWrap = document.getElementById('wrapAkhiranTahunReset');
  const suffixCheck = document.getElementById('chkAkhiranTahunReset');
  const extraWrap = document.getElementById('wrapTambahanRegReset');
  const extraInput = document.getElementById('inputTambahanRegReset');
  const extraBtn = document.getElementById('btnCekTambahanReg');
  const extraResult = document.getElementById('hasilCekTambahanReg');
  const status = document.getElementById('pesanResetDataOperasional');
  const resultBox = document.getElementById('hasilResetDataOperasional');

  if (!dialog || !openButton || !window.api) return;

  let latestPreview = null;
  let isBusy = false;
  let completed = false;

  function getSelectedMode() {
    const checked = dialog.querySelector('input[name="modeResetOperasional"]:checked');
    return checked ? checked.value : 'desember';
  }

  function getRequiredPhrase() {
    return getSelectedMode() === 'total' ? 'RESET DATA OPERASIONAL' : `TUTUP BUKU ${TAHUN_ARSIP}`;
  }

  function syncModeUI() {
    const mode = getSelectedMode();
    if (suffixWrap) suffixWrap.hidden = (mode === 'total');
    if (extraWrap) extraWrap.hidden = (mode === 'total');
    if (phraseLabel) phraseLabel.textContent = getRequiredPhrase();
    if (confirmText) confirmText.value = '';
    if (confirmCheck) confirmCheck.checked = false;
    updateExecuteState();
  }

  function setStatus(message, isError = false) {
    status.textContent = message || '';
    status.style.color = isError ? '#b91c1c' : '#52647c';
  }

  function setBusy(value) {
    isBusy = value;
    previewButton.disabled = value;
    executeButton.disabled = value || !canExecute();
    openButton.disabled = value;
    dialog.querySelectorAll('input[name="modeResetOperasional"]').forEach(el => {
      el.disabled = value;
    });
    if (suffixCheck) suffixCheck.disabled = value;
    if (extraInput) extraInput.disabled = value;
    if (extraBtn) extraBtn.disabled = value;
  }

  function canExecute() {
    return !!latestPreview &&
      Number(latestPreview.totalRecords || 0) > 0 &&
      confirmCheck.checked &&
      confirmText.value.trim() === getRequiredPhrase() &&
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
    const mode = result.mode || getSelectedMode();
    const items = Array.isArray(result.items) ? result.items : [];
    if (!items.length) {
      previewBox.textContent = 'Backend tidak mengembalikan rincian tab. Proses tidak dapat dilanjutkan.';
      latestPreview = null;
      confirmWrap.hidden = true;
      updateExecuteState();
      return;
    }

    const table = document.createElement('table');
    table.id = 'tabelPratinjauReset';
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    hr.append(
      makeCell('th', 'Tab spreadsheet', true),
      makeCell('th', 'Jumlah saat ini', true),
      makeCell('th', 'Keterangan', true)
    );
    thead.append(hr);
    table.append(thead);

    const tbody = document.createElement('tbody');
    items.forEach(item => {
      const tr = document.createElement('tr');
      let ket = 'Dikosongkan';
      if (item.name === 'PERMOHONAN KOREKSI' && mode !== 'total') {
        ket = `Simpan ${result.dipertahankan || 0} • Hapus ${result.dihapus || 0}`;
      } else if (item.name === 'SK SELESAI' || item.name === 'SK SEKRETARIS DAERAH') {
        ket = 'Dikosongkan (2027 mulai 1)';
      }
      tr.append(
        makeCell('td', item.name || '-'),
        makeCell('td', Number(item.count || 0)),
        makeCell('td', ket)
      );
      tbody.append(tr);
    });
    table.append(tbody);
    previewBox.append(table);

    if (extraResult) {
      extraResult.replaceChildren();
      const details = Array.isArray(result.tambahanDetail) ? result.tambahanDetail : [];
      details.forEach(d => {
        const line = document.createElement('div');
        line.style.padding = '5px 8px';
        line.style.borderRadius = '6px';
        if (!d.found) {
          line.style.background = '#fef2f2';
          line.style.color = '#b91c1c';
          line.textContent = `Reg ${d.register}: tidak ditemukan di PERMOHONAN KOREKSI`;
        } else if (d.selesaiAtauBatal) {
          line.style.background = '#f0fdf4';
          line.style.color = '#166534';
          line.textContent = `Reg ${d.register} — ${d.status} (sudah selesai/batal${d.asalDinas ? ' • ' + d.asalDinas : ''})`;
        } else {
          line.style.background = '#eff6ff';
          line.style.color = '#1e40af';
          line.textContent = `Reg ${d.register} — ${d.status} (masih proses${d.asalDinas ? ' • ' + d.asalDinas : ''})`;
        }
        extraResult.append(line);
      });
    }

    latestPreview = result;
    confirmWrap.hidden = Number(result.totalRecords || 0) < 1;
    updateExecuteState();
  }

  async function loadPreview() {
    if (isBusy) return;
    completed = false;
    resultBox.hidden = true;
    finishButton.hidden = true;
    executeButton.hidden = false;
    syncModeUI();
    previewBox.textContent = 'Memuat pratinjau...';
    setStatus('');
    setBusy(true);
    try {
      const tambahanRaw = extraInput ? extraInput.value.trim() : '';
      const res = await window.api('pratinjauResetDataOperasional', {
        mode: getSelectedMode(),
        tahunArsip: TAHUN_ARSIP,
        tambahanRegister: tambahanRaw
      });
      if (!res || res.success !== true) {
        throw new Error((res && res.message) || 'Gagal memuat pratinjau.');
      }
      renderPreview(res);
      setStatus(res.message || 'Pratinjau berhasil dimuat.');
    } catch (err) {
      latestPreview = null;
      confirmWrap.hidden = true;
      previewBox.textContent = 'Pratinjau gagal dimuat.';
      setStatus(err && err.message ? err.message : 'Gagal memuat pratinjau.', true);
    } finally {
      setBusy(false);
    }
  }

  async function executeReset() {
    if (isBusy || !canExecute()) return;
    setBusy(true);
    setStatus('Membuat backup penuh di Google Drive dan memproses data...');
    try {
      const res = await window.api('resetDataOperasional', {
        mode: getSelectedMode(),
        tahunArsip: TAHUN_ARSIP,
        tambahAkhiranTahun: suffixCheck ? suffixCheck.checked : true,
        tambahanRegister: extraInput ? extraInput.value.trim() : '',
        confirmationPhrase: confirmText.value.trim(),
        expectedCounts: latestPreview.counts,
        expectedFingerprints: latestPreview.fingerprints
      });
      if (!res || res.success !== true) {
        throw new Error((res && res.message) || 'Proses gagal.');
      }
      completed = true;
      confirmWrap.hidden = true;
      executeButton.hidden = true;
      finishButton.hidden = false;
      resultBox.replaceChildren();
      const p = document.createElement('p');
      p.style.margin = '0 0 8px';
      p.textContent = res.message || 'Proses selesai.';
      resultBox.append(p);
      if (res.backupUrl) {
        const a = document.createElement('a');
        a.href = res.backupUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = `Buka Backup: ${res.backupName || 'Google Drive'}`;
        resultBox.append(a);
      }
      resultBox.hidden = false;
      setStatus('Selesai.');
    } catch (err) {
      setStatus(err && err.message ? err.message : 'Proses gagal.', true);
    } finally {
      setBusy(false);
    }
  }

  openButton.addEventListener('click', () => {
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    loadPreview();
  });

  previewButton.addEventListener('click', loadPreview);
  if (extraBtn) extraBtn.addEventListener('click', loadPreview);
  if (extraInput) {
    extraInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        loadPreview();
      }
    });
  }
  cancelButton.addEventListener('click', () => dialog.close());
  finishButton.addEventListener('click', () => window.location.reload());
  executeButton.addEventListener('click', executeReset);
  confirmCheck.addEventListener('change', updateExecuteState);
  confirmText.addEventListener('input', updateExecuteState);
  dialog.querySelectorAll('input[name="modeResetOperasional"]').forEach(el => {
    el.addEventListener('change', loadPreview);
  });
})();/*
 * Reset Data & Tutup Buku 2026 — ADMIN WEB PHD
 * Mendukung 3 mode: desember, aktif, dan total.
 */
(() => {
  'use strict';

  const TAHUN_ARSIP = 2026;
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
  const phraseLabel = document.getElementById('frasaKonfirmasiResetLabel');
  const suffixWrap = document.getElementById('wrapAkhiranTahunReset');
  const suffixCheck = document.getElementById('chkAkhiranTahunReset');
  const extraWrap = document.getElementById('wrapTambahanRegReset');
  const extraInput = document.getElementById('inputTambahanRegReset');
  const extraBtn = document.getElementById('btnCekTambahanReg');
  const extraResult = document.getElementById('hasilCekTambahanReg');
  const status = document.getElementById('pesanResetDataOperasional');
  const resultBox = document.getElementById('hasilResetDataOperasional');

  if (!dialog || !openButton || !window.api) return;

  let latestPreview = null;
  let isBusy = false;
  let completed = false;

  function getSelectedMode() {
    const checked = dialog.querySelector('input[name="modeResetOperasional"]:checked');
    return checked ? checked.value : 'desember';
  }

  function getRequiredPhrase() {
    return getSelectedMode() === 'total' ? 'RESET DATA OPERASIONAL' : `TUTUP BUKU ${TAHUN_ARSIP}`;
  }

  function syncModeUI() {
    const mode = getSelectedMode();
    if (suffixWrap) suffixWrap.hidden = (mode === 'total');
    if (extraWrap) extraWrap.hidden = (mode === 'total');
    if (phraseLabel) phraseLabel.textContent = getRequiredPhrase();
    if (confirmText) confirmText.value = '';
    if (confirmCheck) confirmCheck.checked = false;
    updateExecuteState();
  }

  function setStatus(message, isError = false) {
    status.textContent = message || '';
    status.style.color = isError ? '#b91c1c' : '#52647c';
  }

  function setBusy(value) {
    isBusy = value;
    previewButton.disabled = value;
    executeButton.disabled = value || !canExecute();
    openButton.disabled = value;
    dialog.querySelectorAll('input[name="modeResetOperasional"]').forEach(el => {
      el.disabled = value;
    });
    if (suffixCheck) suffixCheck.disabled = value;
    if (extraInput) extraInput.disabled = value;
    if (extraBtn) extraBtn.disabled = value;
  }

  function canExecute() {
    return !!latestPreview &&
      Number(latestPreview.totalRecords || 0) > 0 &&
      confirmCheck.checked &&
      confirmText.value.trim() === getRequiredPhrase() &&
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
    const mode = result.mode || getSelectedMode();
    const items = Array.isArray(result.items) ? result.items : [];
    if (!items.length) {
      previewBox.textContent = 'Backend tidak mengembalikan rincian tab. Proses tidak dapat dilanjutkan.';
      latestPreview = null;
      confirmWrap.hidden = true;
      updateExecuteState();
      return;
    }

    const table = document.createElement('table');
    table.id = 'tabelPratinjauReset';
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    hr.append(
      makeCell('th', 'Tab spreadsheet', true),
      makeCell('th', 'Jumlah saat ini', true),
      makeCell('th', 'Keterangan', true)
    );
    thead.append(hr);
    table.append(thead);

    const tbody = document.createElement('tbody');
    items.forEach(item => {
      const tr = document.createElement('tr');
      let ket = 'Dikosongkan';
      if (item.name === 'PERMOHONAN KOREKSI' && mode !== 'total') {
        ket = `Simpan ${result.dipertahankan || 0} • Hapus ${result.dihapus || 0}`;
      } else if (item.name === 'SK SELESAI' || item.name === 'SK SEKRETARIS DAERAH') {
        ket = 'Dikosongkan (2027 mulai 1)';
      }
      tr.append(
        makeCell('td', item.name || '-'),
        makeCell('td', Number(item.count || 0)),
        makeCell('td', ket)
      );
      tbody.append(tr);
    });
    table.append(tbody);
    previewBox.append(table);

    if (extraResult) {
      extraResult.replaceChildren();
      const details = Array.isArray(result.tambahanDetail) ? result.tambahanDetail : [];
      details.forEach(d => {
        const line = document.createElement('div');
        line.style.padding = '5px 8px';
        line.style.borderRadius = '6px';
        if (!d.found) {
          line.style.background = '#fef2f2';
          line.style.color = '#b91c1c';
          line.textContent = `Reg ${d.register}: tidak ditemukan di PERMOHONAN KOREKSI`;
        } else if (d.selesaiAtauBatal) {
          line.style.background = '#f0fdf4';
          line.style.color = '#166534';
          line.textContent = `Reg ${d.register} — ${d.status} (sudah selesai/batal${d.asalDinas ? ' • ' + d.asalDinas : ''})`;
        } else {
          line.style.background = '#eff6ff';
          line.style.color = '#1e40af';
          line.textContent = `Reg ${d.register} — ${d.status} (masih proses${d.asalDinas ? ' • ' + d.asalDinas : ''})`;
        }
        extraResult.append(line);
      });
    }

    latestPreview = result;
    confirmWrap.hidden = Number(result.totalRecords || 0) < 1;
    updateExecuteState();
  }

  async function loadPreview() {
    if (isBusy) return;
    completed = false;
    resultBox.hidden = true;
    finishButton.hidden = true;
    executeButton.hidden = false;
    syncModeUI();
    previewBox.textContent = 'Memuat pratinjau...';
    setStatus('');
    setBusy(true);
    try {
      const tambahanRaw = extraInput ? extraInput.value.trim() : '';
      const res = await window.api.pratinjauResetDataOperasional({
        mode: getSelectedMode(),
        tahunArsip: TAHUN_ARSIP,
        tambahanRegister: tambahanRaw
      });
      if (!res || res.success !== true) {
        throw new Error((res && res.message) || 'Gagal memuat pratinjau.');
      }
      renderPreview(res);
      setStatus(res.message || 'Pratinjau berhasil dimuat.');
    } catch (err) {
      latestPreview = null;
      confirmWrap.hidden = true;
      previewBox.textContent = 'Pratinjau gagal dimuat.';
      setStatus(err && err.message ? err.message : 'Gagal memuat pratinjau.', true);
    } finally {
      setBusy(false);
    }
  }

  async function executeReset() {
    if (isBusy || !canExecute()) return;
    setBusy(true);
    setStatus('Membuat backup penuh di Google Drive dan memproses data...');
    try {
      const res = await window.api.resetDataOperasional({
        mode: getSelectedMode(),
        tahunArsip: TAHUN_ARSIP,
        tambahAkhiranTahun: suffixCheck ? suffixCheck.checked : true,
        tambahanRegister: extraInput ? extraInput.value.trim() : '',
        confirmationPhrase: confirmText.value.trim(),
        expectedCounts: latestPreview.counts,
        expectedFingerprints: latestPreview.fingerprints
      });
      if (!res || res.success !== true) {
        throw new Error((res && res.message) || 'Proses gagal.');
      }
      completed = true;
      confirmWrap.hidden = true;
      executeButton.hidden = true;
      finishButton.hidden = false;
      resultBox.replaceChildren();
      const p = document.createElement('p');
      p.style.margin = '0 0 8px';
      p.textContent = res.message || 'Proses selesai.';
      resultBox.append(p);
      if (res.backupUrl) {
        const a = document.createElement('a');
        a.href = res.backupUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = `Buka Backup: ${res.backupName || 'Google Drive'}`;
        resultBox.append(a);
      }
      resultBox.hidden = false;
      setStatus('Selesai.');
    } catch (err) {
      setStatus(err && err.message ? err.message : 'Proses gagal.', true);
    } finally {
      setBusy(false);
    }
  }

  openButton.addEventListener('click', () => {
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    loadPreview();
  });

  previewButton.addEventListener('click', loadPreview);
  if (extraBtn) extraBtn.addEventListener('click', loadPreview);
  if (extraInput) {
    extraInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        loadPreview();
      }
    });
  }
  cancelButton.addEventListener('click', () => dialog.close());
  finishButton.addEventListener('click', () => window.location.reload());
  executeButton.addEventListener('click', executeReset);
  confirmCheck.addEventListener('change', updateExecuteState);
  confirmText.addEventListener('input', updateExecuteState);
  dialog.querySelectorAll('input[name="modeResetOperasional"]').forEach(el => {
    el.addEventListener('change', loadPreview);
  });
})();