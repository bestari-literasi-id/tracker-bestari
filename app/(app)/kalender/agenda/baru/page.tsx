import FormAgenda from "@/components/kalender/FormAgenda";
import { ambilAnggota } from "@/lib/data-tugas";
import { hariIniISO } from "@/lib/tugas";

export const metadata = { title: "Agenda baru · Tracker Tim Bestari" };

export default async function AgendaBaru({ searchParams }: PageProps<"/kalender/agenda/baru">) {
  const { tanggal, ulang } = await searchParams;
  const anggota = await ambilAnggota();
  const tgl = typeof tanggal === "string" && /^\d{4}-\d{2}-\d{2}$/.test(tanggal) ? tanggal : hariIniISO();
  return (
    <>
      <header>
        <h1 className="page-title">Agenda baru</h1>
        <div className="page-sub">Rapat, acara, atau jadwal tim lainnya. Langsung muncul di Kalender semua anggota.</div>
      </header>
      <FormAgenda
        nilai={{ tanggal: tgl, ulang: ulang === "mingguan" ? "mingguan" : "tidak" }}
        anggota={anggota}
        batalHref={`/kalender?bulan=${tgl.slice(0, 7)}`}
      />
    </>
  );
}
