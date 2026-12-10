"use server";

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Kategori, Prioritas, Status } from "@/lib/tugas";

export type HasilAksi = { error?: string; ok?: boolean } | null;

const KATEGORI_OK = ["bisnis", "medsos", "admin", "program"];
const PRIORITAS_OK = ["rendah", "sedang", "tinggi"];
const STATUS_OK = ["todo", "proses", "review", "selesai"];

function pesan(msg: string) {
  if (msg.includes("Hanya PIC") || msg.includes("tidak memakai tahap Review")) return msg;
  if (msg.toLowerCase().includes("row-level security")) return "Kamu tidak punya izin untuk perubahan ini.";
  if (msg.toLowerCase().includes("fetch")) return "Koneksi bermasalah. Coba lagi, ya.";
  return "Gagal menyimpan: " + msg;
}

async function uid() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return { supabase, id: data.user.id };
}

function segarkan(id?: string) {
  revalidatePath("/tugas");
  revalidatePath("/tugas-saya");
  if (id) revalidatePath(`/tugas/${id}`);
}

function bacaForm(fd: FormData) {
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const kategori = s("kategori");
  const prioritas = s("prioritas");
  return {
    judul: s("judul"),
    deskripsi: s("deskripsi") || null,
    kategori: (KATEGORI_OK.includes(kategori) ? kategori : "admin") as Kategori,
    prioritas: (PRIORITAS_OK.includes(prioritas) ? prioritas : "sedang") as Prioritas,
    pic_id: s("pic_id"),
    deadline: s("deadline") || null,
    pakai_review: fd.get("pakai_review") === "on",
    kolaborator: fd.getAll("kolaborator").map(String).filter(Boolean),
    checklist: s("checklist").split("\n").map((x) => x.trim()).filter(Boolean),
    lampiran: s("lampiran").split("\n").map((x) => x.trim()).filter(Boolean),
  };
}

/** Baris lampiran: "Nama | https://..." atau cukup link-nya. */
function parseLampiran(baris: string) {
  const [a, b] = baris.includes("|") ? baris.split("|").map((x) => x.trim()) : ["", baris.trim()];
  let url = b;
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  let nama = a;
  if (!nama) {
    try {
      const h = new URL(url).hostname.replace(/^www\./, "");
      nama = h.includes("canva") ? "Desain Canva" : h.includes("docs.google") ? "Google Docs/Sheets" : h.includes("drive.google") ? "Google Drive" : h;
    } catch {
      nama = "Link";
    }
  }
  return { nama, url };
}

// ---------------- Tugas ----------------

export async function simpanTugas(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  const { supabase } = await uid();
  const id = String(fd.get("id") ?? "") || null;
  const f = bacaForm(fd);
  if (!f.judul) return { error: "Judul tugas wajib diisi." };
  if (!f.pic_id) return { error: "Pilih PIC (penanggung jawab) dulu." };

  const data = {
    judul: f.judul, deskripsi: f.deskripsi, kategori: f.kategori, prioritas: f.prioritas,
    pic_id: f.pic_id, deadline: f.deadline, pakai_review: f.pakai_review,
  };

  let tugasId = id;
  if (id) {
    // Kalau Review dimatikan padahal tugas sedang di Review, kembalikan ke Proses.
    const { data: lama } = await supabase.from("tugas").select("status").eq("id", id).single();
    const patch = !f.pakai_review && lama?.status === "review" ? { ...data, status: "proses" as Status } : data;
    const { error } = await supabase.from("tugas").update(patch).eq("id", id);
    if (error) return { error: pesan(error.message) };
    await supabase.from("tugas_kolaborator").delete().eq("tugas_id", id);
  } else {
    const asalTemplate = String(fd.get("template_id") ?? "") || null;
    const { data: baru, error } = await supabase
      .from("tugas")
      .insert({ ...data, asal: asalTemplate ? "template" : "manual", asal_id: asalTemplate })
      .select("id")
      .single();
    if (error || !baru) return { error: pesan(error?.message ?? "tidak diketahui") };
    tugasId = baru.id;
    if (f.checklist.length) {
      await supabase.from("tugas_checklist").insert(f.checklist.map((isi, i) => ({ tugas_id: tugasId, isi, urutan: i + 1 })));
    }
    if (f.lampiran.length) {
      await supabase.from("lampiran").insert(
        f.lampiran.map((b) => ({ menempel_di: "tugas", menempel_id: tugasId, jenis: "link", ...parseLampiran(b) })),
      );
    }
  }

  const kolab = f.kolaborator.filter((k) => k !== f.pic_id);
  if (kolab.length) {
    await supabase.from("tugas_kolaborator").insert(kolab.map((anggota_id) => ({ tugas_id: tugasId, anggota_id })));
  }

  segarkan(tugasId!);
  redirect(`/tugas/${tugasId}`);
}

