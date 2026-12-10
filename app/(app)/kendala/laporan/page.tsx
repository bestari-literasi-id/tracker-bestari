import Link from "next/link";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import BelumSiap from "@/components/tugas/BelumSiap";
import { Avatar } from "@/components/tugas/Avatar";
import { TombolSalin } from "@/components/kendala/AksiKendala";
import { ambilAnggota } from "@/lib/data-tugas";
import {
  INFO_KANAL, INFO_KATEGORI_KENDALA, KANAL, KATEGORI_KENDALA, SELECT_KENDALA,
  seninIni, umurHari, type KendalaRingkas,
} from "@/lib/kendala";
import { formatTanggalPanjang } from "@/lib/program";
import { createClient } from "@/lib/supabase/server";
import { formatTanggal, hariIniISO } from "@/lib/tugas";

export const metadata = { title: "Laporan kendala · Tracker Tim Bestari" };

const PERIODE = [
  { id: "minggu", label: "Minggu ini" },
  { id: "bulan", label: "Bulan ini" },
  { id: "semua", label: "Semua" },
] as const;

function rataJam(list: KendalaRingkas[]) {
  const ms = list
    .filter((k) => k.selesai_pada)
    .map((k) => Date.parse(k.selesai_pada!) - Date.parse(k.diteruskan_pada ?? k.dibuat_pada));
  if (!ms.length) return null;
  const jam = ms.reduce((a, b) => a + b, 0) / ms.length / 3600000;
  return jam < 24 ? `${Math.max(1, Math.round(jam))} jam` : `${(jam / 24).toFixed(1).replace(".0", "")} hari`;
}

