/****************************************
 * KONSTANTA GLOBAL - HARUS DIINISIALISASI SEBELUM FUNGSI DIPANGGIL
 * Mencegah error temporal dead zone pada DAFTAR_PENELITI_RESMI.
 ****************************************/
// Daftar 8 peneliti dan nomor WhatsApp resmi.
// Nomor disimpan sebagai teks agar angka 0 di depan tetap terjaga.
const KONTAK_WA_PENELITI = Object.freeze({
  'HJ. WARNIDAH, SH': '081351092469',
  'SAHRUJI, SH': '085248536616',
  'TAHMIDILLAH, SHI': '085248225455',
  'MUHAMMAD SAUKANI FAHMA, SH': '082148266996',
  'GUSTI DHITA OKTAVINA SARI, SH': '085252780738',
  'AYU RAMADHANI, SH': '089644136911',
  'REZKI EKHWAN, SH': '085391289296',
  'DEVI SRI DAYANTI, SH': '085650858336'
});

const DAFTAR_PENELITI_RESMI = Object.keys(KONTAK_WA_PENELITI);
const STATUS_EDIT = [
  'DALAM PROSES KOREKSI',
  'SELESAI DITELITI',
  'NAIK KE',
  'BATAL'
];


/****************************************
 * FORMULIR PERMOHONAN KOREKSI
 ****************************************/

const form = document.getElementById('permohonanForm');

const hasil = document.getElementById('hasil');

const tombolSimpan = form.querySelector(
  'button[type="submit"]'
);


/****************************************
 * MENAMPILKAN PESAN
 ****************************************/

function tampilkanPesan(pesan, berhasil) {

  hasil.style.display = 'block';

  hasil.textContent = pesan;

  hasil.style.background = berhasil
    ? '#e8f7ed'
    : '#fdecec';

  hasil.style.color = berhasil
    ? '#176b35'
    : '#a12626';

}


/****************************************
 * PROSES PENYIMPANAN
 ****************************************/

form.addEventListener('submit', async function(event) {

  event.preventDefault();

  const data = {

    asalDinas: document.getElementById('asalDinas').value.trim(),

    tanggalSurat: document.getElementById('tanggalSurat').value,

    nomorSurat: document.getElementById('nomorSurat').value.trim(),

    jenisPHD: document.getElementById('jenisPHD').value.trim(),

    judulProdukHukum: document.getElementById('judulProdukHukum').value.trim(),

    pemohon: document.getElementById('pemohon').value.trim(),

    nomorHP: document.getElementById('nomorHP').value.trim()

  };


  // Pemeriksaan kelengkapan.
  // Nama pengantar dan nomor HP opsional; keduanya boleh kosong.
  if (
    !data.asalDinas ||
    !data.tanggalSurat ||
    !data.nomorSurat ||
    !data.jenisPHD ||
    !data.judulProdukHukum
  ) {

    tampilkanPesan(
      'Mohon lengkapi seluruh formulir.',
      false
    );

    return;

  }


  // Memeriksa jembatan Electron
  if (!window.api || !window.api.simpanPermohonan) {

    tampilkanPesan(
      'Koneksi aplikasi Electron belum tersedia.',
      false
    );

    return;

  }


  // Mengunci tombol selama penyimpanan
  tombolSimpan.disabled = true;

  tombolSimpan.textContent = 'MENYIMPAN...';


  try {

    // Mengirim data ke Google Apps Script
    const response = await window.api.simpanPermohonan(data);


    if (!response.success) {

      throw new Error(
        response.message || 'Penyimpanan gagal.'
      );

    }


    // Menampilkan hasil
    tampilkanPesan(

      'PERMOHONAN BERHASIL DISIMPAN!\n\n' +

      'Nomor Register: ' + response.nomorRegister + '\n' +

      'Status: ' + response.info + '\n\n' +

      'Data sudah masuk ke Google Spreadsheet.',

      true

    );


    // Mengosongkan formulir setelah berhasil
    form.reset();
    await tampilkanRegister(tabMenuAktif || 'permohonan', { forceRefresh: true });


  } catch (error) {

    tampilkanPesan(

      'GAGAL MENYIMPAN PERMOHONAN\n\n' +

      error.message,

      false

    );

  } finally {

    tombolSimpan.disabled = false;

    tombolSimpan.textContent = 'SIMPAN PERMOHONAN';

  }

});


/****************************************
 * TAHAP 8 - CETAK LEMBAR DEPAN MAP
 ****************************************/

function checkboxSKDicentang(nilai) {
  return nilai === true ||
    /^(true|ya|sudah|1|✓|✔|ditandatangani)$/i.test(String(nilai || '').trim());
}

function statusUntukCetak(baris, dataSKSelesai) {
  const register = String(baris[0] ?? '').trim();
  const barisSK = (dataSKSelesai || []).find(item =>
    String(item[0] ?? '').trim() === register
  );
  if (barisSK && checkboxSKDicentang(barisSK[4])) {
    return 'SK SUDAH SELESAI';
  }
  return String(baris[10] ?? '').trim();
}

async function bukaPratinjauLembarMap(baris, dataSKSelesai) {
  const dataCetak = {
    nomorRegister: baris[0] ?? '',
    tanggalInput: baris[1] ?? '',
    asalDinas: baris[2] ?? '',
    tanggalSurat: baris[3] ?? '',
    nomorSurat: baris[4] ?? '',
    jenisPHD: baris[5] ?? '',
    judulProdukHukum: baris[6] ?? '',
    pemohon: baris[7] ?? '',
    nomorHP: baris[8] ?? '',
    linkQR: baris[9] ?? '',
    status: statusUntukCetak(baris, dataSKSelesai),
    peneliti: baris[11] ?? '',
    tanggalBerkasNaik: baris[12] ?? ''
  };

  if (!window.api || !window.api.pratinjauLembarMap) {
    alert('Fitur pratinjau cetak belum tersedia. Tutup dan buka kembali aplikasi.');
    return;
  }

  const tombol = document.activeElement;
  if (tombol && tombol.tagName === 'BUTTON') {
    tombol.disabled = true;
  }

  try {
    const hasil = await window.api.pratinjauLembarMap(dataCetak);
    if (!hasil || !hasil.success) {
      throw new Error(hasil?.message || 'Pratinjau cetak tidak dapat dibuka.');
    }
  } catch (error) {
    alert('Gagal membuka pratinjau cetak: ' + error.message);
  } finally {
    if (tombol && tombol.tagName === 'BUTTON') {
      tombol.disabled = false;
    }
  }
}

/****************************************
 * MENAMPILKAN DATA REGISTER
 ****************************************/

const kolomPermohonan = [
  'NOMOR REGISTER',
  'TANGGAL INPUT',
  'ASAL DINAS',
  'TANGGAL SURAT',
  'NOMOR SURAT',
  'JENIS PHD',
  'JUDUL PRODUK HUKUM',
  'PEMOHON',
  'NOMOR HP',
  'LINK QR',
  'INFO',
  'PENELITI',
  'TANGGAL BERKAS NAIK',
  'TOKEN QR',
  'KONTAK PENELITI'
];

const kolomSelesai = [
  'NOMOR REGISTER',
  'JENIS PHD',
  'NOMOR PRODUK HUKUM',
  'TANGGAL PENETAPAN',
  'JUDUL PRODUK HUKUM',
  'SUDAH DITANDATANGANI'
];

const kolomBooking = [
  'KODE BOOKING',
  'TANGGAL PERMINTAAN',
  'JENIS PHD',
  'ASAL DINAS',
  'JUDUL PRODUK HUKUM',
  'TANGGAL BOOKING',
  'NOMOR REGISTER',
  'STATUS BOOKING',
  'CATATAN',
  'NOMOR PRODUK HUKUM'
];

let cachePermohonan = [];
let cacheBooking = [];
let cacheSKSelesai = [];
let tabSKAktif = ''; // kosong = belum ada jenis SK yang dipilih
let alertIntroPlayed = false;
let priorityAlertTimer = null;
let priorityAlertFrame = null;

/****************************************
 * RINGKASAN PERMOHONAN BELUM MEMILIKI PENELITI
 * Membaca kolom PENELITI yang sudah tersedia (indeks 11).
 * Tidak menambah endpoint, kolom spreadsheet, atau perubahan backend.
 ****************************************/
function judulRingkasBelumAdaPeneliti(nilai, lebarMaks, ukurTeks) {
  const judul = String(nilai ?? '').trim().replace(/\s+/g, ' ');
  if (!judul) return '';
  if (!Number.isFinite(lebarMaks) || lebarMaks <= 0 || typeof ukurTeks !== 'function') {
    return judul;
  }
  if (ukurTeks(judul) <= lebarMaks) return judul;

  const akhiran = '***';
  let batasBawah = 0;
  let batasAtas = judul.length;
  while (batasBawah < batasAtas) {
    const tengah = Math.ceil((batasBawah + batasAtas) / 2);
    if (ukurTeks(judul.slice(0, tengah) + akhiran) <= lebarMaks) {
      batasBawah = tengah;
    } else {
      batasAtas = tengah - 1;
    }
  }
  return judul.slice(0, batasBawah) + akhiran;
}

function sesuaikanJudulPermohonanBelumPeneliti() {
  // Pemotongan judul kini memakai CSS text-overflow: ellipsis agar ringan tanpa ukur canvas.
}

function renderPermohonanBelumAdaPeneliti(data) {
  const panel = document.getElementById('panelPermohonanBelumPeneliti');
  const tombol = document.getElementById('btnTogglePermohonanBelumPeneliti');
  const jumlah = document.getElementById('jumlahPermohonanBelumPeneliti');
  const daftar = document.getElementById('daftarPermohonanBelumPeneliti');
  if (!panel || !tombol || !jumlah || !daftar) return;

  const belumAdaPeneliti = (Array.isArray(data) ? data : []).filter(baris =>
    String(baris[0] ?? '').trim() && !String(baris[11] ?? '').trim()
  );

  jumlah.textContent = String(belumAdaPeneliti.length);
  tombol.setAttribute(
    'aria-label',
    `${belumAdaPeneliti.length} permohonan belum memiliki peneliti. Buka daftar permohonan.`
  );
  daftar.replaceChildren();

  if (!belumAdaPeneliti.length) {
    panel.hidden = true;
    panel.classList.remove('has-pending-alert', 'priority-alert-intro');
    daftar.hidden = true;
    tombol.setAttribute('aria-expanded', 'false');
    alertIntroPlayed = false;

    if (priorityAlertTimer !== null) {
      window.clearTimeout(priorityAlertTimer);
      priorityAlertTimer = null;
    }
    if (priorityAlertFrame !== null) {
      window.cancelAnimationFrame(priorityAlertFrame);
      priorityAlertFrame = null;
    }
    return;
  }

  belumAdaPeneliti.forEach(baris => {
    const register = String(baris[0] ?? '').trim();
    const item = document.createElement('div');
    item.className = 'unassigned-researcher-item-row';
    item.setAttribute('role', 'listitem');

    const topRow = document.createElement('div');
    topRow.className = 'unassigned-researcher-item-top';

    const nomor = document.createElement('span');
    nomor.className = 'unassigned-researcher-number';
    nomor.textContent = String(baris[0] ?? '').trim();
    topRow.appendChild(nomor);

    const judul = String(baris[6] ?? '').trim().replace(/\s+/g, ' ');
    if (judul) {
      const teksJudul = document.createElement('span');
      teksJudul.className = 'unassigned-researcher-title-text';
      teksJudul.dataset.fullTitle = '— ' + judul;
      teksJudul.textContent = teksJudul.dataset.fullTitle;
      topRow.appendChild(teksJudul);
    }
    item.appendChild(topRow);

    const controls = document.createElement('div');
    controls.className = 'unassigned-researcher-controls';

    const selectPeneliti = document.createElement('select');
    selectPeneliti.className = 'unassigned-researcher-select';
    selectPeneliti.setAttribute('aria-label', 'Pilih peneliti untuk register ' + register);

    const opsiKosong = document.createElement('option');
    opsiKosong.value = '';
    opsiKosong.textContent = 'Pilih Nama Peneliti';
    selectPeneliti.appendChild(opsiKosong);

    DAFTAR_PENELITI_RESMI.forEach(nama => {
      const opt = document.createElement('option');
      opt.value = nama;
      opt.textContent = nama;
      selectPeneliti.appendChild(opt);
    });

    const btnSimpanPeneliti = document.createElement('button');
    btnSimpanPeneliti.type = 'button';
    btnSimpanPeneliti.className = 'unassigned-researcher-save';
    btnSimpanPeneliti.textContent = 'SIMPAN';
    btnSimpanPeneliti.disabled = true;

    const feedback = document.createElement('div');
    feedback.className = 'unassigned-researcher-feedback';
    feedback.hidden = true;

    selectPeneliti.addEventListener('change', () => {
      btnSimpanPeneliti.disabled = !selectPeneliti.value;
      feedback.hidden = true;
      feedback.textContent = '';
    });

    btnSimpanPeneliti.addEventListener('click', async () => {
      const penelitiDipilih = selectPeneliti.value.trim();
      if (!penelitiDipilih) return;

      const tanggalInput = tanggalUntukInput(baris[12]);
      if (tanggalInput === null) {
        feedback.textContent = 'Format tanggal kolom M tidak valid. Gunakan tombol EDIT.';
        feedback.hidden = false;
        return;
      }

      if (!window.api || typeof window.api['editDataRegister'] !== 'function') {
        feedback.textContent = 'Koneksi penyimpanan belum tersedia.';
        feedback.hidden = false;
        return;
      }

      const infoAsli = String(baris[10] ?? '');
      const payload = {
        nomorRegister: register,
        judulProdukHukum: String(baris[6] ?? ''),
        peneliti: penelitiDipilih,
        kontakPeneliti: KONTAK_WA_PENELITI[penelitiDipilih] || String(baris[14] ?? ''),
        info: infoAsli,
        tanggalBerkasNaik: tanggalInput,
        sebelumnya: {
          judulProdukHukum: String(baris[6] ?? ''),
          info: infoAsli,
          peneliti: String(baris[11] ?? ''),
          tanggal: String(baris[12] ?? ''),
          kontakPeneliti: String(baris[14] ?? '')
        }
      };

      selectPeneliti.disabled = true;
      btnSimpanPeneliti.disabled = true;
      btnSimpanPeneliti.textContent = '...';
      feedback.hidden = true;

      try {
        const res = await window.api.editDataRegister(payload);
        if (!res || !res.success) {
          throw new Error(res?.message || 'Gagal menyimpan peneliti.');
        }
        await tampilkanRegister(tabMenuAktif || 'permohonan', { forceRefresh: true });
        const statusEl = document.getElementById('statusRegister');
        if (statusEl) {
          statusEl.textContent = 'Peneliti register ' + register + ' berhasil disimpan (' + penelitiDipilih + '). ' + statusEl.textContent;
        }
      } catch (err) {
        selectPeneliti.disabled = false;
        btnSimpanPeneliti.disabled = false;
        btnSimpanPeneliti.textContent = 'SIMPAN';
        feedback.textContent = err.message || 'Gagal menyimpan.';
        feedback.hidden = false;
      }
    });

    controls.appendChild(selectPeneliti);
    controls.appendChild(btnSimpanPeneliti);
    item.appendChild(controls);
    item.appendChild(feedback);

    daftar.appendChild(item);
  });

  panel.hidden = false;
  panel.classList.add('has-pending-alert');

  // Saat daftar pertama kali ditemukan setelah login, buka otomatis dan beri pulse 3 kali.
  const tampilkanAlertAwal = !alertIntroPlayed;
  if (tampilkanAlertAwal) {
    alertIntroPlayed = true;
    tombol.setAttribute('aria-expanded', 'true');
    daftar.hidden = false;

    if (priorityAlertTimer !== null) {
      window.clearTimeout(priorityAlertTimer);
      priorityAlertTimer = null;
    }
    if (priorityAlertFrame !== null) {
      window.cancelAnimationFrame(priorityAlertFrame);
      priorityAlertFrame = null;
    }

    priorityAlertFrame = window.requestAnimationFrame(() => {
      priorityAlertFrame = null;
      panel.classList.add('priority-alert-intro');
      priorityAlertTimer = window.setTimeout(() => {
        panel.classList.remove('priority-alert-intro');
        priorityAlertTimer = null;
      }, 2200);
    });
  } else {
    daftar.hidden = tombol.getAttribute('aria-expanded') !== 'true';
  }

  if (!daftar.hidden) requestAnimationFrame(sesuaikanJudulPermohonanBelumPeneliti);
}

async function muatPermohonanBelumAdaPeneliti() {
  if (!window.api || typeof window.api.ambilDataRegister !== 'function') return;
  try {
    const hasil = await window.api.ambilDataRegister();
    if (!hasil || !hasil.success) {
      throw new Error(hasil?.message || 'Data permohonan tidak dapat dimuat.');
    }
    renderPermohonanBelumAdaPeneliti(hasil.permohonan || []);
  } catch (error) {
    const panel = document.getElementById('panelPermohonanBelumPeneliti');
    if (panel) panel.hidden = true;
    console.warn('Ringkasan permohonan belum memiliki peneliti tidak dapat dimuat:', error);
  }
}

