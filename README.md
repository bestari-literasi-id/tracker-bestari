# Tracker Tim Bestari

Website manajemen kerja internal tim **Bestari Literasi Indonesia**.

- Next.js (App Router) di Vercel
- Supabase: login, database, real-time
- Desain: palet resmi Bestari (#084c50, #0f969a, #f79814, #fddd10), font Poppins

## Status modul
1. ✅ Login + profil anggota + kerangka sidebar
2. ⏳ Tugas, Program & Konten, Kalender, Diskusi, Kendala Peserta, Laporan, Dashboard

## Variabel lingkungan (opsional, default publik sudah ada di lib/supabase/config.ts)
| Nama | Isi |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL project Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Kunci publishable (`sb_publishable_...`) |

> Jangan pernah commit kunci rahasia (service role / secret key) ke repo ini. Repo ini publik.

## Database
SQL ada di `supabase/migrations/`. Jalankan berurutan di Supabase SQL Editor.

## Jalankan lokal
```bash
npm install
npm run dev
```
