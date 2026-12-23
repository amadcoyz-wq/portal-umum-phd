const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const worker = fs.readFileSync(path.join(root, 'src/index.js'), 'utf8');
const publicHtml = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const adminHtml = fs.readFileSync(path.join(root, 'public/admin/index.html'), 'utf8');
const adminRenderer = fs.readFileSync(path.join(root, 'public/admin/renderer.js'), 'utf8');
const printJs = fs.readFileSync(path.join(root, 'public/admin/admin-print.js'), 'utf8');
const gasPatch = fs.readFileSync(path.join(root, 'apps-script/PUBLIC_PRINT_MAP_PATCH.gs'), 'utf8');
const { SKPD_REFERENCES, filterSkpdReferences } = require('../public/skpd-autocomplete.js');

test('Public new-request form uses the single-column 45-SKPD autocomplete without changing submission flow', () => {
  assert.match(publicHtml, /<label for="asalDinas">Asal Dinas \/ SKPD/);
  assert.match(publicHtml, /class="skpd-autocomplete-wrap"[\s\S]*?id="asalDinas"/);
  assert.match(publicHtml, /id="asalDinasOptions" class="skpd-autocomplete-menu" role="listbox"/);
  assert.ok(publicHtml.includes('<script src="/skpd-autocomplete.js"></script>'));
  assert.ok(publicHtml.includes("callPublicApi('/api/submit'"));
  assert.ok(publicHtml.includes('asalDinas:document.getElementById(\'asalDinas\').value'));
});


test('ADMIN new-request form uses the same single-column 45-SKPD autocomplete', () => {
  assert.ok(adminHtml.includes('<div class="form-group full">'));
  assert.ok(adminHtml.includes('<label for="asalDinas">Asal Dinas / SKPD</label>'));
  assert.ok(adminHtml.includes('<div class="skpd-autocomplete-wrap">'));
  assert.ok(adminHtml.includes('id="asalDinasOptions" class="skpd-autocomplete-menu" role="listbox"'));
  assert.ok(adminHtml.includes('<script src="/skpd-autocomplete.js"></script>'));
  assert.ok(adminHtml.indexOf('<script src="/skpd-autocomplete.js"></script>') < adminHtml.indexOf('<script src="/admin/admin-api.js"></script>'));
  assert.ok(adminHtml.includes('id="asalDinas"'));
  assert.ok(adminHtml.includes('maxlength="180"'));
});

test('ADMIN uses a compact classic Windows two-column workspace', () => {
  assert.ok(adminHtml.includes('<div class="container app-shell">'));
  assert.ok(adminHtml.includes('<main class="workspace">'));
  assert.ok(adminHtml.includes('<section class="form-pane">'));
  assert.ok(adminHtml.includes('<section class="admin-pane">'));
  assert.ok(adminHtml.includes('<div class="card form-card">'));
  assert.ok(adminHtml.includes('<div class="card admin-card">'));
  assert.ok(adminHtml.includes('class="admin-menu"'));
  assert.ok(adminHtml.includes('ADMIN PHD — CLASSIC WINDOWS DESKTOP UI'));
  assert.ok(adminHtml.includes('#D4D0C8'));
  assert.ok(adminHtml.includes('Tahoma'));
  assert.ok(adminHtml.includes('grid-template-columns: minmax(300px, 340px) minmax(0, 1fr)'));
  assert.ok(adminHtml.includes('id="permohonanForm"'));
  assert.ok(adminHtml.includes('id="btnPermohonan" aria-pressed="false"'));
  assert.ok(adminHtml.includes('id="btnSKSelesai" aria-pressed="false"'));
  assert.ok(adminHtml.includes('id="btnBookingTanggal" aria-pressed="false"'));
  assert.ok(adminHtml.indexOf('class="admin-card"') < adminHtml.indexOf('id="panelPermohonanBelumPeneliti"'));
  assert.ok(!adminHtml.includes('<div class="container" style="margin-top:25px">'));
});

