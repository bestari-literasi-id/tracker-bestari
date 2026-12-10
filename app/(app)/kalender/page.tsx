import Link from "next/link";
import BelumSiap from "@/components/tugas/BelumSiap";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import KalenderTim from "@/components/kalender/KalenderTim";
import { createClient } from "@/lib/supabase/server";
import { ambilAnggota } from "@/lib/data-tugas";
import { SELECT_KONTEN, infoBulan, type KontenRingkas } from "@/lib/program";
import { hariIniISO } from "@/lib/tugas";
import {
  SELECT_AGENDA, susunItem, tambahHari,
  type AgendaBaris, type ProgramKalender, type TahapanKalender, type TugasKalender,
} from "@/lib/kalender";

export const metadata = { title: "Kalender · Tracker Tim Bestari" };

export default async function HalamanKalender({ searchParams }: PageProps<"/kalender">) {
  const { bulan } = await searchParams;
  const hariIni = hariIniISO();
  const besok = tambahHari(hariIni, 1);
  const kode = typeof bulan === "string" && /^\d{4}-\d{2}$/.test(bulan) ? bulan : hariIni.slice(0, 7);
  const b = infoBulan(kode);
  // Ambil sebulan penuh + hari ini & besok (untuk panel samping), walau sedang melihat bulan lain.
  const awal = hariIni < b.awal ? hariIni : b.awal;
  const akhir = besok > b.akhir ? besok : b.akhir;

  const supabase = await createClient();
  const [tugas, konten, program, tahapan, agenda, anggota] = await Promise.all([
    supabase
      .from("tugas")
      .select("id, judul, deadline, status, pic:anggota!tugas_pic_id_fkey(id, nama, warna)")
      .is("diarsipkan_pada", null)
      .gte("deadline", awal)
      .lte("deadline", akhir),
    supabase
      .from("konten")
      .select(SELECT_KONTEN)
      .is("diarsipkan_pada", null)
      .gte("tanggal_tayang", awal)
      .lte("tanggal_tayang", akhir),
    supabase
      .from("program")
      .select("id, nama, status, tanggal_mulai, tanggal_selesai, pic:anggota!program_pic_id_fkey(id, nama, warna)")
      .is("diarsipkan_pada", null)
      .or(`and(tanggal_mulai.gte.${awal},tanggal_mulai.lte.${akhir}),and(tanggal_selesai.gte.${awal},tanggal_selesai.lte.${akhir})`),
    supabase
      .from("program_tahapan")
      .select(
        "id, nama, tanggal_mulai, tanggal_selesai, selesai," +
          " program:program!program_tahapan_program_id_fkey(id, nama, diarsipkan_pada, pic:anggota!program_pic_id_fkey(id, nama, warna))",
      )
      .or(`and(tanggal_mulai.gte.${awal},tanggal_mulai.lte.${akhir}),and(tanggal_mulai.is.null,tanggal_selesai.gte.${awal},tanggal_selesai.lte.${akhir})`),
    supabase
      .from("agenda")
      .select(SELECT_AGENDA)
      .is("diarsipkan_pada", null)
      .lte("tanggal", akhir)
      .or(`ulang.eq.mingguan,tanggal.gte.${awal}`)
      .order("tanggal"),
    ambilAnggota(),
  ]);

  const errorAgenda = agenda.error?.message ?? null;
  const errorLain = tugas.error ?? konten.error ?? program.error ?? tahapan.error;
  const agendaRows = (agenda.data as unknown as AgendaBaris[] | null) ?? [];

  const item = susunItem({
    awal,
    akhir,
    tugas: (tugas.data as unknown as TugasKalender[] | null) ?? [],
    konten: (konten.data as unknown as KontenRingkas[] | null) ?? [],
    program: (program.data as unknown as ProgramKalender[] | null) ?? [],
    tahapan: (tahapan.data as unknown as TahapanKalender[] | null) ?? [],
    agenda: agendaRows,
  });

  const rutin = agendaRows.filter((a) => a.ulang === "mingguan");

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Kalender</h1>
          <div className="page-sub">Semua jadwal tim di satu tempat: deadline tugas, program, konten, dan rapat.</div>
        </div>
        <div className="head-aksi">
          <Link href="/kalender/agenda/baru" className="btn-oranye">+ Agenda baru</Link>
        </div>
      </header>

      {errorAgenda && <BelumSiap pesan={errorAgenda} modul="Kalender" file="0005_agenda.sql" />}
      {errorLain && <BelumSiap pesan={errorLain.message} modul="Kalender" file="0004_program_konten.sql" />}

      <KalenderTim bulan={b} hariIni={hariIni} besok={besok} item={item} anggota={anggota} rutin={rutin} />

      <RealtimeRefresh tabel={["agenda", "tugas", "konten", "program", "program_tahapan"]} />
    </>
  );
}
