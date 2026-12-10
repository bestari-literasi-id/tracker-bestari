import { NAMA_HARI_PENDEK, formatJam, formatTanggalPanjang } from "@/lib/program";
import { INFO_STATUS_KONTEN, INFO_PLATFORM, type KontenRingkas, type StatusProgram } from "@/lib/program";
import { LABEL_STATUS, type Orang, type Status } from "@/lib/tugas";

export type JenisItem = "deadline" | "program" | "konten" | "rapat" | "libur";

export const JENIS: { id: JenisItem; label: string; warna: string; latar: string }[] = [
  { id: "deadline", label: "Deadline", warna: "#c8321f", latar: "rgba(200,50,31,.10)" },
  { id: "program", label: "Program", warna: "#f79814", latar: "rgba(247,152,20,.14)" },
  { id: "konten", label: "Konten", warna: "#0f969a", latar: "rgba(15,150,154,.12)" },
  { id: "rapat", label: "Agenda & rapat", warna: "var(--aksen-teks)", latar: "rgba(8,76,80,.10)" },
  { id: "libur", label: "Libur", warna: "#8a9597", latar: "rgba(138,149,151,.14)" },
];
export const INFO_JENIS = Object.fromEntries(JENIS.map((j) => [j.id, j])) as Record<JenisItem, (typeof JENIS)[number]>;

/** Satu kejadian di kalender (sudah dipecah per tanggal). */
export type ItemKalender = {
  key: string;
  jenis: JenisItem;
  tanggal: string; // YYYY-MM-DD
  jam: string; // "09.00" / "09.00–10.00" / "Seharian"
  judul: string;
  orang: Orang | null; // null = semua tim
  sub: string; // keterangan singkat: status, platform, dll
  tempat: string | null;
  href: string | null;
  linkLabel: string | null;
  selesai: boolean;
  /** khusus agenda: id baris agenda (untuk tombol Ubah) */
  agendaId?: string;
  urut: string; // untuk mengurutkan dalam satu hari
};

export type JenisAgenda = "rapat" | "acara" | "lainnya";
export const JENIS_AGENDA: { id: JenisAgenda; label: string }[] = [
  { id: "rapat", label: "Rapat" },
  { id: "acara", label: "Acara / kegiatan" },
  { id: "lainnya", label: "Lainnya" },
];

export type AgendaBaris = {
  id: string;
  judul: string;
  jenis: JenisAgenda;
  tanggal: string;
  jam_mulai: string | null;
  jam_selesai: string | null;
  tempat: string | null;
  deskripsi: string | null;
  untuk_semua: boolean;
  pic_id: string | null;
  ulang: "tidak" | "mingguan";
  ulang_sampai: string | null;
  pic: Orang | null;
};

export const SELECT_AGENDA =
  "id, judul, jenis, tanggal, jam_mulai, jam_selesai, tempat, deskripsi, untuk_semua, pic_id, ulang, ulang_sampai," +
  " pic:anggota!agenda_pic_id_fkey(id, nama, warna)";

export type TugasKalender = { id: string; judul: string; deadline: string; status: Status; pic: Orang | null };
export type ProgramKalender = {
  id: string; nama: string; status: StatusProgram; tanggal_mulai: string | null; tanggal_selesai: string | null; pic: Orang | null;
};
export type TahapanKalender = {
  id: string; nama: string; tanggal_mulai: string | null; tanggal_selesai: string | null; selesai: boolean;
  program: { id: string; nama: string; pic: Orang | null; diarsipkan_pada: string | null } | null;
};

// Libur nasional bertanggal tetap. Libur yang tanggalnya berubah tiap tahun
// (Idulfitri, Iduladha, Imlek, Nyepi, dll.) belum dimasukkan.
const LIBUR_TETAP: Record<string, string> = {
  "01-01": "Tahun Baru Masehi",
  "05-01": "Hari Buruh",
  "06-01": "Hari Lahir Pancasila",
  "08-17": "HUT Kemerdekaan RI",
  "12-25": "Hari Raya Natal",
};

const pad = (n: number) => String(n).padStart(2, "0");
const keISO = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const dariISO = (s: string) => new Date(s + "T00:00:00Z");

