# Biophoriast Space v21 — Bioteknologi Angkatan 2026

Portal mahasiswa, ruang sosial, dan Learning Center terintegrasi untuk **38 Mahasiswa Bioteknologi Angkatan 2026** di **UIN Siber Syekh Nurjati Cirebon**, dibangun menggunakan **Astro**, **Supabase**, **Vercel**, dan **Google Apps Script**.

## Fitur Utama
1. **Homepage v21:** Highlight *"Biotechnology in Euphoria and Solidarity"* dengan panah melengkung menuju border pill *"managed by the team"*, serta menampilkan **Top 6 Postingan Terbaru** dari tim PDD.
2. **Navigasi Header Lengkap:**
   - **Voice** (`Ruas`, `Menfess`, `Sharing`) dilengkapi popup peringatan integritas anonim saat user sedang login (*Keluar Dulu*, *Tetap Login*, *Tutup Notifikasi*).
   - **Akademik** (`Bank Materi`, `Bank Soal`, `Tugas`, `Study Group & CPMK`) dengan hierarki **Folder Semester → Folder MK → 14 Pertemuan**.
   - **Bioference** dengan informasi jadwal rilis **awal Semester 2 (Februari 2027)** dan form pra-pemesanan room kelas daring oleh **PJMK**.
   - **Login** (`Login Mahasiswa Angkatan` dan `Login BPH / Pengurus`).
3. **Dashboard Sosial & Profil Mahasiswa:** Postingan teks/foto/video, pengaturan izin share, repost dengan caption, custom pemirsa, hapus postingan, serta kunjungan ke profil tiap akun (`username`, `NIM`, nama panjang, PFP, banner/sampul, dan history postingan).
4. **Pesan & Notifikasi:** Direct chat antar akun & room grup ala WhatsApp, serta pusat notifikasi lintas interaksi, rilis artikel PDD, lampiran PDF, dan pengumuman BPH.
5. **Trade-off MK & CPMK:** Form evaluasi CPMK mahasiswa (*Cukup*, *Baik*, *Baik Sekali*) yang terhubung ke Koor Akademik untuk memberi rekomendasi pada bursa Study Group gigs.
6. **Matriks Hak Akses (RBAC) 38 Mahasiswa:**
   - **Member:** Fitur umum, menulis bank materi (dikurasi PJMK/Kosma).
   - **Bendahara:** Input kas masuk/keluar, checklist centang biru/merah per minggu + hitung minggu terlewat, dan unduh CSV/Sheets.
   - **PDD:** Editor artikel Homepage + akses kotak masuk *Menfess*.
   - **Humas:** Akses kotak masuk *Sharing*.
   - **PJMK:** Submit info tugas, perubahan jadwal kelas, kurasi materi, dan booking room Bioference.
   - **Sekretaris:** Permintaan surat menyurat & notulensi rapat.
   - **Kosma:** Hak akses sama seperti PJMK, Koor Akademik, dan Sekretaris, serta akses **lihat (read-only)** pada Kas Kelas.
   - **Ketua Angkatan:** Akses penuh ke seluruh modul dan seluruh kotak masuk *Voice*.
7. **Provisioning 38 Akun & Popup Keamanan Awal:** Jalankan `npm run provision` setelah mengatur `.env` untuk membuat 38 akun dari `scripts/roster-38-filled.csv` dengan sandi awal seragam (`Biophoriast2026!`) dan popup wajib ganti email + kata sandi saat login pertama.
