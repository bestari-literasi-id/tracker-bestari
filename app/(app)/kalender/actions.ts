"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { pesanError } from "@/lib/lampiran";

export type HasilAksi = { error?: string; ok?: boolean } | null;

async function uid() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return { supabase, id: data.user.id };
}

export async function simpanAgenda(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  const { supabase } = await uid();
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const id = s("id") || null;
  const untukSemua = s("siapa") === "" || s("siapa") === "semua";
  const data = {
    judul: s("judul"),
    jenis: ["rapat", "acara", "lainnya"].includes(s("jenis")) ? s("jenis") : "rapat",
    tanggal: s("tanggal"),
    jam_mulai: s("jam_mulai") || null,
    jam_selesai: s("jam_selesai") || null,
    tempat: s("tempat") || null,
    deskripsi: s("deskripsi") || null,
    untuk_semua: untukSemua,
    pic_id: untukSemua ? null : s("siapa"),
    ulang: s("ulang") === "mingguan" ? "mingguan" : "tidak",
    ulang_sampai: s("ulang") === "mingguan" ? s("ulang_sampai") || null : null,
  };
  if (!data.judul) return { error: "Judul agenda wajib diisi." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.tanggal)) return { error: "Pilih tanggal agenda dulu." };
  if (data.jam_selesai && !data.jam_mulai) return { error: "Isi jam mulai dulu kalau ada jam selesai." };
  if (data.jam_mulai && data.jam_selesai && data.jam_selesai < data.jam_mulai) return { error: "Jam selesai tidak boleh sebelum jam mulai." };
  if (data.ulang_sampai && data.ulang_sampai < data.tanggal) return { error: "Tanggal “berulang sampai” tidak boleh sebelum tanggal mulai." };

  let agendaId = id;
  if (id) {
    const { error } = await supabase.from("agenda").update(data).eq("id", id);
    if (error) return { error: pesanError(error.message) };
  } else {
    const { data: baru, error } = await supabase.from("agenda").insert(data).select("id").single();
    if (error || !baru) return { error: pesanError(error?.message ?? "tidak diketahui") };
    agendaId = baru.id;
  }
  revalidatePath("/kalender");
  revalidatePath(`/kalender/agenda/${agendaId}`);
  redirect(`/kalender?bulan=${data.tanggal.slice(0, 7)}`);
}

export async function arsipkanAgenda(id: string): Promise<HasilAksi> {
  const { supabase } = await uid();
  const { error } = await supabase.from("agenda").update({ diarsipkan_pada: new Date().toISOString() }).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  revalidatePath("/kalender");
  redirect("/kalender");
}
