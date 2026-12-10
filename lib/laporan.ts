import type { Kategori, Orang, Prioritas, Status } from "@/lib/tugas";
import type { Platform, StatusKonten } from "@/lib/program";

// ---------------- Periode ----------------

export type JenisPeriode = "minggu" | "bulan";

const BULAN_PANJANG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function tambahHari(iso: string, n: number) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function senin(iso: string) {
  const d = new Date(iso + "T00:00:00Z");
  return tambahHari(iso, -((d.getUTCDay() + 6) % 7));
}

function tglPendek(iso: string, tahun = false) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${BULAN[m - 1]}${tahun ? ` ${y}` : ""}`;
}

export type Periode = {
  jenis: JenisPeriode;
  geser: number;
  mulai: string;
  akhir: string;
  /** akhir dibatasi hari ini (untuk periode yang sedang berjalan) */
  sampai: string;
  label: string;
  pendek: string;
  berjalan: boolean;
  sebelum: { mulai: string; akhir: string };
};

/** Periode laporan. geser 0 = minggu/bulan ini, -1 = sebelumnya, dst. */
export function hitungPeriode(jenis: JenisPeriode, geser: number, hariIni: string): Periode {
  if (jenis === "minggu") {
    const mulai = tambahHari(senin(hariIni), geser * 7);
    const akhir = tambahHari(mulai, 6);
    const berjalan = geser === 0;
    const label = berjalan ? "Minggu ini" : geser === -1 ? "Minggu lalu" : "Minggu";
    return {
      jenis, geser, mulai, akhir, berjalan,
      sampai: akhir < hariIni ? akhir : hariIni,
      label: `${label}, ${tglPendek(mulai)} – ${tglPendek(akhir, true)}`,
      pendek: berjalan ? "minggu ini" : geser === -1 ? "minggu lalu" : `minggu ${tglPendek(mulai)}`,
      sebelum: { mulai: tambahHari(mulai, -7), akhir: tambahHari(mulai, -1) },
    };
  }
  const [y, m] = hariIni.split("-").map(Number);
  const awal = new Date(Date.UTC(y, m - 1 + geser, 1));
  const mulai = awal.toISOString().slice(0, 10);
  const akhir = new Date(Date.UTC(awal.getUTCFullYear(), awal.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
  const lalu = new Date(Date.UTC(awal.getUTCFullYear(), awal.getUTCMonth() - 1, 1)).toISOString().slice(0, 10);
  const berjalan = geser === 0;
  const nama = `${BULAN_PANJANG[awal.getUTCMonth()]} ${awal.getUTCFullYear()}`;
  return {
    jenis, geser, mulai, akhir, berjalan,
    sampai: akhir < hariIni ? akhir : hariIni,
    label: berjalan ? `${nama} (sampai hari ini)` : nama,
    pendek: berjalan ? "bulan ini" : geser === -1 ? "bulan lalu" : nama,
    sebelum: { mulai: lalu, akhir: tambahHari(mulai, -1) },
  };
}

/** Tanggal WIB (YYYY-MM-DD) dari timestamptz. */
export function tanggalWIB(ts: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(ts));
}

export function dalam(iso: string | null, mulai: string, akhir: string) {
  return !!iso && iso >= mulai && iso <= akhir;
}

export function selisihHari(dari: string, sampai: string) {
  return Math.round((Date.parse(sampai) - Date.parse(dari)) / 86400000);
}

// ---------------- Data ----------------

export type TugasLaporan = {
  id: string;
  judul: string;
  kategori: Kategori;
  prioritas: Prioritas;
  status: Status;
  deadline: string | null;
  pic_id: string;
  program_id: string | null;
  selesai_pada: string | null;
  dibuat_pada: string;
  pic: Orang | null;
};

export const SELECT_TUGAS_LAPORAN =
  "id, judul, kategori, prioritas, status, deadline, pic_id, program_id, selesai_pada, dibuat_pada," +
  " pic:anggota!tugas_pic_id_fkey(id, nama, warna)";

export type KontenLaporan = {
  id: string;
  judul: string;
  platform: Platform;
  status: StatusKonten;
  tanggal_tayang: string | null;
  pic_id: string;
};

export type KendalaLaporan = {
  id: string;
  status: "baru" | "diteruskan" | "ditangani" | "selesai";
  dilaporkan_pada: string;
  diteruskan_ke: string | null;
  selesai_pada: string | null;
};

/** Tanggal selesai (WIB) tugas, null kalau belum selesai. */
export function tglSelesai(t: TugasLaporan) {
  return t.status === "selesai" && t.selesai_pada ? tanggalWIB(t.selesai_pada) : null;
}

/** Tugas selesai melewati deadline? */
export function selesaiTelat(t: TugasLaporan) {
  const s = tglSelesai(t);
  return !!(s && t.deadline && s > t.deadline);
}

/** Tugas belum selesai dan deadline sudah lewat (per hari ini). */
export function masihTelat(t: TugasLaporan, hariIni: string) {
  return t.status !== "selesai" && !!t.deadline && t.deadline < hariIni;
}

export function persen(a: number, b: number) {
  return b ? Math.round((100 * a) / b) : 0;
}

/** "Naik 2 dari minggu lalu" / "Turun 1 ..." / "Sama dengan ..." */
export function bandingkan(kini: number, lalu: number, teksLalu: string) {
  if (kini === lalu) return `Sama dengan ${teksLalu} (${lalu})`;
  return `${kini > lalu ? "Naik" : "Turun"} ${Math.abs(kini - lalu)} dari ${teksLalu} (${lalu})`;
}