export async function pindahStatus(id: string, status: Status): Promise<HasilAksi> {
  if (!STATUS_OK.includes(status)) return { error: "Status tidak dikenal." };
  const { supabase } = await uid();
  const { error } = await supabase.from("tugas").update({ status }).eq("id", id);
  if (error) return { error: pesan(error.message) };
  segarkan(id);
  refresh();
  return { ok: true };
}

export async function arsipkanTugas(id: string) {
  const { supabase } = await uid();
  const { error } = await supabase.from("tugas").update({ diarsipkan_pada: new Date().toISOString() }).eq("id", id);
  if (error) return { error: pesan(error.message) };
  segarkan(id);
  redirect("/tugas");
}

export async function pulihkanTugas(id: string): Promise<HasilAksi> {
  const { supabase } = await uid();
  const { error } = await supabase.from("tugas").update({ diarsipkan_pada: null }).eq("id", id);
  if (error) return { error: pesan(error.message) };
  segarkan(id);
  revalidatePath("/tugas/arsip");
  refresh();
  return { ok: true };
}

export async function hapusPermanen(id: string): Promise<HasilAksi> {
  const { supabase } = await uid();
  const { error, count } = await supabase.from("tugas").delete({ count: "exact" }).eq("id", id);
  if (error) return { error: pesan(error.message) };
  if (!count) return { error: "Hanya Admin yang bisa menghapus permanen." };
  await supabase.from("lampiran").delete().eq("menempel_di", "tugas").eq("menempel_id", id);
  revalidatePath("/tugas/arsip");
  refresh();
  return { ok: true };
}

// ---------------- Checklist ----------------

export async function tambahChecklist(tugasId: string, isi: string): Promise<HasilAksi> {
  const teks = isi.trim();
  if (!teks) return null;
  const { supabase } = await uid();
  const { data: akhir } = await supabase
    .from("tugas_checklist").select("urutan").eq("tugas_id", tugasId).order("urutan", { ascending: false }).limit(1);
  const { error } = await supabase
    .from("tugas_checklist").insert({ tugas_id: tugasId, isi: teks, urutan: (akhir?.[0]?.urutan ?? 0) + 1 });
  if (error) return { error: pesan(error.message) };
  segarkan(tugasId);
  refresh();
  return { ok: true };
}

export async function centangChecklist(tugasId: string, itemId: string, dicentang: boolean): Promise<HasilAksi> {
  const { supabase } = await uid();
  const { error } = await supabase.from("tugas_checklist").update({ dicentang }).eq("id", itemId);
  if (error) return { error: pesan(error.message) };
  segarkan(tugasId);
  refresh();
  return { ok: true };
}

export async function hapusChecklist(tugasId: string, itemId: string): Promise<HasilAksi> {
  const { supabase } = await uid();
  const { error } = await supabase.from("tugas_checklist").delete().eq("id", itemId);
  if (error) return { error: pesan(error.message) };
  segarkan(tugasId);
  refresh();
  return { ok: true };
}

// ---------------- Lampiran (link Drive/Canva) ----------------

export async function tambahLampiran(tugasId: string, nama: string, url: string): Promise<HasilAksi> {
  if (!url.trim()) return { error: "Tempel link-nya dulu." };
  const { supabase } = await uid();
  const l = parseLampiran(nama.trim() ? `${nama} | ${url}` : url);
  const { error } = await supabase.from("lampiran").insert({ menempel_di: "tugas", menempel_id: tugasId, jenis: "link", ...l });
  if (error) return { error: pesan(error.message) };
  revalidatePath(`/tugas/${tugasId}`);
  refresh();
  return { ok: true };
}

