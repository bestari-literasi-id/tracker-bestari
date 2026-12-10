import Link from "next/link";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import BelumSiap from "@/components/tugas/BelumSiap";
import { Avatar } from "@/components/tugas/Avatar";
import { TombolSalin } from "@/components/kendala/AksiKendala";
import TombolCetak from "@/components/laporan/TombolCetak";
import { ambilAnggota } from "@/lib/data-tugas";
import {
  SELECT_TUGAS_LAPORAN, bandingkan, dalam, hitungPeriode, masihTelat, persen, selesaiTelat, selisihHari,
  tanggalWIB, tglSelesai, type JenisPeriode, type KendalaLaporan, type KontenLaporan, type TugasLaporan,
} from "@/lib/laporan";
import {
  INFO_STATUS_PROGRAM, PLATFORM, SELECT_PROGRAM, progresProgram, type ProgramRingkas,
} from "@/lib/program";
import { createClient } from "@/lib/supabase/server";
import { INFO_KATEGORI, INFO_PRIORITAS, KATEGORI, formatTanggal, hariIniISO } from "@/lib/tugas";

export const metadata = { title: "Laporan · Tracker Tim Bestari" };

const JENIS: { id: JenisPeriode; label: string }[] = [
  { id: "minggu", label: "Mingguan" },
  { id: "bulan", label: "Bulanan" },
];

const namaDepan = (n: string) => n.split(" ")[0];

