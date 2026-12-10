import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/tugas/Avatar";
import { Progres } from "@/components/tugas/PapanTugas";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import { FormSerahTerima, PilihStatusProgram, TahapanEditor } from "@/components/program/Interaktif";
import { LampiranUmum, TombolKonfirmasi } from "@/components/umum/Interaktif";
import { createClient } from "@/lib/supabase/server";
import {
  INFO_PLATFORM, INFO_STATUS_KONTEN, INFO_STATUS_PROGRAM, formatRentang, picMedsos, progresProgram,
  type Platform, type StatusKonten, type StatusProgram,
} from "@/lib/program";
import { LABEL_STATUS, formatTanggal, formatWaktu, infoDeadline, type Orang, type Status } from "@/lib/tugas";
import { arsipkanProgram } from "../actions";

type Detail = {
  id: string; nama: string; deskripsi: string | null; status: StatusProgram; pic_id: string;
  tanggal_mulai: string | null; tanggal_selesai: string | null; diarsipkan_pada: string | null; dibuat_pada: string;
  pic: Orang | null; pembuat: Orang | null;
  tahapan: { id: string; nama: string; tanggal_mulai: string | null; tanggal_selesai: string | null; selesai: boolean; urutan: number }[];
  tugas: { id: string; judul: string; status: Status; deadline: string | null; diarsipkan_pada: string | null; pic: Orang | null }[];
  konten: { id: string; judul: string; platform: Platform; format: string; status: StatusKonten; tanggal_tayang: string | null; diarsipkan_pada: string | null }[];
};

const KELAS_STATUS_TUGAS: Record<Status, string> = { todo: "done", proses: "warn", review: "warn", selesai: "ok" };
const URUT_TUGAS: Record<Status, number> = { proses: 0, review: 1, todo: 2, selesai: 3 };

