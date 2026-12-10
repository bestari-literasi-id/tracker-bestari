// Pengirim email notifikasi (KHUSUS server — jangan di-import dari komponen "use client").
//
// Email baru jalan kalau 3 setelan ini diisi di Vercel > Settings > Environment Variables:
//   SUPABASE_SECRET_KEY  kunci rahasia Supabase (Project Settings > API Keys > Secret key)
//   RESEND_API_KEY       kunci API dari resend.com
//   EMAIL_PENGIRIM       mis. "Tracker Bestari <notifikasi@domain-bestari>" (domain harus terverifikasi di Resend)
// Opsional: CRON_SECRET (pengaman jadwal otomatis), SITUS_URL (alamat website untuk tautan di email).
// Selama belum diisi, notifikasi tetap muncul di lonceng; email cukup menunggu dan tidak error.

import { after } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/supabase/config";
import { INFO_JENIS, type JenisNotif } from "@/lib/notifikasi";

const situs = () => (process.env.SITUS_URL || "https://tracker-bestari.vercel.app").replace(/\/$/, "");
const kunciRahasia = () => process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";

export function statusEmail() {
  return {
    kunciSupabase: !!kunciRahasia(),
    kunciResend: !!process.env.RESEND_API_KEY,
    pengirim: !!process.env.EMAIL_PENGIRIM,
    aktif: !!(kunciRahasia() && process.env.RESEND_API_KEY && process.env.EMAIL_PENGIRIM),
  };
}

function klienAdmin(): SupabaseClient | null {
  const k = kunciRahasia();
  if (!k) return null;
  return createClient(SUPABASE_URL, k, { auth: { persistSession: false, autoRefreshToken: false } });
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Kerangka email bergaya Bestari (tabel sederhana supaya rapi di Gmail/HP). */
function bungkus(judul: string, isiHtml: string, tombol?: { teks: string; url: string }) {
  return `<!doctype html><html><body style="margin:0;background:#f8f6ef;font-family:Arial,Helvetica,sans-serif;color:#0e2a2c">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e4e6df;border-radius:16px;overflow:hidden">
<tr><td style="background:#084c50;padding:16px 24px;color:#ffffff;font-weight:bold;font-size:15px">Tracker Tim Bestari</td></tr>
<tr><td style="padding:24px">
<h1 style="margin:0 0 12px;font-size:19px;line-height:1.35">${esc(judul)}</h1>
${isiHtml}
${tombol ? `<p style="margin:22px 0 4px"><a href="${esc(tombol.url)}" style="display:inline-block;background:#f79814;color:#ffffff;text-decoration:none;font-weight:bold;padding:11px 20px;border-radius:10px">${esc(tombol.teks)}</a></p>` : ""}
</td></tr>
<tr><td style="padding:14px 24px;border-top:1px solid #e4e6df;font-size:12px;color:#4f6466">
Email otomatis dari Tracker Tim Bestari Literasi Indonesia. Matikan email notifikasi di menu Profil.
</td></tr></table></td></tr></table></body></html>`;
}

async function kirimResend(ke: string, subjek: string, html: string, teks: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_PENGIRIM, to: [ke], subject: subjek, html, text: teks }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

type BarisEmail = { id: string; email: string; nama: string; jenis: JenisNotif; judul: string; isi: string | null; tautan: string };

/** Kirim semua email notifikasi yang sedang antre. Aman dipanggil berkali-kali. */
export async function kirimEmailTertunda(batas = 20) {
  if (!statusEmail().aktif) return { aktif: false, terkirim: 0, gagal: 0 };
  const db = klienAdmin()!;
  const { data, error } = await db.rpc("klaim_email_notifikasi", { p_batas: batas });
  if (error) return { aktif: true, terkirim: 0, gagal: 0, error: error.message };
  let terkirim = 0;
  let gagal = 0;
  for (const n of (data as BarisEmail[]) ?? []) {
    const url = situs() + n.tautan;
    const label = INFO_JENIS[n.jenis]?.label ?? "Notifikasi";
    const sapaan = n.nama.split(" ")[0];
    const html = bungkus(
      n.judul,
      `<p style="margin:0 0 6px;font-size:13px;color:#4f6466">Halo ${esc(sapaan)}, ada ${esc(label.toLowerCase())} untukmu:</p>` +
        (n.isi ? `<p style="margin:0;font-size:15px;line-height:1.6;background:#fbfaf6;border-left:4px solid #0f969a;padding:10px 14px;border-radius:6px">${esc(n.isi)}</p>` : ""),
      { teks: "Buka di Tracker", url },
    );
    const teks = `Halo ${sapaan},\n\n${n.judul}\n${n.isi ?? ""}\n\nBuka: ${url}`;
    try {
      await kirimResend(n.email, `[Tracker Bestari] ${n.judul}`, html, teks);
      await db.from("notifikasi").update({ email_status: "terkirim", email_dikirim_pada: new Date().toISOString(), email_error: null }).eq("id", n.id);
      terkirim++;
    } catch (e) {
      await db.from("notifikasi").update({ email_status: "gagal", email_error: String(e).slice(0, 500) }).eq("id", n.id);
      gagal++;
    }
  }
  return { aktif: true, terkirim, gagal };
}

/** Panggil di server action: email dikirim sesudah halaman selesai merespons (tidak bikin lambat). */
export function segerakanEmail() {
  if (!statusEmail().aktif) return;
  after(async () => {
    try {
      await kirimEmailTertunda();
    } catch (e) {
      console.error("[notifikasi] gagal kirim email", e);
    }
  });
}

// ---------------- Rekap Jumat (email ringkasan per orang) ----------------

type TugasRekap = {
  id: string; judul: string; status: string; deadline: string | null; pic_id: string;
  selesai_pada: string | null; kolaborator: { anggota_id: string }[];
};
type KendalaRekap = { id: string; nama_peserta: string; status: string; mendesak: boolean; diteruskan_ke: string | null; dilaporkan_pada: string };

const tglWIB = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(d);
const tambahHari = (iso: string, n: number) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const tglPendek = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));

