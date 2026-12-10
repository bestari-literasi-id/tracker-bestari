import { createClient } from "@/lib/supabase/server";

/** Agenda berjenis rapat (untuk dihubungkan ke catatan rapat). */
export async function ambilAgendaRapat(): Promise<{ id: string; judul: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("agenda")
    .select("id, judul")
    .eq("jenis", "rapat")
    .is("diarsipkan_pada", null)
    .order("tanggal", { ascending: false })
    .limit(50);
  return (data as { id: string; judul: string }[] | null) ?? [];
}
