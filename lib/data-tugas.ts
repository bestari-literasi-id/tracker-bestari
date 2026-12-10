import { createClient } from "@/lib/supabase/server";
import { SELECT_TUGAS, type Orang, type TugasRingkas } from "@/lib/tugas";

export async function ambilAnggota(): Promise<Orang[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("anggota").select("id, nama, warna").eq("aktif", true).order("nama");
  return (data as Orang[] | null) ?? [];
}

export async function ambilTugas(opsi: { arsip?: boolean } = {}) {
  const supabase = await createClient();
  let q = supabase.from("tugas").select(SELECT_TUGAS);
  q = opsi.arsip ? q.not("diarsipkan_pada", "is", null) : q.is("diarsipkan_pada", null);
  const { data, error } = await q
    .order("deadline", { ascending: true, nullsFirst: false })
    .order("dibuat_pada", { ascending: false });
  return { tugas: (data as unknown as TugasRingkas[] | null) ?? [], error: error?.message ?? null };
}