test('ADMIN opens Permohonan Koreksi by default and highlights the active tab', () => {
  assert.ok(adminRenderer.includes("tampilkanRegister('permohonan');"));
  const start = adminRenderer.indexOf('async function tampilkanRegister(jenis)');
  const end = adminRenderer.indexOf("document.getElementById('btnPermohonan')\\n  .addEventListener", start);
  const body = adminRenderer.slice(start, end);
  assert.ok(body.includes("tombol.classList.toggle('active', aktif);"));
  assert.ok(body.includes("tombol.setAttribute('aria-pressed', String(aktif));"));
  assert.ok(body.includes("renderPermohonanBelumAdaPeneliti(cachePermohonan);"));
});

test('ADMIN shows the compact pending-researcher dropdown on the same page', () => {
  assert.ok(adminHtml.includes('id="panelPermohonanBelumPeneliti"'));
  assert.ok(adminHtml.includes('Permohonan Belum Memiliki Peneliti'));
  assert.ok(adminHtml.includes('id="btnTogglePermohonanBelumPeneliti"'));
  assert.ok(adminHtml.includes('id="jumlahPermohonanBelumPeneliti"'));
  assert.ok(adminHtml.includes('id="daftarPermohonanBelumPeneliti"'));
  assert.ok(adminHtml.includes('aria-controls="daftarPermohonanBelumPeneliti"'));
  assert.ok(adminHtml.includes('id="jumlahPermohonanBelumPeneliti" class="unassigned-researcher-count"'));
  assert.ok(adminHtml.includes('<span class="unassigned-researcher-alert" aria-hidden="true">⚠</span>'));
  assert.ok(adminHtml.includes('<span class="unassigned-researcher-action-label">PERLU TINDAKAN</span>'));
  assert.ok(adminHtml.includes('.unassigned-researcher-alert {'));
  assert.ok(adminHtml.includes('color: #C00000 !important;'));
  assert.ok(adminHtml.includes('.unassigned-researcher-count { color: #C00000 !important; font-weight: 700 !important; }'));
  assert.ok(adminHtml.includes('.unassigned-researcher.has-pending-alert'));
  assert.ok(adminHtml.includes('background: #FFF2CC !important;'));
  assert.ok(adminHtml.includes('border-left: 5px solid #C00000 !important;'));
  assert.ok(adminHtml.includes('animation: priorityAlertPulse 700ms ease-in-out 3;'));
  assert.ok(adminHtml.includes('animation: priorityBadgePulse 700ms ease-in-out 3;'));
  assert.ok(adminHtml.includes('@media (prefers-reduced-motion: reduce)'));
  assert.match(adminHtml, /\.unassigned-researcher-title-text\s*\{[^}]*flex:\s*1 1 auto;[^}]*white-space:\s*nowrap;[^}]*overflow:\s*hidden;/s);
  assert.ok(!adminHtml.includes('.unassigned-researcher-number { color: #C00000 !important;'), 'dropdown register numbers retain their normal color');
  assert.ok(adminRenderer.includes('window.api.ambilDataRegister()'));
  assert.ok(adminRenderer.includes("!String(baris[11] ?? '').trim()"));
  const renderStart = adminRenderer.indexOf('function renderPermohonanBelumAdaPeneliti');
  const renderEnd = adminRenderer.indexOf('async function muatPermohonanBelumAdaPeneliti', renderStart);
  const renderBody = adminRenderer.slice(renderStart, renderEnd);
  assert.ok(renderBody.includes("nomor.textContent = String(baris[0] ?? '').trim();"));
  assert.ok(renderBody.includes("teksJudul.dataset.fullTitle = '— ' + judul;"));
  assert.ok(renderBody.includes("panel.classList.add('has-pending-alert')"));
  assert.ok(renderBody.includes("const tampilkanAlertAwal = !alertIntroPlayed;"));
  assert.ok(renderBody.includes("tombol.setAttribute('aria-expanded', 'true')"));
  assert.ok(renderBody.includes("daftar.hidden = false;"));
  assert.ok(renderBody.includes("panel.classList.add('priority-alert-intro')"));
  assert.ok(renderBody.includes("}, 2200);"));
  assert.ok(renderBody.includes("alertIntroPlayed = false;"));
  assert.ok(adminRenderer.includes('let alertIntroPlayed = false;'));
  assert.ok(adminRenderer.includes("window.addEventListener('resize', sesuaikanJudulPermohonanBelumPeneliti);"));
  assert.ok(renderBody.includes("requestAnimationFrame(sesuaikanJudulPermohonanBelumPeneliti)"));
  assert.ok(!renderBody.includes('Register '), 'dropdown must show the number only, without the word Register');
});

