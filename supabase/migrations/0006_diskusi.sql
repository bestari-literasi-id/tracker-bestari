-- =============================================================
-- Tracker Tim Bestari — Modul 5: Diskusi
-- Lembar: Ruang Chat, Pesan, Tanda Baca, Pengumuman, Catatan Rapat,
--         Komentar (di detail tugas) + tempat file lampiran chat.
-- Jalankan SEKALI di Supabase > SQL Editor (aman diulang).
-- Butuh: 0001 s/d 0005 sudah dijalankan.
-- =============================================================

-- ---------- Ruang Chat (grup) ----------
create table if not exists public.ruang_chat (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (slug ~ '^[a-z0-9-]+$'),
  nama            text not null,
  deskripsi       text,
  ikon            text not null default '💬',
  urutan          int not null default 0,
  diarsipkan_pada timestamptz,
  dibuat_pada     timestamptz not null default now()
);

insert into public.ruang_chat (slug, nama, deskripsi, ikon, urutan) values
  ('umum',         'Umum',           'Obrolan kerja seluruh tim.',                     '💬', 1),
  ('bisnis',       'Bisnis',         'Mitra, donasi, sponsor, pengembangan organisasi.', '💼', 2),
  ('medsos-admin', 'Medsos & Admin', 'Konten media sosial dan administrasi.',          '📱', 3),
  ('program',      'Program',        'Program, kelas, lomba, dan keanggotaan.',        '📚', 4)
on conflict (slug) do nothing;

-- ---------- Pesan ----------
-- lampiran: daftar [{ "jenis": "link"|"file", "nama": "...", "url": "...", "path": "...", "tipe": "image/png", "ukuran": 1234 }]
create table if not exists public.pesan (
  id           uuid primary key default gen_random_uuid(),
  ruang_id     uuid not null references public.ruang_chat(id) on delete cascade,
  pengirim_id  uuid not null references public.anggota(id) default auth.uid(),
  isi          text not null default '',
  lampiran     jsonb not null default '[]'::jsonb check (jsonb_typeof(lampiran) = 'array'),
  balas_ke     uuid references public.pesan(id) on delete set null,
  sebut        uuid[] not null default '{}',
  tugas_id     uuid references public.tugas(id) on delete set null,
  diedit_pada  timestamptz,
  dihapus_pada timestamptz,
  dibuat_pada  timestamptz not null default now(),
  check (length(trim(isi)) > 0 or jsonb_array_length(lampiran) > 0 or dihapus_pada is not null)
);
create index if not exists pesan_ruang_waktu_idx on public.pesan (ruang_id, dibuat_pada desc);

-- Saat pesan diubah: catat waktu edit; pesan yang sudah dihapus tidak bisa diubah lagi.
create or replace function public.aturan_ubah_pesan()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.dihapus_pada is not null and (select auth.uid()) is not null then
    raise exception 'Pesan ini sudah dihapus.';
  end if;
  new.ruang_id := old.ruang_id;
  new.pengirim_id := old.pengirim_id;
  new.dibuat_pada := old.dibuat_pada;
  if new.dihapus_pada is not null and old.dihapus_pada is null then
    new.isi := '';
    new.lampiran := '[]'::jsonb;
    new.sebut := '{}';
  elsif new.isi is distinct from old.isi or new.lampiran is distinct from old.lampiran then
    new.diedit_pada := now();
  end if;
  return new;
end $$;

drop trigger if exists pesan_aturan_ubah on public.pesan;
create trigger pesan_aturan_ubah before update on public.pesan
  for each row execute function public.aturan_ubah_pesan();

-- ---------- Tanda Baca (sampai mana tiap orang sudah membaca) ----------
create table if not exists public.tanda_baca (
  ruang_id      uuid not null references public.ruang_chat(id) on delete cascade,
  anggota_id    uuid not null references public.anggota(id) on delete cascade default auth.uid(),
  terakhir_baca timestamptz not null default now(),
  primary key (ruang_id, anggota_id)
);

