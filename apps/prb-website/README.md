# PRB Official Website

Website statis responsif untuk Pangkas Rambut Barokah. Dibangun tanpa framework dan tanpa dependency build agar dapat di-host pada free static hosting.

## Preview lokal

Buka `index.html` di browser. Untuk pengujian yang lebih konsisten, jalankan server statis lokal dari folder ini:

```bash
python -m http.server 8000
```

Kemudian buka `http://localhost:8000`.

## Deploy gratis ke Cloudflare Pages

1. Buat project Pages baru di Cloudflare.
2. Hubungkan repository GitHub `barokah-star/ai-operations-hq`.
3. Pilih branch yang sudah disetujui untuk dipublikasikan.
4. Set **Root directory** ke `apps/prb-website`.
5. Pilih framework preset **None**.
6. Build command dikosongkan.
7. Build output directory gunakan `.` sesuai konfigurasi Pages untuk folder statis.
8. Deploy dan uji URL hasil deploy.

Jangan deploy branch eksperimen sebelum Owner menyetujui isi website dan data bisnis.

## Data yang harus dikonfirmasi sebelum publikasi

- Nomor kontak resmi tiap cabang.
- Alamat lengkap dan pin Google Maps tiap cabang.
- Jam operasional dan hari libur tiap cabang.
- Daftar layanan dan harga final per cabang.
- Foto asli tempat, barber, dan hasil potongan yang boleh dipublikasikan.
- Logo resmi PRB dan aturan penggunaannya.

## Batasan V1

- Website ini statis. Belum ada backend atau sistem pencatatan internal.
- Tidak ada booking, login pelanggan, atau database pelanggan.
- Tidak ada formulir yang berpura-pura mengirim pesan.
- Alamat, nomor telepon, dan harga yang belum terverifikasi tidak dibuat-buat.
- Harga yang ditampilkan saat ini merupakan data yang diketahui untuk cabang Teluk Gong dan harus diverifikasi sebelum publikasi.

## Rencana pengembangan

1. V1: website profil, layanan, cabang, dan kontak setelah data terverifikasi.
2. V1.1: tombol kontak dan Google Maps per cabang.
3. V2: pencatatan harian internal untuk transaksi, pemasukan, pengeluaran, kas, dan setoran.
4. V3: dashboard privat multi-cabang dengan laporan pemilik.
5. V4: fitur POS sederhana dan ekspor laporan.

Fokus sistem internal adalah pencatatan usaha, bukan booking atau pengumpulan data pelanggan. Setiap tahap harus tetap bisa berjalan tanpa memaksa migrasi ulang website.
