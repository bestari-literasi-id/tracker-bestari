import Link from "next/link";
import PapanTugas from "@/components/tugas/PapanTugas";
import BelumSiap from "@/components/tugas/BelumSiap";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import { getSaya } from "@/lib/anggota";
import { ambilAnggota, ambilTugas } from "@/lib/data-tugas";

export const metadata = { title: "Tugas Saya · Tracker Tim Bestari" };

export default async function HalamanTugasSaya() {
  const [{ saya }, { tugas, error }, anggota] = await Promise.all([getSaya(), ambilTugas(), ambilAnggota()]);
  const milikSaya = tugas.filter((t) => t.pic_id === saya.id || t.kolaborator.some((k) => k.anggota?.id === saya.id));
  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Tugas Saya</h1>
          <div className="page-sub">Tugas yang PIC-nya kamu, atau kamu ikut jadi kolaborator.</div>
        </div>
        <div className="head-aksi">
          <Link href="/tugas/baru" className="btn-oranye">+ Tugas baru</Link>
        </div>
      </header>
      {error ? (
        <BelumSiap pesan={error} />
      ) : (
        <PapanTugas tugas={milikSaya} anggota={anggota} sayaId={saya.id} sembunyikanFilterPic />
      )}
      <RealtimeRefresh tabel={["tugas", "tugas_checklist"]} />
    </>
  );
}
