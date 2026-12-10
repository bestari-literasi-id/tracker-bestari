-- =============================================================
-- Tracker Tim Bestari — Modul 3: Program & Konten
-- Lembar: Program, Tahapan Program, Konten (kalender medsos)
--         + kolom program_id di Tugas.
-- Jalankan SEKALI di Supabase > SQL Editor (aman diulang).
-- Butuh: 0001, 0002, 0003 sudah dijalankan.
-- =============================================================

-- ---------- Pilihan tetap ----------
do $$ begin
  create type public.status_program as enum ('rencana', 'berjalan', 'selesai');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.status_konten as enum ('ide', 'produksi', 'terjadwal', 'tayang');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.platform_konten as enum ('ig', 'tiktok', 'youtube', 'fb', 'website');
exception when duplicate_object then null; end $$;

-- ---------- Program ----------
create table if not exists public.program (
  id              uuid primary key default gen_random_uuid(),
  nama            text not null check (length(trim(nama)) > 0),
  deskripsi       text,
  status          public.status_program not null default 'rencana',
  pic_id          uuid not null references public.anggota(id),
  tanggal_mulai   date,
  tanggal_selesai date,
  dibuat_oleh     uuid not null references public.anggota(id) default auth.uid(),
  diarsipkan_pada timestamptz,
  dibuat_pada     timestamptz not null default now(),
  diubah_pada     timestamptz not null default now(),
  check (tanggal_selesai is null or tanggal_mulai is null or tanggal_selesai >= tanggal_mulai)
);

-- Tahapan (milestone) program, misalnya: Pendaftaran → Kelas → Sertifikat
create table if not exists public.program_tahapan (
  id              uuid primary key default gen_random_uuid(),
  program_id      uuid not null references public.program(id) on delete cascade,
  nama            text not null check (length(trim(nama)) > 0),
  tanggal_mulai   date,
  tanggal_selesai date,
  selesai         boolean not null default false,
  urutan          int not null default 0,
  dibuat_pada     timestamptz not null default now()
);
create index if not exists tahapan_program_idx on public.program_tahapan (program_id);

-- ---------- Tugas: sambungkan ke Program ----------
alter table public.tugas add column if not exists program_id uuid references public.program(id) on delete set null;
create index if not exists tugas_program_idx on public.tugas (program_id) where diarsipkan_pada is null;

-- Asal tugas boleh juga dari serah terima program / konten
alter table public.tugas drop constraint if exists tugas_asal_check;
alter table public.tugas add constraint tugas_asal_check
  check (asal in ('manual', 'chat', 'rapat', 'kendala', 'berulang', 'template', 'program', 'konten'));

-- ---------- Konten (kalender media sosial) ----------
create table if not exists public.konten (
  id              uuid primary key default gen_random_uuid(),
  judul           text not null check (length(trim(judul)) > 0),
  platform        public.platform_konten not null default 'ig',
  format          text not null default 'Feed',
  status          public.status_konten not null default 'ide',
  tanggal_tayang  date,
  jam_tayang      time,
  pic_id          uuid not null references public.anggota(id),
  program_id      uuid references public.program(id) on delete set null,
  tugas_id        uuid references public.tugas(id) on delete set null,
  caption         text,
  link_tayang     text,
  dibuat_oleh     uuid not null references public.anggota(id) default auth.uid(),
  diarsipkan_pada timestamptz,
  dibuat_pada     timestamptz not null default now(),
  diubah_pada     timestamptz not null default now()
);
create index if not exists konten_tanggal_idx on public.konten (tanggal_tayang) where diarsipkan_pada is null;
create index if not exists konten_program_idx on public.konten (program_id);

-- ---------- Trigger diubah_pada ----------
drop trigger if exists program_diubah_pada on public.program;
create trigger program_diubah_pada before update on public.program
  for each row execute function public.set_diubah_pada();
drop trigger if exists konten_diubah_pada on public.konten;
create trigger konten_diubah_pada before update on public.konten
  for each row execute function public.set_diubah_pada();

-- ---------- Riwayat otomatis untuk Program & Konten ----------
create or replace function public.catat_riwayat_umum()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  nama_benda text := tg_argv[0]; -- 'program' / 'konten'
  a text;
  r text;
  lama jsonb;
  baru jsonb := to_jsonb(new) - 'diubah_pada';