export default async function Laporan({ searchParams }: PageProps<"/laporan">) {
  const sp = await searchParams;
  const jenis: JenisPeriode = sp.periode === "bulan" ? "bulan" : "minggu";
  const geser = Math.min(0, Math.max(-52, Math.trunc(Number(sp.ke) || 0)));
  const hariIni = hariIniISO();
  const P = hitungPeriode(jenis, geser, hariIni);
  const tautan = (j: JenisPeriode, g: number) => `/laporan?periode=${j}${g ? `&ke=${g}` : ""}`;

  const supabase = await createClient();
  const [anggota, rTugas, rProgram, rKonten, rKendala] = await Promise.all([
    ambilAnggota(),
    supabase.from("tugas").select(SELECT_TUGAS_LAPORAN).is("diarsipkan_pada", null),
    supabase.from("program").select(SELECT_PROGRAM).is("diarsipkan_pada", null).order("tanggal_mulai", { nullsFirst: false }),
    supabase.from("konten").select("id, judul, platform, status, tanggal_tayang, pic_id").is("diarsipkan_pada", null),
    supabase.from("kendala_peserta").select("id, status, dilaporkan_pada, diteruskan_ke, selesai_pada").is("diarsipkan_pada", null),
  ]);

  if (rTugas.error) {
    return (
      <>
        <h1 className="page-title">Laporan</h1>
        <BelumSiap pesan={rTugas.error.message} modul="Tugas" file="0003_tugas.sql" />
      </>
    );
  }

  const tugas = (rTugas.data as unknown as TugasLaporan[]) ?? [];
  const program = ((rProgram.data as unknown as ProgramRingkas[] | null) ?? []);
  const konten = ((rKonten.data as unknown as KontenLaporan[] | null) ?? []);
  const kendala = rKendala.error ? null : ((rKendala.data as unknown as KendalaLaporan[] | null) ?? []);

  // ---------- Angka utama (periode) ----------
  const selesaiDi = (m: string, a: string) => tugas.filter((t) => dalam(tglSelesai(t), m, a));
  const selesai = selesaiDi(P.mulai, P.akhir);
  const selesaiLalu = selesaiDi(P.sebelum.mulai, P.sebelum.akhir);
  const selesaiBerDeadline = selesai.filter((t) => t.deadline);
  const tepat = selesaiBerDeadline.filter((t) => !selesaiTelat(t));
  // Terlambat = deadline jatuh di periode ini & lewat (selesai telat, atau belum selesai padahal deadline sudah lewat)
  const deadlineDi = tugas.filter((t) => dalam(t.deadline, P.mulai, P.akhir));
  const terlambat = deadlineDi.filter((t) => selesaiTelat(t) || masihTelat(t, hariIni));
  const kontenJadwal = konten.filter((k) => dalam(k.tanggal_tayang, P.mulai, P.akhir));
  const kontenTayang = kontenJadwal.filter((k) => k.status === "tayang");

  // ---------- Per orang ----------
  const aktifSemua = tugas.filter((t) => t.status !== "selesai");
  const seminggu = (() => {
    const d = new Date(hariIni + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + 7);
    return d.toISOString().slice(0, 10);
  })();
  const perOrang = anggota.map((a) => {
    const s = selesai.filter((t) => t.pic_id === a.id);
    const sDl = s.filter((t) => t.deadline);
    const aktif = aktifSemua.filter((t) => t.pic_id === a.id);
    return {
      a,
      selesai: s.length,
      tepat: sDl.length ? `${persen(sDl.filter((t) => !selesaiTelat(t)).length, sDl.length)}%` : "-",
      terlambat: terlambat.filter((t) => t.pic_id === a.id).length,
      aktif: aktif.length,
      tinggi: aktif.filter((t) => t.prioritas === "tinggi").length,
      dekat: aktif.filter((t) => t.deadline && t.deadline >= hariIni && t.deadline <= seminggu).length,
      lewat: aktif.filter((t) => masihTelat(t, hariIni)).length,
      proses: aktif.filter((t) => t.status === "proses" || t.status === "review").length,
    };
  });
  const maksBar = Math.max(1, ...perOrang.map((o) => o.selesai + o.aktif));
  const rataAktif = perOrang.length ? perOrang.reduce((n, o) => n + o.aktif, 0) / perOrang.length : 0;

  // ---------- Program ----------
  const progRows = program
    .map((g) => ({
      g,
      p: progresProgram(g.tugas),
      telat: tugas.filter((t) => t.program_id === g.id && masihTelat(t, hariIni)).length,
      selesaiPeriode: selesai.filter((t) => t.program_id === g.id).length,
    }))
    .sort((x, y) => (x.g.status === "selesai" ? 1 : 0) - (y.g.status === "selesai" ? 1 : 0));
  const progBerjalan = progRows.filter((r) => r.g.status !== "selesai" && r.p.total > 0);
  const progMaju = [...progBerjalan].sort((a, b) => b.p.persen - a.p.persen)[0];
  const progLambat = [...progBerjalan].sort((a, b) => a.p.persen - b.p.persen)[0];

  // ---------- Kategori & platform ----------
  const perKategori = KATEGORI.map((c) => ({ c, n: selesai.filter((t) => t.kategori === c.id).length }));
  const perPlatform = PLATFORM.map((p) => ({
    p,
    n: kontenTayang.filter((k) => k.platform === p.id).length,
    jadwal: kontenJadwal.filter((k) => k.platform === p.id).length,
  }));

  // ---------- Kendala ----------
  const kd = kendala && {
    masuk: kendala.filter((k) => dalam(k.dilaporkan_pada, P.mulai, P.akhir)).length,
    selesai: kendala.filter((k) => k.selesai_pada && dalam(tanggalWIB(k.selesai_pada), P.mulai, P.akhir)).length,
    aktif: kendala.filter((k) => k.status !== "selesai").length,
    belum: kendala.filter((k) => k.status !== "selesai" && !k.diteruskan_ke).length,
    lama: kendala.filter((k) => k.status !== "selesai" && selisihHari(k.dilaporkan_pada, hariIni) >= 3).length,
  };

  // ---------- Daftar lewat deadline (per hari ini) ----------
  const daftarTelat = aktifSemua
    .filter((t) => masihTelat(t, hariIni))
    .sort((a, b) => (a.deadline! < b.deadline! ? -1 : 1));

  // ---------- Ringkasan otomatis ----------
  const teksLalu = jenis === "minggu" ? "minggu sebelumnya" : "bulan sebelumnya";
  const pemegangTerbanyak = [...perOrang].sort((a, b) => b.aktif - a.aktif)[0];
  const insight: string[] = [];
  insight.push(
    selesai.length
      ? `${selesai.length} tugas selesai ${P.pendek}${selesaiBerDeadline.length ? `, ${persen(tepat.length, selesaiBerDeadline.length)}% tepat waktu` : ""}. ${bandingkan(selesai.length, selesaiLalu.length, teksLalu)}.`
      : `Belum ada tugas yang selesai ${P.pendek}.`,
  );
  if (terlambat.length) {
    insight.push(
      `${terlambat.length} tugas lewat deadline: ${terlambat.slice(0, 3).map((t) => `${t.judul} (${t.pic ? namaDepan(t.pic.nama) : "-"})`).join(", ")}${terlambat.length > 3 ? `, dan ${terlambat.length - 3} lainnya` : ""}.`,
    );
  }
  if (progMaju) insight.push(`Program paling maju: ${progMaju.g.nama} (${progMaju.p.persen}%).`);
  if (progLambat && progLambat !== progMaju && progLambat.p.persen < 50) {
    insight.push(`Perlu perhatian: ${progLambat.g.nama} baru ${progLambat.p.persen}%${progLambat.telat ? `, ${progLambat.telat} tugas lewat deadline` : ""}.`);
  }
  if (pemegangTerbanyak && pemegangTerbanyak.aktif > 0) {
    const berat = pemegangTerbanyak.aktif >= Math.max(3, rataAktif * 1.5);
    insight.push(
      `Beban kerja terbanyak: ${namaDepan(pemegangTerbanyak.a.nama)} dengan ${pemegangTerbanyak.aktif} tugas aktif${berat ? " — pertimbangkan bagi ulang sebagian tugas." : "."}`,
    );
  }
  if (kontenJadwal.length) {
    insight.push(`Konten tayang ${kontenTayang.length} dari ${kontenJadwal.length} yang dijadwalkan ${P.pendek}.`);
  }
  if (kd && (kd.masuk || kd.aktif)) {
    insight.push(`Kendala peserta: ${kd.masuk} masuk, ${kd.selesai} selesai, ${kd.aktif} masih aktif${kd.lama ? ` (${kd.lama} menunggu ≥3 hari)` : ""}.`);
  }

  const ringkasan = [
    `*Laporan Tim Bestari — ${P.label}*`,
    `• Tugas selesai: ${selesai.length} · Tepat waktu: ${selesaiBerDeadline.length ? persen(tepat.length, selesaiBerDeadline.length) + "%" : "-"} · Lewat deadline: ${terlambat.length}`,
    ...perOrang.map((o) => `• ${namaDepan(o.a.nama)}: ${o.selesai} selesai, ${o.aktif} aktif${o.lewat ? `, ${o.lewat} lewat deadline` : ""}`),
    ...progBerjalan.map((r) => `• ${r.g.nama}: ${r.p.persen}% (${r.p.label})`),
    kontenJadwal.length ? `• Konten tayang: ${kontenTayang.length} dari ${kontenJadwal.length} terjadwal` : null,
    kd ? `• Kendala peserta: ${kd.masuk} masuk, ${kd.selesai} selesai, ${kd.aktif} masih aktif` : null,
  ].filter(Boolean).join("\n");

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Laporan</h1>
          <div className="page-sub">Rekap otomatis dari data tugas, program, konten, dan kendala peserta · <b>{P.label}</b></div>
        </div>
        <div className="lap-aksi no-print">
          <div className="seg" role="tablist" aria-label="Jenis periode">
            {JENIS.map((j) => (
              <Link key={j.id} href={tautan(j.id, 0)} role="tab" aria-selected={jenis === j.id} className={"seg-link" + (jenis === j.id ? " on" : "")}>{j.label}</Link>
            ))}
          </div>
          <div className="lap-geser">
            <Link href={tautan(jenis, geser - 1)} className="btn-garis kotak" aria-label="Periode sebelumnya" title="Periode sebelumnya">‹</Link>
            {geser < 0 ? (
              <>
                <Link href={tautan(jenis, geser + 1)} className="btn-garis kotak" aria-label="Periode berikutnya" title="Periode berikutnya">›</Link>
                <Link href={tautan(jenis, 0)} className="btn-teks">{jenis === "minggu" ? "Minggu ini" : "Bulan ini"}</Link>
              </>
            ) : (
              <span className="btn-garis kotak nonaktif" aria-hidden="true">›</span>
            )}
          </div>
          <TombolCetak />
        </div>
      </header>

      <div className="stat-grid lap-stat">
        <div className="stat">
          <span className="dot" style={{ background: "#2e8b57" }} /><small>Tugas selesai</small><b>{selesai.length}</b>
          <span className="stat-ket">{bandingkan(selesai.length, selesaiLalu.length, teksLalu)}</span>
        </div>
        <div className="stat">
          <span className="dot" style={{ background: "#0f969a" }} /><small>Tepat waktu</small>
          <b>{selesaiBerDeadline.length ? `${persen(tepat.length, selesaiBerDeadline.length)}%` : "-"}</b>
          <span className="stat-ket">{selesaiBerDeadline.length ? `${tepat.length} dari ${selesaiBerDeadline.length} tugas ber-deadline` : "Belum ada tugas ber-deadline yang selesai"}</span>
        </div>
        <div className="stat">
          <span className="dot" style={{ background: "#b0261a" }} /><small>Lewat deadline</small><b>{terlambat.length}</b>
          <span className="stat-ket">dari {deadlineDi.length} tugas yang deadline-nya di periode ini</span>
        </div>
        <div className="stat">
          <span className="dot" style={{ background: "#f79814" }} /><small>Konten tayang</small><b>{kontenTayang.length}</b>
          <span className="stat-ket">{kontenJadwal.length ? `dari ${kontenJadwal.length} yang dijadwalkan` : "Belum ada konten terjadwal"}</span>
        </div>
      </div>

      <div className="grid-dua">
        <section className="card">
          <h2 className="sec-title">Kinerja per orang</h2>
          <p className="muted kecil lap-sub">Tugas selesai {P.pendek} dan tugas yang masih berjalan (sebagai PIC).</p>
          <div className="lap-legenda">
            <span><i style={{ background: "#0f969a" }} />Selesai</span>
            <span><i style={{ background: "#f79814" }} />Masih berjalan</span>
          </div>
          <ul className="lap-orang">
            {perOrang.map((o) => (
              <li key={o.a.id}>
                <div className="lap-orang-head">
                  <Avatar o={o.a} size={28} />
                  <b>{o.a.nama}</b>
                  <span className="muted kecil">{o.tepat} tepat waktu</span>
                </div>
                <div className="lap-bar" title={`${o.a.nama}: ${o.selesai} selesai, ${o.aktif} masih berjalan`}>
                  <span style={{ width: `${(o.selesai / maksBar) * 100}%`, background: "#0f969a" }} />
                  <span style={{ width: `${(o.aktif / maksBar) * 100}%`, background: "#f79814" }} />
                </div>
                <div className="lap-orang-angka kecil">
                  <span><b>{o.selesai}</b> selesai</span>
                  <span><b>{o.aktif}</b> masih berjalan</span>
                  {o.terlambat > 0 && <span className="merah"><b>{o.terlambat}</b> lewat deadline</span>}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="card tabel-wrap">
          <div className="sec-head" style={{ padding: "18px 18px 0" }}><h2>Beban kerja saat ini</h2></div>
          <p className="muted kecil lap-sub" style={{ padding: "0 18px" }}>Tugas yang belum selesai per hari ini (tidak ikut periode). Proses = sedang dikerjakan/review, Penting = prioritas tinggi, ≤ 7 hari = deadline seminggu ke depan.</p>
          <table className="tabel">
            <thead><tr><th>Anggota</th><th title="Semua tugas yang belum selesai">Aktif</th><th title="Status Proses atau Review">Proses</th><th title="Prioritas tinggi">Penting</th><th title="Deadline 7 hari ke depan">≤ 7 hari</th><th title="Sudah lewat deadline">Telat</th></tr></thead>
            <tbody>
              {perOrang.map((o) => (
                <tr key={o.a.id} className={o.aktif >= Math.max(3, rataAktif * 1.5) ? "lap-berat" : ""}>
                  <td><span className="pic-cell"><Avatar o={o.a} size={24} /> {namaDepan(o.a.nama)}</span></td>
                  <td><b>{o.aktif}</b></td>
                  <td>{o.proses}</td>
                  <td>{o.tinggi ? <span style={{ color: INFO_PRIORITAS.tinggi.warna, fontWeight: 700 }}>{o.tinggi}</span> : 0}</td>
                  <td>{o.dekat}</td>
                  <td>{o.lewat ? <span className="dl telat">{o.lewat}</span> : 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <section className="card tabel-wrap">
        <div className="sec-head" style={{ padding: "18px 18px 0" }}>
          <h2>Progres program</h2>
          <Link href="/program" className="kecil no-print" style={{ marginLeft: "auto" }}>Lihat semua program →</Link>
        </div>
        {rProgram.error ? (
          <div style={{ padding: "0 18px 18px" }}><BelumSiap pesan={rProgram.error.message} modul="Program" file="0004_program_konten.sql" /></div>
        ) : progRows.length === 0 ? (
          <p className="muted kecil" style={{ padding: "0 18px 18px" }}>Belum ada program.</p>
        ) : (
          <table className="tabel">
            <thead><tr><th>Program</th><th>PIC</th><th>Status</th><th style={{ minWidth: 180 }}>Progres</th><th>Selesai {P.pendek}</th><th>Lewat deadline</th></tr></thead>
            <tbody>
              {progRows.map(({ g, p, telat, selesaiPeriode }) => (
                <tr key={g.id}>
                  <td><Link href={`/program/${g.id}`} className="judul-link">{g.nama}</Link></td>
                  <td>{g.pic ? <span className="pic-cell"><Avatar o={g.pic} size={22} /> {namaDepan(g.pic.nama)}</span> : "-"}</td>
                  <td><span className={"chip " + INFO_STATUS_PROGRAM[g.status].kelas}>{INFO_STATUS_PROGRAM[g.status].label}</span></td>
                  <td>
                    <span className="progres lap-progres"><span className="bar"><span style={{ width: `${p.persen}%` }} /></span><span className="pct">{p.persen}%</span></span>
                    <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{p.label}</div>
                  </td>
                  <td>{selesaiPeriode}</td>
                  <td>{telat ? <span className="dl telat">{telat}</span> : 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <div className="grid-dua">
        <section className="card">
          <h2 className="sec-title">Tugas selesai per kategori</h2>
          <ul className="bar-list">
            {perKategori.map(({ c, n }) => (
              <li key={c.id}>
                <span>{c.label}</span>
                <span className="bar"><span style={{ width: selesai.length ? `${(n / selesai.length) * 100}%` : 0, background: INFO_KATEGORI[c.id].warna }} /></span>
                <b>{n}</b>
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2 className="sec-title">Konten tayang per platform</h2>
          <ul className="bar-list">
            {perPlatform.map(({ p, n, jadwal }) => (
              <li key={p.id} title={`${p.label}: ${n} tayang dari ${jadwal} terjadwal`}>
                <span>{p.label}</span>
                <span className="bar"><span style={{ width: kontenTayang.length ? `${(n / kontenTayang.length) * 100}%` : 0 }} /></span>
                <b>{n}</b>
              </li>
            ))}
          </ul>
          <p className="muted kecil" style={{ margin: "12px 0 0" }}>Dihitung dari konten berstatus Tayang dengan tanggal tayang di periode ini.</p>
        </section>
      </div>

      <div className="grid-dua">
        <section className="card">
          <div className="sec-head">
            <h2>Kendala peserta</h2>
            {kd && P.berjalan && (
              <Link href={`/kendala/laporan?periode=${jenis}`} className="kecil no-print" style={{ marginLeft: "auto" }}>Laporan lengkap →</Link>
            )}
          </div>
          {kd ? (
            <div className="lap-mini">
              <div><small>Masuk</small><b>{kd.masuk}</b></div>
              <div><small>Selesai</small><b>{kd.selesai}</b></div>
              <div><small>Masih aktif</small><b>{kd.aktif}</b></div>
              <div><small>Menunggu ≥ 3 hari</small><b className={kd.lama ? "merah" : ""}>{kd.lama}</b></div>
              {kd.belum > 0 && <p className="muted kecil" style={{ gridColumn: "1 / -1", margin: 0 }}>{kd.belum} kendala belum diteruskan ke siapa pun.</p>}
            </div>
          ) : (
            <p className="muted kecil">Data kendala peserta belum tersedia.</p>
          )}
        </section>

        <section className="card">
          <h2 className="sec-title">Tugas lewat deadline (per hari ini)</h2>
          {daftarTelat.length === 0 ? (
            <p className="muted kecil">Tidak ada tugas yang lewat deadline. Mantap! 🎉</p>
          ) : (
            <ul className="daftar-lama">
              {daftarTelat.slice(0, 8).map((t) => (
                <li key={t.id}>
                  <Link href={`/tugas/${t.id}`} className="judul-link">{t.judul}</Link>
                  <span className="muted kecil"> · {t.pic ? namaDepan(t.pic.nama) : "-"} · deadline {formatTanggal(t.deadline!)} · </span>
                  <span className="dl telat">telat {selisihHari(t.deadline!, hariIni)} hari</span>
                </li>
              ))}
              {daftarTelat.length > 8 && <li className="muted kecil">dan {daftarTelat.length - 8} lainnya</li>}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <div className="sec-head">
          <h2>Ringkasan otomatis</h2>
          <span className="no-print" style={{ marginLeft: "auto" }}><TombolSalin teks={ringkasan} label="Salin untuk rekap Jumat" /></span>
        </div>
        <ul className="lap-insight">
          {insight.map((t) => <li key={t}>{t}</li>)}
        </ul>
        <p className="muted kecil no-print" style={{ margin: "14px 0 0" }}>
          Tombol salin menghasilkan teks rapi untuk ditempel ke rapat Jumat atau chat tim. Kirim otomatis lewat email tiap Jumat akan aktif di modul notifikasi.
        </p>
      </section>

      <RealtimeRefresh tabel={["tugas", "program", "konten", "kendala_peserta"]} />
    </>
  );
}