const tombolRingkasanPeneliti = document.getElementById('btnTogglePermohonanBelumPeneliti');
if (tombolRingkasanPeneliti) {
  tombolRingkasanPeneliti.addEventListener('click', () => {
    const daftar = document.getElementById('daftarPermohonanBelumPeneliti');
    const akanDibuka = tombolRingkasanPeneliti.getAttribute('aria-expanded') !== 'true';
    tombolRingkasanPeneliti.setAttribute('aria-expanded', String(akanDibuka));
    if (daftar) {
      daftar.hidden = !akanDibuka;
      if (akanDibuka) requestAnimationFrame(sesuaikanJudulPermohonanBelumPeneliti);
    }
  });
}
window.addEventListener('resize', sesuaikanJudulPermohonanBelumPeneliti);

/****************************************
 * REFERENSI DIALOG EDIT SK
 * Diletakkan sebelum fungsi monitoring agar state dan elemen dialog
 * sudah terinisialisasi saat tombol EDIT TANGGAL/JUDUL dipanggil.
 ****************************************/
const dialogEditTanggalSK = document.getElementById('dialogEditTanggalSK');
const formEditTanggalSK = document.getElementById('formEditTanggalSK');
const pesanEditTanggalSK = document.getElementById('pesanEditTanggalSK');
let skTanggalAktif = null;

const dialogEditJudulSK = document.getElementById('dialogEditJudulSK');
const formEditJudulSK = document.getElementById('formEditJudulSK');
const pesanEditJudulSK = document.getElementById('pesanEditJudulSK');
let skJudulAktif = null;

function tahunDariTanggalMonitor(nilai) {
  const teks=String(nilai||'').trim();
  let m=teks.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if(m) return Number(m[3]);
  m=teks.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? Number(m[1]) : 0;
}

function tanggalMonitorTampil(nilai) {
  const teks=String(nilai||'').trim();
  let m=teks.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if(m) return `${m[1].padStart(2,'0')}/${m[2].padStart(2,'0')}/${m[3]}`;
  m=teks.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : teks;
}

function nomorBookingMonitor(baris) {
  const nomor=Number(baris && baris[9]);
  if(Number.isInteger(nomor)&&nomor>0) return nomor;
  const jenis=String(baris && baris[2]||'').toUpperCase();
  const label=jenis.includes('BUPATI')?'SK\\s+BUPATI':'SK\\s+SEKDA';
  const catatan=String(baris && baris[8]||'');
  const m=catatan.match(new RegExp('NOMOR\\s+'+label+'\\s+(\\d+)','i'));
  return m?Number(m[1]):0;
}

function pilihTabSK(jenis) {
  const aktif = jenis === 'BUPATI' || jenis === 'SEKDA' ? jenis : '';
  tabSKAktif = aktif;

  const tabBupati = document.getElementById('tabSKBupati');
  const tabSekda = document.getElementById('tabSKSekda');
  const panelBupati = document.getElementById('panelSKBupati');
  const panelSekda = document.getElementById('panelSKSekda');
  const petunjuk = document.getElementById('petunjukTabSK');

  if (!tabBupati || !tabSekda || !panelBupati || !panelSekda) return;

  const bupatiTerpilih = aktif === 'BUPATI';
  const sekdaTerpilih = aktif === 'SEKDA';

  panelBupati.hidden = !bupatiTerpilih;
  panelSekda.hidden = !sekdaTerpilih;

  tabBupati.setAttribute('aria-selected', String(bupatiTerpilih));
  tabSekda.setAttribute('aria-selected', String(sekdaTerpilih));
  tabBupati.tabIndex = bupatiTerpilih ? 0 : -1;
  tabSekda.tabIndex = sekdaTerpilih ? 0 : -1;

  if (petunjuk) {
    petunjuk.hidden = Boolean(aktif);
    petunjuk.textContent = aktif
      ? ''
      : 'Pilih salah satu jenis Surat Keputusan untuk menampilkan tabel.';
  }

  if (aktif) cariDataRegister();
}

document.getElementById('tabSKBupati').addEventListener('click', () => pilihTabSK('BUPATI'));
document.getElementById('tabSKSekda').addEventListener('click', () => pilihTabSK('SEKDA'));

let skSudahRender = { BUPATI: false, SEKDA: false };

function renderMonitoringSK(hanyaJenis) {
  const petaReg = new Map(
    cachePermohonan.map(r => [String(r[0] || '').trim(), r])
  );

  // Karena dropdown tahun dihapus, semua tahun ditampilkan dalam kelompok
  // terpisah agar nomor SK yang berulang antar-tahun tidak saling menimpa.
  const yearsSet = new Set();
  cacheSKSelesai.forEach(r => {
    const year = tahunDariTanggalMonitor(r[2]);
    if (year) yearsSet.add(year);
  });
  cacheBooking.forEach(r => {
    if (String(r[7] || '').trim().toUpperCase() === 'DIBATALKAN') return;
    const year = tahunDariTanggalMonitor(r[5]);
    if (year) yearsSet.add(year);
  });
  if (!yearsSet.size) yearsSet.add(new Date().getFullYear());
  const years = [...yearsSet].sort((a, b) => b - a);

  function buatTabel(jenis, targetId) {
    const target = document.getElementById(targetId);
    target.replaceChildren();

    years.forEach(tahun => {
      const skByNumber = new Map();

      cacheSKSelesai.forEach(r => {
        const reg = petaReg.get(String(r[0] || '').trim());
        if (!reg ||
            String(reg[5] || '').trim().toUpperCase() !== jenis ||
            tahunDariTanggalMonitor(r[2]) !== tahun) return;

        const nomor = Number(r[1]);
        if (!Number.isInteger(nomor) || nomor < 1) return;

        skByNumber.set(nomor, {
          kind: 'sk',
          row: r,
          register: String(r[0]),
          nomor,
          tanggal: r[2],
          judul: r[3] || reg[6],
          dinas: reg[2] || '',
          signed: checkboxSKDicentang(r[4]),
          booking: null
        });
      });

      const bookingByNumber = new Map();
      cacheBooking.forEach(r => {
        if (String(r[2] || '').trim().toUpperCase() !== jenis ||
            String(r[7] || '').trim().toUpperCase() === 'DIBATALKAN' ||
            tahunDariTanggalMonitor(r[5]) !== tahun) return;

        const nomor = nomorBookingMonitor(r);
        if (!nomor) return;

        const register = String(r[6] || '').trim();
        const existing = skByNumber.get(nomor);
        if (existing) {
          if (existing.register === register) existing.booking = r;
          return;
        }

        if (!bookingByNumber.has(nomor)) {
          bookingByNumber.set(nomor, {
            kind: 'booking',
            row: r,
            register: String(r[6] || ''),
            nomor,
            tanggal: r[5],
            judul: r[4],
            dinas: r[3],
            signed: false,
            booking: r
          });
        }
      });

      const maxNomor = Math.max(0, ...skByNumber.keys(), ...bookingByNumber.keys());
      // Selalu sediakan minimal 1 baris kosong di paling bawah agar mudah menggeser turun SK/booking terakhir.
      const highest = Math.max(25, maxNomor + 1);

      const block = document.createElement('section');
      block.className = 'monitor-year-block';
      block.dataset.year = String(tahun);

      const yearHeading = document.createElement('h4');
      yearHeading.className = 'monitor-year-heading';
      yearHeading.textContent = 'TAHUN ' + tahun;
      block.appendChild(yearHeading);

      const table = document.createElement('table');
      table.className = 'monitor-sk-table';

      const colgroup = document.createElement('colgroup');
      [78, 100, 112, 155, 230, 120, 135, 145, 180].forEach(width => {
        const col = document.createElement('col');
        col.style.width = width + 'px';
        colgroup.appendChild(col);
      });
      table.appendChild(colgroup);

      // Header dua tingkat tetap dipertahankan seperti desain Tahap 10J.
      const thead = document.createElement('thead');
      const groupRow = document.createElement('tr');
      [
        { label: 'DATA PENETAPAN', span: 3 },
        { label: 'IDENTITAS PRODUK HUKUM', span: 2 },
        { label: 'STATUS DOKUMEN', span: 3 }
      ].forEach(group => {
        const th = document.createElement('th');
        th.textContent = group.label;
        th.colSpan = group.span;
        groupRow.appendChild(th);
      });

      const actionHead = document.createElement('th');
      actionHead.textContent = 'AKSI';
      actionHead.rowSpan = 2;
      groupRow.appendChild(actionHead);
      thead.appendChild(groupRow);

      const headerRow = document.createElement('tr');
      [
        ['NOMOR', 'SK'],
        ['TANGGAL', 'PENETAPAN'],
        ['NOMOR', 'REGISTER'],
        ['ASAL', 'DINAS'],
        ['JUDUL PRODUK', 'HUKUM'],
        ['STATUS'],
        ['TANDA', 'TANGAN'],
        ['CATATAN']
      ].forEach((lines, colIdx) => {
        const th = document.createElement('th');
        if (colIdx === 0) th.className = 'col-nomor-sk';
        if (colIdx === 1) th.className = 'sep-after-tgl';
        if (colIdx === 2) th.className = 'col-nomor-reg';
        lines.forEach((line, index) => {
          if (index > 0) th.appendChild(document.createElement('br'));
          th.appendChild(document.createTextNode(line));
        });
        headerRow.appendChild(th);
      });
      thead.appendChild(headerRow);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');
      let countDone = 0, countUnsigned = 0, countBooked = 0, countEmpty = 0;
      for (let n = 1; n <= highest; n++) {
        const item = skByNumber.get(n) ||
          bookingByNumber.get(n) ||
          {
            kind: 'empty',
            nomor: n,
            register: '',
            tanggal: '',
            dinas: '',
            judul: '',
            signed: false,
            booking: null
          };

        if (item.kind === 'sk') {
          if (item.signed) countDone++;
          else countUnsigned++;
        } else if (item.kind === 'booking') {
          countBooked++;
        } else {
          countEmpty++;
        }

        const tr = document.createElement('tr');
        const status = item.kind === 'sk'
          ? (item.signed ? 'SELESAI (TTD)' : 'PROSES TTD')
          : item.kind === 'booking'
            ? 'BOOKING'
            : 'KOSONG';
        const statusClass = item.kind === 'sk'
          ? (item.signed ? 'done' : 'unsigned')
          : item.kind === 'booking'
            ? 'booked'
            : 'empty';
        tr.dataset.statusSk = statusClass;

        const labels = [
          'NOMOR SK', 'TANGGAL PENETAPAN', 'NOMOR REGISTER',
          'ASAL DINAS', 'JUDUL PRODUK HUKUM', 'STATUS',
          'TANDA TANGAN', 'CATATAN'
        ];
        const values = [
          String(n),
          tanggalMonitorTampil(item.tanggal),
          item.register,
          item.dinas,
          item.judul,
          status,
          item.kind === 'sk'
            ? (item.signed ? 'SUDAH DITANDATANGANI' : 'BELUM DITANDATANGANI')
            : '',
          item.booking ? String(item.booking[8] || '').trim() : ''
        ];

        values.forEach((value, index) => {
          const td = document.createElement('td');
          td.dataset.label = labels[index];
          const textVal = String(value || '').trim();
          if (index === 0) {
            td.className = 'col-nomor-sk';
            const badge = document.createElement('span');
            badge.className = 'badge-nomor-sk';
            badge.textContent = 'SK ' + textVal;
            td.appendChild(badge);
          } else if (index === 2) {
            td.className = 'col-nomor-reg';
            if (textVal) {
              const badge = document.createElement('span');
              badge.className = 'badge-nomor-reg';
              badge.textContent = 'REG ' + textVal;
              td.appendChild(badge);
            } else {
              td.classList.add('is-empty');
            }
          } else {
            td.textContent = value || '';
            if (!textVal) td.classList.add('is-empty');
            if (index === 1) td.classList.add('sep-after-tgl');
            if (index === 5) td.className = 'monitor-status ' + statusClass;
            if (index === 7 && item.booking && item.booking[0]) td.title = 'Kode Booking: ' + String(item.booking[0]);
          }
          tr.appendChild(td);
        });

        const action = document.createElement('td');
        action.dataset.label = 'AKSI';
        action.className = 'monitor-actions';

        if (item.kind === 'sk') {
          const editTanggal = document.createElement('button');
          editTanggal.type = 'button';
          editTanggal.textContent = 'EDIT TANGGAL';
          editTanggal.style.cssText = 'margin:0;width:auto;padding:6px 9px;font-size:11px;background:#147d72;';
          editTanggal.dataset.action = 'edit-tanggal-sk';
          editTanggal.dataset.register = String(item.register || '');
          editTanggal.style.cursor = 'pointer';

          const editJudul = document.createElement('button');
          editJudul.type = 'button';
          editJudul.textContent = 'EDIT JUDUL';
          editJudul.title = 'Ubah judul dan sinkronkan seluruh tab terkait';
          editJudul.style.cssText = 'margin:0 0 0 5px;width:auto;padding:6px 9px;font-size:11px;background:#2459bd;';
          editJudul.dataset.action = 'edit-judul-sk';
          editJudul.dataset.register = String(item.register || '');
          editJudul.style.cursor = 'pointer';

          const cek = document.createElement('input');
          cek.type = 'checkbox';
          cek.checked = item.signed;
          cek.title = 'Status tanda tangan';
          cek.style.cssText = 'width:18px;height:18px;margin-left:8px;vertical-align:middle;';
          cek.addEventListener('change', async () => {
            const value = cek.checked;
            if (!confirm((value ? 'Tandai' : 'Batalkan tanda tangan') + ' SK nomor ' + n + '?')) {
              cek.checked = !value;
              return;
            }
            cek.disabled = true;
            try {
              const out = await window.api.ubahTandaTanganSK({
                nomorRegister: item.register,
                sudahDitandatangani: value
              });
              if (!out || !out.success) {
                throw new Error(out?.message || 'Gagal mengubah tanda tangan.');
              }
              await tampilkanRegister(tabMenuAktif === 'skSekda' ? 'skSekda' : 'skSelesai', { forceRefresh: true });
              document.getElementById('statusRegister').textContent = out.message;
            } catch (error) {
              cek.checked = !value;
              cek.disabled = false;
              alert(error.message);
            }
          });
          action.append(editTanggal, editJudul, cek);
        } else if (item.kind === 'booking') {
          const statusBooking = String(item.booking && item.booking[7] || '').trim().toUpperCase();
          if (statusBooking === 'MENUNGGU BERKAS') {
            const editBk = document.createElement('button');
            editBk.type = 'button';
            editBk.textContent = 'EDIT';
            editBk.title = 'Ubah Asal Dinas, Judul, Tanggal, Catatan, atau tukar nomor booking';
            editBk.style.cssText = 'margin:0;width:auto;padding:6px 9px;font-size:11px;background:#2459bd;cursor:pointer;';
            editBk.dataset.action = 'edit-booking';
            editBk.dataset.bookingCode = String(item.booking[0] || '');
            action.appendChild(editBk);
          }
          const ubahSK = document.createElement('button');
          ubahSK.type = 'button';
          ubahSK.textContent = 'UBAH KE SK';
          ubahSK.title = 'Hubungkan Nomor Register dan masukkan ke SK SELESAI';
          ubahSK.style.cssText = 'margin:0 0 0 5px;width:auto;padding:6px 9px;font-size:11px;background:#147d72;cursor:pointer;';
          ubahSK.dataset.action = statusBooking === 'BERKAS DITERIMA' ? 'isi-data-sk' : 'proses-booking';
          ubahSK.dataset.bookingCode = String(item.booking[0] || '');
          action.appendChild(ubahSK);
        } else {
          const btnBook = document.createElement('button');
          btnBook.type = 'button';
          btnBook.textContent = 'BOOKING';
          btnBook.title = 'Pesan nomor SK ' + n + ' untuk ' + jenis;
          btnBook.style.cssText = 'margin:0;width:auto;padding:6px 9px;font-size:11px;background:#b45309;color:#fff;cursor:pointer;';
          btnBook.addEventListener('click', () => {
            formBooking.reset();
            document.getElementById('bookingKodeEdit').value = '';
            if (infoRegisterBookingEl) {
              infoRegisterBookingEl.textContent = DEFAULT_INFO_REGISTER_BOOKING;
              infoRegisterBookingEl.style.color = '#52647c';
            }
            document.getElementById('judulDialogBooking').textContent = 'Tambah Booking Tanggal (No. ' + n + ')';
            document.getElementById('bookingJenis').value = jenis;
            pesanBooking.textContent = '';
            dialogBooking.showModal();
            perbaruiPilihanNomorBooking(n);
          });

          const btnIsi = document.createElement('button');
          btnIsi.type = 'button';
          btnIsi.textContent = 'ISI SK';
          btnIsi.title = 'Isi SK langsung untuk nomor ' + n;
          btnIsi.style.cssText = 'margin:0 0 0 5px;width:auto;padding:6px 9px;font-size:11px;background:#2459bd;color:#fff;cursor:pointer;';
          btnIsi.addEventListener('click', async () => {
            await bukaTambahSKSelesai();
            if (nomorSKInput) nomorSKInput.value = String(n);
          });
          action.append(btnBook, btnIsi);
        }

        tr.appendChild(action);
        tbody.appendChild(tr);
      }

      table.appendChild(tbody);
      block.appendChild(table);

      const summary = document.createElement('div');
      summary.className = 'monitor-summary-strip';
      summary.innerHTML =
        '<span>Total Nomor: <strong>' + highest + '</strong></span>' +
        '<span class="monitor-summary-done">Selesai (TTD): <strong>' + countDone + '</strong></span>' +
        '<span class="monitor-summary-unsigned">Proses TTD: <strong>' + countUnsigned + '</strong></span>' +
        '<span class="monitor-summary-booked">Booking: <strong>' + countBooked + '</strong></span>' +
        '<span class="monitor-summary-empty">Kosong: <strong>' + countEmpty + '</strong></span>';
      block.appendChild(summary);

      target.appendChild(block);
    });
  }

  if (!hanyaJenis || hanyaJenis === 'BUPATI') {
    buatTabel('SURAT KEPUTUSAN BUPATI', 'monitorSKBupati');
    skSudahRender.BUPATI = true;
  }
  if (!hanyaJenis || hanyaJenis === 'SEKDA') {
    buatTabel('SURAT KEPUTUSAN SEKRETARIS DAERAH', 'monitorSKSekda');
    skSudahRender.SEKDA = true;
  }

  if (tabSKAktif) cariDataRegister();
}

