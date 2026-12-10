import Link from "next/link";
import PapanTugas from "@/components/tugas/PapanTugas";
import BelumSiap from "@/components/tugas/BelumSiap";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import { getSaya } from "@/lib/anggota";
import { ambilAnggota, ambilTugas } from "@/lib/data-tugas";

export const metadata = { title: "Tugas · Tracker Tim Bestari" };

export default async function HalamanTugas() {
  const [{ saya }, { tugas, error }, anggota] = await Promise.all([getSaya(), ambilTugas(), ambilAnggota()]);
  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Tugas</h1>
          <div className="page-sub">Papan Kanban dan daftar semua tugas tim. Seret kartu untuk pindah status.</div>
        </div>
        <div className="head-aksi">
          <Link href="/tugas/template" className="btn-garis">Template &amp; Berulang</Link>
          <Link href="/tugas/arsip" className="btn-garis">Arsip</Link>
          <Link href="/tugas/baru" className="btn-oranye">+ Tugas baru</Link>
        </div>
      </header>
      {error ? <BelumSiap pesan={error} /> : <PapanTugas tugas={tugas} anggota={anggota} sayaId={saya.id} />}
      <RealtimeRefresh tabel={["tugas", "tugas_checklist"]} />
    </>
  );
}
