-- =============================================================
-- Tracker Tim Bestari — Modul 6: Kendala Peserta
-- Lembar: Kendala Peserta (keluhan / pertanyaan peserta dari WA, DM,
-- email, form). Dicatat (biasanya oleh Selviani), diteruskan ke
-- Rapi (mitra/donasi/sponsor) atau Wahyuningsih (kelas/lomba/sertifikat),
-- lalu ditangani sampai Selesai. Riwayat & lampiran pakai lembar umum.
-- Jalankan SEKALI di Supabase > SQL Editor (aman diulang).
-- Butuh: 0001 s/d 0006 sudah dijalankan.
-- =============================================================

create table if not exists public.kendala_peserta (
  id              uuid primary key default gen_random_uuid(),
  nama_peserta    text not null check (length(trim(nama_peserta)) > 0),
  kontak          text,                       -- no. WA / username / email peserta
  kanal           text not null default 'wa'
                  check (kanal in ('wa', 'dm_ig', 'dm_tiktok', 'email', 'form', 'lainnya')),
  kategori        text not null default 'lainnya'
                  check (kategori in ('mitra', 'donasi', 'sponsor', 'kelas', 'lomba', 'sertifikat', 'lainnya')),
  isi             text not null check (length(trim(isi)) > 0),
  mendesak        boolean not null default false,
  status          text not null default 'baru'
                  check (status in ('baru', 'diteruskan', 'ditangani', 'selesai')),
  dilaporkan_pada date not null default ((now() at time zone 'Asia/Jakarta')::date),
  dicatat_oleh    uuid not null references public.anggota(id) default auth.uid(),
  diteruskan_ke   uuid references public.anggota(id),
  diteruskan_pada timestamptz,
  program_id      uuid references public.program(id) on delete set null,
  solusi          text,
  selesai_pada    timestamptz,
  tugas_id        uuid references public.tugas(id) on delete set null,
  diarsipkan_pada timestamptz,
  dibuat_pada     timestamptz not null default now(),
  diubah_pada     timestamptz not null default now()
);
create index if not exists kendala_status_idx on public.kendala_peserta (status) where diarsipkan_pada is null;
create index if not exists kendala_penerima_idx on public.kendala_peserta (diteruskan_ke) where diarsipkan_pada is null;

drop trigger if exists kendala_diubah_pada on public.kendala_peserta;
create trigger kendala_diubah_pada before update on public.kendala_peserta
  for each row execute function public.set_diubah_pada();

-- ---------- Aturan status kendala ----------
-- 1) Diteruskan / Ditangani wajib ada penanggung jawab (diteruskan_ke).
-- 2) Begitu diteruskan ke seseorang, status Baru otomatis jadi Diteruskan.
-- 3) Selesai wajib ada solusi; tanggal selesai diisi otomatis.
create or replace function public.aturan_status_kendala()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.dicatat_oleh := old.dicatat_oleh;
    new.tugas_id := coalesce(new.tugas_id, old.tugas_id);
  end if;

  if new.diteruskan_ke is not null
     and (tg_op = 'INSERT' or old.diteruskan_ke is distinct from new.diteruskan_ke) then
    new.diteruskan_pada := now();
    if new.status = 'baru' then new.status := 'diteruskan'; end if;
  end if;
  if new.diteruskan_ke is null then
    new.diteruskan_pada := null;
    if new.status in ('diteruskan', 'ditangani') then
      raise exception 'Pilih dulu kendala ini diteruskan ke siapa.';
    end if;
  end if;

  if new.status = 'selesai' then
    if coalesce(trim(new.solusi), '') = '' then
      raise exception 'Tulis solusinya dulu sebelum menandai Selesai.';
    end if;
    if tg_op = 'INSERT' or old.status <> 'selesai' then new.selesai_pada := now(); end if;
  else
    new.selesai_pada := null;
  end if;
  return new;
end $$;

drop trigger if exists kendala_aturan_status on public.kendala_peserta;
create trigger kendala_aturan_status before insert or update on public.kendala_peserta
  for each row execute function public.aturan_status_kendala();

-- Riwayat otomatis (fungsi umum dari 0004)
drop trigger if exists kendala_catat_riwayat on public.kendala_peserta;
create trigger kendala_catat_riwayat after insert or update on public.kendala_peserta
  for each row execute function public.catat_riwayat_umum('kendala');

-- ---------- Tugas dari kendala: tandai kendalanya otomatis ----------
-- (menggantikan fungsi dari 0006, cabang chat tetap sama)
create or replace function public.tandai_sumber_tugas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.asal = 'chat' and new.asal_id is not null then
    update public.pesan set tugas_id = new.id where id = new.asal_id and tugas_id is null and dihapus_pada is null;
  elsif new.asal = 'kendala' and new.asal_id is not null then
    update public.kendala_peserta set tugas_id = new.id where id = new.asal_id and tugas_id is null;
  end if;
  return null;
end $$;

-- ---------- Aturan akses (RLS) ----------
alter table public.kendala_peserta enable row level security;

drop policy if exists "lihat" on public.kendala_peserta;
create policy "lihat" on public.kendala_peserta for select to authenticated
  using ((select public.saya_aktif()));
drop policy if exists "tambah" on public.kendala_peserta;
create policy "tambah" on public.kendala_peserta for insert to authenticated
  with check ((select public.saya_aktif()) and dicatat_oleh = (select auth.uid()));
drop policy if exists "ubah" on public.kendala_peserta;
create policy "ubah" on public.kendala_peserta for update to authenticated
  using ((select public.saya_aktif())) with check ((select public.saya_aktif()));
drop policy if exists "hapus permanen arsip" on public.kendala_peserta;
create policy "hapus permanen arsip" on public.kendala_peserta for delete to authenticated
  using ((select public.saya_admin()) and diarsipkan_pada is not null);

-- ---------- Izin tabel untuk user yang login (WAJIB) ----------
grant select, insert, update, delete on public.kendala_peserta to authenticated;

-- ---------- Real-time ----------
do $$ begin
  alter publication supabase_realtime add table public.kendala_peserta;
exception when duplicate_object then null; end $$;

-- Minta Supabase membaca ulang struktur tabel (biar menu langsung jalan)
notify pgrst, 'reload schema';
