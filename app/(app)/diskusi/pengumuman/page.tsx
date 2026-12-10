import BelumSiap from "@/components/tugas/BelumSiap";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import { FormPengumuman, KartuPengumuman } from "@/components/diskusi/Pengumuman";
import { getSaya } from "@/lib/anggota";
import { ambilAnggota } from "@/lib/data-tugas";
import { createClient } from "@/lib/supabase/server";
import { hariIniISO, type Orang } from "@/lib/tugas";
import type { Pengumuman } from "@/lib/diskusi";

export default async function HalamanPengumuman() {
  const { saya } = await getSaya();
  const supabase = await createClient();
  const [{ data, error }, anggota] = await Promise.all([
    supabase
      .from("pengumuman")
      .select("id, judul, isi, disematkan, berlaku_sampai, dibuat_oleh, diarsipkan_pada, dibuat_pada, pembuat:anggota!pengumuman_dibuat_oleh_fkey(id, nama, warna)")
      .is("diarsipkan_pada", null)
      .order("disematkan", { ascending: false })
      .order("dibuat_pada", { ascending: false })
      .limit(60),
    ambilAnggota(),
  ]);
  if (error) return <BelumSiap pesan={error.message} modul="Diskusi" file="0006_diskusi.sql" />;
  const hariIni = hariIniISO();
  const list = (data as unknown as (Pengumuman & { pembuat: Orang | null })[]) ?? [];

  return (
    <>
      <section className="card">
        <h2 className="sec-title">Buat pengumuman</h2>
        <FormPengumuman />
      </section>
      <div className="peng-list">
        {list.map((p) => (
          <KartuPengumuman
            key={p.id}
            p={p}
            pembuat={p.pembuat}
            anggota={anggota}
            sayaId={saya.id}
            kedaluwarsa={!!p.berlaku_sampai && p.berlaku_sampai < hariIni}
          />
        ))}
        {list.length === 0 && <div className="card kosong">Belum ada pengumuman. Yang disematkan akan tampil di atas grup chat.</div>}
      </div>
      <RealtimeRefresh tabel={["pengumuman"]} />
    </>
  );
}
