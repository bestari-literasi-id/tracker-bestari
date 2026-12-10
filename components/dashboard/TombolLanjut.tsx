"use client";

import { useState, useTransition } from "react";
import { pindahStatus } from "@/app/(app)/tugas/actions";
import { LABEL_STATUS, type Status } from "@/lib/tugas";

/** Tombol kecil untuk memajukan status tugas langsung dari Dashboard. */
export default function TombolLanjut({ id, ke }: { id: string; ke: Status }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const label = ke === "selesai" ? "✓ Selesai" : `→ ${LABEL_STATUS[ke]}`;
  return (
    <span className="dash-lanjut">
      <button
        type="button"
        className="btn-garis sm"
        disabled={pending}
        title={ke === "selesai" ? "Tandai tugas ini selesai" : `Pindahkan ke ${LABEL_STATUS[ke]}`}
        onClick={() =>
          start(async () => {
            setErr(null);
            const r = await pindahStatus(id, ke);
            if (r?.error) setErr(r.error);
          })
        }
      >
        {pending ? "…" : label}
      </button>
      {err && <span className="err-teks kecil" role="alert">{err}</span>}
    </span>
  );
}