export async function hapusLampiran(tugasId: string, id: string): Promise<HasilAksi> {
  const { supabase } = await uid();
  const { error } = await supabase.from("lampiran").delete().eq("id", id);
  if (error) return { error: pesan(error.message) };
  revalidatePath(`/tugas/${tugasId}`);
  refresh();
  return { ok: true };
}

// ---------------- Template & tugas berulang ----------------

export async function simpanTemplate(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  const { supabase } = await uid();
  const id = String(fd.get("id") ?? "") || null;
  const f = bacaForm(fd);
  const nama = String(fd.get("nama") ?? "").trim() || f.judul;
  if (!f.judul) return { error: "Judul tugas bawaan wajib diisi." };

  const data = {
    nama, judul: f.judul, deskripsi: f.deskripsi, kategori: f.kategori, prioritas: f.prioritas,
    pakai_review: f.pakai_review, checklist: f.checklist,
  };
  let templateId = id;
  if (id) {
    const { error } = await supabase.from("template_tugas").update(data).eq("id", id);
    if (error) return { error: pesan(error.message) };
  } else {
    const { data: baru, error } = await supabase.from("template_tugas").insert(data).select("id").single();
    if (error || !baru) return { error: pesan(error?.message ?? "tidak diketahui") };
    templateId = baru.id;
  }

  // Jadwal berulang (opsional)
  const pola = String(fd.get("pola") ?? "");
  const { data: jadwalLama } = await supabase
    .from("jadwal_berulang")
    .select("id, pola, hari_minggu, tanggal_bulan, aktif, jadwal_berikutnya")
    .eq("template_id", templateId!);
  if (!pola) {
    if (jadwalLama?.length) await supabase.from("jadwal_berulang").update({ aktif: false }).eq("template_id", templateId!);
  } else {
    const picBerulang = String(fd.get("pic_berulang") ?? "");
    if (!picBerulang) return { error: "Pilih PIC untuk tugas berulang." };
    const hari = Number(fd.get("hari_minggu") || 1);
    const tanggal = Number(fd.get("tanggal_bulan") || 1);
    const jadwal = {
      template_id: templateId,
      pola,
      hari_minggu: pola === "mingguan" ? hari : null,
      tanggal_bulan: pola === "bulanan" ? tanggal : null,
      pic_id: picBerulang,
      jadwal_berikutnya: jadwalPertama(pola, hari, tanggal),
      aktif: true,
    };
    const l = jadwalLama?.[0];
    // Jadwal tidak berubah: pertahankan tanggal berikutnya supaya tidak dobel.
    if (l && l.aktif && l.pola === jadwal.pola && l.hari_minggu === jadwal.hari_minggu && l.tanggal_bulan === jadwal.tanggal_bulan) {
      jadwal.jadwal_berikutnya = l.jadwal_berikutnya;
    }
    const { error } = jadwalLama?.length
      ? await supabase.from("jadwal_berulang").update(jadwal).eq("id", jadwalLama[0].id)
      : await supabase.from("jadwal_berulang").insert(jadwal);
    if (error) return { error: pesan(error.message) };
  }

  revalidatePath("/tugas/template");
  redirect("/tugas/template");
}

/** Tanggal pertama tugas berulang dibuat (hari ini termasuk). */
function jadwalPertama(pola: string, hariMinggu: number, tanggalBulan: number) {
  const hariIni = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const d = new Date(hariIni + "T00:00:00Z");
  if (pola === "mingguan") {
    const sekarang = ((d.getUTCDay() + 6) % 7) + 1; // 1=Senin..7=Minggu
    d.setUTCDate(d.getUTCDate() + ((hariMinggu - sekarang + 7) % 7));
  } else if (pola === "bulanan") {
    if (d.getUTCDate() > tanggalBulan) d.setUTCMonth(d.getUTCMonth() + 1);
    d.setUTCDate(tanggalBulan);
  }
  return d.toISOString().slice(0, 10);
}

export async function arsipkanTemplate(id: string): Promise<HasilAksi> {
  const { supabase } = await uid();
  await supabase.from("jadwal_berulang").update({ aktif: false }).eq("template_id", id);
  const { error } = await supabase.from("template_tugas").update({ diarsipkan_pada: new Date().toISOString() }).eq("id", id);
  if (error) return { error: pesan(error.message) };
  revalidatePath("/tugas/template");
  refresh();
  return { ok: true };
}
