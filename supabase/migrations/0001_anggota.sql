-- =============================================================
-- Tracker Tim Bestari — Modul 1: Akun (lembar "Anggota")
-- Jalankan sekali di Supabase > SQL Editor.
-- =============================================================

-- Pilihan tetap untuk peran
do $$ begin
  create type public.peran_anggota as enum ('admin', 'anggota', 'relawan');
exception when duplicate_object then null; end $$;

-- Lembar Anggota: satu baris per orang yang bisa login.
-- Password TIDAK disimpan di sini (diurus Supabase Auth).
create table if not exists public.anggota (
  id             uuid primary key references auth.users(id) on delete cascade,
  nama           text not null,
  email          text not null unique,
  peran          public.peran_anggota not null default 'anggota',
  bidang         text,
  warna          text not null default '#0f969a',
  foto_url       text,
  aktif          boolean not null default true,
  notif_email    boolean not null default true,
  dibuat_pada    timestamptz not null default now(),
  diubah_pada    timestamptz not null default now()
);

-- Isi otomatis kolom diubah_pada
create or replace function public.set_diubah_pada()
returns trigger language plpgsql as $$
begin
  new.diubah_pada := now();
  return new;
end $$;

drop trigger if exists anggota_diubah_pada on public.anggota;
create trigger anggota_diubah_pada before update on public.anggota
  for each row execute function public.set_diubah_pada();

-- Fungsi bantu hak akses (security definer supaya tidak berputar di RLS)
create or replace function public.saya_aktif()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.anggota where id = (select auth.uid()) and aktif);
$$;

create or replace function public.saya_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.anggota where id = (select auth.uid()) and aktif and peran = 'admin');
$$;

revoke all on function public.saya_aktif() from public, anon;
revoke all on function public.saya_admin() from public, anon;
grant execute on function public.saya_aktif() to authenticated;
grant execute on function public.saya_admin() to authenticated;

-- Setiap akun login baru otomatis dibuatkan baris Anggota.
-- Peran default "anggota"; nama, bidang, warna & peran Admin diatur setelahnya.
create or replace function public.buat_anggota_baru()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.anggota (id, nama, email, peran)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nama', split_part(new.email, '@', 1)),
    new.email,
    'anggota'
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists saat_user_baru on auth.users;
create trigger saat_user_baru after insert on auth.users
  for each row execute function public.buat_anggota_baru();

-- Aturan akses (RLS)
alter table public.anggota enable row level security;

drop policy if exists "anggota aktif bisa lihat semua anggota" on public.anggota;
create policy "anggota aktif bisa lihat semua anggota" on public.anggota
  for select to authenticated
  using ((select public.saya_aktif()) or id = (select auth.uid()));

drop policy if exists "admin bisa ubah anggota" on public.anggota;
create policy "admin bisa ubah anggota" on public.anggota
  for update to authenticated
  using ((select public.saya_admin()))
  with check ((select public.saya_admin()));

drop policy if exists "admin bisa tambah anggota" on public.anggota;
create policy "admin bisa tambah anggota" on public.anggota
  for insert to authenticated
  with check ((select public.saya_admin()));

-- Tidak ada policy DELETE: anggota dinonaktifkan (aktif = false), bukan dihapus.
