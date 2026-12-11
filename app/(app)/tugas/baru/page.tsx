import FormTugas, { type NilaiForm } from "@/components/tugas/FormTugas";
import { getSaya } from "@/lib/anggota";
import { ambilAnggota, ambilProgramAktif } from "@/lib/data-tugas";
import { createClient } from "@/lib/supabase/server";
import { ringkas } from "@/lib/diskusi";

export const metadata = { title: "Tugas baru · Tracker Tim Bestari" };

export default async function TugasBaru({ searchParams }: PageProps<"/tugas/baru">) {
  const { template, program: programId, pesan: pesanId, rapat: rapatId, kendala: kendalaId, status } = await searchParams;
  const [{ saya }, anggota, program] = await Promise.all([getSaya(), ambilAnggota(), ambilProgramAktif()]);
  let nilai: NilaiForm = { pic_id: saya.id, ...(status === "proses" ? { status_awal: "proses" as const } : {}) };
  const dariProgram = typeof programId === "string" ? program.find((p) => p.id === programId) : undefined;
  if (dariProgram) nilai = { ...nilai, program_id: dariProgram.id, kategori: "program" };
  if (typeof template === "string" && template) {
    const supabase = await createClient();
    const { data: t } = await supabase
      .from("template_tugas")
      .select("id, judul, deskripsi, kategori, prioritas, pakai_review, checklist")
      .eq("id", template)
      .maybeSingle();
    if (t) nilai = { ...nilai, ...t, template_id: t.id, id: undefined };
  }
  let sub: string | null = null;
  let batalHref = dariProgram ? `/program/${dariProgram.id}` : "/tugas";
  if (typeof pesanId === "string" && pesanId) {
    const supabase = await createClient();
    const { data: p } = await supabase
      .from("pesan")
      .select("id, isi, dibuat_pada, pengirim:anggota!pesan_pengirim_id_fkey(nama), ruang:ruang_chat!pesan_ruang_id_fkey(slug, nama)")
      .eq("id", pesanId)
      .maybeSingle();
    if (p) {
      const x = p as unknown as { id: string; isi: string; pengirim: { nama: string } | null; ruang: { slug: string; nama: string } | null };
      nilai = {
        ...nilai,
        judul: ringkas(x.isi.split("\n")[0] || "Tugas dari chat", 100),
        deskripsi: `Dari chat ${x.ruang?.nama ?? ""} — ${x.pengirim?.nama ?? "Anggota"}:\n"${x.isi}"`,
        asal: "chat",
        asal_id: x.id,
      };
      sub = `Diambil dari pesan ${x.pengirim?.nama.split(" ")[0] ?? ""} di chat ${x.ruang?.nama ?? ""}. Rapikan judulnya, pilih PIC & deadline, lalu simpan.`;
      batalHref = `/diskusi/chat/${x.ruang?.slug ?? "umum"}`;
    }
  } else if (typeof rapatId === "string" && rapatId) {
    const supabase = await createClient();
    const { data: r } = await supabase.from("catatan_rapat").select("id, judul, tanggal").eq("id", rapatId).maybeSingle();
    if (r) {
      nilai = { ...nilai, deskripsi: `Tindak lanjut rapat "${r.judul}" (${r.tanggal}).`, asal: "rapat", asal_id: r.id };
      sub = `Tindak lanjut dari rapat “${r.judul}”. Isi detailnya, lalu simpan.`;
      batalHref = `/diskusi/rapat/${r.id}`;
    }
  } else if (typeof kendalaId === "string" && kendalaId) {
    const supabase = await createClient();
    const { data: kd } = await supabase
      .from("kendala_peserta")
      .select("id, nama_peserta, kontak, kategori, isi, diteruskan_ke, program_id")
      .eq("id", kendalaId)
      .maybeSingle();
    if (kd) {
      const programOk = kd.program_id && program.some((p) => p.id === kd.program_id) ? kd.program_id : undefined;
      nilai = {
        ...nilai,
        judul: ringkas(`Tindak lanjut kendala ${kd.nama_peserta}: ${kd.isi.split("\n")[0]}`, 100),
        deskripsi: `Kendala peserta ${kd.nama_peserta}${kd.kontak ? ` (${kd.kontak})` : ""}:\n"${kd.isi}"`,
        kategori: (["mitra", "donasi", "sponsor"].includes(kd.kategori) ? "bisnis" : ["kelas", "lomba", "sertifikat"].includes(kd.kategori) ? "program" : "admin") as "bisnis" | "program" | "admin",
        pic_id: kd.diteruskan_ke ?? saya.id,
        ...(programOk ? { program_id: programOk } : {}),
        asal: "kendala",
        asal_id: kd.id,
      };
      sub = `Tindak lanjut kendala dari ${kd.nama_peserta}. Atur PIC & deadline, lalu simpan.`;
      batalHref = `/kendala/${kd.id}`;
    }
  }
  return (
    <>
      <header>
        <h1 className="page-title">Tugas baru</h1>
        <div className="page-sub">
          {sub ?? (nilai.template_id
            ? "Diisi otomatis dari template. Ubah seperlunya, lalu simpan."
            : dariProgram
              ? `Tugas untuk program “${dariProgram.nama}”. Isi detailnya, lalu simpan.`
              : nilai.status_awal === "proses"
                ? "Tugas ini langsung masuk kolom Proses. Isi detailnya, lalu simpan."
                : "Isi detail tugas, lalu simpan.")}
        </div>
      </header>
      <FormTugas jenis="tugas-baru" nilai={nilai} anggota={anggota} program={program} batalHref={batalHref} />
    </>
  );
}
