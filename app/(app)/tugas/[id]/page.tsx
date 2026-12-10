import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/tugas/Avatar";
import { Progres } from "@/components/tugas/PapanTugas";
import { AksiStatus, ChecklistEditor, LampiranEditor, TombolArsip } from "@/components/tugas/DetailInteraktif";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import { getSaya } from "@/lib/anggota";
import { createClient } from "@/lib/supabase/server";
import {
  INFO_KATEGORI, INFO_PRIORITAS, LABEL_STATUS, STATUS, bolehSelesai, formatWaktu, infoDeadline, formatTanggal,
  type Orang, type Status,
} from "@/lib/tugas";

type Detail = {
  id: string; judul: string; deskripsi: string | null; kategori: keyof typeof INFO_KATEGORI;
  prioritas: keyof typeof INFO_PRIORITAS; status: Status; pakai_review: boolean; deadline: string | null;
  progres: number; pic_id: string; dibuat_oleh: string; asal: string; selesai_pada: string | null;
  diarsipkan_pada: string | null; dibuat_pada: string;
  program: { id: string; nama: string } | null;
  pic: Orang | null; pembuat: Orang | null;
  kolaborator: { anggota: Orang | null }[];
  checklist: { id: string; isi: string; dicentang: boolean; urutan: number }[];
};

const LABEL_ASAL: Record<string, string> = {
  manual: "Dibuat manual", template: "Dari template", berulang: "Tugas berulang otomatis",
  chat: "Dari pesan chat", program: "Serah terima dari program", konten: "Dari kalender konten", rapat: "Dari catatan rapat", kendala: "Dari kendala peserta",
};

