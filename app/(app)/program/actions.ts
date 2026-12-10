"use server";

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { segerakanEmail } from "@/lib/email";
import { pesanError } from "@/lib/lampiran";
import type { StatusProgram } from "@/lib/program";

export type HasilAksi = { error?: string; ok?: boolean } | null;

const STATUS_OK: StatusProgram[] = ["rencana", "berjalan", "selesai"];
const PLATFORM_OK = ["ig", "tiktok", "youtube", "fb", "website"];

async function uid() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return { supabase, id: data.user.id };
}

function segarkan(id?: string) {
  revalidatePath("/program");
  if (id) revalidatePath(`/program/${id}`);
}

// ---------------- Program ----------------

export async function simpanProgram(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  const { supabase } = await uid();
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const id = s("id") || null;
  const status = s("status") as StatusProgram;
  const data = {
    nama: s("nama"),
    deskripsi: s("deskripsi") || null,
    status: STATUS_OK.includes(status) ? status : "rencana",
    pic_id: s("pic_id"),
    tanggal_mulai: s("tanggal_mulai") || null,
    tanggal_selesai: s("tanggal_selesai") || null,
  };
  if (!data.nama) return { error: "Nama program wajib diisi." };
  if (!data.pic_id) return { error: "Pilih PIC (penanggung jawab) program dulu." };
  if (data.tanggal_mulai && data.tanggal_selesai && data.tanggal_selesai < data.tanggal_mulai) {
    return { error: "Tanggal selesai tidak boleh sebelum tanggal mulai." };
  }

  let programId = id;
  if (id) {
    const { error } = await supabase.from("program").update(data).eq("id", id);
    if (error) return { error: pesanError(error.message) };
  } else {
    const { data: baru, error } = await supabase.from("program").insert(data).select("id").single();
    if (error || !baru) return { error: pesanError(error?.message ?? "tidak diketahui") };
    programId = baru.id;
    const tahapan = s("tahapan").split("\n").map((x) => x.trim()).filter(Boolean);
    if (tahapan.length) {
      await supabase.from("program_tahapan").insert(tahapan.map((nama, i) => ({ program_id: programId, nama, urutan: i + 1 })));
    }
  }
  segarkan(programId!);
  redirect(`/program/${programId}`);
}

export async function ubahStatusProgram(id: string, status: StatusProgram): Promise<HasilAksi> {
  if (!STATUS_OK.includes(status)) return { error: "Status tidak dikenal." };
  const { supabase } = await uid();
  const { error } = await supabase.from("program").update({ status }).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  segarkan(id);
  refresh();
  return { ok: true };
}

export async function arsipkanProgram(id: string): Promise<HasilAksi> {
  const { supabase } = await uid();
  const { error } = await supabase.from("program").update({ diarsipkan_pada: new Date().toISOString() }).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  segarkan(id);
  redirect("/program");
}

export async function pulihkanProgram(id: string): Promise<HasilAksi> {
  const { supabase } = await uid();
  const { error } = await supabase.from("program").update({ diarsipkan_pada: null }).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  segarkan(id);
  refresh();
  return { ok: true };
}

export async function hapusPermanenProgram(id: string): Promise<HasilAksi> {
  const { supabase } = await uid();
  const { error, count } = await supabase.from("program").delete({ count: "exact" }).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  if (!count) return { error: "Hanya Admin yang bisa menghapus permanen." };
  await supabase.from("lampiran").delete().eq("menempel_di", "program").eq("menempel_id", id);
  segarkan();
  refresh();
  return { ok: true };
}

// ---------------- Tahapan ----------------

export async function tambahTahapan(programId: string, nama: string, mulai: string, selesai: string): Promise<HasilAksi> {
  const teks = nama.trim();
  if (!teks) return { error: "Isi nama tahapan dulu." };
  const { supabase } = await uid();
  const { data: akhir } = await supabase
    .from("program_tahapan").select("urutan").eq("program_id", programId).order("urutan", { ascending: false }).limit(1);
  const { error } = await supabase.from("program_tahapan").insert({
    program_id: programId, nama: teks, tanggal_mulai: mulai || null, tanggal_selesai: selesai || mulai || null,
    urutan: (akhir?.[0]?.urutan ?? 0) + 1,
  });
  if (error) return { error: pesanError(error.message) };
  segarkan(programId);
  refresh();
  return { ok: true };
}

export async function centangTahapan(programId: string, id: string, selesai: boolean): Promise<HasilAksi> {
  const { supabase } = await uid();
  const { error } = await supabase.from("program_tahapan").update({ selesai }).eq("id", id);
  if (error) return { error: pesanError(error.message) };
  segarkan(programId);
  refresh();
  return { ok: true };
}

export async function hapusTahapan(programId: string, id: string): Promise<HasilAksi> {
  const { supabase } = await uid();
  const { error } = await supabase.from("program_tahapan").delete().eq("id", id);
  if (error) return { error: pesanError(error.message) };
  segarkan(programId);
  refresh();
  return { ok: true };
}

// ---------------- Serah terima Program → Medsos ----------------
// Membuat 1 konten (status Ide) di kalender + 1 tugas Medsos untuk PIC-nya, saling tersambung.

export async function serahTerimaKonten(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  const { supabase } = await uid();
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const programId = s("program_id");
  const judul = s("judul");
  const platform = PLATFORM_OK.includes(s("platform")) ? s("platform") : "ig";
  const format = s("format") || "Feed";
  const picId = s("pic_id");
  const tanggal = s("tanggal_tayang") || null;
  const brief = s("brief") || null;
  if (!judul) return { error: "Isi judul/ide konten dulu." };
  if (!picId) return { error: "Pilih siapa yang mengerjakan." };

  const { data: prog } = await supabase.from("program").select("nama").eq("id", programId).single();
  const { data: tugas, error: e1 } = await supabase
    .from("tugas")
    .insert({
      judul: `Publikasi: ${judul}`,
      deskripsi: [`Serah terima dari program "${prog?.nama ?? "-"}".`, brief].filter(Boolean).join("\n\n"),
      kategori: "medsos",
      prioritas: "sedang",
      pic_id: picId,
      deadline: tanggal,
      program_id: programId,
      asal: "program",
      asal_id: programId,
    })
    .select("id")
    .single();
  if (e1 || !tugas) return { error: pesanError(e1?.message ?? "tidak diketahui") };

  const { error: e2 } = await supabase.from("konten").insert({
    judul, platform, format, status: "ide", tanggal_tayang: tanggal, pic_id: picId,
    program_id: programId, tugas_id: tugas.id, caption: brief,
  });
  if (e2) return { error: pesanError(e2.message) };

  segarkan(programId);
  revalidatePath("/konten");
  revalidatePath("/tugas");
  segerakanEmail();
  refresh();
  return { ok: true };
}