let dataSudahDimuat = false;
let tabMenuAktif = '';
let tabTerenderTabel = '';
let permintaanMuatData = 0;
let batasBarisPermohonan = 50;
let tampilSemuaPermohonan = false;
const statePerTab = {
  permohonan: { query: '', scrollTop: 0, scrollLeft: 0 },
  skSelesai: { query: '', filterTTD: 'ALL', scrollTop: 0, scrollLeft: 0 },
  skSekda: { query: '', filterTTD: 'ALL', scrollTop: 0, scrollLeft: 0 },
  booking: { query: '', scrollTop: 0, scrollLeft: 0 }
};
const statusDefaultPerTab = {
  permohonan: '',
  skSelesai: '',
  skSekda: '',
  booking: ''
};

function getScrollContainerTab(jenis) {
  if (jenis === 'skSelesai') return document.getElementById('monitorSKBupati');
  if (jenis === 'skSekda') return document.getElementById('monitorSKSekda');
  return document.getElementById('wrapTabelRegister');
}

function simpanStateTabAktif() {
  if (!tabMenuAktif || !statePerTab[tabMenuAktif]) return;
  const inputCari = document.getElementById('cariRegister');
  if (inputCari) statePerTab[tabMenuAktif].query = inputCari.value;
  const selectTTD = document.getElementById('filterStatusTTD');
  if (selectTTD && (tabMenuAktif === 'skSelesai' || tabMenuAktif === 'skSekda')) {
    statePerTab[tabMenuAktif].filterTTD = selectTTD.value;
  }
  const scroller = getScrollContainerTab(tabMenuAktif);
  if (scroller && !scroller.hidden) {
    statePerTab[tabMenuAktif].scrollTop = scroller.scrollTop;
    statePerTab[tabMenuAktif].scrollLeft = scroller.scrollLeft;
  }
}

function pulihkanScrollTab(jenis) {
  const st = statePerTab[jenis];
  if (!st) return;
  requestAnimationFrame(() => {
    const scroller = getScrollContainerTab(jenis);
    if (!scroller) return;
    scroller.scrollTop = st.scrollTop || 0;
    scroller.scrollLeft = st.scrollLeft || 0;
  });
}

async function tampilkanRegister(jenis) {
  const opsi = arguments.length > 1 && arguments[1] ? arguments[1] : {};

  const status = document.getElementById('statusRegister');
  const header = document.getElementById('headerRegister');
  const isi = document.getElementById('isiRegister');

  const btn1 = document.getElementById('btnPermohonan');
  const btn2 = document.getElementById('btnSKSelesai');
  const btnSekda = document.getElementById('btnSKSekda');
  const btn3 = document.getElementById('btnBookingTanggal');
  const btnRefresh = document.getElementById('btnMuatUlangData');
  const isModeSK = jenis === 'skSelesai' || jenis === 'skSekda';
  const aksiBooking = document.getElementById('aksiBooking');
  const aksiSKSelesai = document.getElementById('aksiSKSelesai');
  const monitorSK = document.getElementById('monitorSKSelesai');
  const wrapTabel = document.getElementById('wrapTabelRegister');
  const searchRegisterWrap = document.getElementById('searchRegisterWrap');
  const searchRegisterHome = document.getElementById('searchRegisterHome');
  const inputCari = document.getElementById('cariRegister');

  // Simpan kata kunci pencarian dan posisi scroll tab sebelum berpindah.
  if (tabMenuAktif && tabMenuAktif !== jenis) {
    simpanStateTabAktif();
  }

  const forceRefresh = Boolean(opsi && opsi.forceRefresh === true);
  const perluFetch = forceRefresh || !dataSudahDimuat;
  tabMenuAktif = jenis;

  // Sorot tab aktif dengan gaya tombol klasik; tidak mengubah alur data.
  [
    [btn1, jenis === 'permohonan'],
    [btn2, jenis === 'skSelesai'],
    [btnSekda, jenis === 'skSekda'],
    [btn3, jenis === 'booking']
  ].filter(([tombol]) => Boolean(tombol)).forEach(([tombol, aktif]) => {
    tombol.classList.toggle('active', aktif);
    tombol.setAttribute('aria-pressed', String(aktif));
  });

  // Jaga posisi kotak pencarian selalu konsisten di atas agar tidak melompat antar tab.
  if (searchRegisterHome && searchRegisterWrap && searchRegisterWrap.parentElement !== searchRegisterHome) {
    searchRegisterHome.appendChild(searchRegisterWrap);
  }

  const filterStatusTTD = document.getElementById('filterStatusTTD');
  if (filterStatusTTD) {
    filterStatusTTD.hidden = !isModeSK;
    if (isModeSK) {
      filterStatusTTD.value = (statePerTab[jenis] && statePerTab[jenis].filterTTD) || 'ALL';
    }
  }
  aksiBooking.hidden = jenis !== 'booking';
  aksiSKSelesai.hidden = !isModeSK;
  monitorSK.hidden = !isModeSK;
  wrapTabel.hidden = isModeSK;

  // Pindah tab instan dari cache tanpa memuat ulang Spreadsheet.
  if (!perluFetch) {
    const queryTab = statePerTab[jenis] ? statePerTab[jenis].query : '';
    if (inputCari) inputCari.value = queryTab;

    const barBatas = document.getElementById('barBatasPermohonan');
    if (barBatas && jenis !== 'permohonan') barBatas.hidden = true;

    if (isModeSK) {
      const targetTab = jenis === 'skSekda' ? 'SEKDA' : 'BUPATI';
      pilihTabSK(targetTab);
      if (!skSudahRender[targetTab]) {
        renderMonitoringSK(targetTab);
      }
      if (!statusDefaultPerTab[jenis]) {
        const count = cacheSKSelesai.filter(r => {
          const reg = cachePermohonan.find(x => String(x[0] || '').trim() === String(r[0] || '').trim());
          const expected = targetTab === 'SEKDA' ? 'SURAT KEPUTUSAN SEKRETARIS DAERAH' : 'SURAT KEPUTUSAN BUPATI';
          return reg && String(reg[5] || '').toUpperCase() === expected;
        }).length;
        statusDefaultPerTab[jenis] = targetTab === 'SEKDA'
          ? 'Buku Nomor SK Sekda: ' + count + ' SK tercatat.'
          : 'Buku Nomor SK Bupati: ' + count + ' SK tercatat.';
      }
      status.dataset.defaultText = statusDefaultPerTab[jenis];
      cariDataRegister();
      pulihkanScrollTab(jenis);
      return;
    }

    if (tabTerenderTabel === jenis && isi.children.length > 0) {
      status.dataset.defaultText = statusDefaultPerTab[jenis] || status.dataset.defaultText || '';
      cariDataRegister();
      pulihkanScrollTab(jenis);
      return;
    }
  }

  const tokenMuat = ++permintaanMuatData;
  if (perluFetch) {
    btn1.disabled = true;
    btn2.disabled = true;
    if (btnSekda) btnSekda.disabled = true;
    btn3.disabled = true;
    if (btnRefresh) {
      btnRefresh.disabled = true;
      btnRefresh.textContent = 'MEMUAT...';
    }
    status.textContent = 'Memuat data terbaru...';
    if (!dataSudahDimuat) {
      header.innerHTML = '';
      isi.innerHTML = '';
    }
  }

  try {
    let data;
    if (perluFetch) {
      const hasil = await window.api.ambilDataRegister();
      if (tokenMuat !== permintaanMuatData) return;

      if (!hasil.success) {
        throw new Error(hasil.message);
      }

      cachePermohonan = hasil.permohonan || [];
      cacheBooking = hasil.booking || [];
      cacheSKSelesai = hasil.skSelesai || [];
      dataSudahDimuat = true;
      tabTerenderTabel = '';
      skSudahRender = { BUPATI: false, SEKDA: false };
      renderPermohonanBelumAdaPeneliti(cachePermohonan);
    }

    const kolom = jenis === 'permohonan'
      ? kolomPermohonan
      : jenis === 'booking'
        ? kolomBooking
        : kolomSelesai;

    data = jenis === 'permohonan'
      ? cachePermohonan
      : jenis === 'booking'
        ? cacheBooking
        : cacheSKSelesai;

    const barBatas = document.getElementById('barBatasPermohonan');
    if (barBatas && jenis !== 'permohonan') barBatas.hidden = true;

    if (isModeSK) {
      const targetTab = jenis === 'skSekda' ? 'SEKDA' : 'BUPATI';
      pilihTabSK(targetTab);
      renderMonitoringSK(targetTab);
      const count = cacheSKSelesai.filter(r => {
        const reg = cachePermohonan.find(x => String(x[0] || '').trim() === String(r[0] || '').trim());
        const expected = targetTab === 'SEKDA' ? 'SURAT KEPUTUSAN SEKRETARIS DAERAH' : 'SURAT KEPUTUSAN BUPATI';
        return reg && String(reg[5] || '').toUpperCase() === expected;
      }).length;
      const teksStatusSK = targetTab === 'SEKDA'
        ? 'Buku Nomor SK Sekda: ' + count + ' SK tercatat.'
        : 'Buku Nomor SK Bupati: ' + count + ' SK tercatat.';
      statusDefaultPerTab[jenis] = teksStatusSK;
      status.textContent = teksStatusSK;
      status.dataset.defaultText = teksStatusSK;
      if (inputCari) inputCari.value = statePerTab[jenis] ? statePerTab[jenis].query : '';
      cariDataRegister();
      pulihkanScrollTab(jenis);
      return;
    }

    header.innerHTML = '';
    isi.innerHTML = '';

    const tabelRegister = document.getElementById('tabelRegister');
    const colgroupLama = tabelRegister.querySelector('colgroup[data-permohonan-widths="true"]');
    if (colgroupLama) colgroupLama.remove();

    tabelRegister.classList.toggle('permohonan-table', jenis === 'permohonan');
    wrapTabel.classList.toggle('permohonan-scroll-wrap', jenis === 'permohonan');

    if (jenis === 'permohonan') {
      const colgroup = document.createElement('colgroup');
      colgroup.setAttribute('data-permohonan-widths', 'true');
      // Urutan: AKSI + 15 kolom database asli. Lebar dibuat ringkas,
      // sementara teks panjang otomatis membungkus ke baris berikutnya.
      [105,70,85,110,80,100,105,170,95,80,90,80,95,90,95,95].forEach(width => {
        const col = document.createElement('col');
        col.style.width = width + 'px';
        colgroup.appendChild(col);
      });
      tabelRegister.insertBefore(colgroup, header);
    }

    const trHeader = document.createElement('tr');

    const dataTampil = Array.isArray(data) ? [...data] : [];
    if (jenis === 'permohonan') {
      dataTampil.sort((a, b) => {
        const nomorA = Number(String(a[0] ?? '').trim().replace(/,/g, ''));
        const nomorB = Number(String(b[0] ?? '').trim().replace(/,/g, ''));
        if (Number.isFinite(nomorA) && Number.isFinite(nomorB)) return nomorB - nomorA;
        return String(b[0] ?? '').localeCompare(String(a[0] ?? ''), 'id', {
          numeric: true,
          sensitivity: 'base'
        });
      });
    }

    const dapatEdit = jenis === 'permohonan';
    const dapatProsesBooking = jenis === 'booking';
    const dapatEditTanggalSK = jenis === 'skSelesai';
    if (dapatEdit) isiDaftarPeneliti(data);
    ((dapatEdit || dapatProsesBooking || dapatEditTanggalSK) ? ['AKSI', ...kolom] : kolom).forEach(nama => {

      const th = document.createElement('th');

      th.textContent = nama;

      if (jenis === 'permohonan') {
        th.className = 'permohonan-header-cell';
        th.style.cssText =
          'background:#2459bd;color:white;' +
          'padding:8px 6px;border:1px solid #d6deea;' +
          'white-space:normal;text-align:center;' +
          'text-align-last:center;vertical-align:middle;' +
          'overflow-wrap:normal;word-break:normal;hyphens:none;' +
          'line-height:1.25;letter-spacing:0;text-wrap:balance;';
      } else {
        th.style.cssText =
          'background:#2459bd;color:white;' +
          'padding:12px;border:1px solid #ddd;' +
          'white-space:nowrap;';
      }

      trHeader.appendChild(th);

    });

    header.appendChild(trHeader);

    dataTampil.forEach(baris => {

      const tr = document.createElement('tr');

      if (dapatEdit || dapatProsesBooking || dapatEditTanggalSK) {
        const td = document.createElement('td');
        if (jenis === 'permohonan') {
          td.className = 'permohonan-action-cell';
          td.style.cssText = 'padding:6px;border:1px solid #d6deea;vertical-align:top;';
        } else {
          td.style.cssText = 'padding:8px;border:1px solid #ddd;min-width:150px;';
        }
        const aksi = document.createElement('div');
        if (jenis === 'permohonan') {
          aksi.className = 'permohonan-action-stack';
        } else {
          aksi.style.cssText = 'display:flex;flex-direction:column;gap:6px;align-items:stretch;';
        }

        if (dapatEdit) {
          const btnEdit = document.createElement('button');
          btnEdit.type = 'button';
          btnEdit.textContent = 'EDIT';
          btnEdit.style.cssText = 'margin:0;width:auto;padding:8px 12px;font-size:12px;';
          btnEdit.dataset.action = 'edit-register';
          btnEdit.dataset.register = String(baris[0] || '');
          btnEdit.style.cursor = 'pointer';

          const btnCetak = document.createElement('button');
          btnCetak.type = 'button';
          btnCetak.textContent = 'CETAK MAP';
          btnCetak.style.cssText = 'margin:0;width:auto;padding:8px 12px;font-size:12px;background:#147d72;';
          btnCetak.dataset.action = 'cetak-map';
          btnCetak.dataset.register = String(baris[0] || '');
          btnCetak.style.cursor = 'pointer';

          aksi.appendChild(btnEdit);
          aksi.appendChild(btnCetak);
        }

        if (dapatEditTanggalSK) {
          const btnEditTanggalSK = document.createElement('button');
          btnEditTanggalSK.type = 'button';
          btnEditTanggalSK.textContent = 'EDIT TANGGAL';
          btnEditTanggalSK.style.cssText = 'margin:0;width:auto;padding:8px 12px;font-size:12px;background:#147d72;';
          btnEditTanggalSK.dataset.action = 'edit-tanggal-sk';
          btnEditTanggalSK.dataset.register = String(baris[0] || '');
          btnEditTanggalSK.style.cursor = 'pointer';
          aksi.appendChild(btnEditTanggalSK);
        }

        if (dapatProsesBooking) {
          const statusBooking = String(baris[7] || '').trim().toUpperCase();

          const btnEditBooking = document.createElement('button');
          btnEditBooking.type = 'button';
          btnEditBooking.textContent = 'EDIT BOOKING';
          btnEditBooking.disabled = statusBooking !== 'MENUNGGU BERKAS';
          btnEditBooking.title = btnEditBooking.disabled ? 'Booking yang sudah BERKAS DITERIMA tidak dapat diedit dari menu ini.' : 'Edit booking yang masih menunggu berkas.';
          btnEditBooking.style.cssText = 'margin:0;width:auto;padding:8px 12px;font-size:12px;background:#2459bd;';
          if (statusBooking === 'MENUNGGU BERKAS') {
            btnEditBooking.dataset.action = 'edit-booking';
            btnEditBooking.dataset.bookingCode = String(baris[0] || '');
            btnEditBooking.style.cursor = 'pointer';
          }
          aksi.appendChild(btnEditBooking);

          const btnProses = document.createElement('button');
          btnProses.type = 'button';
          btnProses.style.cssText = 'margin:0;width:auto;padding:8px 12px;font-size:12px;background:#147d72;';
          const sudahMasukSK = cacheSKSelesai.some(r =>
            String(r[0] || '').trim() === String(baris[6] || '').trim()
          );

          if (statusBooking === 'MENUNGGU BERKAS') {
            btnProses.textContent = 'PROSES BOOKING';
            btnProses.title = 'Proses penerimaan berkas booking.';
            btnProses.dataset.action = 'proses-booking';
            btnProses.dataset.bookingCode = String(baris[0] || '');
            btnProses.style.cursor = 'pointer';
          } else if (statusBooking === 'BERKAS DITERIMA' && !sudahMasukSK) {
            btnProses.textContent = 'ISI DATA SK';
            btnProses.title = 'Lengkapi data booking ke tab SK SELESAI.';
            btnProses.dataset.action = 'isi-data-sk';
            btnProses.dataset.bookingCode = String(baris[0] || '');
            btnProses.style.cursor = 'pointer';
          } else {
            btnProses.textContent = statusBooking === 'DIBATALKAN' ? 'DIBATALKAN' : 'SUDAH DI SK';
            btnProses.disabled = true;
            btnProses.title = 'Tidak ada tindakan yang diperlukan untuk booking ini.';
          }
          aksi.appendChild(btnProses);
        }

        td.appendChild(aksi);
        tr.appendChild(td);
      }
      kolom.forEach((nama, index) => {

        const td = document.createElement('td');
        let nilaiSel = baris[index] ?? '';

        // Data SK SELESAI tetap memakai lima kolom database yang sudah ada.
        // Jenis PHD ditarik dari register asal agar struktur Spreadsheet tidak berubah.
        if (jenis === 'skSelesai') {
          if (nama === 'NOMOR REGISTER') nilaiSel = baris[0] ?? '';
          else if (nama === 'JENIS PHD') {
            const registerTerkait = cachePermohonan.find(item =>
              String(item[0] || '').trim() === String(baris[0] || '').trim()
            );
            nilaiSel = registerTerkait ? (registerTerkait[5] || '') : 'Jenis PHD tidak ditemukan';
          }
          else if (nama === 'NOMOR PRODUK HUKUM') nilaiSel = baris[1] ?? '';
          else if (nama === 'TANGGAL PENETAPAN') nilaiSel = baris[2] ?? '';
          else if (nama === 'JUDUL PRODUK HUKUM') nilaiSel = baris[3] ?? '';
          else if (nama === 'SUDAH DITANDATANGANI') nilaiSel = baris[4] ?? '';
        }

        if (jenis === 'permohonan' && nama === 'LINK QR' && nilaiSel) {
          const tautan = document.createElement('a');
          tautan.href = nilaiSel;
          tautan.target = '_blank';
          tautan.rel = 'noopener noreferrer';
          tautan.textContent = 'BUKA HALAMAN QR';
          td.appendChild(tautan);
        } else if (jenis === 'skSelesai' && nama === 'SUDAH DITANDATANGANI') {
          const cek = document.createElement('input');
          cek.type = 'checkbox';
          cek.checked = checkboxSKDicentang(nilaiSel);
          cek.setAttribute('aria-label', 'Tandai SK register ' + String(baris[0] || '') + ' sudah ditandatangani');
          cek.style.cssText = 'width:20px;height:20px;cursor:pointer;';
          cek.addEventListener('change', async () => {
            const nilaiBaru = cek.checked;
            const pertanyaan = nilaiBaru
              ? 'Pastikan SK untuk register ' + baris[0] + ' benar-benar sudah ditandatangani. Lanjutkan?'
              : 'Batalkan status SK SUDAH SELESAI untuk register ' + baris[0] + '?';
            if (!confirm(pertanyaan)) { cek.checked = !nilaiBaru; return; }
            cek.disabled = true;
            try {
              const respons = await window.api.ubahTandaTanganSK({
                nomorRegister: String(baris[0] || ''),
                sudahDitandatangani: nilaiBaru
              });
              if (!respons || !respons.success) throw new Error(respons?.message || 'Status tanda tangan gagal diperbarui.');
              await tampilkanRegister(tabMenuAktif === 'skSekda' ? 'skSekda' : 'skSelesai', { forceRefresh: true });
              document.getElementById('statusRegister').textContent = respons.message;
            } catch (error) {
              cek.checked = !nilaiBaru;
              cek.disabled = false;
              alert('Gagal memperbarui status tanda tangan: ' + error.message);
            }
          });
          td.style.textAlign = 'center';
          td.appendChild(cek);
        } else {
          td.textContent = nilaiSel;
        }

        if (jenis === 'permohonan') {
          td.classList.add('permohonan-data-cell');
          td.style.cssText += 'padding:8px 7px;border:1px solid #d6deea;vertical-align:top;';
        } else {
          td.style.cssText +=
            'padding:10px;border:1px solid #ddd;' +
            'min-width:120px;';
        }

        tr.appendChild(td);

      });

      isi.appendChild(tr);

    });

    tabTerenderTabel = jenis;

    status.textContent = jenis === 'permohonan'
      ? 'Jumlah data: ' + dataTampil.length + ' — nomor register terbesar ditampilkan terlebih dahulu.'
      : 'Jumlah data: ' + dataTampil.length;

    if (dataTampil.length === 0) {
      status.textContent = 'Belum ada data.';
    }

    statusDefaultPerTab[jenis] = status.textContent;
    status.dataset.defaultText = status.textContent;
    if (inputCari) inputCari.value = statePerTab[jenis] ? statePerTab[jenis].query : '';
    cariDataRegister();
    pulihkanScrollTab(jenis);

  } catch (error) {

    status.textContent =
      'Gagal memuat data: ' + error.message;

  } finally {

    if (tokenMuat === permintaanMuatData) {
      btn1.disabled = false;
      btn2.disabled = false;
      if (btnSekda) btnSekda.disabled = false;
      btn3.disabled = false;
      if (btnRefresh) {
        btnRefresh.disabled = false;
        btnRefresh.textContent = '↻ MUAT ULANG';
      }
    }

  }

}

