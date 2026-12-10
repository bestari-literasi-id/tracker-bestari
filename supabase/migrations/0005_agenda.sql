-- =============================================================
-- Tracker Tim Bestari — Modul 4: Kalender
-- Lembar: Agenda (rapat, acara, agenda tim) + agenda rutin mingguan.
-- Kalender gabungan juga menampilkan deadline tugas, jadwal konten,
-- dan program/tahapan — itu diambil dari tabel yang sudah ada.
-- Jalankan SEKALI di Supabase > SQL Editor (aman diulang).
-- Butuh: 0001 s/d 0004 sudah dijalankan.
-- =============================================================

create table if not exists public.agenda (
  id              uuid primary key default gen_random_uuid(),
  judul           text not null check (length(trim(judul)) > 0),
  jenis           text not null default 'rapat' check (jenis in ('rapat', 'acara', 'lainnya')),
  tanggal         date not null,
  jam_mulai       time,
  jam_selesai     time,
  tempat          text,
  deskripsi       text,
  -- true = untuk semua tim; false = khusus satu orang (pic_id)
  untuk_semua     boolean not null default true,
  pic_id          uuid references public.anggota(id),
  -- 'mingguan' = berulang tiap minggu di hari yang sama dengan "tanggal"
  ulang           text not null default 'tidak' check (ulang in ('tidak', 'mingguan')),
  ulang_sampai    date,
  dibuat_oleh     uuid not null references public.anggota(id) default auth.uid(),
  diarsipkan_pada timestamptz,
  dibuat_pada     timestamptz not null default now(),
  diubah_pada     timestamptz not null default now(),
  check (jam_selesai is null or jam_mulai is null or jam_selesai >= jam_mulai),
  check (untuk_semua or pic_id is not null),
  check (ulang_sampai is null or ulang_sampai >= tanggal)
);
create index if not exists agenda_tanggal_idx on public.agenda (tanggal) where diarsipkan_pada is null;

drop trigger if exists agenda_diubah_pada on public.agenda;
create trigger agenda_diubah_pada before update on public.agenda
  for each row execute function public.set_diubah_pada();

-- Riwayat otomatis (pakai fungsi umum dari 0004)
drop trigger if exists agenda_catat_riwayat on public.agenda;
create trigger agenda_catat_riwayat after insert or update on public.agenda
  for each row execute function public.catat_riwayat_umum('agenda');

-- ---------- Aturan akses (RLS) ----------
alter table public.agenda enable row level security;

drop policy if exists "lihat" on public.agenda;
create policy "lihat" on public.agenda for select to authenticated
  using ((select public.saya_aktif()));
drop policy if exists "tambah" on public.agenda;
create policy "tambah" on public.agenda for insert to authenticated
  with check ((select public.saya_aktif()) and dibuat_oleh = (select auth.uid()));
drop policy if exists "ubah" on public.agenda;
create policy "ubah" on public.agenda for update to authenticated
  using ((select public.saya_aktif())) with check ((select public.saya_aktif()));
drop policy if exists "hapus permanen arsip" on public.agenda;
create policy "hapus permanen arsip" on public.agenda for delete to authenticated
  using ((select public.saya_admin()) and diarsipkan_pada is not null);

-- ---------- Izin tabel untuk user yang login (WAJIB) ----------
grant select, insert, update, delete on public.agenda to authenticated;

-- ---------- Real-time ----------
do $$ begin
  alter publication supabase_realtime add table public.agenda;
exception when duplicate_object then null; end $$;

-- ---------- Ritme kerja bawaan: Senin rapat, Jumat rekap ----------
-- Dibuat atas nama Admin pertama. Tidak dobel kalau SQL ini dijalankan ulang.
insert into public.agenda (judul, jenis, tanggal, jam_mulai, jam_selesai, tempat, deskripsi, ulang, dibuat_oleh)
select v.judul, 'rapat', v.tanggal::date, v.mulai::time, v.selesai::time, v.tempat, v.deskripsi, 'mingguan', a.id
from (values
  ('Rapat bagi tugas minggu ini', '2026-12-07', '09:00', '10:00', 'Online',
   'Ritme Senin: bahas target minggu ini dan bagi tugas ke PIC.'),
  ('Rekap progres mingguan', '2026-12-11', '15:00', '16:00', 'Online',
   'Ritme Jumat: rekap apa yang selesai, apa yang molor, dan rencana minggu depan.')
) as v(judul, tanggal, mulai, selesai, tempat, deskripsi)
cross join lateral (
  select id from public.anggota where peran = 'admin' and aktif order by dibuat_pada limit 1
) a
where not exists (
  select 1 from public.agenda g where g.judul = v.judul and g.ulang = 'mingguan'
);
