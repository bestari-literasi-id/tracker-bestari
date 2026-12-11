import Link from "next/link";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import BelumSiap from "@/components/tugas/BelumSiap";
import { Avatar } from "@/components/tugas/Avatar";
import TombolLanjut from "@/components/dashboard/TombolLanjut";
import { createClient } from "@/lib/supabase/server";
import { getSaya } from "@/lib/anggota";
import { hariIni as teksHariIni, sapaan } from "@/lib/tanggal";
import {
  INFO_KATEGORI, LABEL_STATUS, formatTanggal, hariIniISO, infoDeadline, statusBerikutnya, bolehSelesai,
  type Orang,
} from "@/lib/tugas";
import { SELECT_PROGRAM, SELECT_KONTEN, formatRentang, progresProgram, type KontenRingkas, type ProgramRingkas } from "@/lib/program";
import {
  INFO_JENIS, SELECT_AGENDA, namaHari, susunItem, tambahHari,
  type AgendaBaris, type ProgramKalender, type TahapanKalender, type TugasKalender,
} from "@/lib/kalender";
import { INFO_KATEGORI_KENDALA, seninIni, umurHari, type KategoriKendala, type StatusKendala } from "@/lib/kendala";
import { bandingkan, persen, tanggalWIB } from "@/lib/laporan";
import {
  SELECT_RIWAYAT, SELECT_TUGAS_DASH, kalimatAktivitas, urutMendesak, waktuRelatif,
  type BarisRiwayat, type TugasDash,
} from "@/lib/dashboard";

export const metadata = { title: "Dashboard · Tracker Tim Bestari" };

type PengumumanDash = {
  id: string; judul: string; isi: string | null; berlaku_sampai: string | null; dibuat_pada: string; pembuat: Orang | null;
};
type KendalaDash = {
  id: string; nama_peserta: string; kategori: KategoriKendala; status: StatusKendala; mendesak: boolean;
  dilaporkan_pada: string; diteruskan_ke: string | null;
};
type AnggotaDash = Orang & { bidang: string | null };

const namaDepan = (n: string) => n.split(" ")[0];
const HARI_PENDEK = ["MIN", "SEN", "SEL", "RAB", "KAM", "JUM", "SAB"];

