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

test('Worker print endpoint requires same-origin POST and no-store response', () => {
  assert.match(worker, /request\.method === "POST" && url\.pathname === "\/api\/public\/print-map"/);
  assert.match(worker, /sameOriginPost\(request\)/);
  assert.match(worker, /Cache-Control": "no-store, private"/);
  assert.match(worker, /callAdminBackend\(env, "publicAmbilDataCetakMap", \{ token \}\)/);
});

test('Portal UMUM sends the token in POST body and uses shared print renderer', () => {
  assert.match(publicHtml, /fetch\('\/api\/public\/print-map'/);
  assert.match(publicHtml, /JSON\.stringify\(\{ token: tokenCetak \}\)/);
  assert.match(publicHtml, /window\.adminPrint\.preview\(result\.data, jendelaCetak\)/);
  assert.match(publicHtml, /src="\/admin\/admin-print\.js"/);
});

test('shared renderer supports an already-open preview window and F4 paper', () => {
  assert.match(printJs, /preview\(data, targetWindow\)/);
  assert.match(printJs, /targetWindow && !targetWindow\.closed/);
  assert.match(printJs, /size: 210mm 330mm/);
  assert.match(printJs, /data\.nomorRegister/);
});

function makeGasContext(tokenValues, row) {
  const sheet = {
    getLastRow: () => tokenValues.length + 1,
    getRange: (startRow, startColumn) => ({
      getDisplayValues: () => startColumn === 14
        ? tokenValues.map(value => [value])
        : [row]
    })
  };
  const context = { URL, NAMA_TAB_PERMOHONAN: 'PERMOHONAN KOREKSI' };
  vm.createContext(context);
  vm.runInContext(gasPatch, context);
  context.bukaDatabasePHD_ = () => ({
    getSheetByName: name => name === 'PERMOHONAN KOREKSI' ? sheet : null
  });
  return context;
}

test('Apps Script accepts a matching token and matching QR link', () => {
  const token = '0123456789abcdef0123456789abcdef';
  const row = ['17','15/12/2026 09:30','DINAS UJI','15/12/2026','001/ND/TEST/2026',
    'SURAT KEPUTUSAN BUPATI','JUDUL UJI','PEMOHON UJI','081234567890',
    'https://script.google.com/macros/s/DEPLOYMENT/exec?token=' + token,
    'DALAM PROSES KOREKSI','PENELITI UJI','',token,''];
  const context = makeGasContext([token], row);
  const result = context.publicAmbilDataCetakMap_({ token });
  assert.equal(result.success, true);
  assert.equal(result.data.nomorRegister, '17');
  assert.equal(result.data.linkQR, row[9]);
});

test('Apps Script rejects malformed, unknown, duplicate, and QR-mismatched tokens', () => {
  const token = '0123456789abcdef0123456789abcdef';
  const row = ['17','15/12/2026','DINAS UJI','15/12/2026','001/ND/TEST/2026',
    'SURAT KEPUTUSAN BUPATI','JUDUL UJI','PEMOHON UJI','081234567890',
    'https://script.google.com/macros/s/DEPLOYMENT/exec?token=' + token,
    'DALAM PROSES KOREKSI','PENELITI UJI','',token,''];
  const context = makeGasContext([token], row);
  for (const bad of ['', 'bad-token', '0'.repeat(31), 'g'.repeat(32)]) {
    assert.throws(() => context.publicAmbilDataCetakMap_({ token: bad }));
  }
  assert.throws(() => makeGasContext(['a'.repeat(32)], row).publicAmbilDataCetakMap_({ token }));
  assert.throws(() => makeGasContext([token, token], row).publicAmbilDataCetakMap_({ token }));
  const badQr = row.slice();
  badQr[9] = 'https://script.google.com/macros/s/DEPLOYMENT/exec?token=' + 'a'.repeat(32);
  assert.throws(() => makeGasContext([token], badQr).publicAmbilDataCetakMap_({ token }));
});