export default async function LaporanKendala({ searchParams }: PageProps<"/kendala/laporan">) {
  const { periode: p } = await searchParams;
  const periode = PERIODE.find((x) => x.id === p)?.id ?? "minggu";
  const hariIni = hariIniISO();
  const mulai = periode === "minggu" ? seninIni(hariIni) : periode === "bulan" ? hariIni.slice(0, 8) + "01" : null;

  const supabase = await createClient();
  const [anggota, { data, error }] = await Promise.all([
    ambilAnggota(),
    supabase.from("kendala_peserta").select(SELECT_KENDALA).is("diarsipkan_pada", null).order("dilaporkan_pada"),
  ]);
  const semua = (data as unknown as KendalaRingkas[] | null) ?? [];
  const masuk = mulai ? semua.filter((k) => k.dilaporkan_pada >= mulai) : semua;
  const selesai = semua.filter((k) => k.selesai_pada && (!mulai || k.selesai_pada.slice(0, 10) >= mulai));
  const aktif = semua.filter((k) => k.status !== "selesai");
  const lama = aktif.filter((k) => umurHari(k.dilaporkan_pada, hariIni) >= 3);

  const perOrang = anggota.map((a) => {
    const diterima = masuk.filter((k) => k.diteruskan_ke === a.id);
    const beres = selesai.filter((k) => k.diteruskan_ke === a.id);
    return {
      a,
      dicatat: masuk.filter((k) => k.pencatat?.id === a.id).length,
      diterima: diterima.length,
      selesai: beres.length,
      aktif: aktif.filter((k) => k.diteruskan_ke === a.id).length,
      rata: rataJam(beres),
    };
  });
  const belumDiteruskan = aktif.filter((k) => !k.diteruskan_ke).length;

  const label = PERIODE.find((x) => x.id === periode)!.label.toLowerCase();
  const ringkasan = [
    `*Ringkasan Kendala Peserta — ${label}* (${mulai ? `${formatTanggal(mulai)} – ` : "s.d. "}${formatTanggal(hariIni)})`,
    `• Masuk: ${masuk.length} kendala · Selesai: ${selesai.length} · Masih aktif: ${aktif.length}`,
    ...perOrang.filter((o) => o.diterima || o.aktif || o.selesai).map(
      (o) => `• ${o.a.nama.split(" ")[0]}: ${o.selesai} selesai, ${o.aktif} masih aktif${o.rata ? ` (rata-rata ${o.rata})` : ""}`,
    ),
    belumDiteruskan ? `• Belum diteruskan: ${belumDiteruskan}` : null,
    lama.length ? `⚠️ Menunggu ≥3 hari: ${lama.map((k) => `${k.nama_peserta} (${INFO_KATEGORI_KENDALA[k.kategori].label})`).join(", ")}` : null,
  ].filter(Boolean).join("\n");

  return (
    <>
      <div className="crumb"><Link href="/kendala">← Kembali ke Kendala Peserta</Link></div>
      <header className="page-head">
        <div>
          <h1 className="page-title">Laporan kendala peserta</h1>
          <div className="page-sub">Dihitung otomatis. Masuk = kendala yang dilaporkan di periode ini. Masih aktif = semua yang belum selesai sampai hari ini.</div>
        </div>
        <div className="seg" role="tablist" aria-label="Periode">
          {PERIODE.map((x) => (
            <Link key={x.id} href={`/kendala/laporan?periode=${x.id}`} role="tab" aria-selected={periode === x.id} className={"seg-link" + (periode === x.id ? " on" : "")}>{x.label}</Link>
          ))}
        </div>
      </header>

      {error ? (
        <BelumSiap pesan={error.message} modul="Kendala Peserta" file="0007_kendala_peserta.sql" />
      ) : (
        <>
          <div className="stat-grid">
            <div className="stat"><span className="dot" style={{ background: "#0f969a" }} /><small>Masuk</small><b>{masuk.length}</b></div>
            <div className="stat"><span className="dot" style={{ background: "#2e8b57" }} /><small>Selesai</small><b>{selesai.length}</b></div>
            <div className="stat"><span className="dot" style={{ background: "#f79814" }} /><small>Masih aktif</small><b>{aktif.length}</b></div>
            <div className="stat"><span className="dot" style={{ background: "#b0261a" }} /><small>Menunggu ≥ 3 hari</small><b>{lama.length}</b></div>
          </div>

          <section className="card tabel-wrap">
            <div className="sec-head" style={{ padding: "16px 16px 0" }}><h2>Per orang</h2></div>
            <table className="tabel">
              <thead>
                <tr><th>Anggota</th><th>Dicatat</th><th>Diterima</th><th>Selesai</th><th>Masih aktif</th><th>Rata-rata waktu selesai</th></tr>
              </thead>
              <tbody>
                {perOrang.map((o) => (
                  <tr key={o.a.id}>
                    <td><span className="pic-cell"><Avatar o={o.a} size={26} /> {o.a.nama}</span></td>
                    <td>{o.dicatat}</td>
                    <td>{o.diterima}</td>
                    <td>{o.selesai}</td>
                    <td>{o.aktif ? <Link href={`/kendala?untuk=${o.a.id}`}>{o.aktif}</Link> : 0}</td>
                    <td>{o.rata ?? <span className="muted">-</span>}</td>
                  </tr>
                ))}
                {belumDiteruskan > 0 && (
                  <tr><td className="muted">Belum diteruskan</td><td /><td /><td /><td>{belumDiteruskan}</td><td /></tr>
                )}
              </tbody>
            </table>
            <p className="muted kecil" style={{ padding: "0 16px 14px" }}>Rata-rata waktu selesai dihitung dari kendala diteruskan sampai ditandai Selesai.</p>
          </section>

          <div className="grid-dua">
            <section className="card">
              <h2 className="sec-title">Per kategori (masuk)</h2>
              <ul className="bar-list">
                {KATEGORI_KENDALA.map((c) => {
                  const n = masuk.filter((k) => k.kategori === c.id).length;
                  return (
                    <li key={c.id}>
                      <span>{c.label}</span>
                      <span className="bar"><span style={{ width: masuk.length ? `${(n / masuk.length) * 100}%` : 0 }} /></span>
                      <b>{n}</b>
                    </li>
                  );
                })}
              </ul>
            </section>
            <section className="card">
              <h2 className="sec-title">Per kanal (masuk)</h2>
              <ul className="bar-list">
                {KANAL.map((c) => {
                  const n = masuk.filter((k) => k.kanal === c.id).length;
                  return (
                    <li key={c.id}>
                      <span>{INFO_KANAL[c.id].ikon} {c.label}</span>
                      <span className="bar"><span style={{ width: masuk.length ? `${(n / masuk.length) * 100}%` : 0 }} /></span>
                      <b>{n}</b>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>

          {lama.length > 0 && (
            <section className="card">
              <h2 className="sec-title">⚠️ Menunggu 3 hari atau lebih</h2>
              <ul className="daftar-lama">
                {lama.map((k) => (
                  <li key={k.id}>
                    <Link href={`/kendala/${k.id}`} className="judul-link">{k.nama_peserta}</Link>
                    <span className="muted kecil"> · {INFO_KATEGORI_KENDALA[k.kategori].label} · masuk {formatTanggalPanjang(k.dilaporkan_pada)} · {k.penerima ? k.penerima.nama.split(" ")[0] : "belum diteruskan"}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card">
            <div className="sec-head">
              <h2>Ringkasan untuk rekap Jumat</h2>
              <TombolSalin teks={ringkasan} label="Salin ringkasan" />
            </div>
            <p className="muted kecil" style={{ marginTop: -4 }}>
              Nanti dikirim otomatis lewat email tiap Jumat (aktif setelah modul notifikasi email siap). Sementara ini bisa disalin dan ditempel ke rapat atau chat tim.
            </p>
            <pre className="ringkasan-teks">{ringkasan}</pre>
          </section>
        </>
      )}
      <RealtimeRefresh tabel={["kendala_peserta"]} />
    </>
  );
}
