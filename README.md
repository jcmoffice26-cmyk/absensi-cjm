# Absensi Web (Google Sheets)

Absensi karyawan lewat HP tanpa instal aplikasi: login ID + password, absen masuk/pulang dengan GPS (radius lokasi) dan selfie, rekap bulanan + unduh CSV, kelola karyawan dan lokasi. **Datanya tersimpan di Google Sheets milik perusahaan sendiri**, tidak memakai Firebase.

Cara kerjanya: tampilan ada di GitHub Pages, data dan logika ada di Google Apps Script yang menempel di spreadsheet.

## Pasang (sekali saja)
1. **Spreadsheet**: buka sheets.new, beri nama `DATABASE ABSENSI`.
2. **Script**: menu **Extensions > Apps Script**. Hapus isi file yang ada, lalu tempel seluruh isi `apps-script/Code.gs`.
3. **Password admin**: di baris atas, ganti `GANTI_PASSWORD_INI` dengan password adminmu (minimal 6 karakter). Cek juga `TZ` (zona waktu). Klik ikon simpan.
4. **Jalankan setup**: di bagian atas editor pilih fungsi `setup`, klik **Run**. Google akan minta izin: klik Review permissions, pilih akunmu, **Advanced**, **Go to ... (unsafe)**, lalu **Allow**. Ini normal untuk script buatan sendiri. Setelah selesai, di spreadsheet muncul sheet Users, Lokasi, Absen, Foto, Sesi.
5. **Deploy**: klik **Deploy > New deployment**, ikon roda gigi pilih **Web app**. Isi: *Execute as* = **Me**, *Who has access* = **Anyone**. Klik Deploy dan **salin Web app URL** (berakhiran `/exec`).
6. **Tempel alamat**: buka `config.js`, ganti `ISI_ALAMAT_WEB_APP_DI_SINI` dengan URL tadi. Ubah juga `JAM_MASUK` dan `TOLERANSI_MENIT` bila perlu.
7. **GitHub**: unggah semua file (kecuali folder `apps-script`, itu hanya untuk disalin) ke repository, lalu aktifkan **Settings > Pages > Deploy from branch (main, root)**.
8. Buka link GitHub Pages, login `admin` dengan password dari langkah 3. Buka tab **Lokasi** (tekan "Pakai lokasi saya" saat berada di kantor/proyek), lalu tab **Tim** untuk menambah karyawan.

Di HP, buka link lalu "Tambahkan ke layar utama" supaya praktis.

## Kalau kode `Code.gs` diubah
Setelah menyimpan, klik **Deploy > Manage deployments > ikon pensil > Version: New version > Deploy**. Tanpa ini, perubahan tidak aktif. URL-nya tetap sama.

## Catatan
- GPS dan kamera hanya jalan lewat **https** (GitHub Pages sudah https).
- Jam absen memakai jam server Google. Radius GPS dicek di server, tapi koordinatnya dikirim dari HP, jadi aplikasi fake GPS masih bisa mengakalinya. Selfie di rekap membantu admin memeriksa yang janggal.
- **Jangan bagikan spreadsheet-nya** ke banyak orang: di dalamnya ada data absen, foto, dan password (tersimpan terenkripsi, tapi tetap jaga).
- Lupa password karyawan: tab **Tim > Reset password**, admin isi password baru.
- Selfie disimpan kecil (±15 KB) di sheet Foto. Kalau sheet sudah sangat besar (puluhan ribu baris), arsipkan per tahun dengan menyalin spreadsheet.
- Belum ada: izin/cuti, lembur, hari libur, kalender kehadiran.

## Cara mengubah sendiri
Buka repository di github.com > klik nama file > ikon pensil > ubah > **Commit changes**. Tunggu 1-2 menit, lalu refresh.

| Mau ubah | File | Bagian |
|---|---|---|
| Nama perusahaan, jam masuk, toleransi telat | `config.js` | `NAMA_USAHA`, `JAM_MASUK`, `TOLERANSI_MENIT` |
| Warna | `style.css` | blok `:root` paling atas |
| Tulisan di halaman | `index.html` | teks di antara `>` dan `<` |
| Perilaku tampilan | `ui.js` | |
| Aturan server, zona waktu, lama login | `apps-script/Code.gs` | lalu Deploy versi baru |