test('ADMIN pending-researcher titles fit the available table width and retain ***', () => {
  const helperStart = adminRenderer.indexOf('function judulRingkasBelumAdaPeneliti');
  const helperEnd = adminRenderer.indexOf('\n}', helperStart) + 2;
  assert.ok(helperStart >= 0 && helperEnd > helperStart, 'responsive title helper exists');
  const helper = adminRenderer.slice(helperStart, helperEnd);
  const truncate = vm.runInNewContext(helper + '; judulRingkasBelumAdaPeneliti;');
  const measureByCharacter = value => value.length;

  assert.equal(truncate('1234567890123456789012345', 10, measureByCharacter), '1234567***');
  assert.equal(truncate('1234567890123456789012345', 18, measureByCharacter), '123456789012345***');
  assert.equal(truncate('Judul singkat', 40, measureByCharacter), 'Judul singkat');
  assert.equal(truncate('  Judul   singkat  ', 40, measureByCharacter), 'Judul singkat');
  assert.equal(truncate('1234567890123456789012345'), '1234567890123456789012345');
  assert.ok(!helper.includes('slice(0, 20)'), 'title length is no longer fixed at 20 characters');
});

test('SKPD autocomplete contains exactly 51 unique locked references', () => {
  assert.equal(SKPD_REFERENCES.length, 51);
  assert.equal(new Set(SKPD_REFERENCES).size, 51);
  assert.equal(filterSkpdReferences('').length, 51);
});

test('SKPD autocomplete filters the locked list case-insensitively', () => {
  assert.equal(filterSkpdReferences('Dinas').length, 18);
  assert.equal(filterSkpdReferences('Satuan Polisi').length, 1);
  assert.equal(filterSkpdReferences('kecamatan').length, 11);
  assert.equal(filterSkpdReferences('BAGIAN').length, 11);
  assert.deepEqual(filterSkpdReferences('inspektorat'), ['Inspektorat Daerah Kab HST']);
  assert.deepEqual(filterSkpdReferences('tidak ada referensi'), []);
});

test('SKPD autocomplete keeps manual typing available', () => {
  const autocompleteJs = fs.readFileSync(path.join(root, 'public/skpd-autocomplete.js'), 'utf8');
  assert.ok(autocompleteJs.includes('input.addEventListener("input"'));
  assert.doesNotMatch(autocompleteJs, /setCustomValidity|reportValidity/);
  assert.match(publicHtml, /id="asalDinas"[^>]*required/);
});

test('Worker print endpoint accepts a public register lookup via same-origin POST', () => {
  assert.ok(worker.includes('request.method === "POST" && url.pathname === "/api/public/print-map"'));
  assert.ok(worker.includes('sameOriginPost(request)'));
  assert.ok(worker.includes('"Cache-Control": "no-store, private"'));
  assert.ok(worker.includes('callAdminBackend(env, "publicAmbilDataCetakMap", { nomorRegister })'));
  assert.ok(worker.includes('nomorRegister.length > 40'));
});

test('Portal UMUM exposes print for a selected monitoring record without QR ownership', () => {
  assert.ok(publicHtml.includes("const nomorRegisterCetak = String(item.nomorRegister || '').trim()"));
  assert.ok(publicHtml.includes('cetakLembarDepanMapPublik(nomorRegisterCetak)'));
  assert.ok(publicHtml.includes('JSON.stringify({ nomorRegister: reg })'));
  assert.doesNotMatch(publicHtml, /tokenCetak|tokenValid/);
  assert.ok(publicHtml.includes('window.adminPrint.preview(result.data, jendelaCetak)'));
  assert.ok(publicHtml.includes('src="/admin/admin-print.js"'));
});