-- Jumlah pesan belum dibaca per ruang (untuk angka di daftar ruang & menu)
create or replace function public.jumlah_belum_dibaca()
returns table (ruang_id uuid, jumlah int)
language sql stable security invoker set search_path = '' as $$
  select r.id, count(p.id)::int
  from public.ruang_chat r
  left join public.tanda_baca tb on tb.ruang_id = r.id and tb.anggota_id = (select auth.uid())
  left join public.pesan p on p.ruang_id = r.id
    and p.dihapus_pada is null
    and p.pengirim_id <> (select auth.uid())
    and p.dibuat_pada > coalesce(tb.terakhir_baca, '-infinity'::timestamptz)
  where r.diarsipkan_pada is null
  group by r.id;
$$;
revoke all on function public.jumlah_belum_dibaca() from public, anon;
grant execute on function public.jumlah_belum_dibaca() to authenticated;

-- ---------- Pengumuman (disematkan di atas chat) ----------
create table if not exists public.pengumuman (
  id              uuid primary key default gen_random_uuid(),
  judul           text not null check (length(trim(judul)) > 0),
  isi             text,
  disematkan      boolean not null default true,
  berlaku_sampai  date,
  dibuat_oleh     uuid not null references public.anggota(id) default auth.uid(),
  diarsipkan_pada timestamptz,
  dibuat_pada     timestamptz not null default now(),
  diubah_pada     timestamptz not null default now()
);

drop trigger if exists pengumuman_diubah_pada on public.pengumuman;
create trigger pengumuman_diubah_pada before update on public.pengumuman
  for each row execute function public.set_diubah_pada();
drop trigger if exists pengumuman_catat_riwayat on public.pengumuman;
create trigger pengumuman_catat_riwayat after insert or update on public.pengumuman
  for each row execute function public.catat_riwayat_umum('pengumuman');

-- ---------- Catatan Rapat ----------
create table if not exists public.catatan_rapat (
  id              uuid primary key default gen_random_uuid(),
  judul           text not null check (length(trim(judul)) > 0),
  tanggal         date not null default ((now() at time zone 'Asia/Jakarta')::date),
  agenda_id       uuid references public.agenda(id) on delete set null,
  peserta         uuid[] not null default '{}',
  isi             text,
  keputusan       text,
  dibuat_oleh     uuid not null references public.anggota(id) default auth.uid(),
  diarsipkan_pada timestamptz,
  dibuat_pada     timestamptz not null default now(),
  diubah_pada     timestamptz not null default now()
);
create index if not exists catatan_rapat_tanggal_idx on public.catatan_rapat (tanggal desc) where diarsipkan_pada is null;

drop trigger if exists catatan_rapat_diubah_pada on public.catatan_rapat;
create trigger catatan_rapat_diubah_pada before update on public.catatan_rapat
  for each row execute function public.set_diubah_pada();
drop trigger if exists catatan_rapat_catat_riwayat on public.catatan_rapat;
create trigger catatan_rapat_catat_riwayat after insert or update on public.catatan_rapat
  for each row execute function public.catat_riwayat_umum('rapat');

-- ---------- Komentar di tugas ----------
create table if not exists public.komentar (
  id           uuid primary key default gen_random_uuid(),
  tugas_id     uuid not null references public.tugas(id) on delete cascade,
  penulis_id   uuid not null references public.anggota(id) default auth.uid(),
  isi          text not null default '',
  sebut        uuid[] not null default '{}',
  diedit_pada  timestamptz,
  dihapus_pada timestamptz,
  dibuat_pada  timestamptz not null default now(),
  check (length(trim(isi)) > 0 or dihapus_pada is not null)
);
create index if not exists komentar_tugas_idx on public.komentar (tugas_id, dibuat_pada);

create or replace function public.aturan_ubah_komentar()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.dihapus_pada is not null and (select auth.uid()) is not null then
    raise exception 'Komentar ini sudah dihapus.';
  end if;
  new.tugas_id := old.tugas_id;
  new.penulis_id := old.penulis_id;
  new.dibuat_pada := old.dibuat_pada;
  if new.dihapus_pada is not null and old.dihapus_pada is null then
    new.isi := '';
    new.sebut := '{}';
  elsif new.isi is distinct from old.isi then
    new.diedit_pada := now();
  end if;
  return new;
end $$;

drop trigger if exists komentar_aturan_ubah on public.komentar;
create trigger komentar_aturan_ubah before update on public.komentar
  for each row execute function public.aturan_ubah_komentar();

