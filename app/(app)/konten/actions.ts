"use server";

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { pesanError } from "@/lib/lampiran";
import type { StatusKonten } from "@/lib/program";

export type HasilAksi = { error?: string; ok?: boolean } | null;

const STATUS_OK: StatusKonten[] = ["ide", "produksi", "terjadwal", "tayang"];
const PLATFORM_OK = ["ig", "tiktok", "youtube", "fb", "website"];

async function uid() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return { supabase, id: data.user.id };
}

function segarkan(id?: string) {
  revalidatePath("/konten");
  revalidatePath("/program", "layout");
  if (id) revalidatePath(`/konten/${id}`);
}

export async function simpanKonten(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  const { supabase } = await uid();
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const id = s("id") || null;
  const status = s("status") as StatusKonten;
  let link = s("link_tayang");
  if (link && !/^https?:\/\//i.test(link)) link = "https://" + link;
  const data = {
    judul: s("judul"),
    platform: PLATFORM_OK.includes(s("platform")) ? s("platform") : "ig",
    format: s("format") || "Feed",
    status: STATUS_OK.includes(status) ? status : "ide",
    tanggal_tayang: s("tanggal_tayang") || null,
    jam_tayang: s("jam_tayang") || null,
    pic_id: s("pic_id"),
    program_id: s("program_id") || null,
    caption: s("caption") || null,
    link_tayang: link || null,
  };
  if (!data.judul) return { error: "Judul konten wajib diisi." };
  if (!data.pic_id) return { error: "Pilih PIC konten dulu." };
  if ((data.status === "terjadwal" || data.status === "tayang") && !data.tanggal_tayang) {
    return { error: "Konten Terjadwal/Tayang perlu tanggal tayang." };
  }

  let kontenId = id;
  if (id) {
    const { error } = await supabase.from("konten").update(data).eq("id", id);
    if (error) return { error: pesanError(error.message) };
  } else {
    const { data: baru, error } = await supabase.from("konten").insert(data).select("id").single();
    if (error || !baru) return { error: pesanError(error?.message ?? "tidak diketahui") };
    kontenId = baru.id;
  }
  segarkan(kontenId!);
  redirect(`/konten/${kontenId}`);
}

export async function pindahStatusKonten(id: string, status: StatusKonten): Promise<HasilAksi> {
  if (!STATUS_OK.includes(status)) return { error: "Status tidak dikenal." };
  const { supabase } = await uid();
  if (status === "terjadwal" || status === "tayang") {
    const { data } = await supabase.from("konten").select("tanggal_tayang").eq("id", id).single();
    if (!data?.tanggal_tayang) return { error: "Isi dulu tanggal tayang (klik “Ubah konten”) sebelum pindah ke Terjadwal/Tayang." };
  }
  const { error } = await supabase.from("konten").update({ status }).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  segarkan(id);
  refresh();
  return { ok: true };
}

/** Buat tugas Medsos dari konten yang belum punya tugas. */
export async function jadikanTugas(id: string): Promise<HasilAksi> {
  const { supabase } = await uid();
  const { data: k } = await supabase
    .from("konten")
    .select("id, judul, platform, format, tanggal_tayang, pic_id, program_id, caption, tugas_id")
    .eq("id", id)
    .single();
  if (!k) return { error: "Konten tidak ditemukan." };
  if (k.tugas_id) redirect(`/tugas/${k.tugas_id}`);
  const { data: t, error } = await supabase
    .from("tugas")
    .insert({
      judul: `Konten: ${k.judul}`,
      deskripsi: k.caption ? `Draft caption:\n${k.caption}` : null,
      kategori: "medsos",
      pic_id: k.pic_id,
      deadline: k.tanggal_tayang,
      program_id: k.program_id,
      asal: "konten",
      asal_id: k.id,
    })
    .select("id")
    .single();
  if (error || !t) return { error: pesanError(error?.message ?? "tidak diketahui") };
  await supabase.from("konten").update({ tugas_id: t.id }).eq("id", id);
  segarkan(id);
  revalidatePath("/tugas");
  redirect(`/tugas/${t.id}`);
}

export async function arsipkanKonten(id: string): Promise<HasilAksi> {
  const { supabase } = await uid();
  const { error } = await supabase.from("konten").update({ diarsipkan_pada: new Date().toISOString() }).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  segarkan(id);
  redirect("/konten");
}

export async function pulihkanKonten(id: string): Promise<HasilAksi> {
  const { supabase } = await uid();
  const { error } = await supabase.from("konten").update({ diarsipkan_pada: null }).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  segarkan(id);
  revalidatePath("/konten/arsip");
  refresh();
  return { ok: true };
}

export async function hapusPermanenKonten(id: string): Promise<HasilAksi> {
  const { supabase } = await uid();
  const { error, count } = await supabase.from("konten").delete({ count: "exact" }).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  if (!count) return { error: "Hanya Admin yang bisa menghapus permanen." };
  await supabase.from("lampiran").delete().eq("menempel_di", "konten").eq("menempel_id", id);
  revalidatePath("/konten/arsip");
  refresh();
  return { ok: true };
}
