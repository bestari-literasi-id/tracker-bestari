-- =============================================================
-- Tracker Tim Bestari — Modul 9: Notifikasi (lonceng + email)
-- Lembar: Notifikasi. Diisi OTOMATIS oleh database saat:
--   • kamu ditugaskan / jadi kolaborator / dapat serah terima konten
--   • deadline tugasmu besok (H-1) atau sudah lewat
--   • kamu di-@mention di chat atau komentar (+ komentar baru di tugasmu)
--   • kendala peserta diteruskan ke kamu
--   • rekap Jumat sore
-- Email ikut dikirim dari website (Resend) kalau sudah dinyalakan.
-- Jalankan SEKALI di Supabase > SQL Editor (aman diulang).
-- Butuh: 0001 s/d 0007 sudah dijalankan.
-- =============================================================

create table if not exists public.notifikasi (
  id                 uuid primary key default gen_random_uuid(),
  penerima_id        uuid not null references public.anggota(id) on delete cascade,
  pelaku_id          uuid references public.anggota(id) on delete set null,
  jenis              text not null check (jenis in (
                       'ditugaskan', 'kolaborator', 'serah_terima', 'tugas_rutin',
                       'deadline_besok', 'terlambat',
                       'sebut_chat', 'sebut_komentar', 'komentar',
                       'kendala_diteruskan', 'ringkasan')),
  judul              text not null,
  isi                text,
  tautan             text not null default '/',
  data_tabel         text,
  data_id            uuid,
  kunci              text unique,          -- penanda anti-dobel (mis. H-1 cukup sekali)
  dibaca_pada        timestamptz,
  email_status       text not null default 'tidak'
                     check (email_status in ('tidak', 'menunggu', 'diproses', 'terkirim', 'gagal', 'kedaluwarsa')),
  email_dikirim_pada timestamptz,
  email_error        text,
  dibuat_pada        timestamptz not null default now()
);
create index if not exists notifikasi_penerima_idx on public.notifikasi (penerima_id, dibuat_pada desc);
create index if not exists notifikasi_belum_dibaca_idx on public.notifikasi (penerima_id) where dibaca_pada is null;
create index if not exists notifikasi_email_idx on public.notifikasi (dibuat_pada) where email_status in ('menunggu', 'diproses');

-- ---------- Pembuat notifikasi (dipakai semua pemicu di bawah) ----------
-- Tidak mengirim ke diri sendiri, tidak ke akun nonaktif.
-- Email hanya untuk jenis penting & kalau orangnya tidak mematikan email.
create or replace function public.buat_notifikasi(
  p_penerima uuid, p_jenis text, p_judul text, p_isi text, p_tautan text,
  p_tabel text default null, p_data uuid default null, p_kunci text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  mau_email boolean;
begin
  if p_penerima is null or p_penerima = uid then return; end if;
  select notif_email into mau_email from public.anggota where id = p_penerima and aktif;
  if not found then return; end if;

  insert into public.notifikasi (penerima_id, pelaku_id, jenis, judul, isi, tautan, data_tabel, data_id, kunci, email_status)
  values (
    p_penerima, uid, p_jenis, left(p_judul, 200), left(p_isi, 400), coalesce(p_tautan, '/'), p_tabel, p_data, p_kunci,
    case when mau_email and p_jenis in ('ditugaskan', 'kolaborator', 'serah_terima', 'deadline_besok', 'terlambat',
                                         'sebut_chat', 'sebut_komentar', 'kendala_diteruskan')
         then 'menunggu' else 'tidak' end
  )
  on conflict (kunci) do nothing;
end $$;
revoke all on function public.buat_notifikasi(uuid, text, text, text, text, text, uuid, text) from public, anon, authenticated;

-- Nama depan pelaku (untuk kalimat "Rapi menugaskanmu ...")
create or replace function public.nama_pelaku()
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select split_part(nama, ' ', 1) from public.anggota where id = (select auth.uid())), 'Sistem');
$$;
revoke all on function public.nama_pelaku() from public, anon, authenticated;

