import { notFound } from "next/navigation";
import FormTugas from "@/components/tugas/FormTugas";
import { ambilAnggota } from "@/lib/data-tugas";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Ubah tugas · Tracker Tim Bestari" };

export default async function UbahTugas({ params }: PageProps<"/tugas/[id]/ubah">) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: t }, anggota] = await Promise.all([
    supabase
      .from("tugas")
      .select("id, judul, deskripsi, kategori, prioritas, pic_id, deadline, pakai_review, kolaborator:tugas_kolaborator(anggota_id)")
      .eq("id", id)
      .maybeSingle(),
    ambilAnggota(),
  ]);
  if (!t) notFound();
  const { kolaborator, ...rest } = t as typeof t & { kolaborator: { anggota_id: string }[] };
  return (
    <>
      <header>
        <h1 className="page-title">Ubah tugas</h1>
        <div className="page-sub">Checklist dan lampiran diatur langsung di halaman detail tugas.</div>
      </header>
      <FormTugas
        jenis="tugas-ubah"
        nilai={{ ...rest, kolaborator: kolaborator.map((k) => k.anggota_id) }}
        anggota={anggota}
        batalHref={`/tugas/${id}`}
      />
    </>
  );
}
