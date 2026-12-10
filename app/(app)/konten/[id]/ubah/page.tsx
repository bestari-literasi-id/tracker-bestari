import { notFound } from "next/navigation";
import FormKonten, { type NilaiKonten } from "@/components/konten/FormKonten";
import { ambilAnggota, ambilProgramAktif } from "@/lib/data-tugas";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Ubah konten · Tracker Tim Bestari" };

export default async function UbahKonten({ params }: PageProps<"/konten/[id]/ubah">) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data }, anggota, program] = await Promise.all([
    supabase
      .from("konten")
      .select("id, judul, platform, format, status, tanggal_tayang, jam_tayang, pic_id, program_id, caption, link_tayang")
      .eq("id", id)
      .maybeSingle(),
    ambilAnggota(),
    ambilProgramAktif(),
  ]);
  if (!data) notFound();
  return (
    <>
      <header>
        <h1 className="page-title">Ubah konten</h1>
        <div className="page-sub">Aset (link Canva/Drive) diatur langsung di halaman detail konten.</div>
      </header>
      <FormKonten nilai={data as NilaiKonten} anggota={anggota} program={program} batalHref={`/konten/${id}`} />
    </>
  );
}
