export type Status = "todo" | "proses" | "review" | "selesai";
export type Kategori = "bisnis" | "medsos" | "admin" | "program";
export type Prioritas = "rendah" | "sedang" | "tinggi";

export type Orang = { id: string; nama: string; warna: string };

export type TugasRingkas = {
  id: string;
  judul: string;
  kategori: Kategori;
  prioritas: Prioritas;
  status: Status;
  pakai_review: boolean;
  deadline: string | null;
  progres: number;
  pic_id: string;
  dibuat_oleh: string;
  asal: string;
  diarsipkan_pada: string | null;
  pic: Orang | null;
  kolaborator: { anggota: Orang | null }[];
  checklist: { id: string; dicentang: boolean }[];
};

export const SELECT_TUGAS =
  "id, judul, kategori, prioritas, status, pakai_review, deadline, progres, pic_id, dibuat_oleh, asal, diarsipkan_pada," +
  " pic:anggota!tugas_pic_id_fkey(id, nama, warna)," +
  " kolaborator:tugas_kolaborator(anggota:anggota(id, nama, warna))," +
  " checklist:tugas_checklist(id, dicentang)";

export const STATUS: { id: Status; label: string; warna: string }[] = [
  { id: "todo", label: "To Do", warna: "#8a9a9b" },
  { id: "proses", label: "Proses", warna: "#0f969a" },
  { id: "review", label: "Review", warna: "#f79814" },
  { id: "selesai", label: "Selesai", warna: "#2e8b57" },
];
export const LABEL_STATUS = Object.fromEntries(STATUS.map((s) => [s.id, s.label])) as Record<Status, string>;

export const KATEGORI: { id: Kategori; label: string; warna: string; bg: string }[] = [
  { id: "bisnis", label: "Bisnis", warna: "#1f4fa3", bg: "#e3ecfb" },
  { id: "medsos", label: "Medsos", warna: "#b0306f", bg: "#fbe4ef" },
  { id: "admin", label: "Admin", warna: "#4f5b5c", bg: "#eceeee" },
  { id: "program", label: "Program", warna: "#b8640a", bg: "#fdecd5" },
];
export const INFO_KATEGORI = Object.fromEntries(KATEGORI.map((k) => [k.id, k])) as Record<
  Kategori,
  (typeof KATEGORI)[number]
>;

export const PRIORITAS: { id: Prioritas; label: string; warna: string }[] = [
  { id: "tinggi", label: "Tinggi", warna: "#b0261a" },
  { id: "sedang", label: "Sedang", warna: "#b8640a" },
  { id: "rendah", label: "Rendah", warna: "#4f6466" },
];
export const INFO_PRIORITAS = Object.fromEntries(PRIORITAS.map((p) => [p.id, p])) as Record<
  Prioritas,
  (typeof PRIORITAS)[number]
>;

/** Tanggal hari ini (WIB) dalam format YYYY-MM-DD. */
export function hariIniISO() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

function selisihHari(iso: string, dari = hariIniISO()) {
  return Math.round((Date.parse(iso) - Date.parse(dari)) / 86400000);
}

export type InfoDeadline = { teks: string; kelas: "telat" | "dekat" | "aman" | "selesai" | "kosong" };

/** Warna & teks deadline: merah = terlambat, oranye = H-2 s/d hari ini, hijau = masih lama. */
export function infoDeadline(deadline: string | null, status: Status): InfoDeadline {
  if (!deadline) return { teks: "Tanpa deadline", kelas: "kosong" };
  const tgl = formatTanggal(deadline);
  if (status === "selesai") return { teks: tgl, kelas: "selesai" };
  const d = selisihHari(deadline);
  if (d < 0) return { teks: `Telat ${-d} hari`, kelas: "telat" };
  if (d === 0) return { teks: "Hari ini", kelas: "dekat" };
  if (d === 1) return { teks: "Besok", kelas: "dekat" };
  if (d === 2) return { teks: "Lusa", kelas: "dekat" };
  return { teks: tgl, kelas: "aman" };
}

export function formatTanggal(iso: string) {
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(iso + "T00:00:00Z"),
  );
}

export function formatWaktu(iso: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta",
  }).format(new Date(iso));
}

/** Status berikutnya untuk tombol "Lanjut". */
export function statusBerikutnya(t: { status: Status; pakai_review: boolean }): Status | null {
  if (t.status === "todo") return "proses";
  if (t.status === "proses") return t.pakai_review ? "review" : "selesai";
  if (t.status === "review") return "selesai";
  return null;
}

export function bolehSelesai(t: { pic_id: string; dibuat_oleh: string }, sayaId: string) {
  return t.pic_id === sayaId || t.dibuat_oleh === sayaId;
}

export const NAMA_HARI = ["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
