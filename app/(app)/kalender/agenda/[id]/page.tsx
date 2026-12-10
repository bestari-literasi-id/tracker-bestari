import Link from "next/link";
import { notFound } from "next/navigation";
import { TombolKonfirmasi } from "@/components/umum/Interaktif";
import { arsipkanAgenda } from "@/app/(app)/kalender/actions";
import { createClient } from "@/lib/supabase/server";
import { JENIS_AGENDA, SELECT_AGENDA, namaHari, type AgendaBaris } from "@/lib/kalender";
import { formatJam, formatTanggalPanjang } from "@/lib/program";

export const metadata = { title: "Agenda · Tracker Tim Bestari" };

export default async function DetailAgenda({ params }: PageProps<"/kalender/agenda/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("agenda").select(SELECT_AGENDA).eq("id", id).is("diarsipkan_pada", null).maybeSingle();
  if (!data) notFound();
  const a = data as unknown as AgendaBaris;
  const jam = a.jam_mulai ? formatJam(a.jam_mulai) + (a.jam_selesai ? `–${formatJam(a.jam_selesai)}` : "") + " WIB" : "Seharian";
  const link = a.tempat && /^https?:\/\//i.test(a.tempat);
  const arsip = arsipkanAgenda.bind(null, id);

  return (
    <>
      <div className="crumb"><Link href={`/kalender?bulan=${a.tanggal.slice(0, 7)}`}>← Kalender</Link></div>
      <header className="page-head">
        <div>
          <h1 className="page-title">{a.judul}</h1>
          <div className="page-sub">{JENIS_AGENDA.find((j) => j.id === a.jenis)?.label}{a.ulang === "mingguan" ? ` · rutin tiap ${namaHari(a.tanggal)}` : ""}</div>
        </div>
        <div className="head-aksi">
          {a.jenis === "rapat" && (
            <Link href={`/diskusi/rapat/baru?agenda=${id}`} className="btn-oranye">📝 Tulis catatan rapat</Link>
          )}
          <Link href={`/kalender/agenda/${id}/ubah`} className="btn-garis">Ubah agenda</Link>
        </div>
      </header>

      <section className="card">
        <dl className="modal-info">
          <dt>{a.ulang === "mingguan" ? "Mulai" : "Tanggal"}</dt><dd>{formatTanggalPanjang(a.tanggal)}</dd>
          {a.ulang === "mingguan" && (<><dt>Berulang</dt><dd>Tiap {namaHari(a.tanggal)}{a.ulang_sampai ? ` sampai ${formatTanggalPanjang(a.ulang_sampai)}` : ", tanpa batas"}</dd></>)}
          <dt>Waktu</dt><dd>{jam}</dd>
          <dt>Siapa</dt><dd>{a.untuk_semua ? "Semua tim" : a.pic?.nama ?? "—"}</dd>
          <dt>Tempat</dt><dd>{a.tempat ? (link ? <a href={a.tempat} target="_blank" rel="noopener noreferrer">{a.tempat}</a> : a.tempat) : "—"}</dd>
        </dl>
        {a.deskripsi && (
          <>
            <h2 className="sec-title" style={{ marginTop: 18 }}>Catatan</h2>
            <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{a.deskripsi}</p>
          </>
        )}
      </section>

      <div>
        <TombolKonfirmasi
          label="Hapus agenda"
          tanya={a.ulang === "mingguan" ? "Hapus agenda rutin ini? Semua jadwal mingguannya ikut hilang dari Kalender." : "Hapus agenda ini dari Kalender?"}
          ya="Ya, hapus"
          aksi={arsip}
        />
      </div>
    </>
  );
}
