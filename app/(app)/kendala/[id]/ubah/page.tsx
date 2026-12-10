import { notFound } from "next/navigation";
import FormKendala, { type NilaiKendala } from "@/components/kendala/FormKendala";
import { ambilProgramAktif } from "@/lib/data-tugas";
import { ambilAnggotaBidang } from "@/lib/data-kendala";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Ubah kendala · Tracker Tim Bestari" };

export default async function UbahKendala({ params }: PageProps<"/kendala/[id]/ubah">) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data }, anggota, program] = await Promise.all([
    supabase
      .from("kendala_peserta")
      .select("id, nama_peserta, kontak, kanal, kategori, isi, mendesak, dilaporkan_pada, diteruskan_ke, program_id")
      .eq("id", id)
      .is("diarsipkan_pada", null)
      .maybeSingle(),
    ambilAnggotaBidang(),
    ambilProgramAktif(),
  ]);
  if (!data) notFound();
  return (
    <>
      <header>
        <h1 className="page-title">Ubah kendala</h1>
        <div className="page-sub">Perubahan langsung terlihat oleh semua anggota.</div>
      </header>
      <FormKendala nilai={data as NilaiKendala} anggota={anggota} program={program} batalHref={`/kendala/${id}`} />
    </>
  );
}