document.getElementById('btnPermohonan')
  .addEventListener('click', () => {
    tampilkanRegister('permohonan');
  });

document.getElementById('btnSKSelesai')
  .addEventListener('click', () => {
    tampilkanRegister('skSelesai');
  });

const tombolSKSekda = document.getElementById('btnSKSekda');
if (tombolSKSekda) {
  tombolSKSekda.addEventListener('click', () => {
    tampilkanRegister('skSekda');
  });
}

document.getElementById('btnBookingTanggal')
  .addEventListener('click', () => {
    tampilkanRegister('booking');
  });

const tombolMuatUlangData = document.getElementById('btnMuatUlangData');
if (tombolMuatUlangData) {
  tombolMuatUlangData.addEventListener('click', () => {
    simpanStateTabAktif();
    tampilkanRegister(tabMenuAktif || 'permohonan', { forceRefresh: true });
  });
}

// Pintasan keyboard cepat untuk berpindah menu utama (nonaktif saat dialog terbuka).
document.addEventListener('keydown', (event) => {
  if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (document.querySelector('dialog[open]')) return;
  const mapTab = {
    '1': 'permohonan',
    '2': 'skSelesai',
    '3': 'skSekda',
    '4': 'booking'
  };
  const tujuan = mapTab[event.key];
  if (!tujuan) return;
  event.preventDefault();
  tampilkanRegister(tujuan);
});

/****************************************
 * TAHAP 9A - BOOKING TANGGAL
 ****************************************/
const dialogBooking = document.getElementById('dialogBooking');
const formBooking = document.getElementById('formBooking');
const pesanBooking = document.getElementById('pesanBooking');
const simpanBooking = document.getElementById('simpanBooking');
const dialogStatusBooking = document.getElementById('dialogStatusBooking');
const formStatusBooking = document.getElementById('formStatusBooking');
const pesanStatusBooking = document.getElementById('pesanStatusBooking');
const statusBookingBaru = document.getElementById('statusBookingBaru');
const bagianRegisterBooking = document.getElementById('bagianRegisterBooking');
const bagianAlasanBooking = document.getElementById('bagianAlasanBooking');
let bookingAktif = null;

const bookingNomorProduk = document.getElementById('bookingNomorProduk');
const bookingTanggal = document.getElementById('bookingTanggal');
let infoSlotBookingAktif = [];
let permintaanSlotBooking = 0;

function nomorBookingBarisUI(baris) {
  const nomor=Number(baris && baris[9]);
  if(Number.isInteger(nomor)&&nomor>0)return nomor;
  const jenis=String(baris && baris[2]||'').toUpperCase();
  const label=jenis.includes('BUPATI')?'SK\\s+BUPATI':'SK\\s+SEKDA';
  const m=String(baris && baris[8]||'').match(new RegExp('NOMOR\\s+'+label+'\\s+(\\d+)','i'));
  return m?Number(m[1]):0;
}

function aturBatasTanggalBooking() {
  const nomor=Number(bookingNomorProduk.value);
  const slot=infoSlotBookingAktif.find(x=>Number(x.nomor)===nomor);
  bookingTanggal.removeAttribute('min');bookingTanggal.removeAttribute('max');
  if(slot?.tanggalMinimal)bookingTanggal.min=slot.tanggalMinimal;
  if(slot?.tanggalMaksimal)bookingTanggal.max=slot.tanggalMaksimal;
  const bawah=slot?.tanggalMinimalTampil?'Minimal '+slot.tanggalMinimalTampil:'Tidak ada batas bawah';
  const atas=slot?.tanggalMaksimalTampil?'Maksimal '+slot.tanggalMaksimalTampil:'Tidak ada batas atas';
  document.getElementById('infoTanggalBooking').textContent=slot
    ? bawah+'. '+atas+'. Tanggal yang sama diperbolehkan.'
    : 'Pilih nomor penetapan untuk melihat batas tanggal yang diperbolehkan.';
}

async function perbaruiPilihanNomorBooking(nomorDipilih) {
  const jenis=document.getElementById('bookingJenis').value;
  const tanggal=bookingTanggal.value;
  const kode=document.getElementById('bookingKodeEdit').value.trim();
  const token=++permintaanSlotBooking;
  bookingNomorProduk.replaceChildren();
  const awal=document.createElement('option');awal.value='';awal.textContent='Memuat nomor tersedia...';bookingNomorProduk.appendChild(awal);
  infoSlotBookingAktif=[];
  if(!jenis||!tanggal){
    awal.textContent='Pilih jenis PHD dan tanggal untuk melihat nomor tersedia';
    document.getElementById('infoNomorBooking').textContent='Nomor yang sudah dipakai atau dibooking tidak akan ditampilkan.';
    aturBatasTanggalBooking();return;
  }
  try{
    const hasil=await window.api.infoPenomoranSK({jenisPHD:jenis,tahun:Number(tanggal.slice(0,4)),kodeBooking:kode});
    if(token!==permintaanSlotBooking)return;
    if(!hasil||!hasil.success)throw new Error(hasil?.message||'Daftar nomor tidak dapat dimuat.');
    infoSlotBookingAktif=hasil.info.slots||[];
    bookingNomorProduk.replaceChildren();
    const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent='Pilih nomor penetapan';bookingNomorProduk.appendChild(placeholder);
    infoSlotBookingAktif.forEach(slot=>{
      const o=document.createElement('option');o.value=String(slot.nomor);
      const rentang=[slot.tanggalMinimalTampil,slot.tanggalMaksimalTampil].filter(Boolean);
      o.textContent='Nomor '+slot.nomor+(rentang.length?' — '+rentang.join(' s.d. '):' — tanggal bebas sesuai urutan');
      bookingNomorProduk.appendChild(o);
    });
    if(nomorDipilih&&infoSlotBookingAktif.some(x=>Number(x.nomor)===Number(nomorDipilih)))bookingNomorProduk.value=String(nomorDipilih);
    document.getElementById('infoNomorBooking').textContent=infoSlotBookingAktif.length
      ? infoSlotBookingAktif.length+' nomor tersedia untuk jenis PHD dan tahun '+tanggal.slice(0,4)+'. Nomor terpakai atau dibooking disembunyikan.'
      : 'Tidak ada nomor tersedia pada rentang tampilan. Hubungi admin untuk pemeriksaan nomor tahun ini.';
    aturBatasTanggalBooking();
  }catch(error){
    if(token!==permintaanSlotBooking)return;
    bookingNomorProduk.replaceChildren();const o=document.createElement('option');o.value='';o.textContent='Nomor tidak dapat dimuat';bookingNomorProduk.appendChild(o);
    document.getElementById('infoNomorBooking').textContent=error.message;
    aturBatasTanggalBooking();
  }
}

bookingNomorProduk.addEventListener('change',aturBatasTanggalBooking);
document.getElementById('bookingJenis').addEventListener('change',()=>perbaruiPilihanNomorBooking());
bookingTanggal.addEventListener('change',()=>perbaruiPilihanNomorBooking(bookingNomorProduk.value));

const DEFAULT_INFO_REGISTER_BOOKING =
  'Opsional. Bisa diisi sekarang atau nanti saat mengubah booking ke SK Selesai. Jika nomor register ditemukan, Asal Dinas dan Judul akan terisi otomatis dan tetap bisa diedit.';
const bookingRegisterInputEl = document.getElementById('bookingRegisterInput');
const bookingDinasInputEl = document.getElementById('bookingDinas');
const bookingJudulInputEl = document.getElementById('bookingJudul');
const infoRegisterBookingEl = document.getElementById('infoRegisterBooking');

function isiOtomatisBookingDariRegister() {
  const register = String(bookingRegisterInputEl.value || '').trim();
  if (!register) {
    if (infoRegisterBookingEl) {
      infoRegisterBookingEl.textContent = DEFAULT_INFO_REGISTER_BOOKING;
      infoRegisterBookingEl.style.color = '#52647c';
    }
    return;
  }
  const baris = Array.isArray(cachePermohonan)
    ? cachePermohonan.find(item => String(item[0] || '').trim() === register)
    : null;
  if (!baris) {
    if (infoRegisterBookingEl) {
      infoRegisterBookingEl.textContent =
        'Nomor register ' + register + ' tidak ditemukan di Permohonan Koreksi. Silakan isi Asal Dinas dan Judul secara manual.';
      infoRegisterBookingEl.style.color = '#9a5a00';
    }
    return;
  }
  const asalDinas = String(baris[2] || '').trim();
  const judul = String(baris[6] || '').trim();
  if (asalDinas) bookingDinasInputEl.value = asalDinas;
  if (judul) bookingJudulInputEl.value = judul;
  if (infoRegisterBookingEl) {
    infoRegisterBookingEl.textContent =
      'Data ditemukan dari Nomor Register ' + register + '. Asal Dinas dan Judul diisi otomatis (tetap bisa diedit).';
    infoRegisterBookingEl.style.color = '#167044';
  }
}

if (bookingRegisterInputEl) {
  bookingRegisterInputEl.addEventListener('input', isiOtomatisBookingDariRegister);
  bookingRegisterInputEl.addEventListener('change', isiOtomatisBookingDariRegister);
}

document.getElementById('btnTambahBooking').addEventListener('click', () => {
  formBooking.reset();
  document.getElementById('bookingKodeEdit').value = '';
  document.getElementById('bookingRegisterInput').value = '';
  if (infoRegisterBookingEl) {
    infoRegisterBookingEl.textContent = DEFAULT_INFO_REGISTER_BOOKING;
    infoRegisterBookingEl.style.color = '#52647c';
  }
  document.getElementById('judulDialogBooking').textContent = 'Tambah Booking Tanggal';
  pesanBooking.textContent = '';
  perbaruiPilihanNomorBooking();
  dialogBooking.showModal();
});

function bukaEditBooking(baris) {
  formBooking.reset();
  document.getElementById('bookingKodeEdit').value = String(baris[0] || '');
  document.getElementById('judulDialogBooking').textContent = 'Edit Booking Tanggal';
  document.getElementById('bookingRegisterInput').value = String(baris[6] || '').trim();
  if (infoRegisterBookingEl) {
    infoRegisterBookingEl.textContent = DEFAULT_INFO_REGISTER_BOOKING;
    infoRegisterBookingEl.style.color = '#52647c';
  }
  document.getElementById('bookingJenis').value = String(baris[2] || '');
  document.getElementById('bookingDinas').value = String(baris[3] || '');
  document.getElementById('bookingJudul').value = String(baris[4] || '');
  const tanggal = tanggalUntukInput(baris[5]);
  if (tanggal === null) { alert('Format tanggal booking tidak dikenali. Periksa tab BOOKING TANGGAL.'); return; }
  bookingTanggal.value = tanggal;
  document.getElementById('bookingCatatan').value = String(baris[8] || '');
  pesanBooking.textContent = '';
  dialogBooking.showModal();
  perbaruiPilihanNomorBooking(nomorBookingBarisUI(baris));
}

document.getElementById('batalBooking').addEventListener('click', () => dialogBooking.close());

