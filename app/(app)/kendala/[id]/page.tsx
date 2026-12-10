import Link from "next/link";
import { notFound } from "next/navigation";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import { Avatar } from "@/components/tugas/Avatar";
import { LampiranUmum, TombolKonfirmasi } from "@/components/umum/Interaktif";
import { AlurKendala, SolusiKendala, TeruskanKendala } from "@/components/kendala/AksiKendala";
import { arsipkanKendala } from "@/app/(app)/kendala/actions";
import { ambilAnggotaBidang } from "@/lib/data-kendala";
import {
  INFO_KANAL, INFO_KATEGORI_KENDALA, INFO_STATUS_KENDALA, SELECT_KENDALA,
  durasi, labelRiwayat, saranPenerima, umurHari, type KendalaRingkas,
} from "@/lib/kendala";
import { formatTanggalPanjang } from "@/lib/program";
import { createClient } from "@/lib/supabase/server";
import { formatWaktu, hariIniISO, LABEL_STATUS, type Status } from "@/lib/tugas";

export const metadata = { title: "Kendala peserta · Tracker Tim Bestari" };

type Detail = KendalaRingkas & {
  solusi: string | null;
  program: { id: string; nama: string } | null;
  tugas: { id: string; judul: string; status: Status } | null;
};

export default async function DetailKendala({ params, searchParams }: PageProps<"/kendala/[id]">) {
  const { id } = await params;
  const { baru } = await searchParams;
  const supabase = await createClient();
  const [{ data }, anggota, { data: lampiran }, { data: riwayat }] = await Promise.all([
    supabase
      .from("kendala_peserta")
      .select(SELECT_KENDALA + ", solusi, program:program(id, nama), tugas:tugas!kendala_peserta_tugas_id_fkey(id, judul, status)")
      .eq("id", id)
      .maybeSingle(),
    ambilAnggotaBidang(),
    supabase.from("lampiran").select("id, nama, url").eq("menempel_di", "kendala").eq("menempel_id", id).order("dibuat_pada"),
    supabase
      .from("riwayat_aktivitas")
      .select("id, ringkasan, waktu, pelaku:anggota(nama)")
      .eq("tabel", "kendala")
      .eq("data_id", id)
      .order("waktu", { ascending: false })
      .limit(30),
  ]);
  if (!data) notFound();
  const k = data as unknown as Detail;
  const st = INFO_STATUS_KENDALA[k.status];
  const kanal = INFO_KANAL[k.kanal];
  const saran = saranPenerima(k.kategori, anggota);
  const umur = umurHari(k.dilaporkan_pada, hariIniISO());
  const kontakLink = k.kontak
    ? k.kanal === "wa" && /^[+\d][\d\s-]{6,}$/.test(k.kontak)
      ? `https://wa.me/${k.kontak.replace(/\D/g, "").replace(/^0/, "62")}`
      : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(k.kontak) ? `mailto:${k.kontak}` : null
    : null;

  return (
    <>
      <div className="crumb"><Link href="/kendala">← Kembali ke Kendala Peserta</Link></div>

      {baru === "1" && (
        <div className="sukses" role="status">
          Kendala tersimpan{k.penerima ? ` dan diteruskan ke ${k.penerima.nama.split(" ")[0]}` : ""}. 👍
        </div>
      )}
      {k.diarsipkan_pada && (
        <div className="alert">Kendala ini ada di Arsip. Pulihkan dari menu <Link href="/kendala/arsip">Arsip</Link> untuk mengaktifkan lagi.</div>
      )}

      <div className="detail-grid">
        <div className="detail-main">
          <section className="card">
            <div className="kartu-top" style={{ justifyContent: "flex-start", gap: 8, flexWrap: "wrap" }}>
              <span className="chip" style={{ background: st.bg, color: st.warna }}>{st.label}</span>
              <span className="chip done">{INFO_KATEGORI_KENDALA[k.kategori].label}</span>
              {k.mendesak && k.status !== "selesai" && <span className="chip-mendesak">Mendesak</span>}
            </div>
            <h1 className="page-title" style={{ marginTop: 10 }}>{k.nama_peserta}</h1>
            <div className="page-sub">
              {kanal.ikon} Lewat {kanal.label} · {formatTanggalPanjang(k.dilaporkan_pada)}
              {k.status !== "selesai" && umur > 0 ? ` · ${umur} hari menunggu` : ""}
            </div>
            <p className="deskripsi kendala-kutip">{k.isi}</p>

            {!k.diarsipkan_pada && (
              <AlurKendala id={k.id} status={k.status} adaPenerima={!!k.diteruskan_ke} adaSolusi={!!k.solusi?.trim()} />
            )}
          </section>

          <section className="card">
            <div className="sec-head">
              <h2>Solusi / jawaban ke peserta</h2>
              {k.selesai_pada && <span className="muted kecil">Selesai {formatWaktu(k.selesai_pada)} · {durasi(k.dibuat_pada, k.selesai_pada)}</span>}
            </div>
            {k.diarsipkan_pada
              ? <p className="deskripsi">{k.solusi ?? "—"}</p>
              : <SolusiKendala id={k.id} solusi={k.solusi} status={k.status} />}
          </section>

          <section className="card">
            <h2 className="sec-title">Lampiran</h2>
            <p className="muted kecil" style={{ marginTop: -6 }}>Tempel link screenshot chat, bukti transfer, atau file pendukung (Drive).</p>
            <LampiranUmum tempat="kendala" id={k.id} items={lampiran ?? []} />
          </section>
        </div>

        <aside className="detail-side">
          <section className="card info-list">
            <div>
              <span>Penanggung jawab</span>
              {k.penerima ? <b className="pic-cell"><Avatar o={k.penerima} size={24} /> {k.penerima.nama}</b> : <b className="muted">Belum diteruskan</b>}
              {k.diteruskan_pada && <small className="muted">sejak {formatWaktu(k.diteruskan_pada)}</small>}
            </div>
            {!k.diarsipkan_pada && (
              <div>
                <span>{k.penerima ? "Pindahkan ke" : "Teruskan ke"}</span>
                <TeruskanKendala id={k.id} penerimaId={k.diteruskan_ke} saranId={saran?.id ?? null} anggota={anggota} />
              </div>
            )}
            <div>
              <span>Kontak peserta</span>
              <b>{k.kontak ? (kontakLink ? <a href={kontakLink} target="_blank" rel="noopener noreferrer">{k.kontak}</a> : k.kontak) : <span className="muted">-</span>}</b>
            </div>
            <div><span>Program</span>{k.program ? <b><Link href={`/program/${k.program.id}`}>{k.program.nama}</Link></b> : <b className="muted">-</b>}</div>
            <div>
              <span>Tugas tindak lanjut</span>
              {k.tugas ? (
                <b><Link href={`/tugas/${k.tugas.id}`}>{k.tugas.judul}</Link> <small className="muted">({LABEL_STATUS[k.tugas.status]})</small></b>
              ) : !k.diarsipkan_pada ? (
                <b><Link href={`/tugas/baru?kendala=${k.id}`} className="btn-tambah-garis jadikan-tugas">+ Jadikan tugas</Link></b>
              ) : <b className="muted">-</b>}
            </div>
            <div><span>Dicatat</span><b>{k.pencatat?.nama ?? "-"} · {formatWaktu(k.dibuat_pada)}</b></div>
            {!k.diarsipkan_pada && (
              <div className="side-aksi">
                <Link href={`/kendala/${k.id}/ubah`} className="btn-garis">Ubah data kendala</Link>
                <TombolKonfirmasi label="Hapus (arsipkan)" tanya="Pindahkan kendala ini ke Arsip?" ya="Ya, arsipkan" aksi={arsipkanKendala.bind(null, k.id)} />
              </div>
            )}
          </section>

          <section className="card">
            <h2 className="sec-title">Riwayat</h2>
            <ul className="riwayat">
              {((riwayat as unknown as { id: number; ringkasan: string; waktu: string; pelaku: { nama: string } | null }[]) ?? []).map((r) => (
                <li key={r.id}>
                  <b>{r.pelaku?.nama.split(" ")[0] ?? "Sistem"}</b> {labelRiwayat(r.ringkasan)}
                  <small>{formatWaktu(r.waktu)}</small>
                </li>
              ))}
              {!riwayat?.length && <li className="muted">Belum ada riwayat.</li>}
            </ul>
          </section>
        </aside>
      </div>
      <RealtimeRefresh tabel={["kendala_peserta"]} />
    </>
  );
}
