import { notFound } from "next/navigation";
import FormRapat, { type NilaiRapat } from "@/components/diskusi/FormRapat";
import { ambilAnggota } from "@/lib/data-tugas";
import { ambilAgendaRapat } from "@/lib/data-diskusi";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Ubah catatan rapat · Tracker Tim Bestari" };

export default async function UbahRapat({ params }: PageProps<"/diskusi/rapat/[id]/ubah">) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data }, anggota, agenda] = await Promise.all([
    supabase.from("catatan_rapat").select("id, judul, tanggal, agenda_id, peserta, isi, keputusan").eq("id", id).is("diarsipkan_pada", null).maybeSingle(),
    ambilAnggota(),
    ambilAgendaRapat(),
  ]);
  if (!data) notFound();
  const nilai = data as NilaiRapat;
  if (nilai.agenda_id && !agenda.some((a) => a.id === nilai.agenda_id)) {
    const { data: a } = await supabase.from("agenda").select("id, judul").eq("id", nilai.agenda_id).maybeSingle();
    if (a) agenda.unshift(a);
  }
  return (
    <>
      <h2 className="sec-title" style={{ margin: 0 }}>Ubah catatan rapat</h2>
      <FormRapat nilai={nilai} anggota={anggota} agenda={agenda} batalHref={`/diskusi/rapat/${id}`} />
    </>
  );
}