formBooking.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = {
    nomorRegister: document.getElementById('bookingRegisterInput').value.trim(),
    jenisPHD: document.getElementById('bookingJenis').value,
    asalDinas: document.getElementById('bookingDinas').value.trim(),
    judulProdukHukum: document.getElementById('bookingJudul').value.trim(),
    tanggalBooking: document.getElementById('bookingTanggal').value,
    nomorProdukHukum: Number(document.getElementById('bookingNomorProduk').value),
    catatan: document.getElementById('bookingCatatan').value.trim()
  };

  const kodeEdit = document.getElementById('bookingKodeEdit').value.trim();
  simpanBooking.disabled = true;
  pesanBooking.textContent = kodeEdit ? 'Memperbarui booking...' : 'Menyimpan booking...';
  try {
    const hasil = kodeEdit
      ? await window.api.editBooking({...data, kodeBooking:kodeEdit})
      : await window.api.simpanBooking(data);
    if (!hasil || !hasil.success) throw new Error(hasil?.message || 'Booking gagal disimpan.');
    dialogBooking.close();
    await tampilkanRegister('booking', { forceRefresh: true });
    document.getElementById('statusRegister').textContent =
      (kodeEdit ? 'Booking berhasil diperbarui. ' : 'Booking berhasil disimpan dengan kode ' + hasil.kodeBooking + '. ') +
      document.getElementById('statusRegister').textContent;
  } catch (error) {
    pesanBooking.textContent = error.message;
  } finally {
    simpanBooking.disabled = false;
  }
});

let modeIsiBookingSK = false;

function bukaStatusBooking(baris, isiSKLangsung = false) {
  modeIsiBookingSK = Boolean(isiSKLangsung);
  bookingAktif = {
    kodeBooking: String(baris[0] || ''),
    jenisPHD: String(baris[2] || ''),
    nomorProdukHukum: nomorBookingBarisUI(baris),
    tanggalBooking: String(baris[5] || ''),
    nomorRegister: String(baris[6] || '').trim(),
    status: String(baris[7] || '')
  };
  formStatusBooking.reset();
  pesanStatusBooking.textContent = '';
  document.getElementById('statusBookingKode').value = bookingAktif.kodeBooking;
  document.getElementById('statusBookingNomor').value = bookingAktif.nomorProdukHukum || '';
  document.getElementById('statusBookingTanggal').value = tanggalMonitorTampil(bookingAktif.tanggalBooking);
  const infoNomorBooking = document.getElementById('infoNomorBookingStatus');
  if (infoNomorBooking) {
    infoNomorBooking.textContent = bookingAktif.nomorProdukHukum
      ? 'Nomor penetapan ' + bookingAktif.nomorProdukHukum + ' sudah tercatat pada booking.'
      : 'Nomor penetapan belum tercatat. Isi nomor yang sah pada kolom NOMOR PRODUK HUKUM (J) atau catatan booking sebelum mengisi SK.';
    infoNomorBooking.style.color = bookingAktif.nomorProdukHukum ? '#64748b' : '#a12626';
  }
  document.getElementById('dialogStatusBooking').querySelector('h2').textContent = modeIsiBookingSK ? 'Isi Data SK Selesai dari Booking' : 'Proses Booking';
  document.getElementById('statusBookingFieldGroup').hidden = modeIsiBookingSK;
  document.getElementById('simpanStatusBooking').textContent = modeIsiBookingSK ? 'SIMPAN KE SK SELESAI' : 'SIMPAN STATUS';
  document.getElementById('bookingNomorRegisterManual').value = '';

  const pilihanRegister = document.getElementById('bookingNomorRegister');
  pilihanRegister.replaceChildren();
  const opsiAwal = document.createElement('option');
  opsiAwal.value = '';
  opsiAwal.textContent = 'Pilih nomor register';
  pilihanRegister.appendChild(opsiAwal);

  const sudahTerhubung = new Set(
    cacheBooking
      .filter(item => String(item[0]) !== bookingAktif.kodeBooking &&
        String(item[7] || '').toUpperCase() === 'BERKAS DITERIMA')
      .map(item => String(item[6] || '').trim())
  );
  const sudahAdaDiSK = new Set(cacheSKSelesai.map(item => String(item[0] || '').trim()));

  cachePermohonan
    .filter(item => String(item[5] || '').trim().toUpperCase() === bookingAktif.jenisPHD.toUpperCase())
    .filter(item => {
      const reg = String(item[0] || '').trim();
      const registerSaatIni = reg === bookingAktif.nomorRegister;
      return (!sudahTerhubung.has(reg) && !sudahAdaDiSK.has(reg)) || registerSaatIni;
    })
    .forEach(item => {
      const option = document.createElement('option');
      option.value = String(item[0] || '');
      option.textContent = 'Register ' + item[0] + ' — ' + (item[2] || '') + ' — ' + (item[6] || '');
      pilihanRegister.appendChild(option);
    });

  if (bookingAktif.nomorRegister) {
    pilihanRegister.value = bookingAktif.nomorRegister;
    if (pilihanRegister.value !== bookingAktif.nomorRegister) {
      document.getElementById('bookingNomorRegisterManual').value = bookingAktif.nomorRegister;
    }
  }
  statusBookingBaru.value = modeIsiBookingSK ? 'BERKAS DITERIMA' : '';
  bagianRegisterBooking.hidden = !modeIsiBookingSK && statusBookingBaru.value !== 'BERKAS DITERIMA';
  bagianAlasanBooking.hidden = true;
  aturFormStatusBooking();
  dialogStatusBooking.showModal();
}

function aturFormStatusBooking() {
  const status = statusBookingBaru.value;
  bagianRegisterBooking.hidden = status !== 'BERKAS DITERIMA';
  bagianAlasanBooking.hidden = status !== 'DIBATALKAN';
  document.getElementById('bookingNomorRegister').required = false;
  document.getElementById('bookingNomorRegisterManual').required = false;
  document.getElementById('bookingAlasan').required = status === 'DIBATALKAN';
}
statusBookingBaru.addEventListener('change', aturFormStatusBooking);
document.getElementById('bookingNomorRegister').addEventListener('change', event => {
  if (event.target.value) document.getElementById('bookingNomorRegisterManual').value = '';
});
document.getElementById('bookingNomorRegisterManual').addEventListener('input', event => {
  if (event.target.value.trim()) document.getElementById('bookingNomorRegister').value = '';
});
document.getElementById('batalStatusBooking').addEventListener('click', () => dialogStatusBooking.close());

formStatusBooking.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!bookingAktif) return;
  const status = statusBookingBaru.value;
  const alasan = document.getElementById('bookingAlasan').value.trim();
  const pilihanRegister = document.getElementById('bookingNomorRegister').value.trim();
  const registerManual = document.getElementById('bookingNomorRegisterManual').value.trim();
  if (registerManual && pilihanRegister && registerManual !== pilihanRegister) {
    pesanStatusBooking.textContent = 'Pilih salah satu cara pengisian register. Hapus salah satu jika nilainya berbeda.';
    return;
  }
  const nomorRegisterDipilih = registerManual || pilihanRegister;
  if (status === 'BERKAS DITERIMA' && !/^[1-9]\d*(?:\/\d{4})?$/.test(nomorRegisterDipilih)) {
    pesanStatusBooking.textContent = 'Pilih register dari daftar atau masukkan nomor register yang sudah terdaftar.';
    return;
  }
  if (modeIsiBookingSK && bookingAktif.nomorRegister && nomorRegisterDipilih !== bookingAktif.nomorRegister) {
    if (!confirm('Register booking akan diubah dari ' + bookingAktif.nomorRegister + ' menjadi ' + nomorRegisterDipilih + '. Lanjutkan?')) return;
  }
  const data = {
    kodeBooking: bookingAktif.kodeBooking,
    statusBooking: status,
    nomorRegister: nomorRegisterDipilih,
    alasanPembatalan: alasan,
    catatan: document.getElementById('bookingCatatanStatus').value.trim()
  };
  const tombol = document.getElementById('simpanStatusBooking');
  tombol.disabled = true;
  pesanStatusBooking.textContent = 'Memperbarui status booking...';
  try {
    const hasil = await window.api.ubahStatusBooking(data);
    if (!hasil || !hasil.success) throw new Error(hasil?.message || 'Status booking gagal diperbarui.');
    dialogStatusBooking.close();
    const dariMenuSK = modeIsiBookingSK;
    const kembaliKe = dariMenuSK ? (tabMenuAktif === 'skSekda' ? 'skSekda' : 'skSelesai') : 'booking';
    modeIsiBookingSK = false;
    await tampilkanRegister(kembaliKe, { forceRefresh: true });
    document.getElementById('statusRegister').textContent = hasil.message ||
      (dariMenuSK ? 'Data SK berhasil dilengkapi.' : 'Status booking berhasil diperbarui.');
  } catch (error) {
    pesanStatusBooking.textContent = error.message;
  } finally {
    tombol.disabled = false;
  }
});

/****************************************
 * TAHAP 9C - FORM SK SELESAI DAN PENOMORAN
 ****************************************/
const dialogSKSelesai = document.getElementById('dialogSKSelesai');
const formSKSelesai = document.getElementById('formSKSelesai');
const pesanSKSelesai = document.getElementById('pesanSKSelesai');
const pilihRegisterSK = document.getElementById('skNomorRegister');
const jenisSKInput = document.getElementById('skJenisPHD');
const nomorSKInput = document.getElementById('skNomorProduk');
const tanggalSKInput = document.getElementById('skTanggalPenetapan');
const judulSKInput = document.getElementById('skJudulProduk');
let infoPenomoranSKAktif = null;

function jenisSKDiizinkan(jenis) {
  const normal = String(jenis || '').trim().toUpperCase();
  return normal === 'SURAT KEPUTUSAN BUPATI' ||
    normal === 'SURAT KEPUTUSAN SEKRETARIS DAERAH';
}

function formatTanggalRingkasSK(iso) {
  const teks = String(iso || '').trim();
  const m = teks.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : teks;
}

async function perbaruiInfoPenomoranSK() {
  const register = String(pilihRegisterSK.value || '').trim();
  const baris = cachePermohonan.find(item => String(item[0] || '').trim() === register);
  const jenis = baris ? String(baris[5] || '').trim().toUpperCase() : '';
  const tanggalDipilih = String(tanggalSKInput.value || '').trim();
  const tahun = tanggalDipilih && /^\d{4}-/.test(tanggalDipilih)
    ? Number(tanggalDipilih.slice(0, 4))
    : new Date().getFullYear();

  infoPenomoranSKAktif = null;
  nomorSKInput.removeAttribute('min');
  tanggalSKInput.removeAttribute('min');
  tanggalSKInput.removeAttribute('max');

  if (!jenisSKDiizinkan(jenis)) {
    document.getElementById('infoNomorSK').textContent = 'Pilih register SK Bupati atau SK Sekretaris Daerah.';
    document.getElementById('infoTanggalSK').textContent = 'Tanggal akan divalidasi berdasarkan urutan jenis PHD dan tahun yang dipilih.';
    return;
  }

  document.getElementById('infoNomorSK').textContent = 'Memeriksa nomor berikutnya...';
  try {
    const hasil = await window.api.infoPenomoranSK({jenisPHD:jenis, tahun:tahun});
    if (!hasil || !hasil.success) throw new Error(hasil?.message || 'Informasi penomoran tidak tersedia.');
    infoPenomoranSKAktif = hasil.info;
    // Jangan kunci min HTML ke nomorBerikutnya agar pengguna tetap bisa mengisi
    // nomor kosong/celah lebih kecil (mis. nomor 1 atau 2 saat nomor 3 sudah ada);
    // validasi ketersediaan nomor dan urutan tanggal tetap dilakukan oleh Code.gs.
    nomorSKInput.min = '1';
    document.getElementById('infoNomorSK').textContent =
      'Nomor berikutnya untuk ' + jenis + ' tahun ' + tahun + ': ' + hasil.info.nomorBerikutnya +
      '. Nomor tetap Anda input manual dan akan divalidasi saat disimpan.';

    // Jangan kunci min/max HTML ke satu nomor saran (mis. nomor kosong lama di awal tahun),
    // agar pengguna tetap bisa mengisi nomor manual lebih besar (mis. 344) dan divalidasi oleh Code.gs.
    tanggalSKInput.removeAttribute('min');
    tanggalSKInput.removeAttribute('max');
    const batasBawah = hasil.info.tanggalMinimal
      ? 'Minimal ' + formatTanggalRingkasSK(hasil.info.tanggalMinimal)
      : 'Tidak ada batas tanggal bawah';
    const batasAtas = hasil.info.tanggalMaksimal
      ? 'Maksimal ' + formatTanggalRingkasSK(hasil.info.tanggalMaksimal)
      : 'Tidak ada batas tanggal atas';
    document.getElementById('infoTanggalSK').textContent =
      'Rentang untuk nomor saran ' + hasil.info.nomorBerikutnya + ': ' + batasBawah + ', ' + batasAtas +
      '. Jika mengisi nomor manual lain (mis. setelah nomor terakhir), tanggal tetap divalidasi otomatis saat disimpan.';
  } catch (error) {
    document.getElementById('infoNomorSK').textContent = error.message;
    document.getElementById('infoTanggalSK').textContent = 'Periksa koneksi aplikasi dan data penomoran.';
  }
}

function isiDetailRegisterSK() {
  const register = String(pilihRegisterSK.value || '').trim();
  const baris = cachePermohonan.find(item => String(item[0] || '').trim() === register);
  jenisSKInput.value = baris ? String(baris[5] || '') : '';
  judulSKInput.value = baris ? String(baris[6] || '') : '';

  const booking = cacheBooking.find(item =>
    String(item[6] || '').trim() === register &&
    String(item[7] || '').trim().toUpperCase() === 'BERKAS DITERIMA'
  );
  const infoBookingEl = document.getElementById('infoBookingSK');
  infoBookingEl.replaceChildren();
  if (booking) {
    infoBookingEl.textContent = 'Booking terkait: ' + String(booking[0] || '') + ' — tanggal booking ' + String(booking[5] || '') + '.';
  } else if (baris) {
    const normTeks = v => String(v || '').trim().toUpperCase().replace(/\s+/g, ' ');
    const jenisReg = normTeks(baris[5]);
    const dinasReg = normTeks(baris[2]);
    const judulReg = normTeks(baris[6]);

    const kandidatList = cacheBooking
      .filter(item =>
        String(item[7] || '').trim().toUpperCase() === 'MENUNGGU BERKAS' &&
        normTeks(item[2]) === jenisReg
      )
      .map(item => {
        const dinasBk = normTeks(item[3]);
        const judulBk = normTeks(item[4]);
        let skor = 0;
        if (judulReg && judulBk && judulReg === judulBk) skor += 100;
        else if (judulReg && judulBk && (judulReg.includes(judulBk) || judulBk.includes(judulReg))) skor += 60;
        if (dinasReg && dinasBk && dinasReg === dinasBk) skor += 30;
        return { item, skor };
      })
      .filter(x => x.skor >= 30)
      .sort((a, b) => b.skor - a.skor);

    if (kandidatList.length > 0) {
      const top = kandidatList[0].item;
      const kodeBk = String(top[0] || '').trim();
      const nomorBk = nomorBookingBarisUI(top);
      const tglBk = tanggalMonitorTampil(top[5]);
      const judulBk = String(top[4] || '').trim();

      const kotak = document.createElement('div');
      kotak.style.cssText = 'margin-top:6px;padding:7px 9px;background:#fffbeb;border:1px solid #d97706;color:#78350f;font-size:12px;';

      const pesan = document.createElement('div');
      pesan.textContent = 'Ditemukan booking aktif yang cocok: ' + kodeBk +
        (nomorBk ? ' (No. SK ' + nomorBk : '') +
        (tglBk ? (nomorBk ? ', tgl ' : ' (tgl ') + tglBk + ')' : (nomorBk ? ')' : '')) +
        (judulBk ? ' — ' + judulBk : '') + '.';
      kotak.appendChild(pesan);

      const tombol = document.createElement('button');
      tombol.type = 'button';
      tombol.textContent = 'GUNAKAN BOOKING INI';
      tombol.style.cssText = 'margin-top:6px;width:auto;padding:4px 10px;cursor:pointer;';
      tombol.addEventListener('click', () => {
        dialogSKSelesai.close();
        bukaStatusBooking(top, true);
        const selReg = document.getElementById('bookingNomorRegister');
        const manReg = document.getElementById('bookingNomorRegisterManual');
        if (selReg) selReg.value = register;
        if (manReg && (!selReg || selReg.value !== register)) manReg.value = register;
      });
      kotak.appendChild(tombol);
      infoBookingEl.appendChild(kotak);
    } else {
      infoBookingEl.textContent = 'Register ini tidak memiliki booking aktif yang terhubung.';
    }
  } else {
    infoBookingEl.textContent = 'Register ini tidak memiliki booking aktif yang terhubung.';
  }
  perbaruiInfoPenomoranSK();
}

