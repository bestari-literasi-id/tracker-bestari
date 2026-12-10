import Link from "next/link";
import BelumSiap from "@/components/tugas/BelumSiap";
import { TombolAksi, TombolKonfirmasi } from "@/components/umum/Interaktif";
import { getSaya } from "@/lib/anggota";
import { INFO_KATEGORI_KENDALA, INFO_STATUS_KENDALA, SELECT_KENDALA, type KendalaRingkas } from "@/lib/kendala";
import { createClient } from "@/lib/supabase/server";
import { formatTanggal } from "@/lib/tugas";
import { hapusPermanenKendala, pulihkanKendala } from "../actions";

export const metadata = { title: "Arsip kendala · Tracker Tim Bestari" };

export default async function ArsipKendala() {
  const { saya } = await getSaya();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("kendala_peserta")
    .select(SELECT_KENDALA)
    .not("diarsipkan_pada", "is", null)
    .order("diarsipkan_pada", { ascending: false });
  const kendala = (data as unknown as KendalaRingkas[] | null) ?? [];
  return (
    <>
      <div className="crumb"><Link href="/kendala">← Kembali ke Kendala Peserta</Link></div>
      <header>
        <h1 className="page-title">Arsip kendala</h1>
        <div className="page-sub">Kendala yang dihapus masuk ke sini dulu. Bisa dipulihkan kapan saja.</div>
      </header>
      {error ? (
        <BelumSiap pesan={error.message} modul="Kendala Peserta" file="0007_kendala_peserta.sql" />
      ) : kendala.length === 0 ? (
        <section className="card soon">
          <div style={{ fontSize: 40 }} aria-hidden="true">🗂️</div>
          <h2>Arsip kosong</h2>
          <p>Belum ada kendala yang diarsipkan.</p>
        </section>
      ) : (
        <section className="card tabel-wrap">
          <table className="tabel">
            <thead><tr><th>Peserta</th><th>Kategori</th><th>Masuk</th><th>Status</th><th /></tr></thead>
            <tbody>
              {kendala.map((k) => (
                <tr key={k.id}>
                  <td><Link href={`/kendala/${k.id}`} className="judul-link">{k.nama_peserta}</Link><div className="kendala-isi">{k.isi}</div></td>
                  <td>{INFO_KATEGORI_KENDALA[k.kategori].label}</td>
                  <td className="nowrap">{formatTanggal(k.dilaporkan_pada)}</td>
                  <td>{INFO_STATUS_KENDALA[k.status].label}</td>
                  <td>
                    <div className="row" style={{ justifyContent: "flex-end" }}>
                      <TombolAksi label="Pulihkan" aksi={pulihkanKendala.bind(null, k.id)} />
                      {saya.peran === "admin" && (
                        <TombolKonfirmasi label="Hapus permanen" tanya="Hapus selamanya? Tidak bisa dibatalkan." ya="Yakin hapus" aksi={hapusPermanenKendala.bind(null, k.id)} />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
