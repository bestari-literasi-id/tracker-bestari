import Link from "next/link";
import { notFound } from "next/navigation";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import { FormTindakLanjut } from "@/components/diskusi/FormRapat";
import { TeksPesan } from "@/components/diskusi/TeksPesan";
import { Avatar } from "@/components/tugas/Avatar";
import { TombolKonfirmasi } from "@/components/umum/Interaktif";
import { arsipkanRapat } from "@/app/(app)/diskusi/actions";
import { getSaya } from "@/lib/anggota";
import { ambilAnggota } from "@/lib/data-tugas";
import { createClient } from "@/lib/supabase/server";
import { formatTanggalPanjang } from "@/lib/program";
import { LABEL_STATUS, formatWaktu, infoDeadline, type Orang, type Status } from "@/lib/tugas";

export const metadata = { title: "Catatan rapat · Tracker Tim Bestari" };

type Rapat = {
  id: string; judul: string; tanggal: string; peserta: string[]; isi: string | null; keputusan: string | null;
  dibuat_pada: string; diubah_pada: string;
  agenda: { id: string; judul: string } | null;
  pembuat: Orang | null;
};
type TugasRapat = { id: string; judul: string; status: Status; deadline: string | null; pic: Orang | null };

export default async function DetailRapat({ params }: PageProps<"/diskusi/rapat/[id]">) {
  const { id } = await params;
  const { saya } = await getSaya();
  const supabase = await createClient();
  const [{ data }, anggota, { data: tugas }] = await Promise.all([
    supabase
      .from("catatan_rapat")
      .select(
        "id, judul, tanggal, peserta, isi, keputusan, dibuat_pada, diubah_pada," +
          " agenda:agenda!catatan_rapat_agenda_id_fkey(id, judul), pembuat:anggota!catatan_rapat_dibuat_oleh_fkey(id, nama, warna)",
      )
      .eq("id", id)
      .is("diarsipkan_pada", null)
      .maybeSingle(),
    ambilAnggota(),
    supabase
      .from("tugas")
      .select("id, judul, status, deadline, pic:anggota!tugas_pic_id_fkey(id, nama, warna)")
      .eq("asal", "rapat")
      .eq("asal_id", id)
      .is("diarsipkan_pada", null)
      .order("dibuat_pada"),
  ]);
  if (!data) notFound();
  const r = data as unknown as Rapat;
  const peta = new Map(anggota.map((a) => [a.id, a]));
  const hadir = r.peserta.map((p) => peta.get(p)).filter(Boolean) as Orang[];
  const daftarTugas = (tugas as unknown as TugasRapat[]) ?? [];

  return (
    <>
      <div className="crumb"><Link href="/diskusi/rapat">← Semua catatan rapat</Link></div>
      <div className="detail-grid">
        <div className="detail-main">
          <section className="card">
            <div className="rapat-tgl">{formatTanggalPanjang(r.tanggal)}</div>
            <h2 className="page-title" style={{ fontSize: 22 }}>{r.judul}</h2>
            <h3 className="sec-title" style={{ marginTop: 18 }}>Poin pembahasan</h3>
            {r.isi ? <div className="notulen"><TeksPesan isi={r.isi} anggota={anggota} sayaId={saya.id} /></div> : <p className="muted">Belum diisi.</p>}
            <h3 className="sec-title" style={{ marginTop: 18 }}>Keputusan</h3>
            {r.keputusan ? <div className="notulen keputusan"><TeksPesan isi={r.keputusan} anggota={anggota} sayaId={saya.id} /></div> : <p className="muted">Belum diisi.</p>}
          </section>

          <section className="card">
            <div className="sec-head">
              <h2>Tindak lanjut → Tugas</h2>
              <span className="muted kecil">{daftarTugas.length} tugas</span>
            </div>
            <ul className="daftar-mini">
              {daftarTugas.map((t) => {
                const d = infoDeadline(t.deadline, t.status);
                return (
                  <li key={t.id}>
                    <Link href={`/tugas/${t.id}`} className="judul-link">{t.judul}</Link>
                    <span className="row">
                      {t.pic && <Avatar o={t.pic} size={22} />}
                      <span className={"dl " + d.kelas}>{d.teks}</span>
                      <span className="chip" style={{ background: "var(--soft)", color: "var(--utama)" }}>{LABEL_STATUS[t.status]}</span>
                    </span>
                  </li>
                );
              })}
              {daftarTugas.length === 0 && <li className="muted kosong-li">Belum ada tugas dari rapat ini.</li>}
            </ul>
            <FormTindakLanjut rapatId={r.id} anggota={anggota} sayaId={saya.id} />
            <small className="muted">Butuh checklist/kolaborator? <Link href={`/tugas/baru?rapat=${r.id}`}>Pakai form tugas lengkap</Link>.</small>
          </section>
        </div>

        <aside className="detail-side">
          <section className="card info-list">
            <div>
              <span>Hadir</span>
              {hadir.length ? (
                <b className="kolab-list">{hadir.map((o) => <span key={o.id} className="pic-cell"><Avatar o={o} size={22} /> {o.nama.split(" ")[0]}</span>)}</b>
              ) : <b className="muted">-</b>}
            </div>
            <div><span>Agenda</span>{r.agenda ? <b><Link href={`/kalender/agenda/${r.agenda.id}`}>{r.agenda.judul}</Link></b> : <b className="muted">-</b>}</div>
            <div><span>Dicatat</span><b>{r.pembuat?.nama.split(" ")[0] ?? "-"} · {formatWaktu(r.dibuat_pada)}</b></div>
            {r.diubah_pada !== r.dibuat_pada && <div><span>Diubah</span><b>{formatWaktu(r.diubah_pada)}</b></div>}
            <div className="side-aksi">
              <Link href={`/diskusi/rapat/${r.id}/ubah`} className="btn-garis">Ubah catatan</Link>
              <TombolKonfirmasi label="Hapus catatan" tanya="Hapus catatan rapat ini? Tugas yang sudah dibuat tetap ada." ya="Ya, hapus" aksi={arsipkanRapat.bind(null, r.id)} />
            </div>
          </section>
        </aside>
      </div>
      <RealtimeRefresh tabel={["catatan_rapat", "tugas"]} />
    </>
  );
}
