const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const worker = fs.readFileSync(path.join(root, 'src/index.js'), 'utf8');
const publicHtml = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const printJs = fs.readFileSync(path.join(root, 'public/admin/admin-print.js'), 'utf8');
const gasPatch = fs.readFileSync(path.join(root, 'apps-script/PUBLIC_PRINT_MAP_PATCH.gs'), 'utf8');

test('Worker print endpoint accepts a public register lookup via same-origin POST', () => {
  assert.match(worker, /request\\.method === "POST" && url\\.pathname === "\\/api\\/public\\/print-map"/);
  assert.match(worker, /sameOriginPost\\(request\\)/);
  assert.match(worker, /Cache-Control": "no-store, private"/);
  assert.match(worker, /callAdminBackend\\(env, "publicAmbilDataCetakMap", \\{ nomorRegister \\}\\)/);
  assert.match(worker, /nomorRegister\\.length > 40/);
});

test('Portal UMUM exposes print for a selected monitoring record without QR ownership', () => {
  assert.match(publicHtml, /const nomorRegisterCetak = String\\(item\\.nomorRegister \\|\\| ''\\)\\.trim\\(\\)/);
  assert.match(publicHtml, /JSON\\.stringify\\(\\{ nomorRegister: nomorRegisterCetak \\}\\)/);
  assert.doesNotMatch(publicHtml, /tokenCetak|tokenValid/);
  assert.match(publicHtml, /window\\.adminPrint\\.preview\\(result\\.data, jendelaCetak\\)/);
  assert.match(publicHtml, /src="\\/admin\\/admin-print\\.js"/);
});

test('shared renderer supports an already-open preview window and F4 paper', () => {
  assert.match(printJs, /preview\\(data, targetWindow\\)/);
  assert.match(printJs, /targetWindow && !targetWindow\\.closed/);
  assert.match(printJs, /size: 210mm 330mm/);
  assert.match(printJs, /data\\.nomorRegister/);
});

function makeGasContext(rows) {
  const sheet = {
    getLastRow: () => rows.length + 1,
    getRange: (startRow, startColumn, rowCount, columnCount) => ({
      getDisplayValues: () => rows.map(row => row.slice(0, columnCount))
    })
  };
  const ss = { getSheetByName: name => name === 'PERMOHONAN KOREKSI' ? sheet : null };
  const context = {
    NAMA_TAB_PERMOHONAN: 'PERMOHONAN KOREKSI',
    bukaDatabasePHD_: () => ss,
    statusPublikRegister_: (_ss, register, status) => String(status || 'DALAM PROSES KOREKSI')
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
  assert.throws(() => context.publicAmbilDataCetakMap_({ nomorRegister: 'x'.repeat(41) }));
  assert.throws(() => makeGasContext([row, row]).publicAmbilDataCetakMap_({ nomorRegister: '17' }));
});
