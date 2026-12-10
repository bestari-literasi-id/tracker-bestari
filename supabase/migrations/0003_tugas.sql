-- =============================================================
-- Tracker Tim Bestari — Modul 2: Tugas
-- Lembar: Tugas, Kolaborator Tugas, Checklist Tugas, Template Tugas,
--         Jadwal Berulang, Lampiran, Riwayat Aktivitas.
-- Jalankan SEKALI di Supabase > SQL Editor (aman diulang).
-- =============================================================

-- ---------- Pilihan tetap ----------
do $$ begin
  create type public.status_tugas as enum ('todo', 'proses', 'review', 'selesai');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.kategori_tugas as enum ('bisnis', 'medsos', 'admin', 'program');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.prioritas_tugas as enum ('rendah', 'sedang', 'tinggi');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.pola_berulang as enum ('harian', 'mingguan', 'bulanan');
exception when duplicate_object then null; end $$;

-- ---------- Template Tugas (cetakan) ----------
create table if not exists public.template_tugas (
  id              uuid primary key default gen_random_uuid(),
  nama            text not null,
  judul           text not null,
  deskripsi       text,
  kategori        public.kategori_tugas not null default 'admin',
  prioritas       public.prioritas_tugas not null default 'sedang',
  pakai_review    boolean not null default false,
  checklist       text[] not null default '{}',
  dibuat_oleh     uuid references public.anggota(id) default auth.uid(),
  diarsipkan_pada timestamptz,
  dibuat_pada     timestamptz not null default now(),
  diubah_pada     timestamptz not null default now()
);

-- ---------- Jadwal Berulang ----------
-- hari_minggu: 1=Senin ... 7=Minggu (untuk mingguan)
-- tanggal_bulan: 1..28 (untuk bulanan)
create table if not exists public.jadwal_berulang (
  id                uuid primary key default gen_random_uuid(),
  template_id       uuid not null references public.template_tugas(id) on delete cascade,
  pola              public.pola_berulang not null,
  hari_minggu       smallint check (hari_minggu between 1 and 7),
  tanggal_bulan     smallint check (tanggal_bulan between 1 and 28),
  pic_id            uuid not null references public.anggota(id),
  jadwal_berikutnya date not null,
  aktif             boolean not null default true,
  dibuat_oleh       uuid references public.anggota(id) default auth.uid(),
  dibuat_pada       timestamptz not null default now(),
  diubah_pada       timestamptz not null default now()
);

-- ---------- Tugas ----------
create table if not exists public.tugas (
  id              uuid primary key default gen_random_uuid(),
  judul           text not null check (length(trim(judul)) > 0),
  deskripsi       text,
  kategori        public.kategori_tugas not null default 'admin',
  prioritas       public.prioritas_tugas not null default 'sedang',
  status          public.status_tugas not null default 'todo',
  pakai_review    boolean not null default false,
  pic_id          uuid not null references public.anggota(id),
  dibuat_oleh     uuid not null references public.anggota(id) default auth.uid(),
  deadline        date,
  asal            text not null default 'manual'
                  check (asal in ('manual', 'chat', 'rapat', 'kendala', 'berulang', 'template')),
  asal_id         uuid,
  progres         smallint not null default 0 check (progres between 0 and 100),
  selesai_pada    timestamptz,
  diarsipkan_pada timestamptz,
  dibuat_pada     timestamptz not null default now(),
  diubah_pada     timestamptz not null default now()
);
create index if not exists tugas_pic_idx on public.tugas (pic_id);
create index if not exists tugas_status_idx on public.tugas (status) where diarsipkan_pada is null;

create table if not exists public.tugas_kolaborator (
  tugas_id   uuid not null references public.tugas(id) on delete cascade,
  anggota_id uuid not null references public.anggota(id) on delete cascade,
  primary key (tugas_id, anggota_id)
);

create table if not exists public.tugas_checklist (
  id          uuid primary key default gen_random_uuid(),
  tugas_id    uuid not null references public.tugas(id) on delete cascade,
  isi         text not null check (length(trim(isi)) > 0),
  dicentang   boolean not null default false,
  urutan      int not null default 0,
  dibuat_pada timestamptz not null default now()
);
create index if not exists checklist_tugas_idx on public.tugas_checklist (tugas_id);

-- ---------- Lampiran (satu lembar untuk semua menu) ----------
create table if not exists public.lampiran (
  id            uuid primary key default gen_random_uuid(),
  menempel_di   text not null check (menempel_di in ('tugas', 'konten', 'pesan', 'program', 'kendala', 'rapat')),
  menempel_id   uuid not null,
  jenis         text not null default 'link' check (jenis in ('link', 'file')),
  nama          text not null,
  url           text not null,
  diunggah_oleh uuid references public.anggota(id) default auth.uid(),
  dibuat_pada   timestamptz not null default now()
);
create index if not exists lampiran_menempel_idx on public.lampiran (menempel_di, menempel_id);

