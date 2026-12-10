import Link from "next/link";
import BelumSiap from "@/components/tugas/BelumSiap";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import KalenderKonten from "@/components/konten/KalenderKonten";
import { createClient } from "@/lib/supabase/server";
import { SELECT_KONTEN, STATUS_KONTEN, infoBulan, type KontenRingkas } from "@/lib/program";
import { hariIniISO } from "@/lib/tugas";

export const metadata = { title: "Konten · Tracker Tim Bestari" };

export default async function HalamanKonten({ searchParams }: PageProps<"/konten">) {
  const { bulan } = await searchParams;
  const hariIni = hariIniISO();
  const kode = typeof bulan === "string" && /^\d{4}-\d{2}$/.test(bulan) ? bulan : hariIni.slice(0, 7);
  const b = infoBulan(kode);
  const supabase = await createClient();
  const [bulanIni, tanpaTanggal] = await Promise.all([
    supabase
      .from("konten")
      .select(SELECT_KONTEN)
      .is("diarsipkan_pada", null)
      .gte("tanggal_tayang", b.awal)
      .lte("tanggal_tayang", b.akhir)
      .order("tanggal_tayang")
      .order("jam_tayang", { nullsFirst: true }),
    supabase
      .from("konten")
      .select(SELECT_KONTEN)
      .is("diarsipkan_pada", null)
      .is("tanggal_tayang", null)
      .order("dibuat_pada", { ascending: false }),
  ]);
  const error = bulanIni.error ?? tanpaTanggal.error;
  const isi = (bulanIni.data as unknown as KontenRingkas[] | null) ?? [];
  const belum = (tanpaTanggal.data as unknown as KontenRingkas[] | null) ?? [];
  const semua = [...isi, ...belum];
  const hitung = (s: string) => semua.filter((k) => k.status === s).length;

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Konten</h1>
          <div className="page-sub">Kalender media sosial: ide, produksi, jadwal, sampai tayang.</div>
        </div>
        <div className="head-aksi">
          <Link href="/konten/arsip" className="btn-garis">Arsip</Link>
          <Link href="/konten/baru" className="btn-oranye">+ Konten baru</Link>
        </div>
      </header>

      {error ? (
        <BelumSiap pesan={error.message} modul="Program & Konten" file="0004_program_konten.sql" />
      ) : (
        <>
          <div className="stat-grid">
            {STATUS_KONTEN.map((s) => (
              <div key={s.id} className="stat">
                <span className="dot" style={{ background: s.warna }} />
                <small>{s.id === "tayang" ? "Tayang bulan ini" : s.label}</small>
                <b>{hitung(s.id)}</b>
              </div>
            ))}
          </div>
          <KalenderKonten bulan={b} hariIni={hariIni} konten={isi} tanpaTanggal={belum} />
        </>
      )}
      <RealtimeRefresh tabel={["konten"]} />
    </>
  );
}
