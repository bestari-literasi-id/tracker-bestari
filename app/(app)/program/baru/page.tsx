import FormProgram from "@/components/program/FormProgram";
import { getSaya } from "@/lib/anggota";
import { ambilAnggota } from "@/lib/data-tugas";

export const metadata = { title: "Program baru · Tracker Tim Bestari" };

export default async function ProgramBaru() {
  const [{ saya }, anggota] = await Promise.all([getSaya(), ambilAnggota()]);
  return (
    <>
      <header>
        <h1 className="page-title">Program baru</h1>
        <div className="page-sub">Isi detail program. Progresnya nanti dihitung otomatis dari tugas yang disambungkan ke program ini.</div>
      </header>
      <FormProgram nilai={{ pic_id: saya.id }} anggota={anggota} batalHref="/program" />
    </>
  );
}
