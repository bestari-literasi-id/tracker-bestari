"use server";

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { segerakanEmail } from "@/lib/email";
import { pesanError as pesanUmum } from "@/lib/lampiran";
import { KANAL, KATEGORI_KENDALA, type StatusKendala } from "@/lib/kendala";

export type HasilAksi = { error?: string; ok?: boolean } | null;

async function klien() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return { supabase, id: data.user.id };
}

function pesanError(msg: string) {
  if (msg.includes("Tulis solusinya") || msg.includes("diteruskan ke siapa")) return msg;
  return pesanUmum(msg);
}

export async function simpanKendala(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  const { supabase } = await klien();
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const id = s("id") || null;
  const kanal = KANAL.some((k) => k.id === s("kanal")) ? s("kanal") : "lainnya";
  const kategori = KATEGORI_KENDALA.some((k) => k.id === s("kategori")) ? s("kategori") : "lainnya";
  const data: Record<string, unknown> = {
    nama_peserta: s("nama_peserta"),
    kontak: s("kontak") || null,
    kanal,
    kategori,
    isi: s("isi"),
    mendesak: s("mendesak") === "on",
    dilaporkan_pada: s("dilaporkan_pada") || undefined,
    program_id: s("program_id") || null,
  };
  const penerima = s("diteruskan_ke");
  if (!id || fd.has("diteruskan_ke")) data.diteruskan_ke = penerima || null;
  if (!data.nama_peserta) return { error: "Nama peserta wajib diisi." };
  if (!data.isi) return { error: "Tulis dulu kendalanya apa." };

  let kendalaId = id;
  if (id) {
    // Kalau penerima dikosongkan saat status Diteruskan/Ditangani, kembalikan ke Baru.
    if (data.diteruskan_ke === null) {
      const { data: lama } = await supabase.from("kendala_peserta").select("status").eq("id", id).maybeSingle();
      if (lama && (lama.status === "diteruskan" || lama.status === "ditangani")) data.status = "baru";
    }
    const { error } = await supabase.from("kendala_peserta").update(data).eq("id", id);
    if (error) return { error: pesanError(error.message) };
  } else {
    const { data: baru, error } = await supabase.from("kendala_peserta").insert(data).select("id").single();
    if (error || !baru) return { error: pesanError(error?.message ?? "tidak diketahui") };
    kendalaId = baru.id;
  }
  revalidatePath("/kendala");
  segerakanEmail();
  redirect(`/kendala/${kendalaId}${id ? "" : "?baru=1"}`);
}

export async function teruskanKendala(id: string, penerima: string): Promise<HasilAksi> {
  const { supabase } = await klien();
  if (!penerima) return { error: "Pilih dulu mau diteruskan ke siapa." };
  const { error } = await supabase.from("kendala_peserta").update({ diteruskan_ke: penerima, status: "diteruskan" }).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  segerakanEmail();
  refresh();
  return { ok: true };
}

export async function ubahStatusKendala(id: string, status: StatusKendala, solusi?: string): Promise<HasilAksi> {
  const { supabase } = await klien();
  const data: Record<string, unknown> = { status };
  if (solusi !== undefined) data.solusi = solusi.trim() || null;
  if (status === "selesai" && !String(solusi ?? "").trim()) {
    const { data: lama } = await supabase.from("kendala_peserta").select("solusi").eq("id", id).maybeSingle();
    if (!lama?.solusi?.trim()) return { error: "Tulis solusinya dulu sebelum menandai Selesai." };
  }
  const { error } = await supabase.from("kendala_peserta").update(data).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  refresh();
  return { ok: true };
}

export async function simpanSolusi(id: string, solusi: string): Promise<HasilAksi> {
  const { supabase } = await klien();
  const { data: lama } = await supabase.from("kendala_peserta").select("status").eq("id", id).maybeSingle();
  if (lama?.status === "selesai" && !solusi.trim()) return { error: "Kendala yang sudah Selesai harus tetap punya solusi." };
  const { error } = await supabase.from("kendala_peserta").update({ solusi: solusi.trim() || null }).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  refresh();
  return { ok: true };
}

export async function arsipkanKendala(id: string): Promise<HasilAksi> {
  const { supabase } = await klien();
  const { error } = await supabase.from("kendala_peserta").update({ diarsipkan_pada: new Date().toISOString() }).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  revalidatePath("/kendala");
  redirect("/kendala");
}

export async function pulihkanKendala(id: string): Promise<HasilAksi> {
  const { supabase } = await klien();
  const { error } = await supabase.from("kendala_peserta").update({ diarsipkan_pada: null }).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  revalidatePath("/kendala");
  refresh();
  return { ok: true };
}

export async function hapusPermanenKendala(id: string): Promise<HasilAksi> {
  const { supabase } = await klien();
  await supabase.from("lampiran").delete().eq("menempel_di", "kendala").eq("menempel_id", id);
  const { error } = await supabase.from("kendala_peserta").delete().eq("id", id);
  if (error) return { error: pesanError(error.message) };
  refresh();
  return { ok: true };
}