-- ---------- Riwayat Aktivitas ----------
create table if not exists public.riwayat_aktivitas (
  id          bigint generated always as identity primary key,
  pelaku_id   uuid references public.anggota(id),
  aksi        text not null,   -- buat / ubah / pindah_status / arsip / pulihkan
  tabel       text not null,
  data_id     uuid not null,
  ringkasan   text,
  sebelum     jsonb,
  sesudah     jsonb,
  waktu       timestamptz not null default now()
);
create index if not exists riwayat_data_idx on public.riwayat_aktivitas (tabel, data_id);

-- ---------- Trigger diubah_pada ----------
drop trigger if exists tugas_diubah_pada on public.tugas;
create trigger tugas_diubah_pada before update on public.tugas
  for each row execute function public.set_diubah_pada();
drop trigger if exists template_diubah_pada on public.template_tugas;
create trigger template_diubah_pada before update on public.template_tugas
  for each row execute function public.set_diubah_pada();
drop trigger if exists jadwal_diubah_pada on public.jadwal_berulang;
create trigger jadwal_diubah_pada before update on public.jadwal_berulang
  for each row execute function public.set_diubah_pada();

-- ---------- Aturan status tugas ----------
-- 1) Review hanya untuk tugas yang memakai Review.
-- 2) Pindah ke Selesai hanya oleh PIC atau pembuat.
-- 3) Tanggal selesai & progres diisi otomatis.
create or replace function public.aturan_status_tugas()
returns trigger language plpgsql set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  total int;
begin
  if new.status = 'review' and not new.pakai_review then
    raise exception 'Tugas ini tidak memakai tahap Review.';
  end if;

  if new.status = 'selesai' and (tg_op = 'INSERT' or old.status <> 'selesai') then
    if uid is not null and uid <> new.pic_id and uid <> new.dibuat_oleh then
      raise exception 'Hanya PIC atau pembuat tugas yang bisa menandai Selesai.';
    end if;
    new.selesai_pada := now();
  elsif new.status <> 'selesai' then
    new.selesai_pada := null;
  end if;

  if tg_op = 'INSERT' then
    new.progres := case when new.status = 'selesai' then 100 else 0 end;
  else
    select count(*) into total from public.tugas_checklist where tugas_id = new.id;
    if total = 0 then
      new.progres := case when new.status = 'selesai' then 100 else 0 end;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists tugas_aturan_status on public.tugas;
create trigger tugas_aturan_status before insert or update on public.tugas
  for each row execute function public.aturan_status_tugas();

-- ---------- Progres % otomatis dari checklist ----------
create or replace function public.hitung_progres_tugas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  tid uuid := coalesce(new.tugas_id, old.tugas_id);
  total int;
  selesai int;
begin
  select count(*), count(*) filter (where dicentang) into total, selesai
    from public.tugas_checklist where tugas_id = tid;
  if total > 0 then
    update public.tugas set progres = round(100.0 * selesai / total) where id = tid;
  else
    update public.tugas set progres = case when status = 'selesai' then 100 else 0 end where id = tid;
  end if;
  return null;
end $$;

drop trigger if exists checklist_hitung_progres on public.tugas_checklist;
create trigger checklist_hitung_progres after insert or update or delete on public.tugas_checklist
  for each row execute function public.hitung_progres_tugas();

-- ---------- Riwayat otomatis untuk tugas ----------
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
  elsif (old.judul, old.deskripsi, old.kategori, old.prioritas, old.pic_id, old.deadline, old.pakai_review)
        is distinct from
        (new.judul, new.deskripsi, new.kategori, new.prioritas, new.pic_id, new.deadline, new.pakai_review) then
    a := 'ubah'; r := 'mengubah detail tugas';
  else
    return null; -- misalnya hanya progres berubah: tidak dicatat
  end if;

  insert into public.riwayat_aktivitas (pelaku_id, aksi, tabel, data_id, ringkasan, sebelum, sesudah)
  values (
    (select auth.uid()), a, 'tugas', new.id, r,
    case when tg_op = 'UPDATE' then to_jsonb(old) - 'progres' - 'diubah_pada' end,
    to_jsonb(new) - 'progres' - 'diubah_pada'
  );
  return null;
end $$;

drop trigger if exists tugas_catat_riwayat on public.tugas;
create trigger tugas_catat_riwayat after insert or update on public.tugas
  for each row execute function public.catat_riwayat_tugas();

