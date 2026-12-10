import Link from "next/link";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import BelumSiap from "@/components/tugas/BelumSiap";
import DaftarKendala from "@/components/kendala/DaftarKendala";
import { getSaya } from "@/lib/anggota";
import { ambilAnggota } from "@/lib/data-tugas";
import { SELECT_KENDALA, seninIni, type KendalaRingkas } from "@/lib/kendala";
import { createClient } from "@/lib/supabase/server";
import { hariIniISO } from "@/lib/tugas";

export const metadata = { title: "Kendala Peserta · Tracker Tim Bestari" };

export default async function HalamanKendala({ searchParams }: PageProps<"/kendala">) {
  const { untuk } = await searchParams;
  const supabase = await createClient();
  const [{ saya }, anggota, { data, error }] = await Promise.all([
    getSaya(),
    ambilAnggota(),
    supabase
      .from("kendala_peserta")
      .select(SELECT_KENDALA)
      .is("diarsipkan_pada", null)
      .order("mendesak", { ascending: false })
      .order("dilaporkan_pada", { ascending: false })
      .order("dibuat_pada", { ascending: false }),
  ]);
  const kendala = (data as unknown as KendalaRingkas[] | null) ?? [];
  const hariIni = hariIniISO();
  const senin = seninIni(hariIni);
  const aktif = kendala.filter((k) => k.status !== "selesai");
  const stat = [
    { label: "Baru, belum diteruskan", n: kendala.filter((k) => k.status === "baru").length, warna: "#b0261a" },
    { label: "Sedang diurus", n: kendala.filter((k) => k.status === "diteruskan" || k.status === "ditangani").length, warna: "#f79814" },
    { label: "Untuk saya (aktif)", n: aktif.filter((k) => k.diteruskan_ke === saya.id).length, warna: "#0f969a" },
    { label: "Selesai minggu ini", n: kendala.filter((k) => k.selesai_pada && k.selesai_pada.slice(0, 10) >= senin).length, warna: "#2e8b57" },
  ];

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Kendala Peserta</h1>
          <div className="page-sub">Catat kendala dari WA, DM, email, atau form, lalu teruskan ke yang menangani sampai beres.</div>
        </div>
        <div className="head-aksi">
          <Link href="/kendala/laporan" className="btn-garis">Laporan</Link>
          <Link href="/kendala/arsip" className="btn-garis">Arsip</Link>
          <Link href="/kendala/baru" className="btn-oranye">+ Catat kendala</Link>
        </div>
      </header>
      {error ? (
        <BelumSiap pesan={error.message} modul="Kendala Peserta" file="0007_kendala_peserta.sql" />
      ) : (
        <>
          <div className="stat-grid">
            {stat.map((s) => (
              <div key={s.label} className="stat">
                <span className="dot" style={{ background: s.warna }} />
                <small>{s.label}</small>
                <b>{s.n}</b>
              </div>
            ))}
          </div>
          <DaftarKendala kendala={kendala} anggota={anggota} sayaId={saya.id} hariIni={hariIni} awal={typeof untuk === "string" ? untuk : undefined} />
        </>
      )}
      <RealtimeRefresh tabel={["kendala_peserta"]} />
    </>
  );
}
