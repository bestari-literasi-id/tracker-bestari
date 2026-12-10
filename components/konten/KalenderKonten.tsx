"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Avatar } from "@/components/tugas/Avatar";
import {
  INFO_PLATFORM, NAMA_HARI_PENDEK, PLATFORM, STATUS_KONTEN, formatJam, type KontenRingkas, type infoBulan,
} from "@/lib/program";
import { formatTanggal } from "@/lib/tugas";

type Bulan = ReturnType<typeof infoBulan>;
type Tampilan = "kalender" | "alur";

const KUNCI = "tampilan-konten";
function bacaTampilan(): Tampilan {
  return localStorage.getItem(KUNCI) === "alur" ? "alur" : "kalender";
}
function langganan(cb: () => void) {
  window.addEventListener(KUNCI, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(KUNCI, cb);
    window.removeEventListener("storage", cb);
  };
}

const LABEL_PILL: Record<string, string> = { ig: "IG", tiktok: "TikTok", youtube: "YouTube", fb: "FB", website: "Web" };
const WARNA_STATUS = Object.fromEntries(STATUS_KONTEN.map((s) => [s.id, s.warna]));

export default function KalenderKonten({
  bulan, hariIni, konten, tanpaTanggal,
}: { bulan: Bulan; hariIni: string; konten: KontenRingkas[]; tanpaTanggal: KontenRingkas[] }) {
  const tampilan = useSyncExternalStore(langganan, bacaTampilan, () => "kalender" as Tampilan);
  function ganti(t: Tampilan) {
    localStorage.setItem(KUNCI, t);
    window.dispatchEvent(new Event(KUNCI));
  }
  const [plat, setPlat] = useState<string>("");
  const saring = (xs: KontenRingkas[]) => (plat ? xs.filter((k) => k.platform === plat) : xs);
  const isi = saring(konten);
  const belum = saring(tanpaTanggal);

  const pad = (n: number) => String(n).padStart(2, "0");
  const sel: { tgl: number | null; iso: string | null }[] = [];
  for (let i = 0; i < bulan.hariPertama; i++) sel.push({ tgl: null, iso: null });
  for (let d = 1; d <= bulan.jmlHari; d++) sel.push({ tgl: d, iso: `${bulan.tahun}-${pad(bulan.bulan)}-${pad(d)}` });
  while (sel.length % 7) sel.push({ tgl: null, iso: null });

  return (
    <>
      <div className="toolbar">
        <div className="seg" role="group" aria-label="Tampilan">
          <button className={tampilan === "kalender" ? "on" : ""} onClick={() => ganti("kalender")}>Kalender</button>
          <button className={tampilan === "alur" ? "on" : ""} onClick={() => ganti("alur")}>Alur produksi</button>
        </div>
        <div className="pill-row" role="group" aria-label="Saring platform">
          <button className={"pill" + (plat === "" ? " on" : "")} onClick={() => setPlat("")}>Semua</button>
          {PLATFORM.map((p) => (
            <button key={p.id} className={"pill" + (plat === p.id ? " on" : "")} onClick={() => setPlat(p.id)}>{LABEL_PILL[p.id]}</button>
          ))}
        </div>
      </div>

      <section className="card kal-card">
        <div className="kal-head">
          <Link href={`/konten?bulan=${bulan.sebelum}`} className="btn-garis kotak" aria-label="Bulan sebelumnya">‹</Link>
          <h2>{bulan.label}</h2>
          <Link href={`/konten?bulan=${bulan.sesudah}`} className="btn-garis kotak" aria-label="Bulan berikutnya">›</Link>
          {hariIni.slice(0, 7) !== `${bulan.tahun}-${pad(bulan.bulan)}` && (
            <Link href="/konten" className="btn-teks">Bulan ini</Link>
          )}
          <div className="kal-legend">
            {STATUS_KONTEN.map((s) => (
              <span key={s.id}><i style={{ background: s.warna }} />{s.label}</span>
            ))}
          </div>
        </div>

        {tampilan === "kalender" ? (
          <>
            <div className="kal-grid" role="grid" aria-label={`Kalender konten ${bulan.label}`}>
              {NAMA_HARI_PENDEK.map((h) => <div key={h} className="kal-hari">{h}</div>)}
              {sel.map((c, i) => {
                const item = c.iso ? isi.filter((k) => k.tanggal_tayang === c.iso) : [];
                return (
                  <div key={i} className={"kal-sel" + (c.tgl ? "" : " luar") + (c.iso === hariIni ? " hari-ini" : "")}>
                    {c.tgl && (
                      <div className="kal-tgl">
                        <span className="num">{c.tgl}</span>
                        <Link href={`/konten/baru?tanggal=${c.iso}`} className="kal-plus" aria-label={`Tambah konten tanggal ${c.tgl}`} title="Tambah konten">+</Link>
                      </div>
                    )}
                    {item.map((k) => {
                      const p = INFO_PLATFORM[k.platform];
                      return (
                        <Link key={k.id} href={`/konten/${k.id}`} className="citem" title={`${p.label} ${k.format} · ${k.judul}`}>
                          <i className="sdot" style={{ background: WARNA_STATUS[k.status] }} />
                          <span className="ptag" style={{ background: p.bg, color: p.warna }}>{p.singkat}</span>
                          <span className="ctitle">{k.judul}</span>
                        </Link>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Tampilan HP: daftar agenda per tanggal */}
            <ul className="kal-agenda">
              {isi.map((k) => <BarisAgenda key={k.id} k={k} />)}
              {isi.length === 0 && <li className="muted kosong-li">Belum ada konten terjadwal di bulan ini.</li>}
            </ul>
          </>
        ) : (
          <div className="kanban alur-konten">
            {STATUS_KONTEN.map((s) => {
              const xs = [...isi, ...belum].filter((k) => k.status === s.id);
              return (
                <div key={s.id} className="kolom">
                  <div className="kolom-head">
                    <span className="dot" style={{ background: s.warna }} />
                    {s.label}
                    <span className="jml">{xs.length}</span>
                  </div>
                  <div className="kolom-isi">
                    {xs.map((k) => <KartuKonten key={k.id} k={k} />)}
                    {xs.length === 0 && <div className="kosong">Kosong</div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {tampilan === "kalender" && belum.length > 0 && (
        <section className="card">
          <h2 className="sec-title">Belum ada tanggal tayang ({belum.length})</h2>
          <ul className="kal-agenda tampil">
            {belum.map((k) => <BarisAgenda key={k.id} k={k} />)}
          </ul>
        </section>
      )}
    </>
  );
}

function BarisAgenda({ k }: { k: KontenRingkas }) {
  const p = INFO_PLATFORM[k.platform];
  const s = STATUS_KONTEN.find((x) => x.id === k.status)!;
  return (
    <li>
      <span className="ag-tgl">{k.tanggal_tayang ? formatTanggal(k.tanggal_tayang) : "—"}</span>
      <span className="ptag" style={{ background: p.bg, color: p.warna }}>{p.singkat} · {k.format}</span>
      <Link href={`/konten/${k.id}`} className="judul-link">{k.judul}</Link>
      <span className="chip" style={{ background: s.warna + "22", color: s.id === "ide" ? "#4f6466" : s.warna }}>{s.label}</span>
    </li>
  );
}

function KartuKonten({ k }: { k: KontenRingkas }) {
  const p = INFO_PLATFORM[k.platform];
  return (
    <Link href={`/konten/${k.id}`} className="kartu" style={{ cursor: "pointer" }}>
      <div className="kartu-top" style={{ justifyContent: "flex-start" }}>
        <span className="ptag" style={{ background: p.bg, color: p.warna }}>{p.singkat}</span>
        <span className="muted kecil">{k.format}</span>
      </div>
      <div className="kartu-judul">{k.judul}</div>
      {k.program && <div className="muted kecil">📚 {k.program.nama}</div>}
      <div className="kartu-bawah">
        {k.pic ? <Avatar o={k.pic} size={24} /> : <span />}
        <span className="muted kecil">
          {k.tanggal_tayang ? `Tayang ${formatTanggal(k.tanggal_tayang)}${k.jam_tayang ? ", " + formatJam(k.jam_tayang) : ""}` : "Belum dijadwalkan"}
        </span>
      </div>
    </Link>
  );
}
