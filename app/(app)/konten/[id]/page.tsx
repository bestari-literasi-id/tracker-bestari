import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/tugas/Avatar";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import AlurKonten from "@/components/konten/AlurKonten";
import { LampiranUmum, TombolAksi, TombolKonfirmasi } from "@/components/umum/Interaktif";
import { createClient } from "@/lib/supabase/server";
import {
  INFO_PLATFORM, INFO_STATUS_KONTEN, formatJam, formatTanggalPanjang, type Platform, type StatusKonten,
} from "@/lib/program";
import { LABEL_STATUS, formatWaktu, type Orang, type Status } from "@/lib/tugas";
import { arsipkanKonten, jadikanTugas } from "../actions";

type Detail = {
  id: string; judul: string; platform: Platform; format: string; status: StatusKonten;
  tanggal_tayang: string | null; jam_tayang: string | null; caption: string | null; link_tayang: string | null;
  diarsipkan_pada: string | null; dibuat_pada: string;
  pic: Orang | null; pembuat: Orang | null;
  program: { id: string; nama: string } | null;
  tugas: { id: string; judul: string; status: Status } | null;
};

export default async function DetailKonten({ params }: PageProps<"/konten/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data }, { data: lampiran }, { data: riwayat }] = await Promise.all([
    supabase
      .from("konten")
      .select(
        "id, judul, platform, format, status, tanggal_tayang, jam_tayang, caption, link_tayang, diarsipkan_pada, dibuat_pada," +
          " pic:anggota!konten_pic_id_fkey(id, nama, warna), pembuat:anggota!konten_dibuat_oleh_fkey(id, nama, warna)," +
          " program:program!konten_program_id_fkey(id, nama), tugas:tugas!konten_tugas_id_fkey(id, judul, status)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("lampiran").select("id, nama, url").eq("menempel_di", "konten").eq("menempel_id", id).order("dibuat_pada"),
    supabase
      .from("riwayat_aktivitas")
      .select("id, ringkasan, waktu, pelaku:anggota(nama)")
      .eq("tabel", "konten")
      .eq("data_id", id)
      .order("waktu", { ascending: false })
      .limit(20),
  ]);
  if (!data) notFound();
  const k = data as unknown as Detail;
  const p = INFO_PLATFORM[k.platform];
  const jadwal = k.tanggal_tayang
    ? `${formatTanggalPanjang(k.tanggal_tayang)}${k.jam_tayang ? `, ${formatJam(k.jam_tayang)} WIB` : ""}`
    : "Belum dijadwalkan";

  return (
    <>
      <div className="crumb">
        <Link href={k.tanggal_tayang ? `/konten?bulan=${k.tanggal_tayang.slice(0, 7)}` : "/konten"}>← Kembali ke Konten</Link>
      </div>

      {k.diarsipkan_pada && (
        <div className="alert">Konten ini ada di Arsip. Pulihkan dari <Link href="/konten/arsip">Konten › Arsip</Link> untuk mengaktifkan lagi.</div>
      )}

      <div className="detail-grid">
        <div className="detail-main">
          <section className="card">
            <div className="kartu-top" style={{ justifyContent: "flex-start", gap: 8 }}>
              <span className="chip" style={{ background: p.bg, color: p.warna }}>{p.label}</span>
              <span className="chip" style={{ background: "#f0f0ea", color: "#4f6466" }}>{k.format}</span>
            </div>
            <h1 className="page-title" style={{ marginTop: 10 }}>{k.judul}</h1>
            <p className="muted" style={{ margin: "6px 0 0" }}>📅 {jadwal}</p>
            {!k.diarsipkan_pada && <AlurKonten id={k.id} status={k.status} />}
          </section>

          <section className="card">
            <h2 className="sec-title">Caption / brief</h2>
            {k.caption ? <p className="deskripsi caption">{k.caption}</p> : <p className="muted">Belum ada caption. Klik “Ubah konten” untuk menulis draft.</p>}
          </section>

          <section className="card">
            <h2 className="sec-title">Aset (link Canva / Drive)</h2>
            <LampiranUmum tempat="konten" id={k.id} items={lampiran ?? []} />
          </section>
        </div>

        <aside className="detail-side">
          <section className="card info-list">
            <div><span>Status</span><b>{INFO_STATUS_KONTEN[k.status].label}</b></div>
            <div><span>Jadwal tayang</span><b>{jadwal}</b></div>
            <div><span>PIC</span>{k.pic && <b className="pic-cell"><Avatar o={k.pic} size={24} /> {k.pic.nama}</b>}</div>
            <div><span>Program</span>{k.program ? <b><Link href={`/program/${k.program.id}`}>{k.program.nama}</Link></b> : <b className="muted">Konten rutin</b>}</div>
            <div>
              <span>Tugas terkait</span>
              {k.tugas ? (
                <b><Link href={`/tugas/${k.tugas.id}`}>{k.tugas.judul}</Link> · {LABEL_STATUS[k.tugas.status]}</b>
              ) : !k.diarsipkan_pada ? (
                <TombolAksi label="+ Jadikan tugas" aksi={jadikanTugas.bind(null, k.id)} />
              ) : <b className="muted">-</b>}
            </div>
            {k.link_tayang && (
              <div><span>Link postingan</span><b><a href={k.link_tayang} target="_blank" rel="noopener noreferrer">Buka postingan ↗</a></b></div>
            )}
            <div><span>Dibuat</span><b>{k.pembuat?.nama ?? "-"} · {formatWaktu(k.dibuat_pada)}</b></div>
            {!k.diarsipkan_pada && (
              <div className="side-aksi">
                <Link href={`/konten/${k.id}/ubah`} className="btn-garis">Ubah konten</Link>
                <TombolKonfirmasi
                  label="Hapus (pindah ke Arsip)"
                  tanya="Pindahkan konten ke Arsip? Bisa dipulihkan nanti."
                  ya="Ya, arsipkan"
                  aksi={arsipkanKonten.bind(null, k.id)}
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
                  {r.ringkasan.replace(/\b(ide|produksi|terjadwal|tayang)\b/g, (m) => INFO_STATUS_KONTEN[m as StatusKonten].label)}
                  <small>{formatWaktu(r.waktu)}</small>
                </li>
              ))}
              {!riwayat?.length && <li className="muted">Belum ada riwayat.</li>}
            </ul>
          </section>
        </aside>
      </div>
      <RealtimeRefresh tabel={["konten"]} />
    </>
  );
}
