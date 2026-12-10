import type { Orang } from "@/lib/tugas";

export type LampiranPesan = {
  jenis: "file";
  nama: string;
  path: string;
  tipe?: string;
  ukuran?: number;
};

export type Pesan = {
  id: string;
  ruang_id: string;
  pengirim_id: string;
  isi: string;
  lampiran: LampiranPesan[];
  balas_ke: string | null;
  sebut: string[];
  tugas_id: string | null;
  diedit_pada: string | null;
  dihapus_pada: string | null;
  dibuat_pada: string;
};

export type Ruang = { id: string; slug: string; nama: string; deskripsi: string | null; ikon: string; urutan: number };

export type Pengumuman = {
  id: string;
  judul: string;
  isi: string | null;
  disematkan: boolean;
  berlaku_sampai: string | null;
  dibuat_oleh: string;
  diarsipkan_pada: string | null;
  dibuat_pada: string;
  pembuat?: Orang | null;
};

export const SELECT_PESAN =
  "id, ruang_id, pengirim_id, isi, lampiran, balas_ke, sebut, tugas_id, diedit_pada, dihapus_pada, dibuat_pada";

export const BATAS_FILE = 10 * 1024 * 1024; // 10 MB
export const BUCKET_LAMPIRAN = "lampiran";

export function namaDepan(nama: string) {
  return nama.trim().split(/\s+/)[0] ?? nama;
}

/** Cari @Nama di teks → daftar id anggota yang disebut. "@semua" / "@tim" = semua orang. */
export function cariSebutan(isi: string, anggota: Orang[]): string[] {
  const hasil = new Set<string>();
  for (const m of isi.matchAll(/@([\p{L}\p{N}_]+)/gu)) {
    const kata = m[1].toLowerCase();
    if (kata === "semua" || kata === "tim") {
      anggota.forEach((a) => hasil.add(a.id));
      continue;
    }
    const cocok = anggota.find((a) => namaDepan(a.nama).toLowerCase() === kata);
    if (cocok) hasil.add(cocok.id);
  }
  return [...hasil];
}

/** Tanggal (WIB) YYYY-MM-DD dari timestamp. */
export function tanggalWIB(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(iso));
}

export function jamWIB(iso: string) {
  return new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })
    .format(new Date(iso))
    .replace(":", ".");
}

/** Label pemisah hari di chat: Hari ini / Kemarin / Senin, 7 Desember 2026. */
export function labelHari(tgl: string, hariIni: string) {
  const selisih = Math.round((Date.parse(hariIni) - Date.parse(tgl)) / 86400000);
  if (selisih === 0) return "Hari ini";
  if (selisih === 1) return "Kemarin";
  return new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(tgl + "T00:00:00Z"));
}

export function ukuranFile(b?: number) {
  if (!b) return "";
  if (b < 1024 * 1024) return Math.max(1, Math.round(b / 1024)) + " KB";
  return (b / 1024 / 1024).toFixed(1).replace(".", ",") + " MB";
}

/** Ringkas teks untuk kutipan balasan / judul tugas. */
export function ringkas(teks: string, n = 90) {
  const t = teks.replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t;
}