test('shared renderer is publicly served for Monitoring but other admin assets remain protected', () => {
  const publicRenderer = worker.indexOf('if (url.pathname === "/admin/admin-print.js")');
  const adminSessionGate = worker.indexOf('if (!(await verifyAdminSession(request, env)))', publicRenderer);
  assert.ok(publicRenderer >= 0, 'shared print renderer has an explicit public asset route');
  assert.ok(adminSessionGate > publicRenderer, 'all other admin assets remain behind the session check');
  assert.ok(worker.includes('return noStoreAsset(await env.ASSETS.fetch(request));'));
  assert.ok(worker.includes('request.method !== "GET" && request.method !== "HEAD"'));
});

test('shared renderer supports an already-open preview window and F4 paper', () => {
  assert.ok(printJs.includes('preview(data, targetWindow)'));
  assert.ok(printJs.includes('targetWindow && !targetWindow.closed'));
  assert.ok(printJs.includes('size: 210mm 330mm'));
  assert.ok(printJs.includes('data.nomorRegister'));
});

function makeGasContext(rows) {
  const sheet = {
    getLastRow: () => rows.length + 1,
    getRange: (_startRow, _startColumn, _rowCount, columnCount) => ({
      getDisplayValues: () => rows.map(row => row.slice(0, columnCount))
    })
  };
  const ss = { getSheetByName: name => name === 'PERMOHONAN KOREKSI' ? sheet : null };
  const context = {
    NAMA_TAB_PERMOHONAN: 'PERMOHONAN KOREKSI',
    bukaDatabasePHD_: () => ss,
    statusPublikRegister_: (_ss, _register, status) => String(status || 'DALAM PROSES KOREKSI')
  };
  vm.createContext(context);
  vm.runInContext(gasPatch, context);
  return context;
}

test('Apps Script returns the selected record without requiring a token or QR', () => {
  const row = ['17','15/12/2026 09:30','DINAS UJI','15/12/2026','001/ND/TEST/2026',
    'SURAT KEPUTUSAN BUPATI','JUDUL UJI','PEMOHON UJI','081234567890',
    'https://script.google.com/macros/s/DEPLOYMENT/exec?token=0123456789abcdef0123456789abcdef',
    'DALAM PROSES KOREKSI','PENELITI UJI','', '', ''];
  const result = makeGasContext([row]).publicAmbilDataCetakMap_({ nomorRegister: '17' });
  assert.equal(result.success, true);
  assert.equal(result.data.nomorRegister, '17');
  assert.equal(result.data.linkQR, row[9]);
});

test('Apps Script rejects unknown, ambiguous, and malformed register selectors', () => {
  const row = ['17','15/12/2026','DINAS UJI','15/12/2026','001/ND/TEST/2026',
    'SURAT KEPUTUSAN BUPATI','JUDUL UJI','PEMOHON UJI','081234567890',
    '','DALAM PROSES KOREKSI','PENELITI UJI','','',''];
  const context = makeGasContext([row]);
  assert.throws(() => context.publicAmbilDataCetakMap_({ nomorRegister: '99' }));
  assert.throws(() => context.publicAmbilDataCetakMap_({ nomorRegister: '' }));
  assert.throws(() => context.publicAmbilDataCetakMap_({ nomorRegister: 'abc' }));
  assert.throws(() => context.publicAmbilDataCetakMap_({ nomorRegister: '0' }));
  assert.throws(() => context.publicAmbilDataCetakMap_({ nomorRegister: 'x'.repeat(41) }));
  assert.throws(() => makeGasContext([row, row]).publicAmbilDataCetakMap_({ nomorRegister: '17' }));
});

