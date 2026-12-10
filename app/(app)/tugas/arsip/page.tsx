import Link from "next/link";
import { AksiArsip } from "@/components/tugas/AksiArsip";
import BelumSiap from "@/components/tugas/BelumSiap";
import { getSaya } from "@/lib/anggota";
import { ambilTugas } from "@/lib/data-tugas";
import { INFO_KATEGORI, LABEL_STATUS, formatWaktu } from "@/lib/tugas";

export const metadata = { title: "Arsip tugas · Tracker Tim Bestari" };

export default async function ArsipTugas() {
  const [{ saya }, { tugas, error }] = await Promise.all([getSaya(), ambilTugas({ arsip: true })]);
  return (
    <>
      <div className="crumb"><Link href="/tugas">← Kembali ke Tugas</Link></div>
      <header>
        <h1 className="page-title">Arsip tugas</h1>
        <div className="page-sub">Tugas yang dihapus disimpan di sini dan bisa dipulihkan kapan saja. Hapus permanen hanya bisa oleh Admin.</div>
      </header>
      {error ? <BelumSiap pesan={error} /> : (
        <div className="card tabel-wrap">
          <table className="tabel">
            <thead><tr><th>Tugas</th><th>Kategori</th><th>PIC</th><th>Status terakhir</th><th>Diarsipkan</th><th /></tr></thead>
            <tbody>
              {tugas.map((t) => {
                const k = INFO_KATEGORI[t.kategori];
                return (
                  <tr key={t.id}>
                    <td><Link href={`/tugas/${t.id}`} className="judul-link">{t.judul}</Link></td>
                    <td><span className="chip" style={{ background: k.bg, color: k.warna }}>{k.label}</span></td>
                    <td>{t.pic?.nama ?? "-"}</td>
                    <td>{LABEL_STATUS[t.status]}</td>
                    <td>{t.diarsipkan_pada ? formatWaktu(t.diarsipkan_pada) : "-"}</td>
                    <td><AksiArsip id={t.id} isAdmin={saya.peran === "admin"} /></td>
                  </tr>
                );
              })}
              {tugas.length === 0 && <tr><td colSpan={6} className="kosong">Arsip masih kosong.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
