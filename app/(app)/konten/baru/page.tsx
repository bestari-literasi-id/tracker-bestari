import FormKonten from "@/components/konten/FormKonten";
import { getSaya } from "@/lib/anggota";
import { ambilAnggota, ambilProgramAktif } from "@/lib/data-tugas";

export const metadata = { title: "Konten baru · Tracker Tim Bestari" };

export default async function KontenBaru({ searchParams }: PageProps<"/konten/baru">) {
  const { tanggal, program: programId } = await searchParams;
  const [{ saya }, anggota, program] = await Promise.all([getSaya(), ambilAnggota(), ambilProgramAktif()]);
  const tgl = typeof tanggal === "string" && /^\d{4}-\d{2}-\d{2}$/.test(tanggal) ? tanggal : null;
  const prog = typeof programId === "string" && program.some((p) => p.id === programId) ? programId : null;
  return (
    <>
      <header>
        <h1 className="page-title">Konten baru</h1>
        <div className="page-sub">Catat ide dulu juga boleh. Tanggal tayang bisa diisi nanti.</div>
      </header>
      <FormKonten
        nilai={{ pic_id: saya.id, tanggal_tayang: tgl, program_id: prog }}
        anggota={anggota}
        program={program}
        batalHref={tgl ? `/konten?bulan=${tgl.slice(0, 7)}` : "/konten"}
      />
    </>
  );
}