async function bukaTambahSKSelesai() {
  formSKSelesai.reset();
  pesanSKSelesai.textContent = '';
  jenisSKInput.value = '';
  judulSKInput.value = '';
  document.getElementById('infoBookingSK').textContent = '';
  pilihRegisterSK.replaceChildren();
  const awal = document.createElement('option');
  awal.value = '';
  awal.textContent = 'Pilih nomor register';
  pilihRegisterSK.appendChild(awal);

  try {
    const hasil = await window.api.ambilDataRegister();
    if (!hasil || !hasil.success) throw new Error(hasil?.message || 'Data register tidak dapat dimuat.');
    cachePermohonan = hasil.permohonan || [];
    cacheBooking = hasil.booking || [];
    cacheSKSelesai = hasil.skSelesai || [];

    const sudahAda = new Set(cacheSKSelesai.map(item => String(item[0] || '').trim()));
    const registerTersedia = cachePermohonan
      .filter(item => jenisSKDiizinkan(item[5]))
      .filter(item => !sudahAda.has(String(item[0] || '').trim()));

    registerTersedia.forEach(item => {
      const option = document.createElement('option');
      option.value = String(item[0] || '');
      option.textContent = 'Register ' + item[0] + ' — ' + item[2] + ' — ' + item[6];
      pilihRegisterSK.appendChild(option);
    });
    if (!registerTersedia.length) {
      pesanSKSelesai.textContent = 'Tidak ada register SK Bupati atau SK Sekda yang belum dicatat pada menu SK SELESAI.';
    }
    dialogSKSelesai.showModal();
  } catch (error) {
    pesanSKSelesai.textContent = 'Gagal memuat daftar register: ' + error.message;
    dialogSKSelesai.showModal();
  }
}

document.getElementById('btnTambahSKSelesai').addEventListener('click', bukaTambahSKSelesai);
pilihRegisterSK.addEventListener('change', isiDetailRegisterSK);
tanggalSKInput.addEventListener('change', perbaruiInfoPenomoranSK);
document.getElementById('batalSKSelesai').addEventListener('click', () => dialogSKSelesai.close());

formSKSelesai.addEventListener('submit', async event => {
  event.preventDefault();
  const data = {
    nomorRegister: pilihRegisterSK.value,
    nomorProdukHukum: nomorSKInput.value.trim(),
    tanggalPenetapan: tanggalSKInput.value
  };
  const tombol = document.getElementById('simpanSKSelesai');
  tombol.disabled = true;
  pesanSKSelesai.textContent = 'Memeriksa urutan nomor dan tanggal, kemudian menyimpan...';
  try {
    const hasil = await window.api.simpanSKSelesai(data);
    if (!hasil || !hasil.success) throw new Error(hasil?.message || 'Data SK gagal disimpan.');
    dialogSKSelesai.close();
    await tampilkanRegister(tabMenuAktif === 'skSekda' ? 'skSekda' : 'skSelesai', { forceRefresh: true });
    document.getElementById('statusRegister').textContent =
      'SK berhasil dicatat. Register ' + hasil.nomorRegister + ', nomor produk hukum ' +
      hasil.nomorProdukHukum + ', tanggal ' + formatTanggalRingkasSK(hasil.tanggalPenetapan) +
      '. Checkbox tanda tangan masih belum dicentang.';
  } catch (error) {
    pesanSKSelesai.textContent = error.message;
  } finally {
    tombol.disabled = false;
  }
 });

/****************************************
 * TAHAP 9D - EDIT TANGGAL PENETAPAN SK
 ****************************************/

function tanggalSKKeISO(nilai) {
  const teks = String(nilai || '').trim();
  let m = teks.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
  m = teks.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? teks : '';
}

function bukaEditTanggalSK(baris) {
  const register = String(baris[0] || '').trim();
  const registerData = cachePermohonan.find(item => String(item[0] || '').trim() === register);
  if (!registerData) {
    alert('Data register tidak ditemukan. Muat ulang data SK Selesai.');
    return;
  }

  skTanggalAktif = {
    nomorRegister: register,
    sudahDitandatangani: checkboxSKDicentang(baris[4])
  };
  formEditTanggalSK.reset();
  pesanEditTanggalSK.textContent = '';
  document.getElementById('editTanggalSKRegister').value = register;
  document.getElementById('editTanggalSKJenis').value = String(registerData[5] || '');
  document.getElementById('editTanggalSKNomor').value = String(baris[1] || '');
  document.getElementById('editTanggalSKJudul').value = String(baris[3] || registerData[6] || '');
  document.getElementById('editTanggalSKSaatIni').value = String(baris[2] || '');
  document.getElementById('editTanggalSKBaru').value = tanggalSKKeISO(baris[2]);
  const alasanInput = document.getElementById('editTanggalSKAlasan');
  alasanInput.required = skTanggalAktif.sudahDitandatangani;
  document.getElementById('infoEditTanggalSK').textContent = skTanggalAktif.sudahDitandatangani
    ? 'SK sudah ditandatangani. Alasan perubahan wajib diisi minimal 5 karakter dan akan masuk riwayat.'
    : 'Tanggal diperiksa terhadap nomor yang lebih rendah dan lebih tinggi pada jenis PHD dan tahun terkait. Tanggal sama diperbolehkan.';
  dialogEditTanggalSK.showModal();
}

document.getElementById('batalEditTanggalSK').addEventListener('click', () => dialogEditTanggalSK.close());

formEditTanggalSK.addEventListener('submit', async event => {
  event.preventDefault();
  if (!skTanggalAktif) return;

  const tanggalBaru = document.getElementById('editTanggalSKBaru').value;
  const alasan = document.getElementById('editTanggalSKAlasan').value.trim();
  if (!tanggalBaru) {
    pesanEditTanggalSK.textContent = 'Pilih tanggal penetapan yang baru.';
    return;
  }
  if (skTanggalAktif.sudahDitandatangani && alasan.length < 5) {
    pesanEditTanggalSK.textContent = 'SK sudah ditandatangani. Alasan perubahan wajib diisi minimal 5 karakter.';
    return;
  }

  const konfirmasi = 'Ubah tanggal penetapan register ' + skTanggalAktif.nomorRegister +
    ' menjadi ' + formatTanggalRingkasSK(tanggalBaru) +
    '? Perubahan akan dicatat pada tab RIWAYAT PERUBAHAN SK.';
  if (!confirm(konfirmasi)) return;

  const tombol = document.getElementById('simpanEditTanggalSK');
  tombol.disabled = true;
  pesanEditTanggalSK.textContent = 'Memeriksa urutan tanggal dan menyimpan perubahan...';
  try {
    const hasil = await window.api.ubahTanggalPenetapanSK({
      nomorRegister: skTanggalAktif.nomorRegister,
      tanggalPenetapan: tanggalBaru,
      alasan: alasan
    });
    if (!hasil || !hasil.success) throw new Error(hasil?.message || 'Tanggal penetapan gagal diperbarui.');
    dialogEditTanggalSK.close();
    await tampilkanRegister(tabMenuAktif === 'skSekda' ? 'skSekda' : 'skSelesai', { forceRefresh: true });
    document.getElementById('statusRegister').textContent = hasil.message +
      ' Register ' + hasil.nomorRegister + ', nomor SK ' + hasil.nomorProdukHukum +
      ', tanggal baru ' + formatTanggalRingkasSK(hasil.tanggalPenetapan) + '.';
    skTanggalAktif = null;
  } catch (error) {
    pesanEditTanggalSK.textContent = error.message;
  } finally {
    tombol.disabled = false;
  }
});

/****************************************
 * TAHAP 10G - EDIT JUDUL PRODUK HUKUM SK
 ****************************************/

function bukaEditJudulSK(baris) {
  const register = String(baris[0] || '').trim();
  const registerData = cachePermohonan.find(item => String(item[0] || '').trim() === register);
  if (!registerData) {
    alert('Data register tidak ditemukan. Muat ulang menu SK SELESAI.');
    return;
  }

  const judulSK = String(baris[3] || '').trim();
  const judulRegister = String(registerData[6] || '').trim();
  const sudahDitandatangani = checkboxSKDicentang(baris[4]);
  skJudulAktif = {
    nomorRegister: register,
    nomorProdukHukum: String(baris[1] || '').trim(),
    jenisPHD: String(registerData[5] || '').trim(),
    judulSKSaatIni: judulSK,
    judulRegisterSaatIni: judulRegister,
    sudahDitandatangani: sudahDitandatangani
  };

  formEditJudulSK.reset();
  pesanEditJudulSK.textContent = '';
  document.getElementById('editJudulSKRegister').value = register;
  document.getElementById('editJudulSKJenis').value = skJudulAktif.jenisPHD;
  document.getElementById('editJudulSKNomor').value = skJudulAktif.nomorProdukHukum;
  document.getElementById('editJudulSKTanggal').value = String(baris[2] || '');
  document.getElementById('editJudulSKLamaRegister').value = judulRegister;
  document.getElementById('editJudulSKLamaSelesai').value = judulSK;
  document.getElementById('editJudulSKBaru').value = judulSK || judulRegister;
  document.getElementById('editJudulSKPetugas').value = '';
  document.getElementById('editJudulSKAlasan').value = '';

  const bagianKonfirmasi = document.getElementById('konfirmasiJudulSKDitandatangani');
  const cekKonfirmasi = document.getElementById('editJudulSKKonfirmasi');
  bagianKonfirmasi.hidden = !sudahDitandatangani;
  cekKonfirmasi.checked = false;
  cekKonfirmasi.required = sudahDitandatangani;
  document.getElementById('infoEditJudulSK').textContent = sudahDitandatangani
    ? 'PERHATIAN: SK sudah ditandatangani. Perubahan hanya dilanjutkan setelah dasar administrasi diperiksa dan konfirmasi dicentang.'
    : 'Perubahan akan disinkronkan ke PERMOHONAN KOREKSI, SK SELESAI, dan booking aktif. Nomor, tanggal, serta status tanda tangan tidak berubah.';
  dialogEditJudulSK.showModal();
}

document.getElementById('batalEditJudulSK').addEventListener('click', () => {
  dialogEditJudulSK.close();
  skJudulAktif = null;
});

formEditJudulSK.addEventListener('submit', async event => {
  event.preventDefault();
  if (!skJudulAktif) return;

  const judulBaru = document.getElementById('editJudulSKBaru').value.trim();
  const alasan = document.getElementById('editJudulSKAlasan').value.trim();
  const petugas = document.getElementById('editJudulSKPetugas').value.trim();
  const konfirmasiSKDitandatangani = document.getElementById('editJudulSKKonfirmasi').checked;

  if (!judulBaru) {
    pesanEditJudulSK.textContent = 'Judul baru wajib diisi.';
    return;
  }
  if (judulBaru.length > 2000) {
    pesanEditJudulSK.textContent = 'Judul baru maksimal 2.000 karakter.';
    return;
  }
  if (alasan.length < 5) {
    pesanEditJudulSK.textContent = 'Alasan perubahan wajib diisi minimal 5 karakter.';
    return;
  }
  if (skJudulAktif.sudahDitandatangani && !konfirmasiSKDitandatangani) {
    pesanEditJudulSK.textContent = 'Centang konfirmasi perubahan untuk SK yang sudah ditandatangani.';
    return;
  }

  const konfirmasi =
    'Anda akan mengubah judul SK ' + skJudulAktif.nomorProdukHukum +
    ' untuk Register ' + skJudulAktif.nomorRegister + '.\n\n' +
    'Judul baru: ' + judulBaru + '\n\n' +
    'PERMOHONAN KOREKSI, SK SELESAI, dan booking aktif akan disinkronkan. ' +
    'Nomor SK, tanggal penetapan, dan status tanda tangan tidak berubah.\n\nLanjutkan?';
  if (!confirm(konfirmasi)) return;

  const tombol = document.getElementById('simpanEditJudulSK');
  tombol.disabled = true;
  pesanEditJudulSK.textContent = 'Menyinkronkan judul dan mencatat riwayat perubahan...';
  try {
    const hasil = await window.api.ubahJudulProdukHukumSK({
      nomorRegister: skJudulAktif.nomorRegister,
      judulBaru: judulBaru,
      judulSKSaatIni: skJudulAktif.judulSKSaatIni,
      judulRegisterSaatIni: skJudulAktif.judulRegisterSaatIni,
      alasan: alasan,
      petugas: petugas,
      konfirmasiSKDitandatangani: konfirmasiSKDitandatangani
    });
    if (!hasil || !hasil.success) throw new Error(hasil?.message || 'Judul produk hukum gagal diperbarui.');

    dialogEditJudulSK.close();
    await tampilkanRegister(tabMenuAktif === 'skSekda' ? 'skSekda' : 'skSelesai', { forceRefresh: true });
    document.getElementById('statusRegister').textContent = hasil.message +
      ' Register ' + hasil.nomorRegister + ', nomor SK ' + hasil.nomorProdukHukum +
      (hasil.bookingUpdated ? '. Booking terkait juga diperbarui.' : '. Tidak ada booking aktif terkait.');
    skJudulAktif = null;
  } catch (error) {
    pesanEditJudulSK.textContent = error.message;
  } finally {
    tombol.disabled = false;
  }
});

/****************************************
 * PENCARIAN DATA REGISTER
 ****************************************/

function cariDataRegister() {
  const input = document.getElementById('cariRegister');
  const kataKunci = input.value.toLowerCase().trim();
  const selectTTD = document.getElementById('filterStatusTTD');
  const filterTTD = selectTTD ? selectTTD.value : 'ALL';
  const status = document.getElementById('statusRegister');
  const monitorSK = document.getElementById('monitorSKSelesai');

  // Pada menu SK SELESAI, pencarian dan filter TTD hanya diterapkan pada tab yang sedang aktif.
  if (monitorSK && !monitorSK.hidden) {
    if (!tabSKAktif) return;

    const targetId = tabSKAktif === 'BUPATI' ? 'monitorSKBupati' : 'monitorSKSekda';
    const target = document.getElementById(targetId);
    const blokTahun = target.querySelectorAll('.monitor-year-block');
    let jumlahBaris = 0;
    let jumlahCocok = 0;

    blokTahun.forEach(blok => {
      const baris = blok.querySelectorAll('tbody tr');
      let cocokDalamBlok = 0;

      baris.forEach(tr => {
        const statusBaris = tr.dataset.statusSk || '';
        const cocokTeks = !kataKunci || tr.textContent.toLowerCase().includes(kataKunci);
        const cocokStatus = filterTTD === 'ALL'
          || (filterTTD === 'UNSIGNED' && statusBaris === 'unsigned')
          || (filterTTD === 'SIGNED' && statusBaris === 'done');
        const cocok = cocokTeks && cocokStatus;
        tr.style.display = cocok ? '' : 'none';
        jumlahBaris++;
        if (cocok) {
          jumlahCocok++;
          cocokDalamBlok++;
        }
      });

      blok.hidden = cocokDalamBlok === 0;
    });

    if (kataKunci || filterTTD !== 'ALL') {
      const labelFilter = filterTTD === 'UNSIGNED'
        ? ' • Belum Ditandatangani'
        : filterTTD === 'SIGNED'
          ? ' • Sudah Ditandatangani'
          : '';
      status.textContent = 'Hasil filter' + labelFilter + ': ' + jumlahCocok + ' dari ' + jumlahBaris +
        ' nomor pada tab ' + (tabSKAktif === 'BUPATI' ? 'SK BUPATI' : 'SK SEKRETARIS DAERAH') + '.';
    } else {
      status.textContent = status.dataset.defaultText ||
        'Pencarian dikosongkan. Seluruh data pada tab aktif ditampilkan.';
    }
    return;
  }

  // Pada menu PERMOHONAN dan BOOKING, pencarian selalu memindai SELURUH baris.
  // Saat pencarian kosong di menu Permohonan, hanya tampilkan 50 data terbaru dulu agar ringan.
  const baris = document.querySelectorAll('#isiRegister tr');
  const sedangPermohonan = tabMenuAktif === 'permohonan';
  const batasAktif = (sedangPermohonan && !kataKunci && !tampilSemuaPermohonan)
    ? batasBarisPermohonan
    : baris.length;
  let jumlahTampil = 0;

  baris.forEach((tr, idx) => {
    let cocok;
    if (kataKunci) {
      cocok = tr.textContent.toLowerCase().includes(kataKunci);
    } else {
      cocok = idx < batasAktif;
    }
    tr.style.display = cocok ? '' : 'none';
    if (cocok) jumlahTampil++;
  });

  const barBatas = document.getElementById('barBatasPermohonan');
  const teksBatas = document.getElementById('teksBatasPermohonan');
  const btnTambah50 = document.getElementById('btnTampilTambah50');
  if (barBatas && teksBatas) {
    if (sedangPermohonan && !kataKunci && baris.length > batasAktif) {
      const sisa = baris.length - batasAktif;
      teksBatas.textContent = 'Menampilkan ' + batasAktif + ' dari ' + baris.length + ' permohonan terbaru (' + sisa + ' lainnya disembunyikan agar cepat dibuka).';
      if (btnTambah50) btnTambah50.textContent = sisa < 50 ? ('Tampilkan ' + sisa + ' lagi') : 'Tampilkan 50 lagi';
      barBatas.hidden = false;
    } else {
      barBatas.hidden = true;
    }
  }

  if (kataKunci) {
    status.textContent = 'Hasil pencarian: ' + jumlahTampil + ' dari ' + baris.length + ' data.';
  } else if (sedangPermohonan && baris.length > batasAktif) {
    status.textContent = 'Menampilkan ' + batasAktif + ' dari ' + baris.length + ' permohonan terbaru. Ketik di kotak pencarian untuk mencari seluruh data.';
  } else {
    status.textContent = status.dataset.defaultText ||
      'Jumlah data: ' + jumlahTampil;
  }
}

