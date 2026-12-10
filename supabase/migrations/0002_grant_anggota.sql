-- Project Supabase baru tidak otomatis memberi izin tabel ke user yang login.
-- Tanpa ini, website tidak bisa membaca tabel anggota walau RLS sudah benar.
grant usage on schema public to authenticated;
grant select, insert, update on public.anggota to authenticated;
