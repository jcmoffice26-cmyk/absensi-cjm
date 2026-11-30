// Tampilan & interaksi. Tidak menyentuh Firebase: semua data lewat objek `api` (lihat app.js).
export function createUI(api, cfg) {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const jam = d => d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '--:--';
  const [JH, JM] = cfg.JAM_MASUK.split(':').map(Number);
  const telat = d => !!d && d.getHours() * 60 + d.getMinutes() > JH * 60 + JM + cfg.TOLERANSI_MENIT;
  const chipS = d => telat(d) ? '<span class="chip warn">Telat</span>' : '<span class="chip ok">Tepat</span>';
  const tglIni = () => new Date().toLocaleDateString('sv-SE');
  const tgl = (t, o) => new Date(t + 'T00:00:00').toLocaleDateString('id-ID', o);
  const kosong = t => `<p class="kosong">${t}</p>`;
  const tabel = (h, rows) => `<table><thead><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const toast = m => { const t = $('#toast'); t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3500); };
  const NAV = [['absen', 'Absen', 'i-jam'], ['rekap', 'Rekap', 'i-rekap', 1], ['tim', 'Tim', 'i-orang', 1], ['lokasi', 'Lokasi', 'i-pin', 1], ['akun', 'Akun', 'i-akun']];
  let profil, hari = null, REK = [];

  document.title = 'Absensi ' + cfg.NAMA_USAHA;
  document.querySelectorAll('.nm').forEach(e => e.textContent = cfg.NAMA_USAHA);
  $('#infoJam').textContent = `Jam masuk ${cfg.JAM_MASUK} · toleransi ${cfg.TOLERANSI_MENIT} menit`;

  /* ----- masuk / keluar ----- */
  function tampilLogin(pesan) {
    $('#app').hidden = true; $('#login').hidden = false;
    $('#err').textContent = pesan || '';
  }
  function mulai(p) {
    profil = p;
    const h = new Date().getHours();
    $('#sapa').textContent = `Selamat ${h < 11 ? 'pagi' : h < 15 ? 'siang' : h < 18 ? 'sore' : 'malam'}, ${p.nama.split(' ')[0]}`;
    $('#avA').textContent = p.nama[0].toUpperCase();
    $('#akNama').textContent = p.nama;
    $('#akInfo').textContent = `${p.id} · ${p.role === 'admin' ? 'Admin' : 'Karyawan'}`;
    const html = NAV.filter(n => !n[3] || p.role === 'admin').map(n => `<button class="nav" data-hal="${n[0]}"><svg><use href="#${n[2]}"/></svg><span>${n[1]}</span></button>`).join('');
    $('#menuS').innerHTML = $('#menuB').innerHTML = html;
    $('#login').hidden = true; $('#app').hidden = false;
    buka('absen');
  }
  $('#fLogin').onsubmit = async e => {
    e.preventDefault(); $('#err').textContent = '';
    const f = new FormData(e.target);
    try { await api.login(f.get('id'), f.get('pw')); } catch (x) { $('#err').textContent = x.message; }
  };
  ['#keluarS', '#keluarA'].forEach(s => $(s).onclick = () => api.logout());

  /* ----- navigasi ----- */
  function buka(n) {
    document.querySelectorAll('.hal').forEach(s => s.hidden = s.id !== 'hal-' + n);
    document.querySelectorAll('.nav').forEach(b => b.setAttribute('aria-current', b.dataset.hal === n));
    ({ absen: muatAbsen, tim: muatTim, lokasi: muatLokasi, rekap() {}, akun() {} })[n]();
    scrollTo(0, 0);
  }
  document.addEventListener('click', e => { const b = e.target.closest('.nav'); if (b) buka(b.dataset.hal); });

  /* ----- absen ----- */
  function tick() {
    const n = new Date();
    $('#jh').textContent = `${pad(n.getHours())}:${pad(n.getMinutes())}`;
    $('#js').textContent = ':' + pad(n.getSeconds());
    $('#tglh').textContent = n.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const m = hari?.masuk?.t, a = m ? (hari.pulang?.t || n) - m : 0, mn = Math.max(0, Math.floor(a / 60000));
    $('#sD').textContent = `${Math.floor(mn / 60)}j ${mn % 60}m`;
    $('#rp').style.strokeDashoffset = 578 * (1 - Math.min(1, a / (cfg.JAM_KERJA * 3600000)));
  }
  setInterval(tick, 1000);
  function gambar() {
    const s = !hari ? 0 : !hari.pulang ? 1 : 2, b = $('#btn');
    b.dataset.s = s; b.disabled = s === 2;
    $('#bt').textContent = ['Check-in', 'Check-out', 'Selesai'][s];
    $('#bs').textContent = ['Tap untuk masuk', 'Tap untuk pulang', 'Sampai besok'][s];
    $('#bi').setAttribute('href', ['#i-masuk', '#i-keluar', '#i-cek'][s]);
    $('#sM').textContent = jam(hari?.masuk?.t); $('#sP').textContent = jam(hari?.pulang?.t);
    tick();
  }
  async function muatAbsen() {
    try { hari = await api.hariIni(); } catch { hari = null; }
    gambar();
    const r = await api.riwayat();
    $('#riw').innerHTML = r.length ? r.map(x => `<div class="baris"><div class="kiri"><b>${tgl(x.tgl, { day: 'numeric', month: 'short' })}</b><small>${tgl(x.tgl, { weekday: 'long' })}</small></div><div class="tengah">${jam(x.masuk.t)} → ${jam(x.pulang?.t)}</div>${chipS(x.masuk.t)}</div>`).join('') : kosong('Belum ada riwayat absen.');
  }
  $('#btn').onclick = async () => {
    const pulang = !!hari; $('#msg').textContent = ''; $('#btn').disabled = true;
    try { await api.absen(pulang ? 'pulang' : 'masuk'); toast(pulang ? 'Check-out tercatat' : 'Check-in tercatat'); }
    catch (e) { $('#msg').textContent = e.message; }
    await muatAbsen();
  };

  /* ----- rekap ----- */
  $('#bln').value = tglIni().slice(0, 7); $('#tglBelum').value = tglIni();
  $('#muat').onclick = async () => {
    const b = $('#bln').value; if (!b) return;
    REK = await api.rekap(b);
    const t = REK.filter(r => telat(r.masuk.t)).length;
    $('#stat3').innerHTML = [['Total absen', REK.length], ['Tepat', REK.length - t], ['Telat', t]].map(x => `<div class="mini"><small>${x[0]}</small><b>${x[1]}</b></div>`).join('');
    $('#rek').innerHTML = REK.length ? tabel(['Tanggal', 'Nama', 'Masuk', 'Pulang', 'Jarak', 'Status', 'Foto'],
      REK.map(r => [r.tgl, esc(r.nama), jam(r.masuk.t), jam(r.pulang?.t), r.masuk.jarak + ' m', chipS(r.masuk.t), `<button data-f="${esc(r.masuk.foto)}">Masuk</button>${r.pulang ? ` <button data-f="${esc(r.pulang.foto)}">Pulang</button>` : ''}`])) : kosong('Belum ada absen di bulan ini.');
  };
  $('#rek').onclick = async e => {
    const f = e.target.dataset.f; if (!f) return;
    try { $('#lihatImg').src = await api.foto(f); $('#lihat').showModal(); } catch (x) { toast(x.message); }
  };
  $('#csv').onclick = () => {
    if (!REK.length) return toast('Tampilkan rekap dulu');
    const rows = [['Tanggal', 'Nama', 'Masuk', 'Pulang', 'Lokasi', 'Jarak (m)', 'Status'], ...REK.map(r => [r.tgl, r.nama, jam(r.masuk.t), jam(r.pulang?.t), r.masuk.lokasi, r.masuk.jarak, telat(r.masuk.t) ? 'Telat' : 'Tepat'])];
    const csv = '\ufeff' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `rekap-${$('#bln').value}.csv`; a.click();
  };
  $('#cekBelum').onclick = async () => {
    const t = $('#tglBelum').value; if (!t) return;
    const b = await api.belum(t);
    $('#belum').innerHTML = b.length ? `<p class="kosong"><b>${b.length}</b> karyawan belum absen masuk</p>` + tabel(['Nama', 'ID'], b.map(x => [esc(x.nama), esc(x.id)])) : kosong('Semua karyawan sudah absen.');
  };

  /* ----- karyawan ----- */
  async function muatTim() {
    const u = await api.users();
    $('#dafKar').innerHTML = u.length ? u.map(x => `<div class="baris"><span class="av">${esc(x.nama[0] || '?').toUpperCase()}</span><div class="tengah"><b>${esc(x.nama)}</b><small>${esc(x.id)} · ${x.role === 'admin' ? 'Admin' : 'Karyawan'}</small></div><span class="chip ${x.aktif ? 'ok' : 'off'}">${x.aktif ? 'Aktif' : 'Nonaktif'}</span><button data-u="${x.uid}" data-a="${!x.aktif}">${x.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button><button data-r="${x.uid}">Reset password</button><button data-d="${x.uid}">Hapus</button></div>`).join('') : kosong('Belum ada karyawan.');
  }
  $('#dafKar').onclick = async e => {
    const d = e.target.dataset;
    try {
      if (d.r) { const p = prompt('Password baru (minimal 6 karakter):'); if (!p) return; await api.userReset(d.r, p); return toast('Password diganti'); }
      if (d.d) { if (d.d === profil.uid) return toast('Akun sendiri tidak bisa dihapus'); if (!confirm('Hapus karyawan ini dari daftar? Riwayat absennya tetap tersimpan.')) return; await api.userDel(d.d); }
      else if (d.u) { if (d.u === profil.uid) return toast('Akun sendiri tidak bisa dinonaktifkan'); await api.userSet(d.u, d.a === 'true'); }
      else return;
      muatTim();
    } catch (x) { toast(x.message); }
  };
  $('#fKar').onsubmit = async e => {
    e.preventDefault();
    try { await api.userAdd(Object.fromEntries(new FormData(e.target))); e.target.reset(); toast('Karyawan ditambahkan'); muatTim(); }
    catch (x) { toast(x.message); }
  };

  /* ----- lokasi ----- */
  async function muatLokasi() {
    const l = await api.lokasi();
    $('#dafLok').innerHTML = l.length ? l.map(x => `<div class="baris"><span class="av"><svg><use href="#i-pin"/></svg></span><div class="tengah"><b>${esc(x.nama)}</b><small>${x.lat.toFixed(5)}, ${x.lng.toFixed(5)} · radius ${x.radius} m</small></div><button data-l="${x.id}">Hapus</button></div>`).join('') : kosong('Belum ada lokasi. Tambahkan lokasi kantor atau proyek dulu.');
  }
  $('#pakaiLok').onclick = async () => {
    try { const p = await api.posisi(), f = $('#fLok'); f.lat.value = p.lat; f.lng.value = p.lng; } catch (e) { toast(e.message); }
  };
  $('#fLok').onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    await api.lokasiAdd({ nama: f.nama.value.trim(), lat: +f.lat.value, lng: +f.lng.value, radius: +f.radius.value });
    f.reset(); f.radius.value = 100; toast('Lokasi disimpan'); muatLokasi();
  };
  $('#dafLok').onclick = async e => {
    const id = e.target.dataset.l;
    if (id && confirm('Hapus lokasi ini?')) { await api.lokasiDel(id); muatLokasi(); }
  };

  /* ----- akun ----- */
  $('#fPw').onsubmit = async e => {
    e.preventDefault();
    try { await api.ganti(e.target.lama.value, e.target.baru.value); e.target.reset(); toast('Password diganti'); }
    catch (x) { toast(x.message); }
  };

  return { tampilLogin, mulai };
}