export async function kirimRekapJumat() {
  if (!statusEmail().aktif) return { aktif: false, terkirim: 0 };
  const db = klienAdmin()!;
  const hari = tglWIB();
  const isoDow = ((new Date(hari + "T00:00:00Z").getUTCDay() + 6) % 7) + 1;
  const senin = tambahHari(hari, 1 - isoDow);
  const pekanDepan = tambahHari(hari, 7);

  const [rA, rT, rK] = await Promise.all([
    db.from("anggota").select("id, nama, email, notif_email").eq("aktif", true),
    db.from("tugas").select("id, judul, status, deadline, pic_id, selesai_pada, kolaborator:tugas_kolaborator(anggota_id)").is("diarsipkan_pada", null),
    db.from("kendala_peserta").select("id, nama_peserta, status, mendesak, diteruskan_ke, dilaporkan_pada").is("diarsipkan_pada", null),
  ]);
  if (rA.error || rT.error) return { aktif: true, terkirim: 0, error: (rA.error ?? rT.error)!.message };
  const anggota = rA.data as { id: string; nama: string; email: string; notif_email: boolean }[];
  const tugas = (rT.data as unknown as TugasRekap[]) ?? [];
  const kendala = rK.error ? [] : ((rK.data as KendalaRekap[]) ?? []);

  const selesaiMingguIni = tugas.filter((t) => t.selesai_pada && tglWIB(new Date(t.selesai_pada)) >= senin);
  const telatTim = tugas.filter((t) => t.status !== "selesai" && t.deadline && t.deadline < hari);
  const kendalaAktif = kendala.filter((k) => k.status !== "selesai");

  let terkirim = 0;
  for (const a of anggota.filter((x) => x.notif_email)) {
    const milik = (t: TugasRekap) => t.pic_id === a.id || t.kolaborator.some((k) => k.anggota_id === a.id);
    const saya = tugas.filter(milik);
    const selesai = saya.filter((t) => selesaiMingguIni.includes(t));
    const aktif = saya.filter((t) => t.status !== "selesai");
    const telat = aktif.filter((t) => t.deadline && t.deadline < hari).sort((x, y) => (x.deadline! < y.deadline! ? -1 : 1));
    const depan = aktif.filter((t) => t.deadline && t.deadline >= hari && t.deadline <= pekanDepan).sort((x, y) => (x.deadline! < y.deadline! ? -1 : 1));
    const kd = kendalaAktif.filter((k) => k.diteruskan_ke === a.id);

    const daftar = (judul: string, baris: string[]) =>
      baris.length
        ? `<h2 style="margin:18px 0 6px;font-size:15px">${esc(judul)}</h2><ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.7">${baris.map((b) => `<li>${b}</li>`).join("")}</ul>`
        : "";
    const link = (path: string, teks: string) => `<a href="${esc(situs() + path)}" style="color:#084c50">${esc(teks)}</a>`;
    const kotak = (n: number, label: string) =>
      `<td style="padding:10px;text-align:center;background:#fbfaf6;border:1px solid #e4e6df;border-radius:10px"><div style="font-size:22px;font-weight:bold">${n}</div><div style="font-size:12px;color:#4f6466">${label}</div></td>`;

    const isi =
      `<p style="margin:0 0 14px;font-size:14px;line-height:1.6">Halo ${esc(a.nama.split(" ")[0])}, ini rekap kerjamu minggu ini (${tglPendek(senin)}–${tglPendek(hari)}).</p>` +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="6"><tr>${kotak(selesai.length, "selesai")}${kotak(aktif.length, "masih aktif")}${kotak(telat.length, "lewat deadline")}${kotak(kd.length, "kendala untukmu")}</tr></table>` +
      daftar("⚠️ Lewat deadline", telat.map((t) => `${link("/tugas/" + t.id, t.judul)} <span style="color:#b0261a">(deadline ${tglPendek(t.deadline!)})</span>`)) +
      daftar("📅 Deadline 7 hari ke depan", depan.map((t) => `${link("/tugas/" + t.id, t.judul)} — ${tglPendek(t.deadline!)}`)) +
      daftar("🙋 Kendala peserta menunggumu", kd.map((k) => `${link("/kendala/" + k.id, k.nama_peserta)}${k.mendesak ? ' <b style="color:#b0261a">MENDESAK</b>' : ""} — ${k.status}`)) +
      daftar("✅ Selesai minggu ini", selesai.map((t) => esc(t.judul))) +
      `<p style="margin:18px 0 0;font-size:13px;color:#4f6466">Tim: ${selesaiMingguIni.length} tugas selesai minggu ini · ${telatTim.length} lewat deadline · ${kendalaAktif.length} kendala peserta aktif.</p>`;

    const teks = [
      `Rekap Jumat — ${a.nama}`,
      `Selesai: ${selesai.length} · Aktif: ${aktif.length} · Lewat deadline: ${telat.length} · Kendala untukmu: ${kd.length}`,
      ...telat.map((t) => `- TELAT: ${t.judul} (${t.deadline})`),
      ...depan.map((t) => `- ${t.judul} (${t.deadline})`),
      `Laporan lengkap: ${situs()}/laporan`,
    ].join("\n");

    try {
      await kirimResend(a.email, `[Tracker Bestari] Rekap Jumat: ${selesai.length} selesai, ${telat.length} lewat deadline`,
        bungkus("Rekap Jumat kamu", isi, { teks: "Lihat laporan tim", url: situs() + "/laporan" }), teks);
      terkirim++;
    } catch (e) {
      console.error("[rekap-jumat] gagal kirim ke", a.id, e);
    }
  }
  return { aktif: true, terkirim };
}