export default async function DetailTugas({ params }: PageProps<"/tugas/[id]">) {
  const { id } = await params;
  const { saya } = await getSaya();
  const supabase = await createClient();
  const [{ data }, { data: lampiran }, { data: riwayat }] = await Promise.all([
    supabase
      .from("tugas")
      .select(
        "id, judul, deskripsi, kategori, prioritas, status, pakai_review, deadline, progres, pic_id, dibuat_oleh, asal, selesai_pada, diarsipkan_pada, dibuat_pada," +
          " pic:anggota!tugas_pic_id_fkey(id, nama, warna), pembuat:anggota!tugas_dibuat_oleh_fkey(id, nama, warna)," +
          " kolaborator:tugas_kolaborator(anggota:anggota(id, nama, warna))," +
          " checklist:tugas_checklist(id, isi, dicentang, urutan)," +
          " program:program!tugas_program_id_fkey(id, nama)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("lampiran").select("id, nama, url").eq("menempel_di", "tugas").eq("menempel_id", id).order("dibuat_pada"),
    supabase
      .from("riwayat_aktivitas")
      .select("id, ringkasan, waktu, pelaku:anggota(nama)")
      .eq("tabel", "tugas")
      .eq("data_id", id)
      .order("waktu", { ascending: false })
      .limit(20),
  ]);
  if (!data) notFound();
  const t = data as unknown as Detail;
  const checklist = [...t.checklist].sort((a, b) => a.urutan - b.urutan);
  const k = INFO_KATEGORI[t.kategori];
  const p = INFO_PRIORITAS[t.prioritas];
  const d = infoDeadline(t.deadline, t.status);
  const kolab = t.kolaborator.map((x) => x.anggota).filter(Boolean) as Orang[];
  const alur = STATUS.filter((s) => s.id !== "review" || t.pakai_review);

  return (
    <>
      <div className="crumb">
        <Link href="/tugas">← Kembali ke Tugas</Link>
      </div>

      {t.diarsipkan_pada && (
        <div className="alert">Tugas ini ada di Arsip. Pulihkan dari menu <Link href="/tugas/arsip">Arsip</Link> untuk mengaktifkan lagi.</div>
      )}

      <div className="detail-grid">
        <div className="detail-main">
          <section className="card">
            <div className="kartu-top" style={{ justifyContent: "flex-start", gap: 8 }}>
              <span className="chip" style={{ background: k.bg, color: k.warna }}>{k.label}</span>
              <span className="pri" style={{ color: p.warna }}>● Prioritas {p.label}</span>
            </div>
            <h1 className="page-title" style={{ marginTop: 10 }}>{t.judul}</h1>
            {t.deskripsi ? <p className="deskripsi">{t.deskripsi}</p> : <p className="muted">Tidak ada deskripsi.</p>}

            <div className="alur" aria-label="Alur status">
              {alur.map((s, i) => {
                const idx = alur.findIndex((x) => x.id === t.status);
                return (
                  <span key={s.id} className={"alur-step" + (i < idx ? " lewat" : i === idx ? " kini" : "")}>
                    {s.label}
                  </span>
                );
              })}
            </div>
            {!t.diarsipkan_pada && (
              <AksiStatus id={t.id} status={t.status} pakaiReview={t.pakai_review} bolehSelesai={bolehSelesai(t, saya.id)} />
            )}
          </section>

          <section className="card">
            <div className="sec-head">
              <h2>Checklist</h2>
              <Progres n={t.progres} />
            </div>
            <ChecklistEditor tugasId={t.id} items={checklist} />
          </section>

          <section className="card">
            <h2 className="sec-title">Lampiran</h2>
            <LampiranEditor tugasId={t.id} items={lampiran ?? []} />
          </section>
        </div>

        <aside className="detail-side">
          <section className="card info-list">
            <div><span>Status</span><b>{LABEL_STATUS[t.status]}</b></div>
            <div><span>PIC</span>{t.pic && <b className="pic-cell"><Avatar o={t.pic} size={24} /> {t.pic.nama}</b>}</div>
            <div>
              <span>Kolaborator</span>
              {kolab.length ? (
                <b className="kolab-list">{kolab.map((o) => <span key={o.id} className="pic-cell"><Avatar o={o} size={22} /> {o.nama.split(" ")[0]}</span>)}</b>
              ) : <b className="muted">-</b>}
            </div>
            <div><span>Deadline</span><b><span className={"dl " + d.kelas}>{t.deadline && d.teks !== formatTanggal(t.deadline) ? `${formatTanggal(t.deadline)} · ${d.teks}` : d.teks}</span></b></div>
            <div><span>Tahap Review</span><b>{t.pakai_review ? "Dipakai" : "Tidak dipakai"}</b></div>
            <div><span>Dibuat</span><b>{t.pembuat?.nama ?? "-"} · {formatWaktu(t.dibuat_pada)}</b></div>
            <div><span>Program</span>{t.program ? <b><Link href={`/program/${t.program.id}`}>{t.program.nama}</Link></b> : <b className="muted">-</b>}</div>
            <div><span>Asal</span><b>{LABEL_ASAL[t.asal] ?? t.asal}</b></div>
            {t.selesai_pada && <div><span>Selesai</span><b>{formatWaktu(t.selesai_pada)}</b></div>}
            {!t.diarsipkan_pada && (
              <div className="side-aksi">
                <Link href={`/tugas/${t.id}/ubah`} className="btn-garis">Ubah tugas</Link>
                <TombolArsip id={t.id} />
              </div>
            )}
          </section>

          <section className="card">
            <h2 className="sec-title">Riwayat</h2>
            <ul className="riwayat">
              {((riwayat as unknown as { id: number; ringkasan: string; waktu: string; pelaku: { nama: string } | null }[]) ?? []).map((r) => (
                <li key={r.id}>
                  <b>{r.pelaku?.nama.split(" ")[0] ?? "Sistem"}</b>{" "}
                  {r.ringkasan.replace(/\b(todo|proses|review|selesai)\b/g, (m) => LABEL_STATUS[m as Status])}
                  <small>{formatWaktu(r.waktu)}</small>
                </li>
              ))}
              {!riwayat?.length && <li className="muted">Belum ada riwayat.</li>}
            </ul>
          </section>
        </aside>
      </div>
      <RealtimeRefresh tabel={["tugas", "tugas_checklist"]} />
    </>
  );
}
