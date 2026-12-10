import { notFound } from "next/navigation";
import FormProgram, { type NilaiProgram } from "@/components/program/FormProgram";
import { ambilAnggota } from "@/lib/data-tugas";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Ubah program · Tracker Tim Bestari" };

export default async function UbahProgram({ params }: PageProps<"/program/[id]/ubah">) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data }, anggota] = await Promise.all([
    supabase.from("program").select("id, nama, deskripsi, status, pic_id, tanggal_mulai, tanggal_selesai").eq("id", id).maybeSingle(),
    ambilAnggota(),
  ]);
  if (!data) notFound();
  return (
    <>
      <header>
        <h1 className="page-title">Ubah program</h1>
        <div className="page-sub">Tahapan, tugas, dan lampiran diatur langsung di halaman detail program.</div>
      </header>
      <FormProgram nilai={data as NilaiProgram} anggota={anggota} batalHref={`/program/${id}`} />
    </>
  );
}