test('Tautan Nota Dinas sejajar dengan header detail, membuka tab baru, tanpa token', () => {
  assert.match(publicHtml, /class="detail-topbar"[^>]*>[\s\S]*?id="backToSearchBtn"[\s\S]*?id="printNotaDinasBtn"[^>]*target="_blank"[^>]*rel="noopener noreferrer"[^>]*hidden[\s\S]*?id="printMapBtn"[\s\S]*?class="detail-hero"[\s\S]*?id="detailRegisterChip"/);
  assert.ok(publicHtml.includes('notaLink.hidden = !notaUrl'));
  assert.ok(publicHtml.includes("else notaLink.removeAttribute('href')"));
  const start = publicHtml.indexOf('function getNotaDinasUrl(item)');
  const end = publicHtml.indexOf('function openRequestDetail(item)', start);
  assert.ok(start >= 0 && end > start);
  const ctx = vm.createContext({URL});
  vm.runInContext(publicHtml.slice(start, end), ctx);
  const result = ctx.getNotaDinasUrl({nomorRegister:442, jenisPHD:'SURAT KEPUTUSAN SEKRETARIS DAERAH', tokenQR:'secret-not-forwarded'});
  assert.equal(result, 'https://public-html-phd.amadcoyz.workers.dev/?register=442');
  assert.equal(ctx.getNotaDinasUrl({nomorRegister:'3',jenisPHD:'SURAT KEPUTUSAN BUPATI'}), 'https://public-html-phd.amadcoyz.workers.dev/?register=3');
  for (const nomorRegister of ['0','442&x=y','abc','1'.repeat(41),'']) assert.equal(ctx.getNotaDinasUrl({nomorRegister,jenisPHD:'SK Bupati'}), '');
  assert.equal(ctx.getNotaDinasUrl({nomorRegister:'442',jenisPHD:'SURAT LAINNYA'}),'');
});

test('Portal UMUM displays registration success as a closable pop-up dialog with print and send-again actions', () => {
  assert.ok(publicHtml.includes('<dialog id="successDialog"'));
  assert.ok(publicHtml.includes('id="successCloseBtn"'));
  assert.ok(publicHtml.includes('id="successPrintMapBtn"'));
  assert.ok(publicHtml.includes('id="successSendAgainBtn"'));
  assert.ok(publicHtml.includes('id="successGoMonitor"'));
  assert.ok(publicHtml.includes('id="successGoHome"'));
  assert.ok(publicHtml.includes('successDialog.showModal()'));
});

test('Peneliti page separates SK Selesai filter and Worker checks SUDAH DITANDATANGANI', () => {
  const penelitiPath = path.join(root, 'public/peneliti/index.html');
  if (fs.existsSync(penelitiPath)) {
    const penelitiHtml = fs.readFileSync(penelitiPath, 'utf8');
    assert.ok(penelitiHtml.includes('data-filter="SELESAI"'));
    assert.ok(penelitiHtml.includes('data-kpi-filter="SELESAI"'));
    assert.ok(penelitiHtml.includes('id="dialogRincianPeneliti"'));
  }
  assert.ok(worker.includes('const selesaiRows = Array.isArray(hasil && hasil.skSelesai) ? hasil.skSelesai : [];'));
  assert.ok(worker.includes('registerSelesai.has(nomorRegister)'));
});

test('ADMIN SK table visually separates NOMOR SK and NOMOR REGISTER and includes centered scroll shortcuts', () => {
  assert.ok(adminRenderer.includes('badge-nomor-sk'));
  assert.ok(adminRenderer.includes('badge-nomor-reg'));
  assert.ok(adminRenderer.includes("'SK ' + textVal"));
  assert.ok(adminRenderer.includes("'REG ' + textVal"));
  assert.ok(adminHtml.includes('.badge-nomor-sk'));
  assert.ok(adminHtml.includes('.badge-nomor-reg'));
  assert.ok(adminHtml.includes('id="btnPintasanAtas"'));
  assert.ok(adminHtml.includes('id="btnPintasanBawah"'));
});