import { notFound } from "next/navigation";
import BelumSiap from "@/components/tugas/BelumSiap";
import ChatRuang from "@/components/diskusi/ChatRuang";
import { getSaya } from "@/lib/anggota";
import { createClient } from "@/lib/supabase/server";
import { SELECT_PESAN, type Pengumuman, type Pesan, type Ruang } from "@/lib/diskusi";
import { hariIniISO, type Orang } from "@/lib/tugas";

export default async function HalamanChat({ params }: PageProps<"/diskusi/chat/[ruang]">) {
  const { ruang: slug } = await params;
  const { saya } = await getSaya();
  const supabase = await createClient();

  const [{ data: daftar, error }, { data: anggota }, { data: belum }, { data: pengumuman }] = await Promise.all([
    supabase.from("ruang_chat").select("id, slug, nama, deskripsi, ikon, urutan").is("diarsipkan_pada", null).order("urutan"),
    supabase.from("anggota").select("id, nama, warna, aktif").order("nama"),
    supabase.rpc("jumlah_belum_dibaca"),
    supabase
      .from("pengumuman")
      .select("id, judul, isi, disematkan, berlaku_sampai, dibuat_oleh, diarsipkan_pada, dibuat_pada")
      .is("diarsipkan_pada", null)
      .eq("disematkan", true)
      .or(`berlaku_sampai.is.null,berlaku_sampai.gte.${hariIniISO()}`)
      .order("dibuat_pada", { ascending: false }),
  ]);
  if (error) return <BelumSiap pesan={error.message} modul="Diskusi" file="0006_diskusi.sql" />;

  const ruangList = (daftar as Ruang[]) ?? [];
  const ruang = ruangList.find((r) => r.slug === slug);
  if (!ruang) notFound();

  const { data: pesan } = await supabase
    .from("pesan")
    .select(SELECT_PESAN)
    .eq("ruang_id", ruang.id)
    .order("dibuat_pada", { ascending: false })
    .limit(80);
  const pesanAwal = ((pesan as Pesan[] | null) ?? []).reverse();

  const belumMap = Object.fromEntries(
    ((belum as { ruang_id: string; jumlah: number }[] | null) ?? []).map((b) => [b.ruang_id, b.jumlah]),
  );

  return (
    <ChatRuang
      key={ruang.id}
      ruang={ruang}
      daftarRuang={ruangList}
      belumAwal={belumMap}
      pesanAwal={pesanAwal}
      adaLebihLamaAwal={pesanAwal.length === 80}
      anggota={(anggota as (Orang & { aktif: boolean })[] | null) ?? []}
      sayaId={saya.id}
      pengumuman={(pengumuman as Pengumuman[] | null) ?? []}
    />
  );
}