-- ---------- 1) Tugas: ditugaskan / serah terima / tugas rutin ----------
create or replace function public.notif_tugas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  nama_prog text;
begin
  if new.diarsipkan_pada is not null or new.status = 'selesai' then return null; end if;
  if tg_op = 'UPDATE' and old.pic_id is not distinct from new.pic_id then return null; end if;

  if tg_op = 'INSERT' and new.asal = 'program' then
    select nama into nama_prog from public.program where id = new.program_id;
    perform public.buat_notifikasi(new.pic_id, 'serah_terima',
      public.nama_pelaku() || ' menyerahkan konten dari program ' || coalesce(nama_prog, '-'),
      new.judul || coalesce(' · deadline ' || to_char(new.deadline, 'DD/MM/YYYY'), ''),
      '/tugas/' || new.id, 'tugas', new.id);
  elsif tg_op = 'INSERT' and new.asal = 'berulang' then
    perform public.buat_notifikasi(new.pic_id, 'tugas_rutin',
      'Tugas rutin baru: ' || new.judul,
      coalesce('Deadline ' || to_char(new.deadline, 'DD/MM/YYYY'), null),
      '/tugas/' || new.id, 'tugas', new.id);
  else
    perform public.buat_notifikasi(new.pic_id, 'ditugaskan',
      public.nama_pelaku() || ' menugaskanmu: ' || new.judul,
      concat_ws(' · ', 'Prioritas ' || new.prioritas, 'deadline ' || to_char(new.deadline, 'DD/MM/YYYY')),
      '/tugas/' || new.id, 'tugas', new.id);
  end if;
  return null;
end $$;

drop trigger if exists tugas_notif on public.tugas;
create trigger tugas_notif after insert or update of pic_id on public.tugas
  for each row execute function public.notif_tugas();

-- ---------- 2) Kolaborator tugas ----------
create or replace function public.notif_kolaborator()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  t record;
begin
  select id, judul, pic_id, deadline, status, diarsipkan_pada into t from public.tugas where id = new.tugas_id;
  if not found or t.diarsipkan_pada is not null or t.status = 'selesai' or t.pic_id = new.anggota_id then
    return null;
  end if;
  perform public.buat_notifikasi(new.anggota_id, 'kolaborator',
    public.nama_pelaku() || ' mengajakmu jadi kolaborator: ' || t.judul,
    coalesce('Deadline ' || to_char(t.deadline, 'DD/MM/YYYY'), null),
    '/tugas/' || t.id, 'tugas', t.id, 'kolab:' || t.id || ':' || new.anggota_id);
  return null;
end $$;

drop trigger if exists kolaborator_notif on public.tugas_kolaborator;
create trigger kolaborator_notif after insert on public.tugas_kolaborator
  for each row execute function public.notif_kolaborator();

-- ---------- 3) Komentar tugas: @mention + kabari PIC & kolaborator ----------
create or replace function public.notif_komentar()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  t record;
  orang uuid;
  cuplikan text := left(regexp_replace(new.isi, '\s+', ' ', 'g'), 160);
  baru uuid[];
begin
  if new.dihapus_pada is not null then return null; end if;
  select id, judul, pic_id into t from public.tugas where id = new.tugas_id;
  if not found then return null; end if;

  baru := case when tg_op = 'INSERT' then new.sebut
               else array(select unnest(new.sebut) except select unnest(old.sebut)) end;
  foreach orang in array coalesce(baru, '{}') loop
    perform public.buat_notifikasi(orang, 'sebut_komentar',
      public.nama_pelaku() || ' menyebutmu di tugas ' || t.judul, cuplikan,
      '/tugas/' || t.id || '#komentar', 'komentar', new.id, 'sebut:komentar:' || new.id || ':' || orang);
  end loop;

  if tg_op = 'INSERT' then
    for orang in
      select t.pic_id union select anggota_id from public.tugas_kolaborator where tugas_id = t.id
    loop
      if not (orang = any (new.sebut)) then
        perform public.buat_notifikasi(orang, 'komentar',
          public.nama_pelaku() || ' berkomentar di tugas ' || t.judul, cuplikan,
          '/tugas/' || t.id || '#komentar', 'komentar', new.id);
      end if;
    end loop;
  end if;
  return null;
end $$;

drop trigger if exists komentar_notif on public.komentar;
create trigger komentar_notif after insert or update of sebut on public.komentar
  for each row execute function public.notif_komentar();

-- ---------- 4) Chat: @mention ----------
create or replace function public.notif_pesan()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  r record;
  orang uuid;
  baru uuid[];
begin
  if new.dihapus_pada is not null then return null; end if;
  baru := case when tg_op = 'INSERT' then new.sebut
               else array(select unnest(new.sebut) except select unnest(old.sebut)) end;
  if coalesce(array_length(baru, 1), 0) = 0 then return null; end if;
  select slug, nama into r from public.ruang_chat where id = new.ruang_id;
  foreach orang in array baru loop
    perform public.buat_notifikasi(orang, 'sebut_chat',
      public.nama_pelaku() || ' menyebutmu di chat ' || coalesce(r.nama, ''),
      left(regexp_replace(new.isi, '\s+', ' ', 'g'), 160),
      '/diskusi/chat/' || coalesce(r.slug, 'umum'), 'pesan', new.id, 'sebut:pesan:' || new.id || ':' || orang);
  end loop;
  return null;
