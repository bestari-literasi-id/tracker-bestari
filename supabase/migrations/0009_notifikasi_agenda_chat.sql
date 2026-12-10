-- =============================================================
-- Tracker Tim Bestari — Notifikasi tambahan
--   • Pengingat agenda/rapat H-1 di lonceng (termasuk agenda rutin mingguan)
--   • Notifikasi saat pesan chat-mu dibalas
--   • Bahan email pagi (agenda + deadline semua tugas tim + chat belum dibaca)
-- Jalankan SEKALI di Supabase > SQL Editor (aman diulang).
-- Butuh: 0001 s/d 0008 sudah dijalankan.
-- =============================================================

-- ---------- Jenis notifikasi baru ----------
alter table public.notifikasi drop constraint if exists notifikasi_jenis_check;
alter table public.notifikasi add constraint notifikasi_jenis_check check (jenis in (
  'ditugaskan', 'kolaborator', 'serah_terima', 'tugas_rutin',
  'deadline_besok', 'terlambat',
  'sebut_chat', 'sebut_komentar', 'komentar', 'balasan_chat',
  'kendala_diteruskan', 'agenda_besok', 'ringkasan'));

-- Email ikut untuk "balasan_chat"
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
                                         'sebut_chat', 'sebut_komentar', 'balasan_chat', 'kendala_diteruskan')
         then 'menunggu' else 'tidak' end
  )
  on conflict (kunci) do nothing;
end $$;
revoke all on function public.buat_notifikasi(uuid, text, text, text, text, text, uuid, text) from public, anon, authenticated;

-- ---------- Chat: @mention + pesanmu dibalas ----------
create or replace function public.notif_pesan()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  r record;
  orang uuid;
  baru uuid[];
  penulis_asal uuid;
  cuplikan text := left(regexp_replace(new.isi, '\s+', ' ', 'g'), 160);
begin
  if new.dihapus_pada is not null then return null; end if;
  select slug, nama into r from public.ruang_chat where id = new.ruang_id;
  baru := case when tg_op = 'INSERT' then new.sebut
               else array(select unnest(new.sebut) except select unnest(old.sebut)) end;
  foreach orang in array coalesce(baru, '{}') loop
    perform public.buat_notifikasi(orang, 'sebut_chat',
      public.nama_pelaku() || ' menyebutmu di chat ' || coalesce(r.nama, ''), cuplikan,
      '/diskusi/chat/' || coalesce(r.slug, 'umum'), 'pesan', new.id, 'sebut:pesan:' || new.id || ':' || orang);
  end loop;

  if tg_op = 'INSERT' and new.balas_ke is not null then
    select pengirim_id into penulis_asal from public.pesan where id = new.balas_ke and dihapus_pada is null;
    if penulis_asal is not null and not (penulis_asal = any (new.sebut)) then
      perform public.buat_notifikasi(penulis_asal, 'balasan_chat',
        public.nama_pelaku() || ' membalas pesanmu di chat ' || coalesce(r.nama, ''), cuplikan,
        '/diskusi/chat/' || coalesce(r.slug, 'umum'), 'pesan', new.id, 'balas:' || new.id);
    end if;
  end if;
  return null;
end $$;

-- ---------- Pengingat pagi: deadline tugas + agenda besok ----------
create or replace function public.notifikasi_deadline()
returns int language plpgsql security definer set search_path = '' as $$
declare
  hari date := (now() at time zone 'Asia/Jakarta')::date;
  besok date := hari + 1;
  t record;
  ag record;
  orang uuid;
  n int := 0;
begin
  for t in
    select id, judul, deadline, pic_id from public.tugas
    where diarsipkan_pada is null and status <> 'selesai' and deadline is not null and deadline <= besok
  loop
    for orang in select t.pic_id union select anggota_id from public.tugas_kolaborator where tugas_id = t.id loop
      if t.deadline = besok then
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

  -- Agenda besok (sekali jalan atau rutin mingguan yang jatuh besok)
  for ag in
    select id, judul, jenis, jam_mulai, tempat, untuk_semua, pic_id from public.agenda
    where diarsipkan_pada is null
      and (tanggal = besok
           or (ulang = 'mingguan' and tanggal < besok
               and extract(isodow from tanggal) = extract(isodow from besok)
               and (ulang_sampai is null or ulang_sampai >= besok)))
  loop
    for orang in
      select a.id from public.anggota a where a.aktif and (ag.untuk_semua or a.id = ag.pic_id)
    loop
      perform public.buat_notifikasi(orang, 'agenda_besok',
        'Besok: ' || ag.judul,
        concat_ws(' · ', initcap(ag.jenis), to_char(besok, 'DD/MM/YYYY'),
                  case when ag.jam_mulai is not null then 'jam ' || to_char(ag.jam_mulai, 'HH24.MI') || ' WIB' end,
                  ag.tempat),
        '/kalender/agenda/' || ag.id, 'agenda', ag.id, 'agenda:' || ag.id || ':' || orang || ':' || besok);
      n := n + 1;
    end loop;
  end loop;

  delete from public.notifikasi where dibaca_pada is not null and dibuat_pada < now() - interval '90 days';
  return n;
end $$;
revoke all on function public.notifikasi_deadline() from public, anon, authenticated;

-- ---------- Jumlah chat belum dibaca per orang (untuk email pagi) ----------
create or replace function public.chat_belum_dibaca_semua()
returns table (anggota_id uuid, jumlah int)
language sql stable security definer set search_path = '' as $$
  select a.id, count(p.id)::int
  from public.anggota a
  cross join public.ruang_chat r
  left join public.tanda_baca tb on tb.ruang_id = r.id and tb.anggota_id = a.id
  left join public.pesan p on p.ruang_id = r.id
    and p.dihapus_pada is null
    and p.pengirim_id <> a.id
    and p.dibuat_pada > coalesce(tb.terakhir_baca, a.dibuat_pada)
  where a.aktif and r.diarsipkan_pada is null
  group by a.id;
$$;
revoke all on function public.chat_belum_dibaca_semua() from public, anon, authenticated;
grant execute on function public.chat_belum_dibaca_semua() to service_role;

-- Server website (kunci rahasia) perlu membaca agenda untuk email pagi
grant select on public.agenda to service_role;

notify pgrst, 'reload schema';
