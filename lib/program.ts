import type { Orang, Status } from "@/lib/tugas";

// ---------------- Program ----------------

export type StatusProgram = "rencana" | "berjalan" | "selesai";

export const STATUS_PROGRAM: { id: StatusProgram; label: string; kelas: string; warna: string }[] = [
  { id: "rencana", label: "Perencanaan", kelas: "warn", warna: "#f79814" },
  { id: "berjalan", label: "Berjalan", kelas: "ok", warna: "#0f969a" },
  { id: "selesai", label: "Selesai", kelas: "done", warna: "#9aa5a6" },
];
export const INFO_STATUS_PROGRAM = Object.fromEntries(STATUS_PROGRAM.map((s) => [s.id, s])) as Record<
  StatusProgram,
  (typeof STATUS_PROGRAM)[number]
>;

export type ProgramRingkas = {
  id: string;
  nama: string;
  deskripsi: string | null;
  status: StatusProgram;
  pic_id: string;
  tanggal_mulai: string | null;
  tanggal_selesai: string | null;
  diarsipkan_pada: string | null;
  pic: Orang | null;
  tugas: { id: string; status: Status; diarsipkan_pada: string | null }[];
  konten: { id: string; diarsipkan_pada: string | null }[];
};

export const SELECT_PROGRAM =
  "id, nama, deskripsi, status, pic_id, tanggal_mulai, tanggal_selesai, diarsipkan_pada," +
  " pic:anggota!program_pic_id_fkey(id, nama, warna)," +
  " tugas:tugas!tugas_program_id_fkey(id, status, diarsipkan_pada)," +
  " konten:konten!konten_program_id_fkey(id, diarsipkan_pada)";

/** Progres program = tugas selesai / semua tugas aktif di program itu. */
export function progresProgram(tugas: { status: Status; diarsipkan_pada: string | null }[]) {
  const aktif = tugas.filter((t) => !t.diarsipkan_pada);
  const selesai = aktif.filter((t) => t.status === "selesai").length;
  return {
    total: aktif.length,
    selesai,
    persen: aktif.length ? Math.round((100 * selesai) / aktif.length) : 0,
    label: aktif.length ? `${selesai} dari ${aktif.length} tugas selesai` : "Belum ada tugas",
  };
}

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const BULAN_PANJANG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

function pecah(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d };
}

/** "1 Okt – 22 Des 2026", "9–10 Jan 2027", "22 Des 2026". */
export function formatRentang(mulai: string | null, selesai: string | null) {
  if (!mulai && !selesai) return "Tanggal belum diatur";
  if (!mulai || !selesai || mulai === selesai) {
    const a = pecah((mulai ?? selesai)!);
    return `${mulai ? "" : "s/d "}${a.d} ${BULAN[a.m - 1]} ${a.y}`;
  }
  const a = pecah(mulai);
  const b = pecah(selesai);
  if (a.y === b.y && a.m === b.m) return `${a.d}–${b.d} ${BULAN[b.m - 1]} ${b.y}`;
  if (a.y === b.y) return `${a.d} ${BULAN[a.m - 1]} – ${b.d} ${BULAN[b.m - 1]} ${b.y}`;
  return `${a.d} ${BULAN[a.m - 1]} ${a.y} – ${b.d} ${BULAN[b.m - 1]} ${b.y}`;
}

// ---------------- Konten ----------------

export type StatusKonten = "ide" | "produksi" | "terjadwal" | "tayang";
export type Platform = "ig" | "tiktok" | "youtube" | "fb" | "website";

export const STATUS_KONTEN: { id: StatusKonten; label: string; warna: string }[] = [
  { id: "ide", label: "Ide", warna: "#9aa5a6" },
  { id: "produksi", label: "Produksi", warna: "#f79814" },
  { id: "terjadwal", label: "Terjadwal", warna: "#0f969a" },
  { id: "tayang", label: "Tayang", warna: "#084c50" },
];
export const INFO_STATUS_KONTEN = Object.fromEntries(STATUS_KONTEN.map((s) => [s.id, s])) as Record<
  StatusKonten,
  (typeof STATUS_KONTEN)[number]
>;

export const PLATFORM: { id: Platform; label: string; singkat: string; warna: string; bg: string }[] = [
  { id: "ig", label: "Instagram", singkat: "IG", warna: "#93306f", bg: "#f6e4f1" },
  { id: "tiktok", label: "TikTok", singkat: "TT", warna: "#14181a", bg: "#e4e7e8" },
  { id: "youtube", label: "YouTube", singkat: "YT", warna: "#b0261a", bg: "#fde3df" },
  { id: "fb", label: "Facebook", singkat: "FB", warna: "#1f4e9e", bg: "#e3ecfb" },
  { id: "website", label: "Website", singkat: "WEB", warna: "#084c50", bg: "#eaf2f2" },
];
export const INFO_PLATFORM = Object.fromEntries(PLATFORM.map((p) => [p.id, p])) as Record<
  Platform,
  (typeof PLATFORM)[number]
>;

export const FORMAT_KONTEN = ["Feed", "Carousel", "Reels", "Story", "Video", "Live", "Post", "Artikel"];

export type KontenRingkas = {
  id: string;
  judul: string;
  platform: Platform;
  format: string;
  status: StatusKonten;
  tanggal_tayang: string | null;
  jam_tayang: string | null;
  pic: Orang | null;
  program: { id: string; nama: string } | null;
};

export const SELECT_KONTEN =
  "id, judul, platform, format, status, tanggal_tayang, jam_tayang," +
  " pic:anggota!konten_pic_id_fkey(id, nama, warna), program:program!konten_program_id_fkey(id, nama)";

export const NAMA_HARI_PENDEK = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

/** "2026-12" → { tahun, bulan(1-12), label "Desember 2026", awal, akhir, sebelum, sesudah } */
export function infoBulan(kode: string) {
  const m = /^(\d{4})-(\d{2})$/.exec(kode);
  const tahun = m ? Number(m[1]) : 2026;
  const bulan = m ? Math.min(12, Math.max(1, Number(m[2]))) : 1;
  const pad = (n: number) => String(n).padStart(2, "0");
  const jmlHari = new Date(Date.UTC(tahun, bulan, 0)).getUTCDate();
  const geser = (n: number) => {
    const d = new Date(Date.UTC(tahun, bulan - 1 + n, 1));
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
  };
  return {
    tahun,
    bulan,
    jmlHari,
    label: `${BULAN_PANJANG[bulan - 1]} ${tahun}`,
    awal: `${tahun}-${pad(bulan)}-01`,
    akhir: `${tahun}-${pad(bulan)}-${pad(jmlHari)}`,
    sebelum: geser(-1),
    sesudah: geser(1),
    /** 0 = Senin ... 6 = Minggu, untuk tanggal 1 */
    hariPertama: (new Date(Date.UTC(tahun, bulan - 1, 1)).getUTCDay() + 6) % 7,
  };
}

export function formatJam(jam: string | null) {
  return jam ? jam.slice(0, 5).replace(":", ".") : "";
}

export function formatTanggalPanjang(iso: string) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(iso + "T00:00:00Z"));
}

/** Pilih PIC bawaan untuk serah terima ke Medsos: anggota yang bidangnya medsos/promosi, kalau tidak ada Selviani. */
export function picMedsos(anggota: (Orang & { bidang?: string | null })[]) {
  return (
    anggota.find((a) => /medsos|media sosial|promosi/i.test(a.bidang ?? "")) ??
    anggota.find((a) => /^selvi/i.test(a.nama)) ??
    null
  );
}
