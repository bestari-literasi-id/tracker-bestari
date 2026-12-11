"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  INFO_JENIS, JENIS, NAMA_HARI_PENDEK, formatTanggalPanjang, namaHari,
  type AgendaBaris, type ItemKalender, type JenisItem,
} from "@/lib/kalender";
import { formatJam, type infoBulan } from "@/lib/program";
import type { Orang } from "@/lib/tugas";

type Bulan = ReturnType<typeof infoBulan>;

export default function KalenderTim({
  bulan, hariIni, besok, item, anggota, rutin,
}: {
  bulan: Bulan; hariIni: string; besok: string; item: ItemKalender[]; anggota: Orang[]; rutin: AgendaBaris[];
}) {
  const [jenis, setJenis] = useState<JenisItem | "">("");
  const [orang, setOrang] = useState<string>("");
  const [pilih, setPilih] = useState<ItemKalender | null>(null);
  const [hariDibuka, setHariDibuka] = useState<string | null>(null);

  useEffect(() => {
    if (!pilih && !hariDibuka) return;
    const tutup = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (pilih) setPilih(null);
      else setHariDibuka(null);
    };
    window.addEventListener("keydown", tutup);
    return () => window.removeEventListener("keydown", tutup);
  }, [pilih, hariDibuka]);

  const tampil = item.filter(
    (i) =>
      (!jenis || i.jenis === jenis || (jenis === "rapat" && i.jenis === "libur")) &&
      (!orang || !i.orang || i.orang.id === orang),
  );
  const bulanIni = tampil.filter((i) => i.tanggal >= bulan.awal && i.tanggal <= bulan.akhir);
  const dekat = tampil.filter((i) => i.tanggal === hariIni || i.tanggal === besok);

  const pad = (n: number) => String(n).padStart(2, "0");
  const sel: { tgl: number | null; iso: string | null }[] = [];
  for (let i = 0; i < bulan.hariPertama; i++) sel.push({ tgl: null, iso: null });
  for (let d = 1; d <= bulan.jmlHari; d++) sel.push({ tgl: d, iso: `${bulan.tahun}-${pad(bulan.bulan)}-${pad(d)}` });
  while (sel.length % 7) sel.push({ tgl: null, iso: null });

  return (
    <>
      <div className="toolbar">
        <div className="pill-row" role="group" aria-label="Saring jenis jadwal">
          <button className={"pill" + (jenis === "" ? " on" : "")} onClick={() => setJenis("")}>Semua</button>
          {JENIS.filter((j) => j.id !== "libur").map((j) => (
            <button key={j.id} className={"pill" + (jenis === j.id ? " on" : "")} onClick={() => setJenis(j.id)}>
              <i className="sdot" style={{ background: j.warna }} /> {j.label}
            </button>
          ))}
        </div>
        <div className="pill-row" role="group" aria-label="Saring orang">
          <button className={"pill" + (orang === "" ? " on" : "")} onClick={() => setOrang("")}>Semua orang</button>
          {anggota.map((a) => (
            <button key={a.id} className={"pill" + (orang === a.id ? " on" : "")} onClick={() => setOrang(a.id)}>
              <i className="sdot" style={{ background: a.warna }} /> {a.nama.split(" ")[0]}
            </button>
          ))}
        </div>
      </div>

      <div className="kalt-wrap">
        <section className="card kal-card">
          <div className="kal-head">
            <Link href={`/kalender?bulan=${bulan.sebelum}`} className="btn-garis kotak" aria-label="Bulan sebelumnya">‹</Link>
            <h2>{bulan.label}</h2>
            <Link href={`/kalender?bulan=${bulan.sesudah}`} className="btn-garis kotak" aria-label="Bulan berikutnya">›</Link>
            {hariIni.slice(0, 7) !== `${bulan.tahun}-${pad(bulan.bulan)}` && (
              <Link href="/kalender" className="btn-teks">Bulan ini</Link>
            )}
            <div className="kal-legend">
              {JENIS.map((j) => (
                <span key={j.id}><i style={{ background: j.warna }} />{j.label}</span>
              ))}
            </div>
          </div>

          <div className="kal-grid" role="grid" aria-label={`Kalender tim ${bulan.label}`}>
            {NAMA_HARI_PENDEK.map((h) => <div key={h} className="kal-hari">{h}</div>)}
            {sel.map((c, i) => {
              const isi = c.iso ? bulanIni.filter((x) => x.tanggal === c.iso) : [];
              const libur = isi.some((x) => x.jenis === "libur");
              return (
                <div
                  key={i}
                  className={"kal-sel" + (c.tgl ? "" : " luar") + (c.iso === hariIni ? " hari-ini" : "") + (libur || i % 7 === 6 ? " libur" : "")}
                >
                  {c.tgl && (
                    <div className="kal-tgl">
                      <span className="num">{c.tgl}</span>
                      <Link href={`/kalender/agenda/baru?tanggal=${c.iso}`} className="kal-plus" aria-label={`Tambah agenda tanggal ${c.tgl}`} title="Tambah agenda">+</Link>
                    </div>
                  )}
                  {(isi.length > MAKS_CHIP ? isi.slice(0, MAKS_CHIP - 1) : isi).map((x) => (
                    <Chip key={x.key} x={x} onClick={() => setPilih(x)} />
                  ))}
                  {isi.length > MAKS_CHIP && (
                    <button type="button" className="kal-lagi" onClick={() => setHariDibuka(c.iso)}>
                      +{isi.length - (MAKS_CHIP - 1)} lainnya
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Tampilan HP: daftar per tanggal */}
          <div className="kalt-hp">
            {bulanIni.length === 0 && <p className="muted">Belum ada jadwal di bulan ini.</p>}
            {kelompok(bulanIni).map(([tgl, xs]) => (
              <div key={tgl} className="kalt-hari">
                <div className={"kalt-tgl" + (tgl === hariIni ? " on" : "")}>{formatTanggalPanjang(tgl)}</div>
                {xs.map((x) => <Baris key={x.key} x={x} onClick={() => setPilih(x)} />)}
              </div>
            ))}
          </div>
        </section>

        <aside className="kalt-samping">
          <section className="card">
            <h2 className="sec-title">Hari ini &amp; besok</h2>
            <div className="muted kecil" style={{ marginBottom: 8 }}>
              {namaHari(hariIni)}–{namaHari(besok)}, {formatTanggalPanjang(hariIni).split(", ")[1]}
            </div>
            {dekat.length === 0 && <p className="muted kecil">Tidak ada jadwal. Saatnya nyicil tugas 💪</p>}
            {dekat.map((x) => <Baris key={x.key} x={x} onClick={() => setPilih(x)} tampilHari={x.tanggal === besok ? "Besok" : "Hari ini"} />)}
          </section>

          <section className="card">
            <h2 className="sec-title">Ritme mingguan</h2>
            <ul className="kalt-ritme">
              {rutin.map((a) => (
                <li key={a.id}>
                  <b>{namaHari(a.tanggal)}{a.jam_mulai ? " " + formatJam(a.jam_mulai) : ""}</b> · {a.judul}
                </li>
              ))}
              <li><b>Setiap hari</b> · Update status tugas</li>
            </ul>
            <Link href="/kalender/agenda/baru?ulang=mingguan" className="btn-teks">+ Tambah agenda rutin</Link>
          </section>
        </aside>
      </div>

      {hariDibuka && !pilih && (
        <div className="modal-latar" onClick={() => setHariDibuka(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label={`Jadwal ${formatTanggalPanjang(hariDibuka)}`} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2 style={{ flex: 1, margin: 0 }}>{formatTanggalPanjang(hariDibuka)}</h2>
              <button className="btn-garis kotak" aria-label="Tutup" onClick={() => setHariDibuka(null)} autoFocus>×</button>
            </div>
            <div>
              {bulanIni.filter((x) => x.tanggal === hariDibuka).map((x) => (
                <Baris key={x.key} x={x} onClick={() => setPilih(x)} />
              ))}
            </div>
          </div>
        </div>
      )}
      {pilih && <Detail x={pilih} tutup={() => setPilih(null)} />}
    </>
  );
}

/** Maksimal chip per sel kalender; sisanya jadi "+N lainnya". */
const MAKS_CHIP = 3;

function kelompok(xs: ItemKalender[]) {
  const m = new Map<string, ItemKalender[]>();
  for (const x of xs) m.set(x.tanggal, [...(m.get(x.tanggal) ?? []), x]);
  return [...m.entries()];
}

function Chip({ x, onClick }: { x: ItemKalender; onClick: () => void }) {
  const j = INFO_JENIS[x.jenis];
  return (
    <button
      type="button"
      className={"kitem" + (x.selesai ? " beres" : "")}
      style={{ background: j.latar, borderLeftColor: x.orang?.warna ?? "var(--muted)" }}
      onClick={onClick}
      title={`${j.label}: ${x.judul}${x.jam !== "Seharian" ? " · " + x.jam : ""} · ${x.orang?.nama ?? "Semua tim"}`}
    >
      <i className="sdot" style={{ background: j.warna }} />
      <span className="ctitle">
        {x.jam !== "Seharian" && x.jenis === "rapat" && <b className="cjam">{x.jam.split("–")[0]}</b>}
        {x.judul}
      </span>
    </button>
  );
}

function Baris({ x, onClick, tampilHari }: { x: ItemKalender; onClick: () => void; tampilHari?: string }) {
  const j = INFO_JENIS[x.jenis];
  return (
    <button type="button" className={"kbaris" + (x.selesai ? " beres" : "")} onClick={onClick}>
      <i className="sdot" style={{ background: j.warna, marginTop: 6 }} />
      <span className="kbaris-isi">
        <b>{x.judul}</b>
        <span className="muted kecil">
          {[tampilHari, j.label, x.jam, x.orang?.nama ?? "Semua tim"].filter(Boolean).join(" · ")}
        </span>
      </span>
    </button>
  );
}

function Detail({ x, tutup }: { x: ItemKalender; tutup: () => void }) {
  const j = INFO_JENIS[x.jenis];
  return (
    <div className="modal-latar" onClick={tutup}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={`Detail ${j.label}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div style={{ flex: 1, minWidth: 0 }}>
            <span className="chip polos" style={{ background: j.latar, color: "var(--text)" }}>
              <i className="sdot" style={{ background: j.warna }} /> {j.label}
            </span>
            <h2>{x.judul}</h2>
          </div>
          <button className="btn-garis kotak" aria-label="Tutup" onClick={tutup} autoFocus>×</button>
        </div>
        <dl className="modal-info">
          <dt>Tanggal</dt><dd>{formatTanggalPanjang(x.tanggal)}</dd>
          <dt>Waktu</dt><dd>{x.jam}</dd>
          <dt>Siapa</dt><dd>{x.orang ? x.orang.nama : "Semua tim"}</dd>
          {x.tempat && (<><dt>Tempat</dt><dd>{/^https?:\/\//i.test(x.tempat) ? <a href={x.tempat} target="_blank" rel="noopener noreferrer">{x.tempat}</a> : x.tempat}</dd></>)}
          <dt>Keterangan</dt><dd>{x.sub}</dd>
        </dl>
        <div className="modal-aksi">
          {x.href && <Link href={x.href} className="btn-utama sm">{x.linkLabel}</Link>}
          {x.agendaId && <Link href={`/kalender/agenda/${x.agendaId}`} className="btn-utama sm">Lihat / ubah agenda</Link>}
        </div>
      </div>
    </div>
  );
}