export default async function Dashboard() {
  const { saya, adaProfil } = await getSaya();
  const hariIni = hariIniISO();
  const senin = seninIni(hariIni);
  const minggu = tambahHari(senin, 6);
  const seninLalu = tambahHari(senin, -7);
  const akhir7 = tambahHari(hariIni, 6);
  const lusa = tambahHari(hariIni, 2);

  const supabase = await createClient();
  const [rAnggota, rTugas, rPeng, rProgram, rKontenMinggu, rKendala, rRiwayat, rKonten7, rProgram7, rTahapan7, rAgenda7] =
    await Promise.all([
      supabase.from("anggota").select("id, nama, warna, bidang").eq("aktif", true).order("nama"),
      supabase.from("tugas").select(SELECT_TUGAS_DASH).is("diarsipkan_pada", null),
      supabase
        .from("pengumuman")
        .select("id, judul, isi, berlaku_sampai, dibuat_pada, pembuat:anggota!pengumuman_dibuat_oleh_fkey(id, nama, warna)")
        .is("diarsipkan_pada", null)
        .eq("disematkan", true)
        .or(`berlaku_sampai.is.null,berlaku_sampai.gte.${hariIni}`)
        .order("dibuat_pada", { ascending: false })
        .limit(3),
      supabase.from("program").select(SELECT_PROGRAM).is("diarsipkan_pada", null).neq("status", "selesai")
        .order("tanggal_selesai", { ascending: true, nullsFirst: false }),
      supabase.from("konten").select("id, status").is("diarsipkan_pada", null).gte("tanggal_tayang", senin).lte("tanggal_tayang", minggu),
      supabase
        .from("kendala_peserta")
        .select("id, nama_peserta, kategori, status, mendesak, dilaporkan_pada, diteruskan_ke")
        .is("diarsipkan_pada", null)
        .neq("status", "selesai")
        .order("dilaporkan_pada", { ascending: true }),
      supabase.from("riwayat_aktivitas").select(SELECT_RIWAYAT).order("waktu", { ascending: false }).limit(8),
      supabase.from("konten").select(SELECT_KONTEN).is("diarsipkan_pada", null).gte("tanggal_tayang", hariIni).lte("tanggal_tayang", akhir7),
      supabase
        .from("program")
        .select("id, nama, status, tanggal_mulai, tanggal_selesai, pic:anggota!program_pic_id_fkey(id, nama, warna)")
        .is("diarsipkan_pada", null)
        .or(`and(tanggal_mulai.gte.${hariIni},tanggal_mulai.lte.${akhir7}),and(tanggal_selesai.gte.${hariIni},tanggal_selesai.lte.${akhir7})`),
      supabase
        .from("program_tahapan")
        .select(
          "id, nama, tanggal_mulai, tanggal_selesai, selesai," +
            " program:program!program_tahapan_program_id_fkey(id, nama, diarsipkan_pada, pic:anggota!program_pic_id_fkey(id, nama, warna))",
        )
        .or(`and(tanggal_mulai.gte.${hariIni},tanggal_mulai.lte.${akhir7}),and(tanggal_mulai.is.null,tanggal_selesai.gte.${hariIni},tanggal_selesai.lte.${akhir7})`),
      supabase
        .from("agenda")
        .select(SELECT_AGENDA)
        .is("diarsipkan_pada", null)
        .lte("tanggal", akhir7)
        .or(`ulang.eq.mingguan,tanggal.gte.${hariIni}`),
    ]);

  const anggota = (rAnggota.data as AnggotaDash[] | null) ?? [];
  const tugas = (rTugas.data as unknown as TugasDash[] | null) ?? [];
  const pengumuman = (rPeng.data as unknown as PengumumanDash[] | null) ?? [];
  const program = (rProgram.data as unknown as ProgramRingkas[] | null) ?? [];
  const kontenMinggu = (rKontenMinggu.data as { id: string; status: string }[] | null) ?? [];
  const kendala = rKendala.error ? null : ((rKendala.data as unknown as KendalaDash[] | null) ?? []);
  const riwayat = (rRiwayat.data as unknown as BarisRiwayat[] | null) ?? [];

  // ---------- Tugas saya ----------
  const aktif = tugas.filter((t) => t.status !== "selesai");
  const punyaSaya = (t: TugasDash) => t.pic_id === saya.id || t.kolaborator.some((k) => k.anggota_id === saya.id);
  const aktifSaya = aktif.filter(punyaSaya).sort(urutMendesak);
  const mendesak = aktifSaya.filter(
    (t) => (t.deadline && t.deadline <= lusa) || t.status === "proses" || t.status === "review",
  );
  const daftarSaya = (mendesak.length ? mendesak : aktifSaya).slice(0, 6);
  const sisaSaya = aktifSaya.length - daftarSaya.length;
  const selesaiSayaHariIni = tugas.filter(
    (t) => t.pic_id === saya.id && t.status === "selesai" && t.selesai_pada && tanggalWIB(t.selesai_pada) === hariIni,
  ).length;

  // ---------- Kartu angka (tim) ----------
  const tglSelesai = (t: TugasDash) => (t.status === "selesai" && t.selesai_pada ? tanggalWIB(t.selesai_pada) : null);
  const selesaiAntara = (a: string, b: string) =>
    tugas.filter((t) => { const s = tglSelesai(t); return !!s && s >= a && s <= b; });
  const selesaiMinggu = selesaiAntara(senin, minggu);
  const selesaiMingguLalu = selesaiAntara(seninLalu, tambahHari(senin, -1));
  const telat = aktif.filter((t) => t.deadline && t.deadline < hariIni).sort(urutMendesak);
  const hitungStatus = (s: string) => aktif.filter((t) => t.status === s).length;
  const kontenTayang = kontenMinggu.filter((k) => k.status === "tayang").length;

  // ---------- Progres tim (minggu ini) ----------
  const tim = anggota.map((a) => {
    const milik = tugas.filter((t) => t.pic_id === a.id);
    const aktifA = milik.filter((t) => t.status !== "selesai");
    const selesaiA = selesaiMinggu.filter((t) => t.pic_id === a.id);
    // Target minggu ini = tugas aktif yang deadline-nya sampai hari Minggu (termasuk yang telat) + tugas yang selesai minggu ini
    const targetAktif = aktifA.filter((t) => t.deadline && t.deadline <= minggu);
    const total = targetAktif.length + selesaiA.length;
    return {
      a,
      aktif: aktifA.length,
      telat: aktifA.filter((t) => t.deadline && t.deadline < hariIni).length,
      selesai: selesaiA.length,
      total,
      pct: persen(selesaiA.length, total),
    };
  });

  // ---------- Program ----------
  const progRows = program.map((g) => ({ g, p: progresProgram(g.tugas) })).slice(0, 5);

  // ---------- Kendala ----------
  const kendalaSaya = kendala?.filter((k) => k.diteruskan_ke === saya.id) ?? [];
  const kendalaBelumDiteruskan = kendala?.filter((k) => k.status === "baru") ?? [];

  // ---------- Agenda 7 hari ----------
  const agenda = susunItem({
    awal: hariIni,
    akhir: akhir7,
    tugas: aktif
      .filter((t) => t.deadline && t.deadline >= hariIni && t.deadline <= akhir7)
      .map((t) => ({ id: t.id, judul: t.judul, deadline: t.deadline!, status: t.status, pic: t.pic }) as TugasKalender),
    konten: (rKonten7.data as unknown as KontenRingkas[] | null) ?? [],
    program: (rProgram7.data as unknown as ProgramKalender[] | null) ?? [],
    tahapan: (rTahapan7.data as unknown as TahapanKalender[] | null) ?? [],
    agenda: (rAgenda7.data as unknown as AgendaBaris[] | null) ?? [],
  }).filter((i) => !i.selesai);
  const agendaTampil = agenda.slice(0, 8);

  return (
    <>
      <header className="page-head">
        <div>
          <div className="page-date">{teksHariIni()}</div>
          <h1 className="page-title">{sapaan()}, {namaDepan(saya.nama)} 👋</h1>
          <div className="page-sub">{saya.bidang ?? "Tim Bestari Literasi Indonesia"}</div>
        </div>
        <div className="head-aksi">
          <Link href="/tugas/baru" className="btn-oranye">+ Tugas baru</Link>
        </div>
      </header>

      {!adaProfil && (
        <div className="alert">
          Profil kamu belum terdaftar di tabel anggota. Hubungi Admin supaya nama dan peranmu diatur.
        </div>
      )}
      {rTugas.error && <BelumSiap pesan={rTugas.error.message} modul="Tugas" file="0003_tugas.sql" />}

      {/* ---------- Pengumuman ---------- */}
      {pengumuman.length > 0 ? (
        <section className="dash-peng" aria-label="Pengumuman disematkan">
          <svg className="dash-peng-ikon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 17v5M9 3h6l-1 6 4 4H6l4-4z" /></svg>
          <div className="dash-peng-isi">
            {pengumuman.map((p, i) => (
              <div key={p.id} className={i === 0 ? "utama" : "lain"}>
                <div className="dash-peng-meta">
                  Pengumuman disematkan{p.pembuat ? ` · dari ${namaDepan(p.pembuat.nama)}` : ""}
                  {p.berlaku_sampai ? ` · sampai ${formatTanggal(p.berlaku_sampai)}` : ""}
                </div>
                <div className="dash-peng-judul">{p.judul}</div>
                {i === 0 && p.isi && <p className="dash-peng-teks">{p.isi}</p>}
              </div>
            ))}
          </div>
          <Link href="/diskusi/pengumuman" className="dash-peng-link">Lihat semua</Link>
        </section>
      ) : (
        !rPeng.error && (
          <section className="card dash-peng-kosong">
            <span className="muted">Belum ada pengumuman yang disematkan.</span>
            <Link href="/diskusi/pengumuman" className="kecil">Buat pengumuman →</Link>
          </section>
        )
      )}

      {/* ---------- Kartu angka ---------- */}
      <div className="stat-grid">
        <Link href="/tugas" className="stat dash-stat">
          <span className="dot" style={{ background: "var(--text)" }} /><small>Tugas aktif tim</small><b>{aktif.length}</b>
          <span className="stat-ket">{hitungStatus("todo")} To Do · {hitungStatus("proses")} Proses · {hitungStatus("review")} Review</span>
        </Link>
        <Link href="/laporan" className="stat dash-stat">
          <span className="dot" style={{ background: "#0f969a" }} /><small>Selesai minggu ini</small><b className="teal">{selesaiMinggu.length}</b>
          <span className="stat-ket">{bandingkan(selesaiMinggu.length, selesaiMingguLalu.length, "minggu lalu")}</span>
        </Link>
        <Link href="/tugas" className="stat dash-stat">
          <span className="dot" style={{ background: "#b0261a" }} /><small>Lewat deadline</small><b className={telat.length ? "merah" : ""}>{telat.length}</b>
          <span className="stat-ket">{telat.length ? `${telat[0].judul}${telat.length > 1 ? ` +${telat.length - 1} lainnya` : ""}` : "Aman, tidak ada yang telat"}</span>
        </Link>
        <Link href="/konten" className="stat dash-stat">
          <span className="dot" style={{ background: "#f79814" }} /><small>Konten tayang minggu ini</small><b>{kontenTayang}</b>
          <span className="stat-ket">{kontenMinggu.length ? `dari ${kontenMinggu.length} yang dijadwalkan` : "Belum ada konten terjadwal"}</span>
        </Link>
      </div>

      {/* ---------- Tugas saya + kendala ---------- */}
      <div className="dash-atas">
        <section className="card">
          <div className="sec-head">
            <h2>{mendesak.length || !aktifSaya.length ? "Tugas Saya Hari Ini" : "Tugas Saya Berikutnya"}</h2>
            <Link href="/tugas-saya" className="kecil" style={{ marginLeft: "auto" }}>Buka Tugas Saya →</Link>
          </div>
          <p className="muted kecil dash-sub">
            {aktifSaya.length
              ? mendesak.length
                ? "Yang lewat deadline, deadline sampai lusa, atau sedang kamu kerjakan."
                : "Tidak ada yang mendesak. Ini tugas aktifmu berikutnya."
              : "Kamu tidak punya tugas aktif."}
            {selesaiSayaHariIni > 0 && <> · <b className="hijau">{selesaiSayaHariIni} selesai hari ini</b> 🎉</>}
          </p>
          {daftarSaya.length === 0 ? (
            <div className="dash-kosong">Semua beres! Ambil napas dulu, atau buat tugas baru. ☕</div>
          ) : (
            <ul className="dash-tugas">
              {daftarSaya.map((t) => {
                const dl = infoDeadline(t.deadline, t.status);
                const kat = INFO_KATEGORI[t.kategori];
                const ke = statusBerikutnya(t);
                const bisa = ke && (ke !== "selesai" || bolehSelesai(t, saya.id));
                return (
                  <li key={t.id}>
                    <div className="dash-tugas-utama">
                      <Link href={`/tugas/${t.id}`} className="judul-link">{t.judul}</Link>
                      <div className="dash-tugas-meta">
                        <span className="chip" style={{ background: kat.bg, color: kat.warna }}>{kat.label}</span>
                        <span className={"dl " + dl.kelas}>{dl.teks}</span>
                        <span className="muted kecil">{LABEL_STATUS[t.status]}{t.progres > 0 ? ` · ${t.progres}%` : ""}</span>
                        {t.pic_id !== saya.id && t.pic && <span className="muted kecil">· kolaborator (PIC {namaDepan(t.pic.nama)})</span>}
                      </div>
                    </div>
                    {bisa && ke && <TombolLanjut id={t.id} ke={ke} />}
                  </li>
                );
              })}
            </ul>
          )}
          {sisaSaya > 0 && (
            <p className="muted kecil" style={{ margin: "10px 0 0" }}>
              Masih ada {sisaSaya} tugas aktif lain. <Link href="/tugas-saya">Lihat semua</Link>
            </p>
          )}
        </section>

        <div className="dash-kanan">
        <section className="card">
          <div className="sec-head">
            <h2>Kendala untukmu</h2>
            <Link href="/kendala?untuk=saya" className="kecil" style={{ marginLeft: "auto" }}>Buka →</Link>
          </div>
          {kendala === null ? (
            <p className="muted kecil">Data kendala peserta belum tersedia.</p>
          ) : kendalaSaya.length === 0 ? (
            <div className="dash-kosong">Tidak ada kendala peserta yang diteruskan ke kamu. 👍</div>
          ) : (
            <ul className="daftar-mini">
              {kendalaSaya.slice(0, 4).map((k) => {
                const umur = umurHari(k.dilaporkan_pada, hariIni);
                return (
                  <li key={k.id}>
                    <Link href={`/kendala/${k.id}`} className="judul-link">
                      {k.nama_peserta}
                      {k.mendesak && <span className="chip-mendesak">Mendesak</span>}
                    </Link>
                    <span className="muted kecil">{INFO_KATEGORI_KENDALA[k.kategori]?.label ?? k.kategori}</span>
                    <span className={"dl " + (umur >= 3 ? "telat" : k.status === "diteruskan" ? "dekat" : "aman")}>
                      {k.status === "diteruskan" ? "Belum ditangani" : "Ditangani"}{umur > 0 ? ` · ${umur} hr` : ""}
                    </span>
                  </li>
                );
              })}
              {kendalaSaya.length > 4 && <li className="muted kecil">dan {kendalaSaya.length - 4} lainnya</li>}
            </ul>
          )}
          {kendalaBelumDiteruskan.length > 0 && (
            <p className="dash-catatan kecil">
              <b>{kendalaBelumDiteruskan.length}</b> kendala baru belum diteruskan ke siapa pun.{" "}
              <Link href="/kendala">Cek di Kendala Peserta</Link>
            </p>
          )}
        </section>

        <section className="card dash-pintas">
          <h2 className="sec-title">Pintasan cepat</h2>
          <div className="pintas-grid">
            <Link href="/tugas/baru" className="pintas"><span aria-hidden="true">✅</span>Tugas baru</Link>
            <Link href="/kendala/baru" className="pintas"><span aria-hidden="true">🙋</span>Catat kendala</Link>
            <Link href="/konten/baru" className="pintas"><span aria-hidden="true">🎬</span>Konten baru</Link>
            <Link href="/kalender/agenda/baru" className="pintas"><span aria-hidden="true">📅</span>Agenda baru</Link>
          </div>
        </section>
        </div>
      </div>

      {/* ---------- Progres ---------- */}
      <div className="grid-dua">
        <section className="card">
          <h2 className="sec-title">Progres tim minggu ini</h2>
          <p className="muted kecil dash-sub">Tugas yang selesai dari target minggu ini (deadline s/d Minggu, {formatTanggal(minggu)}).</p>
          <ul className="dash-tim">
            {tim.map((o) => (
              <li key={o.a.id}>
                <Avatar o={o.a} size={40} />
                <div className="dash-tim-isi">
                  <div className="dash-tim-baris">
                    <b>{o.a.nama}</b>
                    <span className="muted kecil">{o.aktif} tugas aktif{o.telat ? <> · <span className="merah">{o.telat} telat</span></> : ""}</span>
                  </div>
                  <div className="muted kecil">{o.a.bidang ?? "-"}</div>
                  <span className="progres dash-bar"><span className="bar"><span style={{ width: `${o.pct}%` }} /></span></span>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {o.total ? `${o.selesai} dari ${o.total} tugas minggu ini selesai` : "Belum ada target minggu ini"}
                  </div>
                </div>
                <b className="dash-pct">{o.total ? `${o.pct}%` : "-"}</b>
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <div className="sec-head">
            <h2>Progres program</h2>
            <Link href="/program" className="kecil" style={{ marginLeft: "auto" }}>Semua program →</Link>
          </div>
          {rProgram.error ? (
            <BelumSiap pesan={rProgram.error.message} modul="Program" file="0004_program_konten.sql" />
          ) : progRows.length === 0 ? (
            <div className="dash-kosong">Belum ada program yang berjalan. <Link href="/program/baru">Buat program</Link></div>
          ) : (
            <ul className="dash-prog">
              {progRows.map(({ g, p }) => (
                <li key={g.id}>
                  <div className="dash-tim-baris">
                    <Link href={`/program/${g.id}`} className="judul-link">{g.nama}</Link>
                    <b>{p.persen}%</b>
                  </div>
                  <div className="muted" style={{ fontSize: 12, margin: "2px 0 6px" }}>
                    {g.pic ? `PIC ${namaDepan(g.pic.nama)} · ` : ""}{p.label} · {formatRentang(g.tanggal_mulai, g.tanggal_selesai)}
                  </div>
                  <span className="progres dash-bar"><span className="bar"><span style={{ width: `${p.persen}%` }} /></span></span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* ---------- Agenda & aktivitas ---------- */}
      <div className="grid-dua">
        <section className="card">
          <div className="sec-head">
            <h2>Agenda 7 hari ke depan</h2>
            <Link href="/kalender" className="kecil" style={{ marginLeft: "auto" }}>Kalender →</Link>
          </div>
          {agendaTampil.length === 0 ? (
            <div className="dash-kosong">Belum ada jadwal seminggu ke depan.</div>
          ) : (
            <ul className="dash-agenda">
              {agendaTampil.map((it) => {
                const j = INFO_JENIS[it.jenis];
                const isi = (
                  <>
                    <span className={"dash-tgl" + (it.tanggal === hariIni ? " kini" : "")}>
                      <small>{HARI_PENDEK[new Date(it.tanggal + "T00:00:00Z").getUTCDay()]}</small>
                      <b>{Number(it.tanggal.slice(8))}</b>
                    </span>
                    <span className="dash-agenda-isi">
                      <b>{it.judul}</b>
                      <span className="muted kecil">
                        {[it.tanggal === hariIni ? "Hari ini" : namaHari(it.tanggal), it.jam !== "Seharian" ? it.jam : null, it.tempat, it.orang ? namaDepan(it.orang.nama) : "Semua tim"]
                          .filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <span className="chip" style={{ background: j.latar, color: j.id === "rapat" ? "#084c50" : j.warna }}>{j.label === "Agenda & rapat" ? "Agenda" : j.label}</span>
                  </>
                );
                const href = it.href ?? (it.agendaId ? `/kalender/agenda/${it.agendaId}` : null);
                return <li key={it.key}>{href ? <Link href={href} className="dash-agenda-link">{isi}</Link> : <div className="dash-agenda-link">{isi}</div>}</li>;
              })}
            </ul>
          )}
          {agenda.length > agendaTampil.length && (
            <p className="muted kecil" style={{ margin: "10px 0 0" }}>dan {agenda.length - agendaTampil.length} jadwal lain di <Link href="/kalender">Kalender</Link></p>
          )}
        </section>

        <section className="card">
          <h2 className="sec-title">Aktivitas terbaru</h2>
          {riwayat.length === 0 ? (
            <div className="dash-kosong">Belum ada aktivitas.</div>
          ) : (
            <ul className="dash-akt">
              {riwayat.map((r) => {
                const k = kalimatAktivitas(r);
                return (
                  <li key={r.id}>
                    {r.pelaku ? <Avatar o={r.pelaku} size={32} /> : <span className="avatar" style={{ width: 32, height: 32, background: "#8a9597" }}>?</span>}
                    <div>
                      <div>
                        <b>{r.pelaku ? namaDepan(r.pelaku.nama) : "Sistem"}</b> {k.kata}{" "}
                        {k.href ? <Link href={k.href} className="judul-link">{k.objek}</Link> : <b>{k.objek}</b>}
                      </div>
                      <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{waktuRelatif(r.waktu)}</div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <RealtimeRefresh tabel={["tugas", "program", "konten", "kendala_peserta", "pengumuman", "agenda"]} />
    </>
  );
}
