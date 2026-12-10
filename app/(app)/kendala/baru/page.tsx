import FormKendala from "@/components/kendala/FormKendala";
import { ambilProgramAktif } from "@/lib/data-tugas";
import { ambilAnggotaBidang } from "@/lib/data-kendala";
import { hariIniISO } from "@/lib/tugas";

export const metadata = { title: "Catat kendala · Tracker Tim Bestari" };

export default async function KendalaBaru() {
  const [anggota, program] = await Promise.all([ambilAnggotaBidang(), ambilProgramAktif()]);
  return (
    <>
      <header>
        <h1 className="page-title">Catat kendala peserta</h1>
        <div className="page-sub">Isi singkat saja. Pilih kategori, nanti sistem menyarankan siapa yang menangani.</div>
      </header>
      <FormKendala nilai={{ dilaporkan_pada: hariIniISO() }} anggota={anggota} program={program} batalHref="/kendala" />
    </>
  );
}
