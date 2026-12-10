"use client";

import { useState, useTransition } from "react";
import {
  arsipkanTugas, centangChecklist, hapusChecklist, hapusLampiran, pindahStatus, tambahChecklist, tambahLampiran,
} from "@/app/(app)/tugas/actions";
import { LABEL_STATUS, statusBerikutnya, type Status } from "@/lib/tugas";

export function AksiStatus({
  id, status, pakaiReview, bolehSelesai,
}: { id: string; status: Status; pakaiReview: boolean; bolehSelesai: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const lanjut = statusBerikutnya({ status, pakai_review: pakaiReview });
  const mundur: Status | null =
    status === "proses" ? "todo" : status === "review" ? "proses" : status === "selesai" ? (pakaiReview ? "review" : "proses") : null;

  function ke(s: Status) {
    setError(null);
    start(async () => {
      const r = await pindahStatus(id, s);
      if (r?.error) setError(r.error);
    });
  }

  const lanjutKeSelesai = lanjut === "selesai";
  return (
    <div className="aksi-status">
      {error && <div className="alert" role="alert">{error}</div>}
      <div className="row">
        {mundur && (
          <button className="btn-garis" disabled={pending} onClick={() => ke(mundur)}>
            ← Kembali ke {LABEL_STATUS[mundur]}
          </button>
        )}
        {lanjut && (
          <button
            className={lanjutKeSelesai ? "btn-hijau" : "btn-utama sm"}
            disabled={pending || (lanjutKeSelesai && !bolehSelesai)}
            onClick={() => ke(lanjut)}
          >
            {lanjutKeSelesai ? "✓ Tandai Selesai" : `Lanjut ke ${LABEL_STATUS[lanjut]} →`}
          </button>
        )}
        {status === "selesai" && <span className="selesai-badge">🎉 Tugas selesai</span>}
      </div>
      {lanjutKeSelesai && !bolehSelesai && (
        <small className="muted">Hanya PIC atau pembuat tugas yang bisa menandai Selesai.</small>
      )}
    </div>
  );
}

export function ChecklistEditor({
  tugasId, items,
}: { tugasId: string; items: { id: string; isi: string; dicentang: boolean }[] }) {
  const [teks, setTeks] = useState("");
  const [pending, start] = useTransition();
  const [lokal, setLokal] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  function jalan(fn: () => Promise<{ error?: string } | null>) {
    setError(null);
    start(async () => {
      const r = await fn();
      if (r?.error) setError(r.error);
    });
  }

  return (
    <div className="checklist">
      {error && <div className="alert" role="alert">{error}</div>}
      <ul>
        {items.map((c) => {
          const on = lokal[c.id] ?? c.dicentang;
          return (
            <li key={c.id} className={on ? "done" : ""}>
              <label>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={(e) => {
                    const v = e.target.checked;
                    setLokal((l) => ({ ...l, [c.id]: v }));
                    jalan(() => centangChecklist(tugasId, c.id, v));
                  }}
                />
                <span>{c.isi}</span>
              </label>
              <button className="x" aria-label={`Hapus "${c.isi}"`} onClick={() => jalan(() => hapusChecklist(tugasId, c.id))}>×</button>
            </li>
          );
        })}
        {items.length === 0 && <li className="muted kosong-li">Belum ada checklist. Tambahkan langkah kecil supaya progres terhitung otomatis.</li>}
      </ul>
      <form
        className="tambah-row"
        onSubmit={(e) => {
          e.preventDefault();
          const isi = teks;
          setTeks("");
          jalan(() => tambahChecklist(tugasId, isi));
        }}
      >
        <input className="input sm" placeholder="Tambah langkah…" value={teks} onChange={(e) => setTeks(e.target.value)} />
        <button className="btn-utama sm" disabled={pending || !teks.trim()}>Tambah</button>
      </form>
    </div>
  );
}

export function LampiranEditor({
  tugasId, items,
}: { tugasId: string; items: { id: string; nama: string; url: string }[] }) {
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
              onClick={() => start(async () => { const r = await hapusLampiran(tugasId, l.id); if (r?.error) setError(r.error); })}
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
            const r = await tambahLampiran(tugasId, nama, url);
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

export function TombolArsip({ id }: { id: string }) {
  const [yakin, setYakin] = useState(false);
  const [pending, start] = useTransition();
  if (!yakin) {
    return <button className="btn-teks merah" onClick={() => setYakin(true)}>Hapus (pindah ke Arsip)</button>;
  }
  return (
    <div className="konfirmasi">
      <span>Pindahkan ke Arsip? Bisa dipulihkan nanti.</span>
      <div className="row">
        <button className="btn-garis" onClick={() => setYakin(false)}>Batal</button>
        <button className="btn-merah" disabled={pending} onClick={() => start(async () => { await arsipkanTugas(id); })}>
          Ya, arsipkan
        </button>
      </div>
    </div>
  );
}
