import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Anggota = {
  id: string;
  nama: string;
  email: string;
  peran: "admin" | "anggota" | "relawan";
  bidang: string | null;
  warna: string;
  aktif: boolean;
};

export const NAMA_PERAN: Record<Anggota["peran"], string> = {
  admin: "Admin",
  anggota: "Anggota",
  relawan: "Relawan",
};

export function inisial(nama: string) {
  const p = nama.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p[1]?.[0] ?? p[0]?.[1] ?? "")).toUpperCase();
}

/** Ambil user yang sedang login + profilnya di tabel anggota. */
export const getSaya = cache(async () => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  const { data } = await supabase
    .from("anggota")
    .select("id, nama, email, peran, bidang, warna, aktif")
    .eq("id", auth.user.id)
    .maybeSingle();
  const saya: Anggota =
    (data as Anggota | null) ?? {
      id: auth.user.id,
      nama: auth.user.email?.split("@")[0] ?? "Anggota",
      email: auth.user.email ?? "",
      peran: "anggota",
      bidang: null,
      warna: "#0f969a",
      aktif: true,
    };
  return { saya, adaProfil: !!data };
});
