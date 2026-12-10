"use server";

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { segerakanEmail } from "@/lib/email";

async function klien() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return { supabase, uid: data.user.id };
}

export async function tandaiDibaca(id: string) {
  const { supabase } = await klien();
  await supabase.from("notifikasi").update({ dibaca_pada: new Date().toISOString() }).eq("id", id).is("dibaca_pada", null);
  revalidatePath("/notifikasi");
}

export async function tandaiSemuaDibaca() {
  const { supabase, uid } = await klien();
  await supabase.from("notifikasi").update({ dibaca_pada: new Date().toISOString() }).eq("penerima_id", uid).is("dibaca_pada", null);
  revalidatePath("/notifikasi");
  refresh();
}

export async function hapusNotifDibaca() {
  const { supabase, uid } = await klien();
  await supabase.from("notifikasi").delete().eq("penerima_id", uid).not("dibaca_pada", "is", null);
  revalidatePath("/notifikasi");
  refresh();
}

export async function aturEmailNotif(aktif: boolean): Promise<{ error?: string; ok?: boolean }> {
  const { supabase } = await klien();
  const { error } = await supabase.rpc("atur_notif_email", { p_aktif: aktif });
  if (error) return { error: "Gagal menyimpan setelan: " + error.message };
  revalidatePath("/profil");
  revalidatePath("/notifikasi");
  return { ok: true };
}

/** Dipanggil chat sesudah kirim pesan yang menyebut orang: kirim email-nya sekarang. */
export async function kirimEmailSekarang() {
  await klien();
  segerakanEmail();
}
