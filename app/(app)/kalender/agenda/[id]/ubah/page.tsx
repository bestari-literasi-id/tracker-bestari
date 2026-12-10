import { notFound } from "next/navigation";
import FormAgenda, { type NilaiAgenda } from "@/components/kalender/FormAgenda";
import { ambilAnggota } from "@/lib/data-tugas";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Ubah agenda · Tracker Tim Bestari" };

export default async function UbahAgenda({ params }: PageProps<"/kalender/agenda/[id]/ubah">) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data }, anggota] = await Promise.all([
    supabase
      .from("agenda")
      .select("id, judul, jenis, tanggal, jam_mulai, jam_selesai, tempat, deskripsi, untuk_semua, pic_id, ulang, ulang_sampai")
      .eq("id", id)
      .is("diarsipkan_pada", null)
      .maybeSingle(),
    ambilAnggota(),
  ]);
  if (!data) notFound();
  return (
    <>
      <header>
        <h1 className="page-title">Ubah agenda</h1>
        <div className="page-sub">Perubahan langsung terlihat di Kalender semua anggota.</div>
      </header>
      <FormAgenda nilai={data as NilaiAgenda} anggota={anggota} batalHref={`/kalender/agenda/${id}`} />
    </>
  );
}
