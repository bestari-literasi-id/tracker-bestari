import FormRapat, { type NilaiRapat } from "@/components/diskusi/FormRapat";
import { ambilAnggota } from "@/lib/data-tugas";
import { ambilAgendaRapat } from "@/lib/data-diskusi";
import { createClient } from "@/lib/supabase/server";
import { hariIniISO } from "@/lib/tugas";

export const metadata = { title: "Catatan rapat baru · Tracker Tim Bestari" };

export default async function RapatBaru({ searchParams }: PageProps<"/diskusi/rapat/baru">) {
  const { agenda: agendaId, tanggal } = await searchParams;
  const [anggota, agenda] = await Promise.all([ambilAnggota(), ambilAgendaRapat()]);
  let nilai: NilaiRapat = {
    tanggal: typeof tanggal === "string" && /^\d{4}-\d{2}-\d{2}$/.test(tanggal) ? tanggal : hariIniISO(),
    peserta: anggota.map((a) => a.id),
  };
  if (typeof agendaId === "string" && agendaId) {
    const supabase = await createClient();
    const { data: a } = await supabase.from("agenda").select("id, judul").eq("id", agendaId).maybeSingle();
    if (a) {
      nilai = { ...nilai, agenda_id: a.id, judul: a.judul };
      if (!agenda.some((x) => x.id === a.id)) agenda.unshift(a);
    }
  }
  return (
    <>
      <h2 className="sec-title" style={{ margin: 0 }}>Catatan rapat baru</h2>
      <FormRapat nilai={nilai} anggota={anggota} agenda={agenda} batalHref="/diskusi/rapat" />
    </>
  );
}
