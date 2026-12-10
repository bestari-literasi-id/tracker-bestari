import { LABEL_STATUS, type Kategori, type Orang, type Prioritas, type Status } from "@/lib/tugas";
import { INFO_STATUS_KONTEN, type StatusKonten } from "@/lib/program";

// ---------------- Tugas ----------------

export type TugasDash = {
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
  program_id: string | null;
  selesai_pada: string | null;
  pic: Orang | null;
  kolaborator: { anggota_id: string }[];
};

export const SELECT_TUGAS_DASH =
  "id, judul, kategori, prioritas, status, pakai_review, deadline, progres, pic_id, dibuat_oleh, program_id, selesai_pada," +
  " pic:anggota!tugas_pic_id_fkey(id, nama, warna)," +
  " kolaborator:tugas_kolaborator(anggota_id)";

const URUT_PRIORITAS: Record<Prioritas, number> = { tinggi: 0, sedang: 1, rendah: 2 };

/** Urutan "paling mendesak dulu": deadline terdekat (telat paling atas), lalu prioritas. */
export function urutMendesak(a: TugasDash, b: TugasDash) {
  if (a.deadline !== b.deadline) {
    if (!a.deadline) return 1;
    if (!b.deadline) return -1;
    return a.deadline < b.deadline ? -1 : 1;
  }
  return URUT_PRIORITAS[a.prioritas] - URUT_PRIORITAS[b.prioritas];
}

// ---------------- Aktivitas ----------------

export type BarisRiwayat = {
  id: number;
  aksi: string;
  tabel: string;
  data_id: string;
  ringkasan: string | null;
  waktu: string;
  judul: string | null;
  nama: string | null;
  peserta: string | null;
  status_baru: string | null;
  pelaku: Orang | null;
};

export const SELECT_RIWAYAT =
  "id, aksi, tabel, data_id, ringkasan, waktu," +
  " judul:sesudah->>judul, nama:sesudah->>nama, peserta:sesudah->>nama_peserta, status_baru:sesudah->>status," +
  " pelaku:anggota!riwayat_aktivitas_pelaku_id_fkey(id, nama, warna)";

const BENDA: Record<string, string> = {
  tugas: "tugas",
  program: "program",
  konten: "konten",
  kendala: "kendala dari",
  pengumuman: "pengumuman",
  rapat: "catatan rapat",
  agenda: "agenda",
};

const KATA_BUAT: Record<string, string> = {
  tugas: "membuat tugas",
  program: "membuat program",
  konten: "menambah konten",
  kendala: "mencatat kendala dari",
  pengumuman: "membuat pengumuman",
  rapat: "menulis catatan rapat",
  agenda: "menambah agenda",
};

const LABEL_KENDALA: Record<string, string> = {
  diteruskan: "meneruskan kendala dari",
  ditangani: "mulai menangani kendala dari",
  selesai: "menyelesaikan kendala dari",
  baru: "mengembalikan ke Baru kendala dari",
};

/** Ubah satu baris riwayat jadi kalimat: "{kata} {objek}". */
export function kalimatAktivitas(r: BarisRiwayat): { kata: string; objek: string; href: string | null } {
  const objek = r.judul ?? r.nama ?? r.peserta ?? "(tanpa judul)";
  const benda = BENDA[r.tabel] ?? r.tabel;
  let kata: string;
  if (r.aksi === "buat") kata = KATA_BUAT[r.tabel] ?? `membuat ${benda}`;
  else if (r.aksi === "arsip") kata = `mengarsipkan ${benda}`;
  else if (r.aksi === "pulihkan") kata = `memulihkan ${benda}`;
  else if (r.aksi === "pindah_status") {
    const s = r.status_baru ?? "";
    if (r.tabel === "tugas") kata = s === "selesai" ? "menyelesaikan tugas" : `memindah ke ${LABEL_STATUS[s as Status] ?? s} tugas`;
    else if (r.tabel === "konten") kata = s === "tayang" ? "menayangkan konten" : `memindah ke ${INFO_STATUS_KONTEN[s as StatusKonten]?.label ?? s} konten`;
    else if (r.tabel === "kendala") kata = LABEL_KENDALA[s] ?? "mengubah status kendala dari";
    else if (r.tabel === "program") kata = s === "selesai" ? "menuntaskan program" : s === "berjalan" ? "memulai program" : "mengubah status program";
    else kata = `mengubah status ${benda}`;
  } else kata = `memperbarui ${benda}`;

  const href =
    r.aksi === "arsip" ? null
    : r.tabel === "tugas" ? `/tugas/${r.data_id}`
    : r.tabel === "program" ? `/program/${r.data_id}`
    : r.tabel === "konten" ? `/konten/${r.data_id}`
    : r.tabel === "kendala" ? `/kendala/${r.data_id}`
    : r.tabel === "pengumuman" ? "/diskusi/pengumuman"
    : r.tabel === "rapat" ? `/diskusi/rapat/${r.data_id}`
    : r.tabel === "agenda" ? `/kalender/agenda/${r.data_id}`
    : null;
  return { kata, objek, href };
}

const jamFmt = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
const tglFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });
const isoWIB = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(d);

/** "Baru saja", "15 menit lalu", "3 jam lalu", "Kemarin, 16.20", "8 Des, 09.00". */
export function waktuRelatif(ts: string, kini = new Date()) {
  const d = new Date(ts);
  const menit = Math.floor((kini.getTime() - d.getTime()) / 60000);
  if (menit < 1) return "Baru saja";
  if (menit < 60) return `${menit} menit lalu`;
  const hariIni = isoWIB(kini);
  const tgl = isoWIB(d);
  if (tgl === hariIni) return `${Math.floor(menit / 60)} jam lalu`;
  const kemarin = isoWIB(new Date(kini.getTime() - 86400000));
  if (tgl === kemarin) return `Kemarin, ${jamFmt.format(d)}`;
  return `${tglFmt.format(d)}, ${jamFmt.format(d)}`;
}
