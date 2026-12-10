import Link from "next/link";
import { Avatar } from "@/components/tugas/Avatar";
import BelumSiap from "@/components/tugas/BelumSiap";
import { TombolAksi, TombolKonfirmasi } from "@/components/umum/Interaktif";
import { getSaya } from "@/lib/anggota";
import { createClient } from "@/lib/supabase/server";
import { INFO_PLATFORM, INFO_STATUS_KONTEN, SELECT_KONTEN, type KontenRingkas } from "@/lib/program";
import { formatTanggal } from "@/lib/tugas";
import { hapusPermanenKonten, pulihkanKonten } from "../actions";

export const metadata = { title: "Arsip konten · Tracker Tim Bestari" };

export default async function ArsipKonten() {
  const { saya } = await getSaya();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("konten")
    .select(SELECT_KONTEN)
    .not("diarsipkan_pada", "is", null)
    .order("diarsipkan_pada", { ascending: false });
  const konten = (data as unknown as KontenRingkas[] | null) ?? [];
  return (
    <>
      <div className="crumb"><Link href="/konten">← Kembali ke Konten</Link></div>
      <header>
        <h1 className="page-title">Arsip konten</h1>
        <div className="page-sub">Konten yang dihapus masuk ke sini dulu. Bisa dipulihkan kapan saja.</div>
      </header>
      {error ? (
        <BelumSiap pesan={error.message} modul="Program & Konten" file="0004_program_konten.sql" />
      ) : konten.length === 0 ? (
        <section className="card soon">
          <div style={{ fontSize: 40 }} aria-hidden="true">🗂️</div>
          <h2>Arsip kosong</h2>
          <p>Belum ada konten yang diarsipkan.</p>
        </section>
      ) : (
        <section className="card tabel-wrap">
          <table className="tabel">
            <thead><tr><th>Konten</th><th>Platform</th><th>Tayang</th><th>Status</th><th>PIC</th><th /></tr></thead>
            <tbody>
              {konten.map((k) => {
                const p = INFO_PLATFORM[k.platform];
                return (
                  <tr key={k.id}>
                    <td><Link href={`/konten/${k.id}`} className="judul-link">{k.judul}</Link></td>
                    <td><span className="ptag" style={{ background: p.bg, color: p.warna }}>{p.singkat} · {k.format}</span></td>
                    <td>{k.tanggal_tayang ? formatTanggal(k.tanggal_tayang) : "-"}</td>
                    <td>{INFO_STATUS_KONTEN[k.status].label}</td>
                    <td>{k.pic && <Avatar o={k.pic} size={24} />}</td>
                    <td>
                      <div className="row" style={{ justifyContent: "flex-end" }}>
                        <TombolAksi label="Pulihkan" aksi={pulihkanKonten.bind(null, k.id)} />
                        {saya.peran === "admin" && (
                          <TombolKonfirmasi label="Hapus permanen" tanya="Hapus selamanya? Tidak bisa dibatalkan." ya="Yakin hapus" aksi={hapusPermanenKonten.bind(null, k.id)} />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
