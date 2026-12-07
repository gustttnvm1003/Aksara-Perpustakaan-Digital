# Aksara — Perpustakaan Digital (Full-Stack React + Express + MongoDB)

Aplikasi web perpustakaan digital full-stack yang responsif di desktop maupun mobile, dibangun dengan **React + TypeScript + Vite** pada sisi Front-End dan **Express + MongoDB (Mongoose)** pada sisi Back-End.

- **Live Demo (Vercel):** https://aksara-perpustakaan-digital.vercel.app
- **Repository GitHub:** https://github.com/gustttnvm1003/Aksara-Perpustakaan-Digital

---

## Teknologi yang Digunakan

| Lapisan | Teknologi |
| :--- | :--- |
| **Front-End** | React 19, TypeScript 5.7, Vite 8, Tailwind CSS 4, Fetch API |
| **Back-End** | Node.js, Express 4, MongoDB + Mongoose, Zod, Helmet, CORS, Express Rate Limit |
| **Layanan Email OTP** | Nodemailer + Gmail SMTP (`aksaraperpus@gmail.com`) |
| **Sinkronisasi Tambahan** | Supabase (PostgreSQL) untuk profil, peminjaman, ulasan, dan riwayat login |
| **Deployment** | Vercel (Frontend + Serverless API `/api/books`, `/api/otp/send`, `/api/health`) |

---

## Fitur Utama

1. **CRUD Katalog Buku Lengkap (Express + MongoDB via `fetch`):**
   - **Create:** Tambah buku baru (judul, penulis, kategori, stok, sampul kustom, URL PDF, dan isi bab e-book).
   - **Read:** Tampilkan seluruh katalog, detail buku, pencarian cepat, dan filter kategori.
   - **Update:** Edit informasi buku, jumlah eksemplar, sampul, maupun konten e-book.
   - **Delete:** Hapus buku dengan dialog konfirmasi.
2. **Sistem Multi-Peran & Keamanan OTP Gmail:**
   - Tiga peran: **Anggota**, **Pustakawan**, dan **Admin**.
   - Verifikasi **OTP 6 digit resmi** ke Gmail pengguna saat daftar, login, dan lupa kata sandi.
3. **Fitur Anggota:**
   - **E-Book Reader** langsung di web + **Audiobook (Text-to-Speech)**.
   - **Peminjaman & Riwayat Buku**, antrean buku (*Waitlist*), perpanjangan, dan denda keterlambatan otomatis.
   - **Ulasan & Rating**, **Koleksi Tersimpan**, **Target Baca Harian 15 menit**, **Edit Profil**, dan **Kartu Anggota Digital (QR Code)**.
4. **Fitur Panel Admin & Pustakawan:**
   - Kelola katalog buku, direktori anggota, riwayat login, riwayat email sistem (khusus Admin), serta ekspor laporan ke **CSV & Cetak**.

---

## Struktur Proyek

```text
aksara/
├── src/                        # Front-End React (komponen & modul terpisah)
│   ├── App.tsx                 # Halaman utama, katalog, modal CRUD buku
│   ├── LoginPage.tsx           # Autentikasi multi-peran & verifikasi OTP
│   ├── components/
│   │   ├── BookReaderModal.tsx # Pembaca E-Book & Audiobook
│   │   └── MemberCardModal.tsx # Kartu Anggota Digital ber-QR Code
│   ├── pages/
│   │   ├── LoanHistoryPage.tsx # Peminjaman aktif & riwayat buku
│   │   ├── AdminMembersPage.tsx# Direktori anggota & riwayat login
│   │   └── EmailHistoryPage.tsx# Riwayat email sistem (khusus Admin)
│   └── lib/
│       └── bookApi.ts          # Integrasi Fetch API ke Express + MongoDB (/api/books)
├── server/                     # Back-End Express + MongoDB (Mongoose)
│   └── src/
│       ├── index.ts            # Entry point Express server (port 4000)
│       ├── config/mongo.ts     # Koneksi MongoDB (Mongoose)
│       ├── models/Book.ts      # Skema & model Mongoose untuk koleksi books
│       ├── data/seedBooks.ts   # Data awal katalog buku otomatis
│       └── routes/
│           ├── books.ts        # Endpoint CRUD: GET, POST, PUT, DELETE /api/books
│           └── otp.ts          # Endpoint pengiriman OTP Gmail (/api/otp/send)
├── api/                        # Vercel Serverless Functions (production)
│   ├── _lib/mongo.js           # Koneksi & model Mongoose untuk production
│   ├── books/index.js          # GET & POST /api/books
│   ├── books/[id].js           # GET, PUT, PATCH, DELETE /api/books/:id
│   ├── otp/send.js             # POST /api/otp/send
│   └── health.js               # GET /api/health
└── README.md
```

---

## Daftar Endpoint REST API (Express + MongoDB)

| Method | Endpoint | Fungsi |
| :---: | :--- | :--- |
| `GET` | `/api/health` | Cek status server, koneksi MongoDB, dan status SMTP Gmail |
| `GET` | `/api/books` | Mengambil semua buku (mendukung `?q=` dan `?category=`) |
| `GET` | `/api/books/:id` | Mengambil detail 1 buku berdasarkan MongoDB `_id` atau judul |
| `POST` | `/api/books` | Menambahkan buku baru ke MongoDB (**Create**) |
| `PUT` | `/api/books/:id` | Memperbarui data buku di MongoDB (**Update**) |
| `DELETE` | `/api/books/:id` | Menghapus buku dari MongoDB (**Delete**) |
| `POST` | `/api/otp/send` | Mengirim kode OTP 6 digit resmi ke Gmail via Nodemailer |

---

## Cara Install & Menjalankan (Local Development)

### Prasyarat
- **Node.js** versi 18 atau lebih baru
- **MongoDB** (bisa menggunakan **MongoDB lokal** di `mongodb://127.0.0.1:27017/aksara` atau akun gratis **MongoDB Atlas**)

### 1. Clone Repository
```bash
git clone https://github.com/gustttnvm1003/Aksara-Perpustakaan-Digital.git
cd Aksara-Perpustakaan-Digital
```

### 2. Install & Jalankan Back-End (Express + MongoDB)
```bash
cd server
cp .env.example .env
# Edit file server/.env lalu isi MONGODB_URI (dan SMTP_PASS untuk OTP Gmail)
npm install
npm run dev
```
Back-End Express berjalan di **`http://localhost:4000`** (cek kesehatan di `http://localhost:4000/api/health`).

### 3. Install & Jalankan Front-End (React + Vite)
Buka terminal baru di folder root proyek:
```bash
cp .env.example .env
# Pastikan VITE_API_URL=http://localhost:4000 di file .env
npm install
npm run dev
```
Front-End React berjalan di **`http://localhost:5173`**.

### 4. Build Production
```bash
# Build frontend
npm run build

# Build backend Express
npm run build --prefix server
```

---

## Akun Demo

| Peran | Email / Username | Password |
| :--- | :--- | :--- |
| **Anggota** | `aditya@aksara.id` / `aditya` | `Aksara123` |
| **Pustakawan** | `pustakawan@aksara.id` / `pustakawan` | `Aksara123` |
| **Admin** | `grayraven1006@gmail.com` / `admin` | `Aksara123` |
