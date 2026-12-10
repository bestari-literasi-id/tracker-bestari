import { createClient } from "@/lib/supabase/server";
import type { OrangBidang } from "@/lib/kendala";

/** Anggota aktif + bidangnya (dipakai untuk saran penerima terusan). */
export async function ambilAnggotaBidang(): Promise<OrangBidang[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("anggota").select("id, nama, warna, bidang").eq("aktif", true).order("nama");
  return (data as OrangBidang[] | null) ?? [];
}
