// Data & tampilan notifikasi (dipakai di browser dan server).

export type JenisNotif =
  | "ditugaskan" | "kolaborator" | "serah_terima" | "tugas_rutin"
  | "deadline_besok" | "terlambat"
  | "sebut_chat" | "sebut_komentar" | "komentar" | "balasan_chat"
  | "kendala_diteruskan" | "agenda_besok" | "ringkasan";

export type Notif = {
  id: string;
  jenis: JenisNotif;
  judul: string;
  isi: string | null;
  tautan: string;
  dibaca_pada: string | null;
  dibuat_pada: string;
  pelaku: { nama: string; warna: string } | null;
};

export const SELECT_NOTIF =
  "id, jenis, judul, isi, tautan, dibaca_pada, dibuat_pada, pelaku:anggota!notifikasi_pelaku_id_fkey(nama, warna)";

export const INFO_JENIS: Record<JenisNotif, { ikon: string; label: string; grup: "tugas" | "diskusi" | "kendala" | "lain" }> = {
  ditugaskan: { ikon: "📌", label: "Tugas baru", grup: "tugas" },
  kolaborator: { ikon: "🤝", label: "Kolaborator", grup: "tugas" },
  serah_terima: { ikon: "🎬", label: "Serah terima konten", grup: "tugas" },
  tugas_rutin: { ikon: "🔁", label: "Tugas rutin", grup: "tugas" },
  deadline_besok: { ikon: "⏰", label: "Deadline besok", grup: "tugas" },
  terlambat: { ikon: "⚠️", label: "Lewat deadline", grup: "tugas" },
  sebut_chat: { ikon: "💬", label: "Disebut di chat", grup: "diskusi" },
  sebut_komentar: { ikon: "🗨️", label: "Disebut di komentar", grup: "diskusi" },
  komentar: { ikon: "🗨️", label: "Komentar baru", grup: "diskusi" },
  balasan_chat: { ikon: "↩️", label: "Balasan chat", grup: "diskusi" },
  agenda_besok: { ikon: "📅", label: "Agenda besok", grup: "lain" },
  kendala_diteruskan: { ikon: "🙋", label: "Kendala peserta", grup: "kendala" },
  ringkasan: { ikon: "📊", label: "Rekap Jumat", grup: "lain" },
};

/** Jenis yang juga dikirim lewat email (sama dengan aturan di database). */
export const JENIS_EMAIL: JenisNotif[] = [
  "ditugaskan", "kolaborator", "serah_terima", "deadline_besok", "terlambat",
  "sebut_chat", "sebut_komentar", "balasan_chat", "kendala_diteruskan",
];

const jamFmt = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
const tglFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });
const isoWIB = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(d);

export function kapan(ts: string, kini = new Date()) {
  const d = new Date(ts);
  const menit = Math.floor((kini.getTime() - d.getTime()) / 60000);
  if (menit < 1) return "Baru saja";
  if (menit < 60) return `${menit} menit lalu`;
  if (isoWIB(d) === isoWIB(kini)) return `${Math.floor(menit / 60)} jam lalu`;
  if (isoWIB(d) === isoWIB(new Date(kini.getTime() - 86400000))) return `Kemarin, ${jamFmt.format(d)}`;
  return `${tglFmt.format(d)}, ${jamFmt.format(d)}`;
}