document.getElementById('cariRegister')
  .addEventListener('input', () => {
    if (tabMenuAktif && statePerTab[tabMenuAktif]) {
      statePerTab[tabMenuAktif].query = document.getElementById('cariRegister').value;
    }
    cariDataRegister();
  });

const elFilterStatusTTD = document.getElementById('filterStatusTTD');
if (elFilterStatusTTD) {
  elFilterStatusTTD.addEventListener('change', () => {
    if (tabMenuAktif && statePerTab[tabMenuAktif]) {
      statePerTab[tabMenuAktif].filterTTD = elFilterStatusTTD.value;
    }
    cariDataRegister();
  });
}

document.getElementById('btnResetCari')
  .addEventListener('click', () => {
    document.getElementById('cariRegister').value = '';
    if (elFilterStatusTTD) elFilterStatusTTD.value = 'ALL';
    if (tabMenuAktif && statePerTab[tabMenuAktif]) {
      statePerTab[tabMenuAktif].query = '';
      if ('filterTTD' in statePerTab[tabMenuAktif]) {
        statePerTab[tabMenuAktif].filterTTD = 'ALL';
      }
    }
    cariDataRegister();
  });

/****************************************
 * TAHAP 5 - EDIT DATA REGISTER
 ****************************************/
const dialogEdit = document.getElementById('dialogEdit');
const formEdit = document.getElementById('formEditRegister');
const statusEdit = document.getElementById('editStatus');
const tujuanEdit = document.getElementById('editTujuan');
const tanggalEdit = document.getElementById('editTanggal');
const pesanEdit = document.getElementById('pesanEdit');
const simpanEdit = document.getElementById('simpanEdit');
const batalEdit = document.getElementById('batalEdit');
const editAsalDinas = document.getElementById('editAsalDinas');
let dataEditAwal = null;
let asalDinasEditAktif = '';

function isiDaftarAsalDinasEdit() {
  const datalist = document.getElementById('daftarAsalDinasEdit');
  if (!datalist) return;
  datalist.replaceChildren();
  const unik = Array.from(new Set(
    cachePermohonan
      .map(item => String(item[2] ?? '').trim())
      .filter(Boolean)
  )).sort((a, b) => a.localeCompare(b, 'id', { sensitivity: 'base' }));
  unik.forEach(nama => {
    const option = document.createElement('option');
    option.value = nama;
    datalist.appendChild(option);
  });
}

function normalizeSkpdText(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ASISTEN_RULES = [
  {
    asisten: 'ASISTEN I',
    patterns: [
      /\bBAGIAN TATA PEMERINTAHAN\b/,
      /\bBAGIAN PEMERINTAHAN\b/,
      /\bBAGIAN HUKUM\b/,
      /\bBAGIAN KESEJAHTERAAN RAKYAT\b/,
      /\bBAGIAN KESRA\b/,
      /\bDINAS KEPENDUDUKAN DAN PENCATATAN SIPIL\b/,
      /\bDISDUKCAPIL\b/,
      /\bDINAS PEMBERDAYAAN MASYARAKAT DAN DESA\b/,
      /\bDPMD\b/,
      /\bDINAS PENDIDIKAN\b/,
      /\bDINAS KESEHATAN\b/,
      /\bRSUD\b/,
      /\bDAMANHURI\b/,
      /\bDINAS SOSIAL\b/,
      /\bSATUAN POLISI PAMONG PRAJA\b/,
      /\bSATPOL PP\b/,
      /\bBADAN KESATUAN BANGSA DAN POLITIK\b/,
      /\bKESBANGPOL\b/,
      /\bBADAN PENANGGULANGAN BENCANA DAERAH\b/,
      /\bBPBD\b/,
      /\bKECAMATAN\b/,
      /\bKELURAHAN\b/,
    ],
  },
  {
    asisten: 'ASISTEN II',
    patterns: [
      /\bBAGIAN PEREKONOMIAN\b/,
      /\bBAGIAN ADMINISTRASI PEMBANGUNAN\b/,
      /\bBAGIAN PENGADAAN BARANG DAN JASA\b/,
      /\bPBJ\b/,
      /\bBADAN PERENCANAAN PEMBANGUNAN\b/,
      /\bBAPPERIDA\b/,
      /\bBAPPEDA\b/,
      /\bDINAS PEKERJAAN UMUM DAN PENATAAN RUANG\b/,
      /\bDPUPR\b/,
      /\bDINAS PERUMAHAN RAKYAT\b/,
      /\bPERKIM\b/,
      /\bDINAS PERHUBUNGAN\b/,
      /\bDISHUB\b/,
      /\bDINAS LINGKUNGAN HIDUP\b/,
      /\bDINAS PERTANIAN\b/,
      /\bDINAS KETAHANAN PANGAN DAN PERIKANAN\b/,
      /\bDINAS PERDAGANGAN\b/,
      /\bDINAS PENANAMAN MODAL\b/,
      /\bDPMPTSP\b/,
      /\bDINAS TENAGA KERJA\b/,
      /\bDINAS PERINDUSTRIAN TENAGA KERJA\b/,
      /\bDINAS KEPEMUDAAN OLAHRAGA\b/,
      /\bDINAS PEMUDA OLAHRAGA\b/,
      /\bDISPORA\b/,
    ],
  },
  {
    asisten: 'ASISTEN III',
    patterns: [
      /\bBAGIAN UMUM\b/,
      /\bBAGIAN ORGANISASI\b/,
      /\bBAGIAN PROTOKOL DAN KOMUNIKASI PIMPINAN\b/,
      /\bPROKOPIM\b/,
      /\bBAGIAN PERENCANAAN DAN KEUANGAN\b/,
      /\bBADAN KEPEGAWAIAN DAN PENGEMBANGAN SUMBER DAYA MANUSIA\b/,
      /\bBKPSDMD\b/,
      /\bBADAN PENGELOLA KEUANGAN DAN ASET DAERAH\b/,
      /\bBPKAD\b/,
      /\bBADAN PENGELOLA PAJAK DAN RETRIBUSI DAERAH\b/,
      /\bBPPRD\b/,
      /\bPENGELOLAAN KEUANGAN DAN PENDAPATAN DAERAH\b/,
      /\bBPKPD\b/,
      /\bDINAS KOMUNIKASI\b/,
      /\bDISKOMINFO\b/,
      /\bDINAS PERPUSTAKAAN DAN KEARSIPAN\b/,
      /\bDISPERSIP\b/,
    ],
  },
];

function asistenDariAsalDinas(asalDinas) {
  const norm = normalizeSkpdText(asalDinas);
  if (!norm) return '';
  for (const rule of ASISTEN_RULES) {
    if (rule.patterns.some((re) => re.test(norm))) {
      return rule.asisten;
    }
  }
  return '';
}

function isiDaftarPeneliti() {

  const daftar = document.getElementById('editPeneliti');

  daftar.replaceChildren();

  const kosong = document.createElement('option');
  kosong.value = '';
  kosong.textContent = 'Pilih Nama Peneliti';

  daftar.appendChild(kosong);

  DAFTAR_PENELITI_RESMI.forEach(nama => {

    const option = document.createElement('option');

    option.value = nama;
    option.textContent = nama;

    daftar.appendChild(option);

  });

}
function tanggalHariIniMakassar() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }

function aturTujuanEdit() {
  const naik = statusEdit.value === 'NAIK KE';
  document.getElementById('bagianTujuan').hidden = !naik;
  tujuanEdit.required = naik;
  if (naik && !tujuanEdit.value) {
    tujuanEdit.value = asistenDariAsalDinas(editAsalDinas ? editAsalDinas.value.trim() : asalDinasEditAktif);
  } if ((statusEdit.value === 'NAIK KE' || statusEdit.value === 'SELESAI DITELITI' || statusEdit.value === 'BATAL') && !tanggalEdit.value) { tanggalEdit.value = tanggalHariIniMakassar(); }
}

function tanggalUntukInput(tanggal) {
  const teks = String(tanggal || '').trim();
  if (!teks) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(teks)) {
    const tahun = Number(teks.slice(0, 4));
    return tahun < 1901 ? '' : teks;
  }
  const m = teks.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const hari = Number(m[1]), bulan = Number(m[2]), tahun = Number(m[3]);
  if (tahun < 1901 || bulan < 1 || bulan > 12 || hari < 1 || hari > 31) return '';
  const cek = new Date(Date.UTC(tahun, bulan - 1, hari));
  if (cek.getUTCFullYear() !== tahun || cek.getUTCMonth() !== bulan - 1 || cek.getUTCDate() !== hari) return null;
  return `${tahun}-${String(bulan).padStart(2,'0')}-${String(hari).padStart(2,'0')}`;
}

function bukaEditRegister(baris) {
  const tanggal = tanggalUntukInput(baris[12]);
  if (tanggal === null) {
    alert('Format tanggal lama tidak dikenali. Periksa kolom M pada spreadsheet.');
    return;
  }
  formEdit.reset();
  pesanEdit.textContent = '';
  dataEditAwal = {
    asalDinas:String(baris[2] ?? ''),
    judulProdukHukum:String(baris[6] ?? ''),
    info:String(baris[10] ?? ''),
    peneliti:String(baris[11] ?? ''),
    tanggal:String(baris[12] ?? ''),
    kontakPeneliti:String(baris[14] ?? '')
  };
  asalDinasEditAktif = dataEditAwal.asalDinas;
  isiDaftarAsalDinasEdit();
  document.getElementById('editRegister').value = baris[0];
  if (editAsalDinas) editAsalDinas.value = dataEditAwal.asalDinas;
  document.getElementById('editJudul').value = dataEditAwal.judulProdukHukum;
  document.getElementById('editKontakPeneliti').value = dataEditAwal.kontakPeneliti;
  document.getElementById('ringkasanEdit').textContent =
    `${baris[2] || ''} — ${baris[6] || ''}`;
  const pilihPeneliti = document.getElementById('editPeneliti');

if (
  dataEditAwal.peneliti &&
  !Array.from(pilihPeneliti.options)
    .some(option => option.value === dataEditAwal.peneliti)
) {
  const option = document.createElement('option');

  option.value = dataEditAwal.peneliti;
  option.textContent = dataEditAwal.peneliti + ' (nama lama)';

  pilihPeneliti.appendChild(option);
}

pilihPeneliti.value = dataEditAwal.peneliti;

  // Jika nama peneliti termasuk dalam daftar resmi, nomor WA otomatis diisi.
  // Jika nama lama belum terdaftar, pertahankan nomor yang sudah tersimpan.
  document.getElementById('editKontakPeneliti').value =
    KONTAK_WA_PENELITI[pilihPeneliti.value] || dataEditAwal.kontakPeneliti || '';

  statusEdit.replaceChildren();
  const naik = dataEditAwal.info.match(/^NAIK KE (ASISTEN I{1,3})$/i);
  const status = naik ? 'NAIK KE' : dataEditAwal.info;
  const pilihan = new Set(['', ...STATUS_EDIT, status]);
  pilihan.forEach(s => {
    const option = document.createElement('option');
    option.value = s;
    option.textContent = s || 'Pilih status';
    statusEdit.appendChild(option);
  });
  statusEdit.value = status;
  tujuanEdit.value = naik ? naik[1].toUpperCase() : '';
  aturTujuanEdit();
  tanggalEdit.value = tanggal;
  if (tanggal && !tanggalEdit.value) {
    alert('Tanggal lama tidak valid. Periksa kolom M pada spreadsheet.');
    return;
  }
  dialogEdit.showModal();
}
// Saat dropdown peneliti berubah, nomor WhatsApp ikut terisi otomatis.
document.getElementById('editPeneliti').addEventListener('change', function() {
  const nomor = KONTAK_WA_PENELITI[this.value] || '';
  document.getElementById('editKontakPeneliti').value = nomor;
});

if (editAsalDinas) {
  editAsalDinas.addEventListener('input', () => {
    asalDinasEditAktif = editAsalDinas.value.trim();
    const ringkasan = document.getElementById('ringkasanEdit');
    if (ringkasan) {
      ringkasan.textContent = `${asalDinasEditAktif} — ${document.getElementById('editJudul').value.trim()}`;
    }
  });
  editAsalDinas.addEventListener('change', () => {
    asalDinasEditAktif = editAsalDinas.value.trim();
    if (statusEdit.value === 'NAIK KE') {
      tujuanEdit.value = asistenDariAsalDinas(asalDinasEditAktif);
    }
  });
}

statusEdit.addEventListener('change', aturTujuanEdit);
batalEdit.addEventListener('click', () => dialogEdit.close());
dialogEdit.addEventListener('cancel', e => {
  if (simpanEdit.disabled) e.preventDefault();
});
formEdit.addEventListener('submit', async e => {
  e.preventDefault();
  const info = statusEdit.value === 'NAIK KE'
    ? 'NAIK KE ' + tujuanEdit.value : statusEdit.value;
  const asalDinasBaru = (editAsalDinas ? editAsalDinas.value : asalDinasEditAktif).trim();
  if (!asalDinasBaru) {
    pesanEdit.textContent = 'Asal Dinas / SKPD wajib diisi.';
    if (editAsalDinas) editAsalDinas.focus();
    return;
  }
  const data = {
    nomorRegister:document.getElementById('editRegister').value,
    asalDinas:asalDinasBaru,
    judulProdukHukum:document.getElementById('editJudul').value.trim(),
    peneliti:document.getElementById('editPeneliti').value.trim(),
    kontakPeneliti:document.getElementById('editKontakPeneliti').value.trim(),
    info, tanggalBerkasNaik:tanggalEdit.value,
    sebelumnya:dataEditAwal
  };
  simpanEdit.disabled = true;
  batalEdit.disabled = true;
  pesanEdit.textContent = 'Menyimpan perubahan...';
  try {
    const hasil = await window.api.editDataRegister(data);
    if (!hasil.success) throw new Error(hasil.message || 'Gagal menyimpan.');
    dialogEdit.close();
    await tampilkanRegister(tabMenuAktif || 'permohonan', { forceRefresh: true });
    const status = document.getElementById('statusRegister');
    status.textContent = 'Perubahan tersimpan. ' + status.textContent;
  } catch (error) {
    pesanEdit.textContent = error.message + ' Jika koneksi terputus, muat ulang register untuk memastikan hasilnya.';
  } finally {
    simpanEdit.disabled = false;
    batalEdit.disabled = false;
  }
});

/****************************************
 * TAHAP 9E - REKAPITULASI SK SELESAI
 * Sumber tanggal: TANGGAL PENETAPAN.
 * Hanya SK dengan status SUDAH DITANDATANGANI yang dihitung.
 ****************************************/
const dialogRekapSKSelesai = document.getElementById('dialogRekapSKSelesai');
const formRekapSKSelesai = document.getElementById('formRekapSKSelesai');
const pesanRekapSKSelesai = document.getElementById('pesanRekapSKSelesai');
const pratinjauRekapSKSelesai = document.getElementById('pratinjauRekapSKSelesai');
const aksiCetakRekap = document.getElementById('aksiCetakRekap');
const areaCetakRekap = document.getElementById('areaCetakRekap');
let dataRekapSKTerakhir = null;

function tanggalHariIniISORekap() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function aturFilterPeriodeRekap() {
  const periode = document.getElementById('rekapPeriode').value;
  document.getElementById('grupRekapHarian').hidden = periode !== 'harian';
  document.getElementById('grupRekapBulanan').hidden = periode !== 'bulanan';
  document.getElementById('grupRekapTahunan').hidden = periode !== 'tahunan';
}

function tanggalISODataRekap(nilai) {
  const teks = String(nilai || '').trim();
  let m = teks.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  let tahun, bulan, hari;
  if (m) {
    hari = Number(m[1]); bulan = Number(m[2]); tahun = Number(m[3]);
  } else {
    m = teks.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return '';
    tahun = Number(m[1]); bulan = Number(m[2]); hari = Number(m[3]);
  }
  const cek = new Date(Date.UTC(tahun, bulan - 1, hari));
  if (cek.getUTCFullYear() !== tahun || cek.getUTCMonth() !== bulan - 1 || cek.getUTCDate() !== hari) return '';
  return `${tahun}-${String(bulan).padStart(2, '0')}-${String(hari).padStart(2, '0')}`;
}

function tanggalIDRekap(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return String(iso || '');
  const bulan = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  return `${Number(m[3])} ${bulan[Number(m[2]) - 1]} ${m[1]}`;
}

