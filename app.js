// Sambungan ke Google Apps Script (database = Google Sheets). Tampilan ada di ui.js.
import { API_URL, NAMA_USAHA, JAM_MASUK, TOLERANSI_MENIT, JAM_KERJA } from './config.js';
import { createUI } from './ui.js';

const K = 'absensi_token';
let token = localStorage.getItem(K) || '', ui;

async function panggil(aksi, data = {}) {
  let res, r;
  try { res = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ aksi, token, ...data }) }); }
  catch (e) { throw Error('Gagal terhubung ke server (' + (e.message || 'tanpa keterangan') + '). Cek internet dan API_URL di config.js.'); }
  try { r = await res.json(); }
  catch { throw Error('Balasan server tidak dikenali (kode ' + res.status + '). Coba lagi. Kalau berulang, buka Apps Script > Executions untuk melihat errornya.'); }
  if (!r.ok) {
    if (r.sesi) { token = ''; localStorage.removeItem(K); ui.tampilLogin('Sesi habis. Silakan masuk lagi.'); }
    throw Error(r.err);
  }
  return r.data;
}
const D = t => t ? new Date(Number(t)) : null;
const slot = x => x && { ...x, t: D(x.t) };
const norm = d => d && { uid: d.uid, nama: d.nama, tgl: d.tgl, masuk: slot(d.masuk), pulang: slot(d.pulang) };

const getPos = () => new Promise((ok, no) => navigator.geolocation
  ? navigator.geolocation.getCurrentPosition(ok, () => no(Error('Lokasi tidak terbaca. Aktifkan GPS dan izinkan akses lokasi.')), { enableHighAccuracy: true, timeout: 15000 })
  : no(Error('Browser ini tidak mendukung GPS.')));

function ambilFoto() {
  return new Promise(async (res, rej) => {
    const d = document.querySelector('#cam'), v = d.querySelector('video');
    let st;
    try { st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } }); }
    catch { return rej(Error('Kamera tidak bisa dibuka. Izinkan akses kamera di browser.')); }
    v.srcObject = st; d.showModal();
    const tutup = () => { st.getTracks().forEach(t => t.stop()); if (d.open) d.close(); };
    d.oncancel = () => { tutup(); rej(Error('Absen dibatalkan.')); };
    document.querySelector('#batal').onclick = () => { tutup(); rej(Error('Absen dibatalkan.')); };
    document.querySelector('#ambil').onclick = () => {
      const c = document.createElement('canvas');
      c.width = 240; c.height = Math.round(240 * v.videoHeight / v.videoWidth);
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      const f = c.toDataURL('image/jpeg', .6);
      tutup(); res(f);
    };
  });
}

const api = {
  async login(id, pw) {
    const r = await panggil('login', { id, pw });
    token = r.token; localStorage.setItem(K, token); ui.mulai(r.profil);
  },
  async logout() { try { await panggil('logout'); } catch {} token = ''; localStorage.removeItem(K); ui.tampilLogin(); },
  ganti: (lama, baru) => panggil('ganti', { lama, baru }),
  async hariIni() { return norm(await panggil('hariIni')); },
  async riwayat() { return (await panggil('riwayat')).map(norm); },
  async absen(jenis) {
    const { coords: { latitude: lat, longitude: lng } } = await getPos();
    await panggil('cekPos', { lat, lng });          // cek radius dulu, sebelum buka kamera
    const foto = await ambilFoto();
    await panggil('absen', { jenis, lat, lng, foto });
  },
  foto: ref => panggil('foto', { ref }),
  async rekap(bulan) { return (await panggil('rekap', { bulan })).map(norm); },
  belum: tgl => panggil('belum', { tgl }),
  users: () => panggil('users'),
  userAdd: f => panggil('userAdd', f),
  userSet: (uid, aktif) => panggil('userSet', { uid, aktif }),
  userDel: uid => panggil('userDel', { uid }),
  userReset: (uid, pw) => panggil('userReset', { uid, pw }),
  lokasi: () => panggil('lokasi'),
  lokasiAdd: o => panggil('lokasiAdd', o),
  lokasiDel: id => panggil('lokasiDel', { id }),
  async posisi() { const p = await getPos(); return { lat: p.coords.latitude, lng: p.coords.longitude }; }
};

ui = createUI(api, { NAMA_USAHA, JAM_MASUK, TOLERANSI_MENIT, JAM_KERJA });
if (API_URL.startsWith('ISI')) ui.tampilLogin('config.js belum diisi alamat Web App dari Apps Script.');
else if (token) panggil('me').then(p => ui.mulai(p)).catch(() => ui.tampilLogin());