end $$;

drop trigger if exists pesan_notif on public.pesan;
create trigger pesan_notif after insert or update of sebut on public.pesan
  for each row execute function public.notif_pesan();

-- ---------- 5) Kendala peserta diteruskan ----------
create or replace function public.notif_kendala()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.diteruskan_ke is null or new.diarsipkan_pada is not null or new.status = 'selesai' then return null; end if;
  if tg_op = 'UPDATE' and old.diteruskan_ke is not distinct from new.diteruskan_ke then return null; end if;
  perform public.buat_notifikasi(new.diteruskan_ke, 'kendala_diteruskan',
    case when new.mendesak then '[MENDESAK] ' else '' end
      || public.nama_pelaku() || ' meneruskan kendala peserta: ' || new.nama_peserta,
    left(regexp_replace(new.isi, '\s+', ' ', 'g'), 160),
    '/kendala/' || new.id, 'kendala', new.id);
  return null;
end $$;

drop trigger if exists kendala_notif on public.kendala_peserta;
create trigger kendala_notif after insert or update of diteruskan_ke on public.kendala_peserta
  for each row execute function public.notif_kendala();

-- ---------- 6) Pengingat deadline (otomatis tiap pagi 06.30 WIB) ----------
create or replace function public.notifikasi_deadline()
returns int language plpgsql security definer set search_path = '' as $$
declare
  hari date := (now() at time zone 'Asia/Jakarta')::date;
  t record;
  orang uuid;
  n int := 0;
begin
  for t in
    select id, judul, deadline, pic_id from public.tugas
    where diarsipkan_pada is null and status <> 'selesai' and deadline is not null and deadline <= hari + 1
  loop
    for orang in select t.pic_id union select anggota_id from public.tugas_kolaborator where tugas_id = t.id loop
      if t.deadline = hari + 1 then
        perform public.buat_notifikasi(orang, 'deadline_besok', 'Deadline besok: ' || t.judul,
          'Deadline ' || to_char(t.deadline, 'DD/MM/YYYY') || '. Yuk selesaikan atau kabari tim kalau butuh bantuan.',
          '/tugas/' || t.id, 'tugas', t.id, 'h1:' || t.id || ':' || orang || ':' || t.deadline);
        n := n + 1;
      elsif t.deadline < hari then
        perform public.buat_notifikasi(orang, 'terlambat', 'Lewat deadline: ' || t.judul,
          'Deadline ' || to_char(t.deadline, 'DD/MM/YYYY') || ' sudah lewat. Perbarui status atau ubah deadline-nya ya.',
          '/tugas/' || t.id, 'tugas', t.id, 'telat:' || t.id || ':' || orang || ':' || t.deadline);
        n := n + 1;
      end if;
    end loop;
  end loop;

  -- Bersih-bersih: notifikasi yang sudah dibaca > 90 hari dihapus
  delete from public.notifikasi where dibaca_pada is not null and dibuat_pada < now() - interval '90 days';
  return n;
end $$;
revoke all on function public.notifikasi_deadline() from public, anon, authenticated;

-- ---------- 7) Rekap Jumat di lonceng (Jumat 16.00 WIB) ----------
create or replace function public.notifikasi_rekap_jumat()
returns int language plpgsql security definer set search_path = '' as $$
declare
  hari date := (now() at time zone 'Asia/Jakarta')::date;
  senin date := hari - (extract(isodow from hari)::int - 1);
  a record;
  n int := 0;
  j_selesai int; j_aktif int; j_telat int; j_kendala int;
begin
  for a in select x.id from public.anggota x where x.aktif loop
    select count(*) filter (where status = 'selesai' and (selesai_pada at time zone 'Asia/Jakarta')::date >= senin),
           count(*) filter (where status <> 'selesai'),
           count(*) filter (where status <> 'selesai' and deadline < hari)
      into j_selesai, j_aktif, j_telat
      from public.tugas
      where diarsipkan_pada is null
        and (pic_id = a.id or id in (select tugas_id from public.tugas_kolaborator where anggota_id = a.id));
    select count(*) into j_kendala from public.kendala_peserta
      where diarsipkan_pada is null and diteruskan_ke = a.id and status <> 'selesai';
    perform public.buat_notifikasi(a.id, 'ringkasan', 'Rekap Jumat: ' || j_selesai || ' tugasmu selesai minggu ini',
      j_aktif || ' tugas masih aktif' || case when j_telat > 0 then ', ' || j_telat || ' lewat deadline' else '' end
        || case when j_kendala > 0 then ' · ' || j_kendala || ' kendala peserta menunggumu' else '' end
        || '. Lihat laporan tim lengkapnya.',
      '/laporan', null, null, 'rekap:' || a.id || ':' || hari);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.notifikasi_rekap_jumat() from public, anon, authenticated;

