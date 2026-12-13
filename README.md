# Insentif GPP

Aplikasi simulasi Excel untuk menggabungkan realisasi SQL dan Atena, target SPV, serta skema bobot. Workbook dibaca di browser dan hasil tersedia sampai halaman dimuat ulang.

## Menjalankan

```sh
npm ci
npm test
npm run dev
```

Build produksi memakai `npm run build` dengan keluaran `dist`. Aplikasi tidak memerlukan kredensial server.

## Impor dan laporan

1. Pilih periode. Unduh template untuk melihat tabel data yang diperlukan.
2. Muat tiap sheet Excel sebagai realisasi SQL, realisasi Atena, target SPV, atau bobot. Pilih baris judul dan petakan kolom. Gunakan satu tabel dalam setiap sheet dan keluarkan baris subtotal atau judul ulang sebelum impor.
3. Gunakan kode cabang, PT, ID supervisor, dan indikator yang sama pada realisasi serta target. Masukkan periode sebagai YYYY-MM atau tanggal Excel. Simpan kode dengan nol awal sebagai teks. Unggah setiap transaksi dari satu sumber saja. Jika tidak ada transaksi tetapi target berlaku, sediakan realisasi nol untuk grup itu.
4. Masukkan satu baris target positif per periode, cabang, PT, SPV, dan indikator. Masukkan satu baris bobot per indikator dan ambang. Gunakan nilai rasio, misalnya 0,8 atau 80% untuk ambang 80%.
5. Hitung simulasi. Tinjau halaman Validasi dalam hasil. Unduh laporan Excel berisi info periode, rekap SPV, rincian KPI, validasi, dan jejak sumber.

Simulasi menjumlahkan realisasi SQL dan Atena, membaginya dengan target, lalu memilih ambang tertinggi yang tercapai. Pembayaran simulasi per indikator adalah dasar × bobot × pengali, dibulatkan ke rupiah. Hasil di bawah ambang terendah bernilai nol. Gunakan angka Excel untuk nominal dan rasio. Sel dengan formula menggunakan nilai terakhir yang tersimpan ketika file disimpan.

Rumus, struktur file, dan hasil Agustus 2026 masih perlu dicocokkan dengan workbook sumber GPP sebelum dipakai untuk pembayaran. Jumlah PT per cabang dan pembagian sumber ditentukan oleh data yang dimuat. Penyimpanan historis dan koneksi Supabase belum dikonfigurasi.

### Pencapaian KPI

Gunakan satu baris per indikator (Omzet atau Omset, AO, Visit, FP, SL, SCO). Target dan realisasi harus memiliki satuan yang sama. Masukkan nilai yang bisa dijumlahkan, hindari menjumlahkan persentase atau menghitung outlet yang sama dua kali. Rekap tetap tersedia tanpa bobot. Kolom kosong pada laporan Excel menandakan nilai belum tersedia.

Kolom sales dan channel bersifat opsional. Tanpa ID sales pada target, realisasi dijumlahkan untuk tim SPV. Untuk target per sales, isi ID sales pada kedua sheet dan jangan campur target tim dengan target individu untuk KPI dan kanal yang sama. Samakan kanal pada target dan realisasi. Bobot khusus kanal (GT, MT, Kosmetik) didahulukan, lalu bobot umum dengan kanal kosong jika aturan kanal tidak tersedia.
