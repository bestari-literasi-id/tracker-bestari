"use client";

import { useState, useTransition } from "react";
import { pindahStatusKonten } from "@/app/(app)/konten/actions";
import { STATUS_KONTEN, type StatusKonten } from "@/lib/program";

/** Langkah status konten yang bisa diklik: Ide → Produksi → Terjadwal → Tayang. */
export default function AlurKonten({ id, status }: { id: string; status: StatusKonten }) {
  const [pending, start] = useTransition();
  const [lokal, setLokal] = useState(status);
  const [error, setError] = useState<string | null>(null);
  const idx = STATUS_KONTEN.findIndex((s) => s.id === lokal);
  const lanjut = STATUS_KONTEN[idx + 1];

  function ke(s: StatusKonten) {
    if (s === lokal) return;
    const lama = lokal;
    setLokal(s);
    setError(null);
    start(async () => {
      const r = await pindahStatusKonten(id, s);
      if (r?.error) { setError(r.error); setLokal(lama); }
    });
  }

  return (
    <div className="aksi-status">
      <div className="alur" role="group" aria-label="Status konten">
        {STATUS_KONTEN.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className={"alur-step tombol" + (i < idx ? " lewat" : i === idx ? " kini" : "")}
            style={i === idx ? { background: s.warna } : undefined}
            aria-pressed={i === idx}
            disabled={pending}
            onClick={() => ke(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>
      {error && <div className="alert" role="alert">{error}</div>}
      <div className="row">
        {lanjut ? (
          <button className={lanjut.id === "tayang" ? "btn-hijau" : "btn-utama sm"} disabled={pending} onClick={() => ke(lanjut.id)}>
            {lanjut.id === "tayang" ? "✓ Tandai sudah Tayang" : `Lanjut ke ${lanjut.label} →`}
          </button>
        ) : (
          <span className="selesai-badge">🎉 Konten sudah tayang</span>
        )}
      </div>
    </div>
  );
}
