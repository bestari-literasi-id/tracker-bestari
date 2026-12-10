"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { parseLampiran, pesanError } from "@/lib/lampiran";

type Tempat = "program" | "konten" | "kendala";
const OK: Tempat[] = ["program", "konten", "kendala"];

async function klien() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return supabase;
}

export async function tambahLampiranUmum(tempat: Tempat, id: string, nama: string, url: string) {
  if (!OK.includes(tempat)) return { error: "Tempat lampiran tidak dikenal." };
  if (!url.trim()) return { error: "Tempel link-nya dulu." };
  const supabase = await klien();
  const l = parseLampiran(nama.trim() ? `${nama} | ${url}` : url);
  const { error } = await supabase.from("lampiran").insert({ menempel_di: tempat, menempel_id: id, jenis: "link", ...l });
  if (error) return { error: pesanError(error.message) };
  refresh();
  return { ok: true };
}

export async function hapusLampiranUmum(lampiranId: string) {
  const supabase = await klien();
  const { error } = await supabase.from("lampiran").delete().eq("id", lampiranId);
  if (error) return { error: pesanError(error.message) };
  refresh();
  return { ok: true };
}
