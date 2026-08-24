# 🛒 CloudStock POS — Sistem Kasir & Manajemen Stok Barang Modern

**CloudStock POS** adalah aplikasi berbasis web (*Point of Sales* & *Inventory Management*) yang dirancang khusus untuk mengelola transaksi penjualan kasir, pemantauan inventaris stok gudang secara *real-time*, pencetakan struk termal, ekspor laporan penjualan, serta pengawasan pengguna aktif dengan antarmuka yang modern, dinamis, dan responsif di seluruh perangkat (*Desktop, Tablet, dan Smartphone*).

---

## 🌟 Fitur Utama Aplikasi

1. **⚡ Mesin Kasir POS (Point of Sale):**
   - Pencarian cerdas produk secara *live* berdasarkan nama barang maupun pemindaian *barcode*.
   - Pemilihan barang langsung dari katalog stok dengan pop-up kuantitas (*stepper picker*) yang ringkas.
   - Pilihan metode pembayaran ganda: **Tunai (Cash)** dengan preset uang pas & kalkulasi kembalian otomatis, serta **Non-Tunai (QRIS / Digital)** dengan modal kode QR dinamis.
   - Cetak struk belanja rapi berstandar printer termal (80mm) dan printer kertas standar.

2. **📦 Manajemen Inventaris & Stok Gudang:**
   - Pemantauan status stok dengan indikator visual (**Aman**, **Menipis**, dan **Habis**).
   - Fitur **Restock Cepat (1-Klik)** untuk menambah stok barang masuk tanpa mengubah data lainnya.
   - Fitur **⚡ Acak Barcode (Generator Barcode Otomatis)** untuk membuat kode SKU/barcode unik bagi produk tanpa barcode fisik.
   - Ekspor data inventaris gudang langsung ke format **CSV / Microsoft Excel**.

3. **📊 Riwayat Transaksi & Laporan Penjualan:**
   - Rekapitulasi seluruh transaksi yang tersimpan secara aman dengan transaksi database ACID.
   - Pencarian dan filter riwayat transaksi secara *real-time*.
   - Halaman rincian detail belanja per transaksi beserta cetak ulang struk (*reprint receipt*).
   - Ekspor seluruh riwayat transaksi kasir ke format **CSV / Microsoft Excel** (dengan dukungan UTF-8 BOM).

4. **👥 Monitoring Pengguna Aktif (Khusus Super Admin):**
   - Pemantauan staf kasir, petugas gudang, dan admin yang sedang **Online / Aktif** secara *real-time*.
   - Deteksi otomatis IP perangkat dan waktu terakhir aktif.
   - Pengaturan hak akses peran pengguna (*Role Switcher*) dan manajemen akun pengguna.

5. **📱 Desain Modern & Responsif Penuh:**
   - Tampilan *sidebar* mewah bergradasi warna *Deep Midnight Sapphire*.
   - Halaman login & registrasi bertema *ambient glassmorphism* yang elegan.
   - **Mobile Bottom Navigation Bar** otomatis aktif di layar ponsel pintar (*smartphone*) bergaya aplikasi iOS / Android native.

---

## 👥 3 Peran Pengguna (*User Roles*)

Saat mendaftar akun baru pada halaman registrasi (`/register`), pengguna dapat memilih 1 dari **3 hak akses / peran** berikut:

```
+-----------------------------------------------------------------------------------+
| PERAN PENGGUNA  | HAK AKSES & WEWENANG                                            |
+-----------------------------------------------------------------------------------+
| 👑 Super Admin  | • Akses penuh (Full Access) ke semua fitur & menu sistem        |
|                 | • Mengakses Dashboard KPI & Statistik Penjualan Hari Ini        |
|                 | • Mengoperasikan Mesin Kasir POS & Cetak Struk                  |
|                 | • Mengelola Stok Barang (Tambah, Edit, Hapus, Restock)          |
|                 | • Mengakses & Ekspor Laporan Riwayat Transaksi CSV              |
|                 | • Membuka menu khusus "Pengguna Aktif" untuk memantau siapa     |
|                 |   saja yang online dan mengubah peran staf                      |
+-----------------------------------------------------------------------------------+
| 🛒 Petugas Kasir| • Dikhususkan untuk operasional penjualan di meja kasir         |
|                 | • Mengoperasikan Mesin Kasir POS (Pindai Barcode, Input Belanja,|
|                 |   Pembayaran Tunai/QRIS, Cetak Nota Struk)                      |
|                 | • Membuka Riwayat Transaksi & Detail Belanja Pelanggan          |
|                 | • Dibatasi dari pengubahan data stok inventaris master          |
+-----------------------------------------------------------------------------------+
| 📦 Petugas Stok | • Dikhususkan untuk staf gudang & manajemen logistik barang     |
|                 | • Mengakses Dashboard Ringkasan (Peringatan Stok Menipis/Habis) |
|                 | • Mengelola Inventaris (Tambah Barang Baru, Restock Masuk,      |
|                 |   Buat Barcode Acak, Update Harga Satuan)                       |
|                 | • Mengunduh Laporan Stok Inventaris CSV                         |
|                 | • Dibatasi dari operasional langsung meja kasir POS             |
+-----------------------------------------------------------------------------------+
```