begin
  if tg_op = 'INSERT' then
    a := 'buat'; r := 'membuat ' || nama_benda;
  else
    lama := to_jsonb(old) - 'diubah_pada';
    if lama = baru then return null; end if;
    if old.diarsipkan_pada is null and new.diarsipkan_pada is not null then
      a := 'arsip'; r := 'mengarsipkan ' || nama_benda;
    elsif old.diarsipkan_pada is not null and new.diarsipkan_pada is null then
      a := 'pulihkan'; r := 'memulihkan ' || nama_benda || ' dari arsip';
    elsif lama->>'status' is distinct from baru->>'status' then
      a := 'pindah_status'; r := 'memindah status ' || (lama->>'status') || ' → ' || (baru->>'status');
    else
      a := 'ubah'; r := 'mengubah detail ' || nama_benda;
    end if;
  end if;

  insert into public.riwayat_aktivitas (pelaku_id, aksi, tabel, data_id, ringkasan, sebelum, sesudah)
  values ((select auth.uid()), a, nama_benda, new.id, r, lama, baru);
  return null;
end $$;

drop trigger if exists program_catat_riwayat on public.program;
create trigger program_catat_riwayat after insert or update on public.program
  for each row execute function public.catat_riwayat_umum('program');
drop trigger if exists konten_catat_riwayat on public.konten;
create trigger konten_catat_riwayat after insert or update on public.konten
  for each row execute function public.catat_riwayat_umum('konten');

-- Riwayat tugas: catat juga kalau tugas dipindah ke program lain
create or replace function public.catat_riwayat_tugas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  a text;
  r text;
begin
  if tg_op = 'INSERT' then
    a := 'buat'; r := 'membuat tugas';
  elsif old.diarsipkan_pada is null and new.diarsipkan_pada is not null then
    a := 'arsip'; r := 'mengarsipkan tugas';
  elsif old.diarsipkan_pada is not null and new.diarsipkan_pada is null then
    a := 'pulihkan'; r := 'memulihkan tugas dari arsip';
  elsif old.status <> new.status then
    a := 'pindah_status'; r := 'memindah status ' || old.status || ' → ' || new.status;
  elsif (old.judul, old.deskripsi, old.kategori, old.prioritas, old.pic_id, old.deadline, old.pakai_review, old.program_id)
        is distinct from
        (new.judul, new.deskripsi, new.kategori, new.prioritas, new.pic_id, new.deadline, new.pakai_review, new.program_id) then
    a := 'ubah'; r := 'mengubah detail tugas';
  else
    return null;
  end if;

  insert into public.riwayat_aktivitas (pelaku_id, aksi, tabel, data_id, ringkasan, sebelum, sesudah)
  values (
    (select auth.uid()), a, 'tugas', new.id, r,
    case when tg_op = 'UPDATE' then to_jsonb(old) - 'progres' - 'diubah_pada' end,
    to_jsonb(new) - 'progres' - 'diubah_pada'
  );
  return null;
end $$;

-- ---------- Aturan akses (RLS) ----------
alter table public.program enable row level security;
alter table public.program_tahapan enable row level security;
alter table public.konten enable row level security;

-- Program & Konten: anggota aktif bisa lihat, tambah, ubah. Hapus permanen hanya Admin dari Arsip.
do $$
declare tb text;
begin
  foreach tb in array array['program', 'konten'] loop
    execute format('drop policy if exists "lihat" on public.%I', tb);
    execute format('create policy "lihat" on public.%I for select to authenticated using ((select public.saya_aktif()))', tb);
    execute format('drop policy if exists "tambah" on public.%I', tb);
    execute format('create policy "tambah" on public.%I for insert to authenticated
                      with check ((select public.saya_aktif()) and dibuat_oleh = (select auth.uid()))', tb);
    execute format('drop policy if exists "ubah" on public.%I', tb);
    execute format('create policy "ubah" on public.%I for update to authenticated
                      using ((select public.saya_aktif())) with check ((select public.saya_aktif()))', tb);
    execute format('drop policy if exists "hapus permanen arsip" on public.%I', tb);
    execute format('create policy "hapus permanen arsip" on public.%I for delete to authenticated
                      using ((select public.saya_admin()) and diarsipkan_pada is not null)', tb);
  end loop;
end $$;

drop policy if exists "anggota aktif kelola" on public.program_tahapan;
create policy "anggota aktif kelola" on public.program_tahapan for all to authenticated
  using ((select public.saya_aktif())) with check ((select public.saya_aktif()));

-- ---------- Izin tabel untuk user yang login (WAJIB) ----------
grant select, insert, update, delete on public.program, public.program_tahapan, public.konten to authenticated;

-- ---------- Real-time ----------
do $$ begin
  alter publication supabase_realtime add table public.program;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.program_tahapan;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.konten;
exception when duplicate_object then null; end $$;
