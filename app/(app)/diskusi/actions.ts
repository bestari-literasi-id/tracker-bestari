"use server";

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { segerakanEmail } from "@/lib/email";
import { pesanError } from "@/lib/lampiran";

export type HasilAksi = { error?: string; ok?: boolean } | null;

async function klien() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return { supabase, uid: data.user.id };
}

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

// ---------------- Pengumuman ----------------

export async function simpanPengumuman(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  const { supabase } = await klien();
  const id = s(fd, "id");
  const data = {
    judul: s(fd, "judul"),
    isi: s(fd, "isi") || null,
    berlaku_sampai: s(fd, "berlaku_sampai") || null,
    disematkan: fd.get("disematkan") === "on",
  };
  if (!data.judul) return { error: "Judul pengumuman wajib diisi." };
  const { error } = id
    ? await supabase.from("pengumuman").update(data).eq("id", id)
    : await supabase.from("pengumuman").insert(data);
  if (error) return { error: pesanError(error.message) };
  revalidatePath("/diskusi", "layout");
  revalidatePath("/");
  refresh();
  return { ok: true };
}

export async function sematkanPengumuman(id: string, disematkan: boolean): Promise<HasilAksi> {
  const { supabase } = await klien();
  const { error } = await supabase.from("pengumuman").update({ disematkan }).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  revalidatePath("/diskusi", "layout");
  refresh();
  return { ok: true };
}

export async function arsipkanPengumuman(id: string): Promise<HasilAksi> {
  const { supabase } = await klien();
  const { error } = await supabase.from("pengumuman").update({ diarsipkan_pada: new Date().toISOString() }).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  revalidatePath("/diskusi", "layout");
  refresh();
  return { ok: true };
}

// ---------------- Catatan Rapat ----------------

export async function simpanRapat(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  const { supabase } = await klien();
  const id = s(fd, "id");
  const data = {
    judul: s(fd, "judul"),
    tanggal: s(fd, "tanggal"),
    agenda_id: s(fd, "agenda_id") || null,
    peserta: fd.getAll("peserta").map(String).filter(Boolean),
    isi: s(fd, "isi") || null,
    keputusan: s(fd, "keputusan") || null,
  };
  if (!data.judul) return { error: "Judul rapat wajib diisi." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.tanggal)) return { error: "Isi tanggal rapat dulu." };

  let rapatId = id;
  if (id) {
    const { error } = await supabase.from("catatan_rapat").update(data).eq("id", id);
    if (error) return { error: pesanError(error.message) };
  } else {
    const { data: baru, error } = await supabase.from("catatan_rapat").insert(data).select("id").single();
    if (error || !baru) return { error: pesanError(error?.message ?? "tidak diketahui") };
    rapatId = baru.id;
  }
  revalidatePath("/diskusi/rapat", "layout");
  redirect(`/diskusi/rapat/${rapatId}`);
}

export async function arsipkanRapat(id: string) {
  const { supabase } = await klien();
  const { error } = await supabase.from("catatan_rapat").update({ diarsipkan_pada: new Date().toISOString() }).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  revalidatePath("/diskusi/rapat", "layout");
  redirect("/diskusi/rapat");
}

/** Tindak lanjut rapat → langsung jadi tugas (asal: rapat). */
export async function tugasDariRapat(rapatId: string, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  const { supabase } = await klien();
  const judul = s(fd, "judul");
  const pic_id = s(fd, "pic_id");
  if (!judul) return { error: "Tulis tindak lanjutnya dulu." };
  if (!pic_id) return { error: "Pilih PIC-nya." };
  const kategori = s(fd, "kategori");
  const { data: r } = await supabase.from("catatan_rapat").select("judul, tanggal").eq("id", rapatId).maybeSingle();
  const { error } = await supabase.from("tugas").insert({
    judul,
    pic_id,
    deadline: s(fd, "deadline") || null,
    kategori: ["bisnis", "medsos", "admin", "program"].includes(kategori) ? kategori : "admin",
    deskripsi: r ? `Tindak lanjut rapat "${r.judul}" (${r.tanggal}).` : null,
    asal: "rapat",
    asal_id: rapatId,
  });
  if (error) return { error: pesanError(error.message) };
  revalidatePath("/tugas");
  revalidatePath("/tugas-saya");
  revalidatePath(`/diskusi/rapat/${rapatId}`);
  segerakanEmail();
  refresh();
  return { ok: true };
}

// ---------------- Komentar tugas ----------------

export async function kirimKomentar(tugasId: string, isi: string, sebut: string[]): Promise<HasilAksi> {
  const teks = isi.trim();
  if (!teks) return { error: "Komentar masih kosong." };
  const { supabase, uid } = await klien();
  const { error } = await supabase.from("komentar").insert({ tugas_id: tugasId, penulis_id: uid, isi: teks, sebut });
  if (error) return { error: pesanError(error.message) };
  if (sebut.length) segerakanEmail();
  revalidatePath(`/tugas/${tugasId}`);
  refresh();
  return { ok: true };
}

export async function ubahKomentar(tugasId: string, id: string, isi: string, sebut: string[]): Promise<HasilAksi> {
  const teks = isi.trim();
  if (!teks) return { error: "Komentar tidak boleh kosong." };
  const { supabase } = await klien();
  const { error, count } = await supabase.from("komentar").update({ isi: teks, sebut }, { count: "exact" }).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  if (!count) return { error: "Hanya penulis yang bisa mengubah komentar ini." };
  if (sebut.length) segerakanEmail();
  revalidatePath(`/tugas/${tugasId}`);
  refresh();
  return { ok: true };
}

export async function hapusKomentar(tugasId: string, id: string): Promise<HasilAksi> {
  const { supabase } = await klien();
  const { error, count } = await supabase
    .from("komentar").update({ dihapus_pada: new Date().toISOString() }, { count: "exact" }).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  if (!count) return { error: "Hanya penulis yang bisa menghapus komentar ini." };
  revalidatePath(`/tugas/${tugasId}`);
  refresh();
  return { ok: true };
}
