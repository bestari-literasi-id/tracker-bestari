"use client";

import { useState, useTransition } from "react";
import { arsipkanTemplate, hapusPermanen, pulihkanTugas } from "@/app/(app)/tugas/actions";

export function AksiArsip({ id, isAdmin }: { id: string; isAdmin: boolean }) {
  const [pending, start] = useTransition();
  const [yakin, setYakin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="row" style={{ justifyContent: "flex-end" }}>
      {error && <span className="err-teks">{error}</span>}
      <button className="btn-garis" disabled={pending} onClick={() => start(async () => { const r = await pulihkanTugas(id); if (r?.error) setError(r.error); })}>
        Pulihkan
      </button>
      {isAdmin && (yakin ? (
        <>
          <button className="btn-teks" onClick={() => setYakin(false)}>Batal</button>
          <button className="btn-merah" disabled={pending} onClick={() => start(async () => { const r = await hapusPermanen(id); if (r?.error) setError(r.error); })}>
            Yakin hapus selamanya
          </button>
        </>
      ) : (
        <button className="btn-teks merah" onClick={() => setYakin(true)}>Hapus permanen</button>
      ))}
    </div>
  );
}

export function TombolHapusTemplate({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [yakin, setYakin] = useState(false);
  return yakin ? (
    <span className="row">
      <button className="btn-teks" onClick={() => setYakin(false)}>Batal</button>
      <button className="btn-merah" disabled={pending} onClick={() => start(async () => { await arsipkanTemplate(id); })}>Ya, hapus</button>
    </span>
  ) : (
    <button className="btn-teks merah" onClick={() => setYakin(true)}>Hapus</button>
  );
}
