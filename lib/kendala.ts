import type { Orang } from "@/lib/tugas";

export type StatusKendala = "baru" | "diteruskan" | "ditangani" | "selesai";
export type KanalKendala = "wa" | "dm_ig" | "dm_tiktok" | "email" | "form" | "lainnya";
export type KategoriKendala = "mitra" | "donasi" | "sponsor" | "kelas" | "lomba" | "sertifikat" | "lainnya";

export const STATUS_KENDALA: { id: StatusKendala; label: string; warna: string; bg: string; ket: string }[] = [
  { id: "baru", label: "Baru", warna: "#b0261a", bg: "#fde7e4", ket: "Baru dicatat, belum diteruskan" },
  { id: "diteruskan", label: "Diteruskan", warna: "#b8640a", bg: "#fdecd5", ket: "Sudah dikirim ke penanggung jawab" },
  { id: "ditangani", label: "Ditangani", warna: "#0f7a7d", bg: "#dff3f3", ket: "Sedang diurus" },
  { id: "selesai", label: "Selesai", warna: "#1d6a39", bg: "#e2f3e8", ket: "Beres, solusi sudah ditulis" },
];
export const INFO_STATUS_KENDALA = Object.fromEntries(STATUS_KENDALA.map((s) => [s.id, s])) as Record<
  StatusKendala,
  (typeof STATUS_KENDALA)[number]
>;

export const KANAL: { id: KanalKendala; label: string; ikon: string }[] = [
  { id: "wa", label: "WhatsApp", ikon: "💬" },
  { id: "dm_ig", label: "DM Instagram", ikon: "📸" },
  { id: "dm_tiktok", label: "DM TikTok", ikon: "🎵" },
  { id: "email", label: "Email", ikon: "✉️" },
  { id: "form", label: "Form", ikon: "📝" },
  { id: "lainnya", label: "Lainnya", ikon: "•" },
];
export const INFO_KANAL = Object.fromEntries(KANAL.map((k) => [k.id, k])) as Record<KanalKendala, (typeof KANAL)[number]>;

/** arah: ke bidang mana kendala ini biasanya diteruskan. */
export const KATEGORI_KENDALA: { id: KategoriKendala; label: string; arah: "bisnis" | "program" | null }[] = [
  { id: "kelas", label: "Kelas", arah: "program" },
  { id: "lomba", label: "Lomba", arah: "program" },
  { id: "sertifikat", label: "Sertifikat", arah: "program" },
  { id: "mitra", label: "Mitra", arah: "bisnis" },
  { id: "donasi", label: "Donasi", arah: "bisnis" },
  { id: "sponsor", label: "Sponsor", arah: "bisnis" },
  { id: "lainnya", label: "Lainnya", arah: null },
];
export const INFO_KATEGORI_KENDALA = Object.fromEntries(KATEGORI_KENDALA.map((k) => [k.id, k])) as Record<
  KategoriKendala,
  (typeof KATEGORI_KENDALA)[number]
>;

export type OrangBidang = Orang & { bidang: string | null };

/**
 * Saran penerima terusan sesuai kategori:
 * Mitra/Donasi/Sponsor → anggota bidang Bisnis (Rapi), Kelas/Lomba/Sertifikat → bidang Program (Wahyuningsih).
 */
export function saranPenerima(kategori: KategoriKendala, anggota: OrangBidang[]): OrangBidang | null {
  const arah = INFO_KATEGORI_KENDALA[kategori]?.arah;
  if (arah === "bisnis") {
    return anggota.find((a) => /bisnis|mitra|pengembangan/i.test(a.bidang ?? "")) ?? anggota.find((a) => /rapi/i.test(a.nama)) ?? null;
  }
  if (arah === "program") {
    return anggota.find((a) => /program|keanggotaan/i.test(a.bidang ?? "")) ?? anggota.find((a) => /wahyu/i.test(a.nama)) ?? null;
  }
  return null;
}

export type KendalaRingkas = {
  id: string;
  nama_peserta: string;
  kontak: string | null;
  kanal: KanalKendala;
  kategori: KategoriKendala;
  isi: string;
  mendesak: boolean;
  status: StatusKendala;
  dilaporkan_pada: string;
  diteruskan_ke: string | null;
  diteruskan_pada: string | null;
  selesai_pada: string | null;
  dibuat_pada: string;
  diarsipkan_pada: string | null;
  tugas_id: string | null;
  penerima: Orang | null;
  pencatat: Orang | null;
};

export const SELECT_KENDALA =
  "id, nama_peserta, kontak, kanal, kategori, isi, mendesak, status, dilaporkan_pada, diteruskan_ke, diteruskan_pada, selesai_pada, dibuat_pada, diarsipkan_pada, tugas_id," +
  " penerima:anggota!kendala_peserta_diteruskan_ke_fkey(id, nama, warna)," +
  " pencatat:anggota!kendala_peserta_dicatat_oleh_fkey(id, nama, warna)";

/** Lama kendala belum selesai, dalam hari (dihitung dari tanggal dilaporkan). */
export function umurHari(dilaporkan: string, hariIni: string) {
  return Math.max(0, Math.round((Date.parse(hariIni) - Date.parse(dilaporkan)) / 86400000));
}

/** Durasi dari dicatat sampai selesai, teks pendek ("3 jam", "2 hari"). */
export function durasi(dari: string, sampai: string) {
  const jam = (Date.parse(sampai) - Date.parse(dari)) / 3600000;
  if (jam < 1) return "< 1 jam";
  if (jam < 24) return `${Math.round(jam)} jam`;
  return `${Math.round(jam / 24)} hari`;
}

/** Ganti kode status di teks riwayat jadi label. */
export function labelRiwayat(teks: string) {
  return teks.replace(/\b(baru|diteruskan|ditangani|selesai)\b(?= →|$)/g, (m) => INFO_STATUS_KENDALA[m as StatusKendala]?.label ?? m);
}

/** Senin minggu ini (WIB), format YYYY-MM-DD. */
export function seninIni(hariIni: string) {
  const d = new Date(hariIni + "T00:00:00Z");
  const dow = (d.getUTCDay() + 6) % 7; // 0 = Senin
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}
