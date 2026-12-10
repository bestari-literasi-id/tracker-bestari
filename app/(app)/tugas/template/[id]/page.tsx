import Link from "next/link";
import { notFound } from "next/navigation";
import FormTugas from "@/components/tugas/FormTugas";
import { ambilAnggota } from "@/lib/data-tugas";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Ubah template · Tracker Tim Bestari" };

export default async function UbahTemplate({ params }: PageProps<"/tugas/template/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data }, anggota] = await Promise.all([
    supabase
      .from("template_tugas")
      .select("id, nama, judul, deskripsi, kategori, prioritas, pakai_review, checklist, jadwal:jadwal_berulang(pola, hari_minggu, tanggal_bulan, pic_id, aktif)")
      .eq("id", id)
      .maybeSingle(),
    ambilAnggota(),
  ]);
  if (!data) notFound();
  const { jadwal, ...t } = data as typeof data & {
    jadwal: { pola: string; hari_minggu: number | null; tanggal_bulan: number | null; pic_id: string; aktif: boolean }[];
  };
  const j = jadwal.find((x) => x.aktif);
  return (
    <>
      <div className="crumb"><Link href="/tugas/template">← Kembali ke Template</Link></div>
      <header><h1 className="page-title">Ubah template</h1></header>
      <FormTugas
        jenis="template"
        nilai={{ ...t, pola: j?.pola ?? "", hari_minggu: j?.hari_minggu, tanggal_bulan: j?.tanggal_bulan, pic_berulang: j?.pic_id }}
        anggota={anggota}
        batalHref="/tugas/template"
      />
    </>
  );
}
