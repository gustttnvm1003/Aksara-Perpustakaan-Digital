# Aksara — Perpustakaan Digital

Website perpustakaan digital (React + Vite) + backend API (Express + Prisma + Supabase/PostgreSQL).

## Struktur
- `src/` — frontend (login, katalog, pinjaman & riwayat buku, daftar member admin, riwayat email, referral)
- `supabase/schema.sql` — skema tabel PostgreSQL + RLS + data awal siap pakai untuk Supabase SQL Editor
- `server/` — API Express + Prisma (`members`, `loans`, `email-history`, `referral`, `auth`)
- `.env.example` & `server/.env.example` — template variabel lingkungan frontend & backend

## Setup Database Supabase (Cepat)
1. Buka proyek di **Supabase Dashboard** → menu **SQL Editor** → **New Query**.
2. Salin isi file `supabase/schema.sql` lalu klik **Run** (otomatis membuat tabel `members`, `books`, `book_loans`, `saved_books`, RLS policy, dan data contoh).
3. Salin `.env.example` menjadi `.env`, lalu isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` dari **Project Settings → API**.

## Setup cepat

### 1. Frontend
```bash
cd aksara
cp .env.example .env
# isi VITE_API_URL=http://localhost:3000 dan kunci Supabase anon (opsional)
npm install
npm run dev
```

### 2. Backend
```bash
cd aksara/server
cp .env.example .env
# isi DATABASE_URL (Supabase), SUPABASE_*, SESSION_SECRET, JWT_SECRET, SMTP_*
npm install
npx prisma generate
npx prisma db push
npm run dev
```

API default: http://localhost:3000  
UI default: http://localhost:5173

## Env penting
Lihat `.env.example` dan `server/.env.example` (sudah digabung dengan login OTP, Supabase, SMTP, Fonnte).

## Akun demo (frontend simulasi)
| Peran | Login | Password |
|-------|--------|----------|
| Anggota | aditya@aksara.id | Aksara123 |
| Pustakawan | pustakawan@aksara.id | Aksara123 |
| Admin | grayraven1006@gmail.com | Aksara123 |