-- ---------- Pesan chat → tugas: tandai pesannya otomatis ----------
create or replace function public.tandai_sumber_tugas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.asal = 'chat' and new.asal_id is not null then
    update public.pesan set tugas_id = new.id where id = new.asal_id and tugas_id is null and dihapus_pada is null;
  end if;
  return null;
end $$;

drop trigger if exists tugas_tandai_sumber on public.tugas;
create trigger tugas_tandai_sumber after insert on public.tugas
  for each row execute function public.tandai_sumber_tugas();

-- ---------- Aturan akses (RLS) ----------
alter table public.ruang_chat enable row level security;
alter table public.pesan enable row level security;
alter table public.tanda_baca enable row level security;
alter table public.pengumuman enable row level security;
alter table public.catatan_rapat enable row level security;
alter table public.komentar enable row level security;

-- Ruang chat: semua anggota aktif bisa lihat; tambah/ubah ruang khusus Admin.
drop policy if exists "lihat" on public.ruang_chat;
create policy "lihat" on public.ruang_chat for select to authenticated
  using ((select public.saya_aktif()));
drop policy if exists "admin kelola" on public.ruang_chat;
create policy "admin kelola" on public.ruang_chat for all to authenticated
  using ((select public.saya_admin())) with check ((select public.saya_admin()));

-- Pesan & Komentar: semua bisa baca; kirim atas nama sendiri; ubah/hapus hanya milik sendiri.
drop policy if exists "lihat" on public.pesan;
create policy "lihat" on public.pesan for select to authenticated
  using ((select public.saya_aktif()));
drop policy if exists "kirim" on public.pesan;
create policy "kirim" on public.pesan for insert to authenticated
  with check ((select public.saya_aktif()) and pengirim_id = (select auth.uid()) and tugas_id is null);
drop policy if exists "ubah milik sendiri" on public.pesan;
create policy "ubah milik sendiri" on public.pesan for update to authenticated
  using ((select public.saya_aktif()) and pengirim_id = (select auth.uid()))
  with check (pengirim_id = (select auth.uid()));

drop policy if exists "lihat" on public.komentar;
create policy "lihat" on public.komentar for select to authenticated
  using ((select public.saya_aktif()));
drop policy if exists "kirim" on public.komentar;
create policy "kirim" on public.komentar for insert to authenticated
  with check ((select public.saya_aktif()) and penulis_id = (select auth.uid()));
drop policy if exists "ubah milik sendiri" on public.komentar;
create policy "ubah milik sendiri" on public.komentar for update to authenticated
  using ((select public.saya_aktif()) and penulis_id = (select auth.uid()))
  with check (penulis_id = (select auth.uid()));

-- Tanda baca: tiap orang hanya mengelola miliknya sendiri.
drop policy if exists "milik sendiri" on public.tanda_baca;
create policy "milik sendiri" on public.tanda_baca for all to authenticated
  using (anggota_id = (select auth.uid()))
  with check (anggota_id = (select auth.uid()) and (select public.saya_aktif()));

-- Pengumuman & Catatan Rapat: semua anggota aktif bisa tambah/ubah/arsipkan.
do $$
declare tb text;
begin
  foreach tb in array array['pengumuman', 'catatan_rapat'] loop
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

-- ---------- Izin tabel untuk user yang login (WAJIB) ----------
grant select, insert, update, delete on public.ruang_chat, public.tanda_baca,
  public.pengumuman, public.catatan_rapat to authenticated;
grant select, insert, update on public.pesan, public.komentar to authenticated;

-- ---------- Real-time ----------
do $$
declare tb text;
begin
  foreach tb in array array['pesan', 'komentar', 'pengumuman', 'catatan_rapat'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', tb);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- ---------- Tempat file lampiran chat (Supabase Storage, privat, maks 10 MB) ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('lampiran', 'lampiran', false, 10485760)
on conflict (id) do update set public = false, file_size_limit = 10485760;

drop policy if exists "bestari lihat lampiran" on storage.objects;
create policy "bestari lihat lampiran" on storage.objects for select to authenticated
  using (bucket_id = 'lampiran' and (select public.saya_aktif()));
drop policy if exists "bestari unggah lampiran" on storage.objects;
create policy "bestari unggah lampiran" on storage.objects for insert to authenticated
  with check (bucket_id = 'lampiran' and (select public.saya_aktif()));