function escapeHtmlRekap(nilai) {
  return String(nilai == null ? '' : nilai)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function labelJenisRekap(jenis) {
  const normal = String(jenis || '').trim().toUpperCase();
  if (normal === 'SURAT KEPUTUSAN BUPATI') return 'SK Bupati';
  if (normal === 'SURAT KEPUTUSAN SEKRETARIS DAERAH') return 'SK Sekretaris Daerah';
  return jenis || 'Jenis tidak diketahui';
}

function jenisUrutanRekap(jenis) {
  const normal = String(jenis || '').trim().toUpperCase();
  if (normal === 'SURAT KEPUTUSAN BUPATI') return 1;
  if (normal === 'SURAT KEPUTUSAN SEKRETARIS DAERAH') return 2;
  return 3;
}

function periodeRekapTerpilih() {
  const periode = document.getElementById('rekapPeriode').value;
  if (periode === 'harian') {
    const tanggal = document.getElementById('rekapTanggal').value;
    if (!tanggal) throw new Error('Pilih tanggal penetapan untuk rekap harian.');
    return {periode, kunci:tanggal, label:tanggalIDRekap(tanggal)};
  }
  if (periode === 'bulanan') {
    const bulan = document.getElementById('rekapBulan').value;
    if (!/^\d{4}-\d{2}$/.test(bulan)) throw new Error('Pilih bulan penetapan untuk rekap bulanan.');
    const [tahun, bulanAngka] = bulan.split('-').map(Number);
    const namaBulan = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
    return {periode, kunci:bulan, label:`${namaBulan[bulanAngka - 1]} ${tahun}`};
  }
  const tahun = String(document.getElementById('rekapTahun').value || '').trim();
  if (!/^\d{4}$/.test(tahun) || Number(tahun) < 2000 || Number(tahun) > 2100) {
    throw new Error('Masukkan tahun penetapan yang valid.');
  }
  return {periode, kunci:tahun, label:`Tahun ${tahun}`};
}

function buatHTMLIsiRekap(data) {
  const formatNomorSKTahun = (nomor, tanggalISO) => {
    const num = String(nomor == null ? '' : nomor).trim();
    const tahun = (String(tanggalISO || '').match(/^(\d{4})/) || [])[1] || '';
    if (!num) return '';
    return (tahun && !/tahun\s+\d{4}/i.test(num)) ? `${num} Tahun ${tahun}` : num;
  };
  const baris = data.rows.length
    ? data.rows.map((r, i) => `<tr>
        <td style="text-align:center">${i + 1}</td>
        <td style="text-align:center">${escapeHtmlRekap(formatNomorSKTahun(r.nomorProdukHukum, r.tanggalISO))}</td>
        <td>${escapeHtmlRekap(labelJenisRekap(r.jenisPHD))}</td>
        <td style="text-align:center">${escapeHtmlRekap(tanggalIDRekap(r.tanggalISO))}</td>
        <td>${escapeHtmlRekap(r.asalDinas)}</td>
        <td>${escapeHtmlRekap(r.judulProdukHukum)}</td>
      </tr>`).join('')
    : '<tr><td colspan="6" style="text-align:center;padding:18px">Tidak ada SK yang sudah ditandatangani pada periode ini.</td></tr>';

  return `<div class="rekap-preview">
    <header class="rekap-heading">
      <div class="instansi">BAGIAN HUKUM • KABUPATEN HULU SUNGAI TENGAH</div>
      <h2>REKAPITULASI SURAT KEPUTUSAN SELESAI</h2>
      <div class="periode">Periode: ${escapeHtmlRekap(data.periodeLabel)} • ${escapeHtmlRekap(data.filterJenisLabel)}</div>
    </header>
    <table class="rekap-table">
      <thead><tr>
        <th style="width:5%">NO.</th>
        <th style="width:13%">NOMOR SK</th>
        <th style="width:15%">JENIS PHD</th>
        <th style="width:13%">TANGGAL PENETAPAN</th>
        <th style="width:18%">ASAL DINAS</th>
        <th>JUDUL PRODUK HUKUM</th>
      </tr></thead>
      <tbody>${baris}</tbody>
    </table>
  </div>`;
}

async function tampilkanRekapSKSelesai() {
  let periode;
  try {
    periode = periodeRekapTerpilih();
  } catch (error) {
    pesanRekapSKSelesai.textContent = error.message;
    return;
  }

  const tombol = document.getElementById('btnTampilkanRekap');
  tombol.disabled = true;
  pesanRekapSKSelesai.textContent = 'Mengambil data terbaru dari database...';
  pratinjauRekapSKSelesai.innerHTML = '';
  aksiCetakRekap.hidden = true;
  dataRekapSKTerakhir = null;

  try {
    const hasil = await window.api.ambilDataRegister();
    if (!hasil || !hasil.success) throw new Error(hasil?.message || 'Data register tidak dapat dimuat.');

    const permohonan = hasil.permohonan || [];
    const selesai = hasil.skSelesai || [];
    const petaRegister = new Map(permohonan.map(r => [String(r[0] || '').trim(), r]));
    const jenisFilter = document.getElementById('rekapJenisPHD').value;

    const rows = selesai.map(r => {
      const register = String(r[0] || '').trim();
      const dataRegister = petaRegister.get(register) || [];
      const jenis = String(dataRegister[5] || '').trim().toUpperCase();
      const tanggalISO = tanggalISODataRekap(r[2]);
      return {
        nomorRegister: register,
        nomorProdukHukum: String(r[1] || '').trim(),
        tanggalISO,
        jenisPHD: jenis,
        asalDinas: String(dataRegister[2] || '').trim(),
        judulProdukHukum: String(r[3] || dataRegister[6] || '').trim(),
        sudahDitandatangani: checkboxSKDicentang(r[4])
      };
    }).filter(r => {
      if (!r.nomorRegister || !r.tanggalISO || !r.sudahDitandatangani) return false;
      if (jenisFilter !== 'SEMUA' && r.jenisPHD !== jenisFilter) return false;
      if (periode.periode === 'harian') return r.tanggalISO === periode.kunci;
      if (periode.periode === 'bulanan') return r.tanggalISO.slice(0, 7) === periode.kunci;
      return r.tanggalISO.slice(0, 4) === periode.kunci;
    });

    rows.sort((a, b) => {
      const jenis = jenisUrutanRekap(a.jenisPHD) - jenisUrutanRekap(b.jenisPHD);
      if (jenis !== 0) return jenis;
      const nomorA = Number(a.nomorProdukHukum);
      const nomorB = Number(b.nomorProdukHukum);
      if (Number.isFinite(nomorA) && Number.isFinite(nomorB) && nomorA !== nomorB) return nomorA - nomorB;
      return a.tanggalISO.localeCompare(b.tanggalISO);
    });

    const filterJenisLabel = jenisFilter === 'SEMUA'
      ? 'Semua jenis produk hukum'
      : labelJenisRekap(jenisFilter);
    dataRekapSKTerakhir = {
      rows,
      periode: periode.periode,
      periodeKey: periode.kunci,
      periodeLabel: periode.label,
      filterJenis: jenisFilter,
      filterJenisLabel,
      waktuCetak: new Date().toLocaleString('id-ID')
    };

    const html = buatHTMLIsiRekap(dataRekapSKTerakhir);
    pratinjauRekapSKSelesai.innerHTML = html;
    areaCetakRekap.innerHTML = html;
    areaCetakRekap.hidden = true;
    aksiCetakRekap.hidden = false;
    pesanRekapSKSelesai.textContent = `Rekap berhasil dibuat. Ditemukan ${rows.length} SK yang sudah ditandatangani.`;
  } catch (error) {
    pesanRekapSKSelesai.textContent = 'Gagal membuat rekap: ' + error.message;
  } finally {
    tombol.disabled = false;
  }
}

function unduhRekapSKCSV() {
  if (!dataRekapSKTerakhir) {
    pesanRekapSKSelesai.textContent = 'Tampilkan rekap terlebih dahulu sebelum mengunduh.';
    return;
  }
  const header = ['Nomor Register','Nomor Produk Hukum','Jenis PHD','Tanggal Penetapan','Asal Dinas','Judul Produk Hukum','Status Tanda Tangan'];
  const rows = dataRekapSKTerakhir.rows.map(r => [
    r.nomorRegister,
    r.nomorProdukHukum,
    labelJenisRekap(r.jenisPHD),
    tanggalIDRekap(r.tanggalISO),
    r.asalDinas,
    r.judulProdukHukum,
    'SUDAH DITANDATANGANI'
  ]);
  const csvCell = value => '"' + String(value == null ? '' : value).replace(/"/g, '""') + '"';
  const csv = '\uFEFF' + [header, ...rows].map(row => row.map(csvCell).join(';')).join('\r\n');
  const blob = new Blob([csv], {type:'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Rekap_SK_Selesai_${dataRekapSKTerakhir.periodeKey}_${dataRekapSKTerakhir.filterJenis === 'SEMUA' ? 'Semua' : 'Jenis'}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

document.getElementById('btnRekapSKSelesai').addEventListener('click', () => {
  formRekapSKSelesai.reset();
  const today = tanggalHariIniISORekap();
  document.getElementById('rekapPeriode').value = 'harian';
  document.getElementById('rekapTanggal').value = today;
  document.getElementById('rekapBulan').value = today.slice(0, 7);
  document.getElementById('rekapTahun').value = today.slice(0, 4);
  document.getElementById('rekapJenisPHD').value = 'SEMUA';
  aturFilterPeriodeRekap();
  pesanRekapSKSelesai.textContent = '';
  pratinjauRekapSKSelesai.innerHTML = '';
  areaCetakRekap.innerHTML = '';
  aksiCetakRekap.hidden = true;
  dataRekapSKTerakhir = null;
  dialogRekapSKSelesai.showModal();
});

document.getElementById('rekapPeriode').addEventListener('change', aturFilterPeriodeRekap);
formRekapSKSelesai.addEventListener('submit', event => {
  event.preventDefault();
  tampilkanRekapSKSelesai();
});
document.getElementById('btnTutupRekap').addEventListener('click', () => dialogRekapSKSelesai.close());
document.getElementById('btnUnduhRekapCSV').addEventListener('click', unduhRekapSKCSV);
document.getElementById('btnCetakRekap').addEventListener('click', async () => {
  if (!dataRekapSKTerakhir) {
    pesanRekapSKSelesai.textContent = 'Tampilkan rekap terlebih dahulu sebelum mencetak.';
    return;
  }

  const tombol = document.getElementById('btnCetakRekap');
  const teksAwal = tombol.textContent;
  const jenisNama = dataRekapSKTerakhir.filterJenis === 'SEMUA'
    ? 'Semua_Jenis'
    : (jenisUrutanRekap(dataRekapSKTerakhir.filterJenis) === 1 ? 'SK_Bupati' : 'SK_Sekda');
  const namaFile = `Rekap_SK_Selesai_${dataRekapSKTerakhir.periodeKey}_${jenisNama}`;

  tombol.disabled = true;
  tombol.textContent = 'MENYIAPKAN PDF...';
  pesanRekapSKSelesai.textContent = 'Menyiapkan PDF A4 mendatar...';
  areaCetakRekap.hidden = false;

  try {
    if (!window.api || typeof window.api.exportRekapPDF !== 'function') {
      throw new Error('Fitur ekspor PDF belum tersedia. Tutup dan buka kembali aplikasi setelah memasang pembaruan.');
    }
    const hasil = await window.api.exportRekapPDF(namaFile);
    if (hasil && hasil.canceled) {
      pesanRekapSKSelesai.textContent = 'Penyimpanan PDF dibatalkan.';
    } else if (!hasil || !hasil.success) {
      throw new Error(hasil?.message || 'PDF rekap gagal dibuat.');
    } else if (hasil && hasil.browserPrint) {
      pesanRekapSKSelesai.textContent = 'Dialog cetak browser telah dibuka. Pilih “Simpan sebagai PDF” pada pilihan printer untuk menyimpan rekap.';
    } else {
      pesanRekapSKSelesai.textContent = 'PDF berhasil disimpan: ' + hasil.filePath;
    }
  } catch (error) {
    pesanRekapSKSelesai.textContent = 'Gagal membuat PDF: ' + error.message;
  } finally {
    areaCetakRekap.hidden = true;
    tombol.disabled = false;
    tombol.textContent = teksAwal;
  }
});


/****************************************
 * ROUTING TOMBOL DINAMIS
 * Event delegation menjaga tombol aksi tetap aktif setelah tabel
 * dirender ulang atau diganti dengan data terbaru.
 ****************************************/
document.addEventListener('click', async function(event) {
  const asal = event.target && event.target.closest
    ? event.target
    : (event.target && event.target.parentElement);
  const tombol = asal && asal.closest
    ? asal.closest('button[data-action]')
    : null;

  if (!tombol || tombol.disabled) return;

  const aksi = String(tombol.dataset.action || '');
  const nomorRegister = String(tombol.dataset.register || '').trim();
  const kodeBooking = String(tombol.dataset.bookingCode || '').trim();

  if (![
    'edit-register',
    'cetak-map',
    'edit-tanggal-sk',
    'edit-judul-sk',
    'edit-booking',
    'proses-booking',
    'isi-data-sk'
  ].includes(aksi)) return;

  event.preventDefault();
  event.stopPropagation();

  try {
    if (aksi === 'edit-register') {
      const baris = cachePermohonan.find(r => String(r[0] || '').trim() === nomorRegister);
      if (!baris) throw new Error('Data register tidak ditemukan. Muat ulang tab PERMOHONAN KOREKSI.');
      bukaEditRegister(baris);
      return;
    }

    if (aksi === 'cetak-map') {
      const baris = cachePermohonan.find(r => String(r[0] || '').trim() === nomorRegister);
      if (!baris) throw new Error('Data register tidak ditemukan. Muat ulang tab PERMOHONAN KOREKSI.');
      await bukaPratinjauLembarMap(baris, cacheSKSelesai);
      return;
    }

    if (aksi === 'edit-tanggal-sk' || aksi === 'edit-judul-sk') {
      const baris = cacheSKSelesai.find(r => String(r[0] || '').trim() === nomorRegister);
      if (!baris) throw new Error('Data SK tidak ditemukan. Muat ulang tab SK SELESAI.');
      if (aksi === 'edit-tanggal-sk') bukaEditTanggalSK(baris);
      else bukaEditJudulSK(baris);
      return;
    }

    const booking = cacheBooking.find(r => String(r[0] || '').trim() === kodeBooking);
    if (!booking) throw new Error('Data booking tidak ditemukan. Muat ulang tab BOOKING TANGGAL.');

    if (aksi === 'edit-booking') bukaEditBooking(booking);
    else if (aksi === 'proses-booking') bukaStatusBooking(booking);
    else if (aksi === 'isi-data-sk') bukaStatusBooking(booking, true);

  } catch (error) {
    alert('Tombol tidak dapat dijalankan: ' + (error.message || error));
  }
}, true);

// Buka PERMOHONAN KOREKSI secara otomatis karena merupakan menu yang paling sering digunakan.
 // Data permohonan dan ringkasan peneliti dimuat melalui satu pemanggilan data yang sama.
tampilkanRegister('permohonan');

/****************************************
 * KONTROL POPUP FORM, MENU LAINNYA, DAN BATAS BARIS
 ****************************************/
(function () {
  const dlgForm = document.getElementById('dialogPermohonanBaru');
  const btnOpenForm = document.getElementById('btnBukaFormPermohonan');
  const btnCloseForm = document.getElementById('btnTutupFormPermohonan');
  if (dlgForm && btnOpenForm) {
    btnOpenForm.addEventListener('click', () => {
      if (typeof dlgForm.showModal === 'function') dlgForm.showModal();
      else dlgForm.setAttribute('open', '');
    });
  }
  if (dlgForm && btnCloseForm) {
    btnCloseForm.addEventListener('click', () => dlgForm.close());
  }
  if (dlgForm) {
    dlgForm.addEventListener('click', (event) => {
      if (event.target === dlgForm) dlgForm.close();
    });
  }

  const btnMore = document.getElementById('btnMenuLainnya');
  const panelMore = document.getElementById('panelMenuLainnya');
  if (btnMore && panelMore) {
    const tutupMore = () => {
      panelMore.hidden = true;
      btnMore.setAttribute('aria-expanded', 'false');
    };
    btnMore.addEventListener('click', (event) => {
      event.stopPropagation();
      const akanBuka = panelMore.hidden;
      panelMore.hidden = !akanBuka;
      btnMore.setAttribute('aria-expanded', String(akanBuka));
    });
    panelMore.addEventListener('click', (event) => {
      if (event.target.closest('button, a')) tutupMore();
    });
    document.addEventListener('click', (event) => {
      if (!panelMore.hidden && !panelMore.contains(event.target) && event.target !== btnMore) {
        tutupMore();
      }
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !panelMore.hidden) tutupMore();
    });
  }

  const btnTambah50 = document.getElementById('btnTampilTambah50');
  const btnSemua = document.getElementById('btnTampilSemua');
  if (btnTambah50) {
    btnTambah50.addEventListener('click', () => {
      batasBarisPermohonan += 50;
      cariDataRegister();
    });
  }
  if (btnSemua) {
    btnSemua.addEventListener('click', () => {
      tampilSemuaPermohonan = true;
      cariDataRegister();
    });
  }
})();