export function tambahHari(iso: string, n: number) {
  const d = dariISO(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return keISO(d);
}

function rentangJam(mulai: string | null, selesai: string | null) {
  if (!mulai) return "Seharian";
  return selesai ? `${formatJam(mulai)}–${formatJam(selesai)}` : formatJam(mulai);
}

/** Pecah agenda (termasuk yang mingguan) jadi tanggal-tanggal di rentang [awal, akhir]. */
export function tanggalAgenda(a: AgendaBaris, awal: string, akhir: string): string[] {
  if (a.ulang === "tidak") return a.tanggal >= awal && a.tanggal <= akhir ? [a.tanggal] : [];
  const batas = a.ulang_sampai && a.ulang_sampai < akhir ? a.ulang_sampai : akhir;
  let t = a.tanggal;
  if (t < awal) {
    const selisih = Math.round((dariISO(awal).getTime() - dariISO(t).getTime()) / 86400000);
    t = tambahHari(t, Math.ceil(selisih / 7) * 7);
  }
  const hasil: string[] = [];
  for (; t <= batas; t = tambahHari(t, 7)) hasil.push(t);
  return hasil;
}

export function namaHari(iso: string) {
  return ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"][dariISO(iso).getUTCDay()];
}

export { NAMA_HARI_PENDEK, formatTanggalPanjang };

/** Gabungkan semua sumber jadi daftar item kalender dalam rentang tanggal. */
export function susunItem(opsi: {
  awal: string;
  akhir: string;
  tugas: TugasKalender[];
  konten: KontenRingkas[];
  program: ProgramKalender[];
  tahapan: TahapanKalender[];
  agenda: AgendaBaris[];
}): ItemKalender[] {
  const { awal, akhir } = opsi;
  const dalam = (t: string | null): t is string => !!t && t >= awal && t <= akhir;
  const xs: ItemKalender[] = [];

  for (const t of opsi.tugas) {
    if (!dalam(t.deadline)) continue;
    xs.push({
      key: "t-" + t.id, jenis: "deadline", tanggal: t.deadline, jam: "Seharian", judul: t.judul, orang: t.pic,
      sub: LABEL_STATUS[t.status], tempat: null, href: `/tugas/${t.id}`, linkLabel: "Buka tugasnya",
      selesai: t.status === "selesai", urut: "2",
    });
  }

  for (const k of opsi.konten) {
    if (!dalam(k.tanggal_tayang)) continue;
    const p = INFO_PLATFORM[k.platform];
    xs.push({
      key: "k-" + k.id, jenis: "konten", tanggal: k.tanggal_tayang, jam: k.jam_tayang ? formatJam(k.jam_tayang) : "Seharian",
      judul: k.judul, orang: k.pic, sub: `${p.label} ${k.format} · ${INFO_STATUS_KONTEN[k.status].label}`, tempat: p.label,
      href: `/konten/${k.id}`, linkLabel: "Buka kontennya", selesai: k.status === "tayang", urut: "1" + (k.jam_tayang ?? ""),
    });
  }

  for (const p of opsi.program) {
    const sama = p.tanggal_mulai && p.tanggal_mulai === p.tanggal_selesai;
    if (dalam(p.tanggal_mulai)) {
      xs.push({
        key: "pm-" + p.id, jenis: "program", tanggal: p.tanggal_mulai, jam: "Seharian",
        judul: sama ? p.nama : `Mulai: ${p.nama}`, orang: p.pic, sub: "Program", tempat: null,
        href: `/program/${p.id}`, linkLabel: "Buka programnya", selesai: p.status === "selesai", urut: "0",
      });
    }
    if (!sama && dalam(p.tanggal_selesai)) {
      xs.push({
        key: "ps-" + p.id, jenis: "program", tanggal: p.tanggal_selesai, jam: "Seharian",
        judul: `Selesai: ${p.nama}`, orang: p.pic, sub: "Program", tempat: null,
        href: `/program/${p.id}`, linkLabel: "Buka programnya", selesai: p.status === "selesai", urut: "0",
      });
    }
  }

  for (const th of opsi.tahapan) {
    if (!th.program || th.program.diarsipkan_pada) continue;
    const tgl = th.tanggal_mulai ?? th.tanggal_selesai;
    if (!dalam(tgl)) continue;
    const rentang = th.tanggal_mulai && th.tanggal_selesai && th.tanggal_selesai !== th.tanggal_mulai
      ? ` (s/d ${formatTanggalPanjang(th.tanggal_selesai)})` : "";
    xs.push({
      key: "th-" + th.id, jenis: "program", tanggal: tgl, jam: "Seharian", judul: th.nama, orang: th.program.pic,
      sub: `Tahapan ${th.program.nama}${rentang}`, tempat: null, href: `/program/${th.program.id}`,
      linkLabel: "Buka programnya", selesai: th.selesai, urut: "0",
    });
  }

  for (const a of opsi.agenda) {
    const label = JENIS_AGENDA.find((j) => j.id === a.jenis)?.label ?? "Agenda";
    for (const tgl of tanggalAgenda(a, awal, akhir)) {
      xs.push({
        key: `a-${a.id}-${tgl}`, jenis: "rapat", tanggal: tgl, jam: rentangJam(a.jam_mulai, a.jam_selesai), judul: a.judul,
        orang: a.untuk_semua ? null : a.pic, sub: a.ulang === "mingguan" ? `${label} · rutin tiap ${namaHari(a.tanggal)}` : label,
        tempat: a.tempat, href: null, linkLabel: null, selesai: false, agendaId: a.id, urut: "1" + (a.jam_mulai ?? ""),
      });
    }
  }

  // Libur nasional bertanggal tetap
  for (let t = awal; t <= akhir; t = tambahHari(t, 1)) {
    const nama = LIBUR_TETAP[t.slice(5)];
    if (nama) {
      xs.push({
        key: "l-" + t, jenis: "libur", tanggal: t, jam: "Seharian", judul: nama, orang: null, sub: "Libur nasional",
        tempat: null, href: null, linkLabel: null, selesai: false, urut: "0",
      });
    }
  }

  return xs.sort((a, b) => (a.tanggal + a.urut).localeCompare(b.tanggal + b.urut));
}