---

## 💻 Panduan Instalasi & Menjalankan Aplikasi

Ikuti langkah-langkah berikut untuk menginstal dan menjalankan aplikasi di komputer lokal Anda:

### 1. Prasyarat Sistem (*Prerequisites*)
Pastikan perangkat Anda telah terpasang:
- **Python** (Versi 3.8 atau yang lebih baru) — [Download Python](https://www.python.org/downloads/)
- **MySQL Database Server** (Bisa menggunakan MySQL Server mandiri atau via **XAMPP / Laragon / WampServer**)
- **Git** (Opsional untuk clone repositori)

---

### 2. Kloning Repositori Proyek
Buka Terminal / Command Prompt / PowerShell, lalu jalankan perintah:
```bash
git clone https://github.com/annisanuraini9867-cpu/Cloudstock.git
cd Cloudstock
```

---

### 3. Buat dan Aktifkan Virtual Environment (Disarankan)
```bash
# Windows:
python -m venv .venv
.venv\Scripts\activate

# macOS / Linux:
python3 -m venv .venv
source .venv/bin/activate
```

---

### 4. Instal Dependensi Python
Instal paket yang dibutuhkan menggunakan berkas `requirements.txt`:
```bash
pip install -r requirements.txt
```
*Atau instal manual paket utamanya:*
```bash
pip install Flask mysql-connector-python Werkzeug
```

---

### 5. Konfigurasi Database MySQL
1. Pastikan **MySQL Server** telah berjalan (misal: aktifkan modul MySQL pada panel kontrol **XAMPP**).
2. Buat database baru bernama `sistem_kasir_db`:
   ```sql
   CREATE DATABASE IF NOT EXISTS sistem_kasir_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
3. *(Opsional)* Impor skema dasar dari file `database.sql` jika diperlukan:
   ```bash
   mysql -u root -p sistem_kasir_db < database.sql
   ```
   *(Sistem secara otomatis membuat dan menyempurnakan tabel `users`, `barang`, `transaksi`, dan `detail_transaksi` saat pertama kali dijalankan).*
4. Sesuaikan kredensial koneksi database pada berkas `config.py` jika database Anda menggunakan kata sandi:
   ```python
   # config.py
   db_config = {
       'host': 'localhost',
       'user': 'root',
       'password': '', # Masukkan password MySQL Anda jika ada
       'database': 'sistem_kasir_db',
       'port': 3306
   }
   ```

---

### 6. Jalankan Server Aplikasi
Jalankan aplikasi dengan perintah:
```bash
python app.py
```

---

### 7. Akses Aplikasi di Browser
Buka peramban web (*Chrome / Edge / Firefox / Safari*) dan kunjungi alamat:
```
http://localhost:5000/
```

- **Pendaftaran Akun Pertama:** Buka menu **Daftar Akun Baru**, isi nama pengguna, email, kata sandi, dan pilih peran **Super Admin** untuk mendapatkan akses penuh.
- **Login:** Masuk dengan kredensial yang telah didaftarkan dan mulai kelola transaksi kasir serta stok barang Anda!

---

## 📂 Struktur Direktori Proyek

```
Cloudstock/
├── app.py                  # Logika Utama Backend Flask, Routing & API Endpoints
├── config.py               # Konfigurasi Koneksi Database MySQL
├── database.sql            # Skrip SQL Skema Database
├── requirements.txt        # Daftar Pustaka Dependensi Python
├── README.md               # Dokumentasi Lengkap Proyek
├── static/
│   ├── css/
│   │   └── style.css       # Stylesheet Tema Modern, Warna Sidebar & Responsif
│   └── js/
│       └── script.js       # Logika Frontend Kasir, Modal Kuantitas & Event Handlers
└── templates/
    ├── base.html           # Template Induk, Sidebar & Mobile Bottom Navigation
    ├── index.html          # Halaman Masuk (Login)
    ├── register.html       # Halaman Pendaftaran Akun & Pilihan Hak Akses
    ├── home.html           # Halaman Dashboard Statistik & Peringatan Stok
    ├── kasir.html          # Halaman Mesin Kasir POS & Transaksi Pembayaran
    ├── stok.html           # Halaman Manajemen Inventaris & Restock Barang
    ├── riwayat.html        # Halaman Riwayat Transaksi & Ekspor Laporan
    ├── pengguna.html       # Halaman Monitoring Pengguna Aktif (Khusus Super Admin)
    └── transaksi_detail.html # Halaman Rincian Transaksi & Cetak Nota Struk
```

---

## 📄 Lisensi & Kontributor
Dikembangkan dengan ❤️ untuk kemudahan operasional kasir dan manajemen stok UMKM & Retail modern.
Didistribusikan di bawah lisensi terbuka untuk keperluan pembelajaran dan pengembangan.