-- ---------- Tugas berulang (dijalankan otomatis tiap hari) ----------
create or replace function public.buat_tugas_berulang()
returns int language plpgsql security definer set search_path = '' as $$
declare
  j record;
  t record;
  hari date := (now() at time zone 'Asia/Jakarta')::date;
  baru uuid;
  n int := 0;
  i int;
begin
  for j in
    select * from public.jadwal_berulang
    where aktif and jadwal_berikutnya <= hari
    for update
  loop
    select * into t from public.template_tugas where id = j.template_id and diarsipkan_pada is null;
    if found then
      insert into public.tugas (judul, deskripsi, kategori, prioritas, pakai_review, pic_id, dibuat_oleh,
                                deadline, asal, asal_id)
      values (t.judul, t.deskripsi, t.kategori, t.prioritas, t.pakai_review, j.pic_id,
              coalesce(j.dibuat_oleh, j.pic_id), j.jadwal_berikutnya, 'berulang', j.id)
      returning id into baru;
      if array_length(t.checklist, 1) is not null then
        for i in 1 .. array_length(t.checklist, 1) loop
          insert into public.tugas_checklist (tugas_id, isi, urutan) values (baru, t.checklist[i], i);
        end loop;
      end if;
      n := n + 1;
    end if;

    update public.jadwal_berulang set jadwal_berikutnya = (
      case j.pola
        when 'harian' then greatest(j.jadwal_berikutnya, hari) + 1
        when 'mingguan' then greatest(j.jadwal_berikutnya, hari) + 7
        else (greatest(j.jadwal_berikutnya, hari) + interval '1 month')::date
      end)
    where id = j.id;
  end loop;
  return n;
end $$;

revoke all on function public.buat_tugas_berulang() from public, anon, authenticated;

-- Jalankan setiap hari pukul 00.05 WIB (17.05 UTC)
create extension if not exists pg_cron;
do $$ begin
  perform cron.unschedule('tugas-berulang-harian');
exception when others then null; end $$;
select cron.schedule('tugas-berulang-harian', '5 17 * * *', $$select public.buat_tugas_berulang()$$);

-- ---------- Aturan akses (RLS) ----------
alter table public.tugas enable row level security;
alter table public.tugas_kolaborator enable row level security;
alter table public.tugas_checklist enable row level security;
alter table public.template_tugas enable row level security;
alter table public.jadwal_berulang enable row level security;
alter table public.lampiran enable row level security;
alter table public.riwayat_aktivitas enable row level security;

-- Tugas: anggota aktif bisa lihat, tambah, ubah. Hapus permanen hanya Admin dari Arsip.
drop policy if exists "lihat tugas" on public.tugas;
create policy "lihat tugas" on public.tugas for select to authenticated
  using ((select public.saya_aktif()));
drop policy if exists "tambah tugas" on public.tugas;
create policy "tambah tugas" on public.tugas for insert to authenticated
  with check ((select public.saya_aktif()) and dibuat_oleh = (select auth.uid()));
drop policy if exists "ubah tugas" on public.tugas;
create policy "ubah tugas" on public.tugas for update to authenticated
  using ((select public.saya_aktif())) with check ((select public.saya_aktif()));
drop policy if exists "hapus permanen tugas arsip" on public.tugas;
create policy "hapus permanen tugas arsip" on public.tugas for delete to authenticated
  using ((select public.saya_admin()) and diarsipkan_pada is not null);

-- Kolaborator, Checklist, Lampiran, Template, Jadwal: anggota aktif bisa semua.
do $$
declare tb text;
begin
  foreach tb in array array['tugas_kolaborator', 'tugas_checklist', 'lampiran', 'template_tugas', 'jadwal_berulang'] loop
    execute format('drop policy if exists "anggota aktif kelola" on public.%I', tb);
    execute format(
      'create policy "anggota aktif kelola" on public.%I for all to authenticated
         using ((select public.saya_aktif())) with check ((select public.saya_aktif()))', tb);
  end loop;
end $$;

-- Riwayat: hanya bisa dibaca (diisi otomatis oleh sistem).
drop policy if exists "lihat riwayat" on public.riwayat_aktivitas;
create policy "lihat riwayat" on public.riwayat_aktivitas for select to authenticated
  using ((select public.saya_aktif()));

-- ---------- Izin tabel untuk user yang login ----------
grant select, insert, update, delete on public.tugas, public.tugas_kolaborator, public.tugas_checklist,
  public.template_tugas, public.jadwal_berulang, public.lampiran to authenticated;
grant select on public.riwayat_aktivitas to authenticated;

-- ---------- Real-time: perubahan tugas langsung muncul di layar lain ----------
do $$ begin
  alter publication supabase_realtime add table public.tugas;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.tugas_checklist;
exception when duplicate_object then null; end $$;
