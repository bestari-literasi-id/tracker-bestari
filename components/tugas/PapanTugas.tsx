"use client";

import Link from "next/link";
import { useMemo, useOptimistic, useState, useSyncExternalStore, useTransition } from "react";
import { pindahStatus } from "@/app/(app)/tugas/actions";
import {
  INFO_KATEGORI, INFO_PRIORITAS, KATEGORI, PRIORITAS, STATUS, bolehSelesai, hariIniISO, infoDeadline,
  type Orang, type Status, type TugasRingkas,
} from "@/lib/tugas";
import { Avatar, TumpukAvatar } from "./Avatar";

type Mode = "papan" | "daftar";
const KUNCI_MODE = "tampilan-tugas";
function bacaMode(): Mode {
  return localStorage.getItem(KUNCI_MODE) === "daftar" ? "daftar" : "papan";
}
function langgananMode(cb: () => void) {
  window.addEventListener(KUNCI_MODE, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(KUNCI_MODE, cb);
    window.removeEventListener("storage", cb);
  };
}

export default function PapanTugas({
  tugas: awal,
  anggota,
  sayaId,
  sembunyikanFilterPic = false,
}: {
  tugas: TugasRingkas[];
  anggota: Orang[];
  sayaId: string;
  sembunyikanFilterPic?: boolean;
}) {
  const [tugas, geserOptimis] = useOptimistic(awal, (ts, u: { id: string; status: Status }) =>
    ts.map((x) => (x.id === u.id ? { ...x, status: u.status } : x)),
  );

  const mode = useSyncExternalStore(langgananMode, bacaMode, () => "papan" as Mode);
  function gantiMode(m: Mode) {
    localStorage.setItem(KUNCI_MODE, m);
    window.dispatchEvent(new Event(KUNCI_MODE));
  }

  const [q, setQ] = useState("");
  const [kat, setKat] = useState("");
  const [pic, setPic] = useState("");
  const [pri, setPri] = useState("");
  const [dl, setDl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [seret, setSeret] = useState<string | null>(null);
  const [atas, setAtas] = useState<Status | null>(null);

  const tersaring = useMemo(() => {
    const kata = q.trim().toLowerCase();
    const hari = hariIniISO();
    const seminggu = new Date(Date.parse(hari) + 7 * 86400000).toISOString().slice(0, 10);
    return tugas.filter((t) => {
      if (kata && !t.judul.toLowerCase().includes(kata)) return false;
      if (kat && t.kategori !== kat) return false;
      if (pri && t.prioritas !== pri) return false;
      if (pic && t.pic_id !== pic && !t.kolaborator.some((k) => k.anggota?.id === pic)) return false;
      if (dl === "telat" && !(t.deadline && t.deadline < hari && t.status !== "selesai")) return false;
      if (dl === "minggu" && !(t.deadline && t.deadline >= hari && t.deadline <= seminggu)) return false;
      if (dl === "tanpa" && t.deadline) return false;
      return true;
    });
  }, [tugas, q, kat, pic, pri, dl]);

  const adaFilter = q || kat || pic || pri || dl;

  function pindah(t: TugasRingkas, status: Status) {
    if (t.status === status) return;
    if (status === "review" && !t.pakai_review) {
      setError(`"${t.judul}" tidak memakai tahap Review. Aktifkan dulu di halaman ubah tugas.`);
      return;
    }
    if (status === "selesai" && !bolehSelesai(t, sayaId)) {
      setError("Hanya PIC atau pembuat tugas yang bisa menandai Selesai.");
      return;
    }
    setError(null);
    startTransition(async () => {
      geserOptimis({ id: t.id, status });
      const r = await pindahStatus(t.id, status);
      if (r?.error) setError(r.error);
    });
  }

  return (
    <>
      <div className="toolbar">
        <div className="seg" role="tablist" aria-label="Tampilan">
          <button className={mode === "papan" ? "on" : ""} onClick={() => gantiMode("papan")} role="tab" aria-selected={mode === "papan"}>
            Papan
          </button>
          <button className={mode === "daftar" ? "on" : ""} onClick={() => gantiMode("daftar")} role="tab" aria-selected={mode === "daftar"}>
            Daftar
          </button>
        </div>
        <input className="input sm cari" placeholder="Cari judul tugas…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari tugas" />
        <select className="input sm" value={kat} onChange={(e) => setKat(e.target.value)} aria-label="Filter kategori">
          <option value="">Semua kategori</option>
          {KATEGORI.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </select>
        {!sembunyikanFilterPic && (
          <select className="input sm" value={pic} onChange={(e) => setPic(e.target.value)} aria-label="Filter orang">
            <option value="">Semua orang</option>
            {anggota.map((a) => <option key={a.id} value={a.id}>{a.nama}</option>)}
          </select>
        )}
        <select className="input sm" value={pri} onChange={(e) => setPri(e.target.value)} aria-label="Filter prioritas">
          <option value="">Semua prioritas</option>
          {PRIORITAS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
        <select className="input sm" value={dl} onChange={(e) => setDl(e.target.value)} aria-label="Filter deadline">
          <option value="">Semua deadline</option>
          <option value="telat">Terlambat</option>
          <option value="minggu">7 hari ke depan</option>
          <option value="tanpa">Tanpa deadline</option>
        </select>
        {adaFilter && (
          <button className="btn-teks" onClick={() => { setQ(""); setKat(""); setPic(""); setPri(""); setDl(""); }}>
            Hapus filter
          </button>
        )}
      </div>

      {error && <div className="alert" role="alert">{error}</div>}

      {mode === "papan" ? (
        <div className="kanban">
          {STATUS.map((s) => {
            const isi = tersaring.filter((t) => t.status === s.id);
            return (
              <section
                key={s.id}
                className={"kolom" + (atas === s.id ? " drop" : "")}
                onDragOver={(e) => { e.preventDefault(); setAtas(s.id); }}
                onDragLeave={() => setAtas((a) => (a === s.id ? null : a))}
                onDrop={(e) => {
                  e.preventDefault();
                  setAtas(null);
                  const t = tugas.find((x) => x.id === seret);
                  if (t) pindah(t, s.id);
                  setSeret(null);
                }}
              >
                <header className="kolom-head">
                  <span className="dot" style={{ background: s.warna }} />
                  <span>{s.label}</span>
                  <span className="jml">{isi.length}</span>
                </header>
                {s.id === "review" && <p className="kolom-note">Hanya untuk tugas yang memakai Review</p>}
                <div className="kolom-isi">
                  {isi.map((t) => (
                    <Kartu key={t.id} t={t} onDragStart={() => setSeret(t.id)} onDragEnd={() => { setSeret(null); setAtas(null); }} />
                  ))}
                  {isi.length === 0 && <div className="kosong">Belum ada</div>}
                </div>
                {(s.id === "todo" || s.id === "proses") && (
                  <Link href={s.id === "todo" ? "/tugas/baru" : "/tugas/baru?status=proses"} className="kolom-tambah">
                    + Tambah tugas
                  </Link>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="card tabel-wrap">
          <table className="tabel">
            <thead>
              <tr>
                <th>Tugas</th><th>Kategori</th><th>PIC</th><th>Deadline</th><th>Prioritas</th><th>Progres</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {tersaring.map((t) => {
                const d = infoDeadline(t.deadline, t.status);
                const k = INFO_KATEGORI[t.kategori];
                return (
                  <tr key={t.id}>
                    <td><Link href={`/tugas/${t.id}`} className="judul-link">{t.judul}</Link></td>
                    <td><span className="chip" style={{ background: k.bg, color: k.warna }}>{k.label}</span></td>
                    <td>{t.pic && <span className="pic-cell"><Avatar o={t.pic} size={24} /> {t.pic.nama.split(" ")[0]}</span>}</td>
                    <td><span className={"dl " + d.kelas}>{d.teks}</span></td>
                    <td><span className="pri" style={{ color: INFO_PRIORITAS[t.prioritas].warna }}>● {INFO_PRIORITAS[t.prioritas].label}</span></td>
                    <td style={{ minWidth: 110 }}><Progres n={t.progres} /></td>
                    <td>
                      <select className="input xs" value={t.status} onChange={(e) => pindah(t, e.target.value as Status)} aria-label="Ubah status">
                        {STATUS.filter((s) => s.id !== "review" || t.pakai_review || t.status === "review").map((s) => (
                          <option key={s.id} value={s.id}>{s.label}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
              {tersaring.length === 0 && (
                <tr><td colSpan={7} className="kosong">{adaFilter ? "Tidak ada tugas yang cocok dengan filter." : "Belum ada tugas."}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function Progres({ n }: { n: number }) {
  return (
    <span className="progres" title={`${n}%`}>
      <span className="bar"><span style={{ width: `${n}%` }} /></span>
      <span className="pct">{n}%</span>
    </span>
  );
}

function Kartu({ t, onDragStart, onDragEnd }: { t: TugasRingkas; onDragStart: () => void; onDragEnd: () => void }) {
  const d = infoDeadline(t.deadline, t.status);
  const k = INFO_KATEGORI[t.kategori];
  const p = INFO_PRIORITAS[t.prioritas];
  const total = t.checklist.length;
  const beres = t.checklist.filter((c) => c.dicentang).length;
  const orang = [t.pic, ...t.kolaborator.map((x) => x.anggota)].filter(Boolean) as Orang[];
  return (
    <Link
      href={`/tugas/${t.id}`}
      className={"kartu" + (d.kelas === "telat" ? " telat" : "")}
      draggable
      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; onDragStart(); }}
      onDragEnd={onDragEnd}
    >
      <div className="kartu-top">
        <span className="chip" style={{ background: k.bg, color: k.warna }}>{k.label}</span>
        <span className="pri" style={{ color: p.warna }} title={`Prioritas ${p.label}`}>● {p.label}</span>
      </div>
      <div className="kartu-judul">{t.judul}</div>
      {total > 0 && (
        <div className="kartu-prog">
          <Progres n={t.progres} />
          <span className="ck">☑ {beres}/{total}</span>
        </div>
      )}
      <div className="kartu-bawah">
        <span className={"dl " + d.kelas}>{d.teks}</span>
        <TumpukAvatar orang={orang} size={24} />
      </div>
    </Link>
  );
}
