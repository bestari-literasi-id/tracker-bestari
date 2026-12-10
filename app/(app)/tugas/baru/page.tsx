import FormTugas, { type NilaiForm } from "@/components/tugas/FormTugas";
import { getSaya } from "@/lib/anggota";
import { ambilAnggota } from "@/lib/data-tugas";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Tugas baru · Tracker Tim Bestari" };

export default async function TugasBaru({ searchParams }: PageProps<"/tugas/baru">) {
  const { template } = await searchParams;
  const [{ saya }, anggota] = await Promise.all([getSaya(), ambilAnggota()]);
  let nilai: NilaiForm = { pic_id: saya.id };
  if (typeof template === "string" && template) {
    const supabase = await createClient();
    const { data: t } = await supabase
      .from("template_tugas")
      .select("id, judul, deskripsi, kategori, prioritas, pakai_review, checklist")
      .eq("id", template)
      .maybeSingle();
    if (t) nilai = { ...nilai, ...t, template_id: t.id, id: undefined };
  }
  return (
    <>
      <header>
        <h1 className="page-title">Tugas baru</h1>
        <div className="page-sub">
          {nilai.template_id ? "Diisi otomatis dari template. Ubah seperlunya, lalu simpan." : "Isi detail tugas, lalu simpan."}
        </div>
      </header>
      <FormTugas jenis="tugas-baru" nilai={nilai} anggota={anggota} batalHref="/tugas" />
    </>
  );
}