do $$ begin perform cron.unschedule('notifikasi-deadline'); exception when others then null; end $$;
select cron.schedule('notifikasi-deadline', '30 23 * * *', $$select public.notifikasi_deadline()$$);
do $$ begin perform cron.unschedule('notifikasi-rekap-jumat'); exception when others then null; end $$;
select cron.schedule('notifikasi-rekap-jumat', '0 9 * * 5', $$select public.notifikasi_rekap_jumat()$$);

-- ---------- Setelan email pribadi (Profil) ----------
create or replace function public.atur_notif_email(p_aktif boolean)
returns void language sql security definer set search_path = '' as $$
  update public.anggota set notif_email = p_aktif where id = (select auth.uid());
$$;
revoke all on function public.atur_notif_email(boolean) from public, anon;
grant execute on function public.atur_notif_email(boolean) to authenticated;

-- ---------- Antrean email (dipanggil server website, kunci rahasia) ----------
-- Ambil maks. p_batas email yang menunggu & tandai "diproses" supaya tidak terkirim dobel.
-- Email yang tertahan > 2 hari (mis. sebelum email dinyalakan) tidak dikirim lagi.
create or replace function public.klaim_email_notifikasi(p_batas int default 20)
returns table (id uuid, email text, nama text, jenis text, judul text, isi text, tautan text)
language plpgsql security definer set search_path = '' as $$
begin
  update public.notifikasi n set email_status = 'kedaluwarsa'
    where n.email_status = 'menunggu' and n.dibuat_pada < now() - interval '2 days';
  -- yang macet di "diproses" > 15 menit dicoba lagi
  update public.notifikasi n set email_status = 'menunggu'
    where n.email_status = 'diproses' and n.email_dikirim_pada < now() - interval '15 minutes';

  return query
  with dipilih as (
    select n.id from public.notifikasi n
    where n.email_status = 'menunggu'
    order by n.dibuat_pada
    limit p_batas
    for update skip locked
  )
  update public.notifikasi n set email_status = 'diproses', email_dikirim_pada = now()
  from dipilih, public.anggota a
  where n.id = dipilih.id and a.id = n.penerima_id
  returning n.id, a.email, a.nama, n.jenis, n.judul, n.isi, n.tautan;
end $$;
revoke all on function public.klaim_email_notifikasi(int) from public, anon, authenticated;
grant execute on function public.klaim_email_notifikasi(int) to service_role;

-- ---------- Aturan akses (RLS) ----------
alter table public.notifikasi enable row level security;

drop policy if exists "milik sendiri" on public.notifikasi;
create policy "milik sendiri" on public.notifikasi for select to authenticated
  using (penerima_id = (select auth.uid()));
drop policy if exists "tandai dibaca" on public.notifikasi;
create policy "tandai dibaca" on public.notifikasi for update to authenticated
  using (penerima_id = (select auth.uid())) with check (penerima_id = (select auth.uid()));
drop policy if exists "hapus milik sendiri" on public.notifikasi;
create policy "hapus milik sendiri" on public.notifikasi for delete to authenticated
  using (penerima_id = (select auth.uid()));

-- ---------- Izin tabel (WAJIB) ----------
-- User login: baca, tandai dibaca, hapus notifikasinya sendiri. Tidak bisa membuat notifikasi palsu.
grant select, delete on public.notifikasi to authenticated;
grant update (dibaca_pada) on public.notifikasi to authenticated;
-- Server website (kunci rahasia): kirim email & rekap Jumat.
grant select, update on public.notifikasi to service_role;
grant select on public.anggota, public.tugas, public.tugas_kolaborator, public.kendala_peserta to service_role;

-- ---------- Real-time: lonceng langsung bertambah ----------
do $$ begin
  alter publication supabase_realtime add table public.notifikasi;
exception when duplicate_object then null; end $$;

-- Minta Supabase membaca ulang struktur tabel (biar menu langsung jalan)
notify pgrst, 'reload schema';
