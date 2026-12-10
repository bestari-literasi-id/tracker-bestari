"use client";

import { useState, useTransition } from "react";
import { hapusLampiranUmum, tambahLampiranUmum } from "@/app/(app)/lampiran-actions";

type Hasil = { error?: string; ok?: boolean } | null | void;

export function LampiranUmum({
  tempat, id, items,
}: { tempat: "program" | "konten" | "kendala"; id: string; items: { id: string; nama: string; url: string }[] }) {
  const [nama, setNama] = useState("");
  const [url, setUrl] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="lampiran">
      {error && <div className="alert" role="alert">{error}</div>}
      <ul>
        {items.map((l) => (
          <li key={l.id}>
            <a href={l.url} target="_blank" rel="noopener noreferrer">🔗 {l.nama}</a>
            <button
              className="x"
              aria-label={`Hapus lampiran ${l.nama}`}
              onClick={() => start(async () => { const r = await hapusLampiranUmum(l.id); if (r?.error) setError(r.error); })}
            >×</button>
          </li>
        ))}
        {items.length === 0 && <li className="muted kosong-li">Belum ada lampiran.</li>}
      </ul>
      <form
        className="tambah-row"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          start(async () => {
            const r = await tambahLampiranUmum(tempat, id, nama, url);
            if (r?.error) setError(r.error);
            else { setNama(""); setUrl(""); }
          });
        }}
      >
        <input className="input sm" style={{ maxWidth: 180 }} placeholder="Nama (opsional)" value={nama} onChange={(e) => setNama(e.target.value)} />
        <input className="input sm" placeholder="Tempel link Drive / Canva…" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button className="btn-utama sm" disabled={pending || !url.trim()}>Tambah</button>
      </form>
    </div>
  );
}

/** Tombol dengan konfirmasi (dipakai untuk Arsip / Hapus). */
export function TombolKonfirmasi({
  label, tanya, ya, aksi, gaya = "teks",
}: { label: string; tanya: string; ya: string; aksi: () => Promise<Hasil>; gaya?: "teks" | "garis" }) {
  const [yakin, setYakin] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  if (!yakin) {
    return (
      <button className={gaya === "teks" ? "btn-teks merah" : "btn-garis"} onClick={() => setYakin(true)}>
        {label}
      </button>
    );
  }
  return (
    <div className="konfirmasi">
      <span>{tanya}</span>
      {error && <span className="err-teks">{error}</span>}
      <div className="row">
        <button className="btn-garis" onClick={() => setYakin(false)}>Batal</button>
        <button
          className="btn-merah"
          disabled={pending}
          onClick={() => start(async () => { const r = await aksi(); if (r && r.error) setError(r.error); })}
        >
          {ya}
        </button>
      </div>
    </div>
  );
}

/** Tombol aksi sederhana (mis. Pulihkan). */
export function TombolAksi({
  label, aksi, kelas = "btn-garis",
}: { label: string; aksi: () => Promise<Hasil>; kelas?: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="row">
      {error && <span className="err-teks">{error}</span>}
      <button className={kelas} disabled={pending} onClick={() => start(async () => { const r = await aksi(); if (r && r.error) setError(r.error); })}>
        {pending ? "Memproses…" : label}
      </button>
    </span>
  );
}
