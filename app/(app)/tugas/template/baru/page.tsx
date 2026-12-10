import Link from "next/link";
import FormTugas from "@/components/tugas/FormTugas";
import { getSaya } from "@/lib/anggota";
import { ambilAnggota } from "@/lib/data-tugas";

export const metadata = { title: "Template baru · Tracker Tim Bestari" };

export default async function TemplateBaru() {
  const [{ saya }, anggota] = await Promise.all([getSaya(), ambilAnggota()]);
  return (
    <>
      <div className="crumb"><Link href="/tugas/template">← Kembali ke Template</Link></div>
      <header><h1 className="page-title">Template baru</h1></header>
      <FormTugas jenis="template" nilai={{ pic_berulang: saya.id }} anggota={anggota} batalHref="/tugas/template" />
    </>
  );
}