export default async function DetailProgram({ params }: PageProps<"/program/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data }, { data: lampiran }, { data: riwayat }, { data: anggotaData }] = await Promise.all([
    supabase
      .from("program")
      .select(
        "id, nama, deskripsi, status, pic_id, tanggal_mulai, tanggal_selesai, diarsipkan_pada, dibuat_pada," +
          " pic:anggota!program_pic_id_fkey(id, nama, warna), pembuat:anggota!program_dibuat_oleh_fkey(id, nama, warna)," +
          " tahapan:program_tahapan(id, nama, tanggal_mulai, tanggal_selesai, selesai, urutan)," +
          " tugas:tugas!tugas_program_id_fkey(id, judul, status, deadline, diarsipkan_pada, pic:anggota!tugas_pic_id_fkey(id, nama, warna))," +
          " konten:konten!konten_program_id_fkey(id, judul, platform, format, status, tanggal_tayang, diarsipkan_pada)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("lampiran").select("id, nama, url").eq("menempel_di", "program").eq("menempel_id", id).order("dibuat_pada"),
    supabase
      .from("riwayat_aktivitas")
      .select("id, ringkasan, waktu, pelaku:anggota(nama)")
      .eq("tabel", "program")
      .eq("data_id", id)
      .order("waktu", { ascending: false })
      .limit(20),
    supabase.from("anggota").select("id, nama, warna, bidang").eq("aktif", true).order("nama"),
  ]);
  if (!data) notFound();
  const p = data as unknown as Detail;
  const anggota = (anggotaData as (Orang & { bidang: string | null })[] | null) ?? [];
  const st = INFO_STATUS_PROGRAM[p.status];
  const pr = progresProgram(p.tugas);
  const tahapan = [...p.tahapan].sort((a, b) => a.urutan - b.urutan);
  const tugas = p.tugas.filter((t) => !t.diarsipkan_pada).sort((a, b) => URUT_TUGAS[a.status] - URUT_TUGAS[b.status]);
  const konten = p.konten
    .filter((k) => !k.diarsipkan_pada)
    .sort((a, b) => (a.tanggal_tayang ?? "9999").localeCompare(b.tanggal_tayang ?? "9999"));

  return (
    <>
      <div className="crumb">
        <Link href="/program">← Kembali ke Program</Link>
      </div>

      {p.diarsipkan_pada && (
        <div className="alert">Program ini ada di Arsip. Pulihkan dari <Link href="/program?status=arsip">Program › Arsip</Link> untuk mengaktifkan lagi.</div>
      )}

      <div className="detail-grid">
        <div className="detail-main">
          <section className="card">
            <div className="kartu-top" style={{ justifyContent: "flex-start", gap: 8 }}>
              <span className={"chip " + st.kelas}>{st.label}</span>
              <span className="muted kecil">{formatRentang(p.tanggal_mulai, p.tanggal_selesai)}</span>
            </div>
            <h1 className="page-title" style={{ marginTop: 10 }}>{p.nama}</h1>
            {p.deskripsi ? <p className="deskripsi">{p.deskripsi}</p> : <p className="muted">Tidak ada deskripsi.</p>}

            <div className="prog-besar">
              <div className="row" style={{ justifyContent: "space-between" }}>
                <b>Progres program</b>
                <b className="prog-pct">{pr.persen}%</b>
              </div>
              <Progres n={pr.persen} />
              <small className="muted">Otomatis dari {pr.total ? pr.label : "tugas program (belum ada tugas)"}</small>
            </div>

            {!p.diarsipkan_pada && <PilihStatusProgram id={p.id} status={p.status} />}
          </section>

          <section className="card">
            <h2 className="sec-title">Tahapan</h2>
            <TahapanEditor programId={p.id} items={tahapan} />
          </section>

          <section className="card">
            <div className="sec-head" style={{ justifyContent: "space-between" }}>
              <h2>Tugas program</h2>
              <Link href={`/tugas/baru?program=${p.id}`} className="btn-garis">+ Tugas untuk program ini</Link>
            </div>
            <ul className="daftar-mini">
              {tugas.map((t) => {
                const d = infoDeadline(t.deadline, t.status);
                return (
                  <li key={t.id}>
                    {t.pic && <Avatar o={t.pic} size={26} />}
                    <Link href={`/tugas/${t.id}`} className="judul-link">{t.judul}</Link>
                    {t.deadline && <span className={"dl " + d.kelas}>{d.teks}</span>}
                    <span className={"chip " + KELAS_STATUS_TUGAS[t.status]}>{LABEL_STATUS[t.status]}</span>
                  </li>
                );
              })}
              {tugas.length === 0 && (
                <li className="muted kosong-li">
                  Belum ada tugas. Buat tugas baru di sini, atau pilih program ini saat membuat/mengubah tugas di menu Tugas.
                </li>
              )}
            </ul>
          </section>

          <section className="card serah">
            <h2 className="sec-title">Serah terima ke Medsos</h2>
            <p className="muted kecil" style={{ marginTop: -4 }}>
              Konten publikasi yang terhubung dengan program ini. Isi brief-nya, nanti otomatis masuk kalender Konten dan jadi tugas untuk tim Medsos.
            </p>
            <ul className="daftar-mini">
              {konten.map((k) => {
                const pl = INFO_PLATFORM[k.platform];
                const sk = INFO_STATUS_KONTEN[k.status];
                return (
                  <li key={k.id}>
                    <span className="ptag" style={{ background: pl.bg, color: pl.warna }}>{pl.singkat} · {k.format}</span>
                    <Link href={`/konten/${k.id}`} className="judul-link">{k.judul}</Link>
                    <span className="muted kecil">{k.tanggal_tayang ? formatTanggal(k.tanggal_tayang) : "Belum dijadwalkan"}</span>
                    <span className="chip" style={{ background: sk.warna + "22", color: sk.warna === "#9aa5a6" ? "#4f6466" : sk.warna }}>{sk.label}</span>
                  </li>
                );
              })}
              {konten.length === 0 && <li className="muted kosong-li">Belum ada konten publikasi untuk program ini.</li>}
            </ul>
            {!p.diarsipkan_pada && (
              <FormSerahTerima programId={p.id} anggota={anggota} picBawaan={picMedsos(anggota)?.id ?? null} />
            )}
          </section>

          <section className="card">
            <h2 className="sec-title">Lampiran</h2>
            <LampiranUmum tempat="program" id={p.id} items={lampiran ?? []} />
          </section>
        </div>

        <aside className="detail-side">
          <section className="card info-list">
            <div><span>Status</span><b>{st.label}</b></div>
            <div><span>PIC</span>{p.pic && <b className="pic-cell"><Avatar o={p.pic} size={24} /> {p.pic.nama}</b>}</div>
            <div><span>Periode</span><b>{formatRentang(p.tanggal_mulai, p.tanggal_selesai)}</b></div>
            <div><span>Tugas</span><b>{pr.label}</b></div>
            <div><span>Konten</span><b>{konten.length ? `${konten.length} konten terhubung` : "-"}</b></div>
            <div><span>Dibuat</span><b>{p.pembuat?.nama ?? "-"} · {formatWaktu(p.dibuat_pada)}</b></div>
            {!p.diarsipkan_pada && (
              <div className="side-aksi">
                <Link href={`/program/${p.id}/ubah`} className="btn-garis">Ubah program</Link>
                <TombolKonfirmasi
                  label="Hapus (pindah ke Arsip)"
                  tanya="Pindahkan program ke Arsip? Tugas & kontennya tetap ada dan bisa dipulihkan nanti."
                  ya="Ya, arsipkan"
                  aksi={arsipkanProgram.bind(null, p.id)}
                />
              </div>
            )}
          </section>

          <section className="card">
            <h2 className="sec-title">Riwayat</h2>
            <ul className="riwayat">
              {((riwayat as unknown as { id: number; ringkasan: string; waktu: string; pelaku: { nama: string } | null }[]) ?? []).map((r) => (
                <li key={r.id}>
                  <b>{r.pelaku?.nama.split(" ")[0] ?? "Sistem"}</b>{" "}
                  {r.ringkasan.replace(/\b(rencana|berjalan|selesai)\b/g, (m) => INFO_STATUS_PROGRAM[m as StatusProgram].label)}
                  <small>{formatWaktu(r.waktu)}</small>
                </li>
              ))}
              {!riwayat?.length && <li className="muted">Belum ada riwayat.</li>}
            </ul>
          </section>
        </aside>
      </div>
      <RealtimeRefresh tabel={["program", "program_tahapan", "tugas", "konten"]} />
    </>
  );
}
