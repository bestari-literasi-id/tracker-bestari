export type MenuItem = { slug: string; label: string; icon: string; desc: string };

const I = {
  dash: "M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z",
  task: "M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9",
  me: "M20 21a8 8 0 0 0-16 0M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  prog: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM20 17v4H6.5",
  cont: "M3 5h18v14H3zM10 9l5 3-5 3z",
  cal: "M3 6h18v15H3zM3 10h18M8 3v4M16 3v4",
  chat: "M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z",
  help: "M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
  rep: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  set: "M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4",
};

export const MENU_UTAMA: MenuItem[] = [
  { slug: "", label: "Dashboard", icon: I.dash, desc: "Ringkasan kerja tim hari ini." },
  { slug: "tugas", label: "Tugas", icon: I.task, desc: "Papan Kanban dan daftar semua tugas tim." },
  { slug: "tugas-saya", label: "Tugas Saya", icon: I.me, desc: "Tugas yang PIC-nya kamu." },
  { slug: "program", label: "Program", icon: I.prog, desc: "Perencanaan dan progres program Bestari." },
  { slug: "konten", label: "Konten", icon: I.cont, desc: "Kalender konten media sosial." },
  { slug: "kalender", label: "Kalender", icon: I.cal, desc: "Agenda, deadline, dan jadwal tayang dalam satu kalender." },
  { slug: "diskusi", label: "Diskusi", icon: I.chat, desc: "Grup chat tim, pengumuman, dan catatan rapat." },
  { slug: "kendala", label: "Kendala Peserta", icon: I.help, desc: "Catat dan teruskan kendala peserta." },
  { slug: "laporan", label: "Laporan", icon: I.rep, desc: "Laporan kinerja otomatis." },
];

export const MENU_BAWAH: MenuItem[] = [
  { slug: "profil", label: "Profil", icon: I.me, desc: "Data diri dan setelan notifikasi kamu." },
  { slug: "pengaturan", label: "Pengaturan", icon: I.set, desc: "Kelola anggota dan setelan tim (khusus Admin)." },
];

export const SEMUA_MENU = [...MENU_UTAMA, ...MENU_BAWAH];
