/** Baris lampiran: "Nama | https://..." atau cukup link-nya. */
export function parseLampiran(baris: string) {
  const [a, b] = baris.includes("|") ? baris.split("|").map((x) => x.trim()) : ["", baris.trim()];
  let url = b;
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  let nama = a;
  if (!nama) {
    try {
      const h = new URL(url).hostname.replace(/^www\./, "");
      nama = h.includes("canva") ? "Desain Canva" : h.includes("docs.google") ? "Google Docs/Sheets" : h.includes("drive.google") ? "Google Drive" : h;
    } catch {
      nama = "Link";
    }
  }
  return { nama, url };
}

/** Pesan error Supabase yang ramah. */
export function pesanError(msg: string) {
  if (msg.includes("Hanya PIC") || msg.includes("tidak memakai tahap Review")) return msg;
  if (msg.toLowerCase().includes("row-level security")) return "Kamu tidak punya izin untuk perubahan ini.";
  if (msg.toLowerCase().includes("fetch")) return "Koneksi bermasalah. Coba lagi, ya.";
  return "Gagal menyimpan: " + msg;
}
