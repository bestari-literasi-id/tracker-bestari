"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/tugas/Avatar";
import {
  INFO_KANAL, INFO_KATEGORI_KENDALA, INFO_STATUS_KENDALA, KATEGORI_KENDALA, STATUS_KENDALA,
  umurHari, type KendalaRingkas, type StatusKendala,
} from "@/lib/kendala";
import { formatTanggal } from "@/lib/tugas";
import type { Orang } from "@/lib/tugas";

type Filter = "aktif" | StatusKendala | "semua";

export default function DaftarKendala({
  kendala, anggota, sayaId, hariIni, awal,
}: { kendala: KendalaRingkas[]; anggota: Orang[]; sayaId: string; hariIni: string; awal?: string }) {
  const [filter, setFilter] = useState<Filter>("aktif");
  const [siapa, setSiapa] = useState(awal === "saya" ? sayaId : awal && anggota.some((a) => a.id === awal) ? awal : "");
  const [kategori, setKategori] = useState("");
  const [cari, setCari] = useState("");

  const hitung = useMemo(() => {
    const c: Record<string, number> = { aktif: 0, semua: kendala.length };
    for (const k of kendala) {
      c[k.status] = (c[k.status] ?? 0) + 1;
      if (k.status !== "selesai") c.aktif++;
    }
    return c;
  }, [kendala]);

  const tampil = kendala.filter((k) => {
    if (filter === "aktif" && k.status === "selesai") return false;
    if (filter !== "aktif" && filter !== "semua" && k.status !== filter) return false;
    if (siapa === "kosong" ? k.diteruskan_ke : siapa && k.diteruskan_ke !== siapa) return false;
    if (kategori && k.kategori !== kategori) return false;
    if (cari) {
      const q = cari.toLowerCase();
      if (!(k.nama_peserta + " " + k.isi + " " + (k.kontak ?? "")).toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const FILTER: { id: Filter; label: string }[] = [
    { id: "aktif", label: "Belum selesai" },
    ...STATUS_KENDALA.map((s) => ({ id: s.id as Filter, label: s.label })),
    { id: "semua", label: "Semua" },
  ];

  return (
    <>
      <div className="pill-row" role="tablist" aria-label="Saring status">
        {FILTER.map((f) => (
          <button key={f.id} role="tab" aria-selected={filter === f.id} className={"pill" + (filter === f.id ? " on" : "")} onClick={() => setFilter(f.id)}>
            {f.label} <span className="pill-n">{hitung[f.id] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="toolbar">
        <input className="input sm cari" placeholder="Cari nama peserta atau isi kendala…" value={cari} onChange={(e) => setCari(e.target.value)} aria-label="Cari" />
        <select className="input sm" value={siapa} onChange={(e) => setSiapa(e.target.value)} aria-label="Penanggung jawab">
          <option value="">Semua penanggung jawab</option>
          <option value={sayaId}>Untuk saya</option>
          {anggota.filter((a) => a.id !== sayaId).map((a) => <option key={a.id} value={a.id}>{a.nama}</option>)}
          <option value="kosong">Belum diteruskan</option>
        </select>
        <select className="input sm" value={kategori} onChange={(e) => setKategori(e.target.value)} aria-label="Kategori">
          <option value="">Semua kategori</option>
          {KATEGORI_KENDALA.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </select>
      </div>

      {tampil.length === 0 ? (
        <section className="card soon">
          <div style={{ fontSize: 40 }} aria-hidden="true">{kendala.length ? "🔍" : "🎉"}</div>
          <h2>{kendala.length ? "Tidak ada yang cocok" : "Belum ada kendala"}</h2>
          <p>{kendala.length ? "Coba ganti saringan di atas." : "Catat kendala pertama dari WA, DM, email, atau form lewat tombol “+ Catat kendala”."}</p>
        </section>
      ) : (
        <section className="card tabel-wrap">
          <table className="tabel tabel-kendala">
            <thead>
              <tr><th>Peserta &amp; kendala</th><th>Kategori</th><th>Masuk</th><th>Penanggung jawab</th><th>Status</th></tr>
            </thead>
            <tbody>
              {tampil.map((k) => {
                const st = INFO_STATUS_KENDALA[k.status];
                const umur = umurHari(k.dilaporkan_pada, hariIni);
                return (
                  <tr key={k.id} className={k.mendesak && k.status !== "selesai" ? "mendesak" : undefined}>
                    <td>
                      <Link href={`/kendala/${k.id}`} className="judul-link">{k.nama_peserta}</Link>
                      {k.mendesak && k.status !== "selesai" && <span className="chip-mendesak">Mendesak</span>}
                      <div className="kendala-isi">{k.isi}</div>
                    </td>
                    <td><span className="chip done">{INFO_KATEGORI_KENDALA[k.kategori].label}</span></td>
                    <td className="nowrap">
                      <span title={INFO_KANAL[k.kanal].label}>{INFO_KANAL[k.kanal].ikon}</span> {formatTanggal(k.dilaporkan_pada)}
                      {k.status !== "selesai" && umur >= 2 && <div className="umur">{umur} hari menunggu</div>}
                    </td>
                    <td>
                      {k.penerima ? (
                        <span className="pic-cell"><Avatar o={k.penerima} size={24} /> {k.penerima.nama.split(" ")[0]}</span>
                      ) : <span className="muted kecil">Belum diteruskan</span>}
                    </td>
                    <td><span className="chip" style={{ background: st.bg, color: st.warna }}>{st.label}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
