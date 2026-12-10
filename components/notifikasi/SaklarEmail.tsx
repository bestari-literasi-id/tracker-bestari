"use client";

import { useState, useTransition } from "react";
import { aturEmailNotif } from "@/app/(app)/notifikasi/actions";

/** Saklar nyala/mati email notifikasi untuk diri sendiri. */
export default function SaklarEmail({ awal, email, mesinAktif }: { awal: boolean; email: string; mesinAktif: boolean }) {
  const [nyala, setNyala] = useState(awal);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div>
      <div className="setelan-email">
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontWeight: 700 }}>Kirim notifikasi penting ke email</div>
          <div className="muted kecil" style={{ marginTop: 4, lineHeight: 1.5 }}>
            Ke <b>{email}</b>: tugas baru, jadi kolaborator, serah terima konten, deadline besok & lewat deadline,
            disebut (@mention) atau pesanmu dibalas, kendala peserta diteruskan. Plus email pagi tiap hari (agenda,
            deadline semua tugas tim, chat belum dibaca) dan rekap tiap Jumat sore.
          </div>
        </div>
        <button type="button" role="switch" aria-checked={nyala} aria-label="Email notifikasi" className="saklar" disabled={pending}
          onClick={() => {
            const baru = !nyala;
            setNyala(baru);
            setError(null);
            start(async () => {
              const r = await aturEmailNotif(baru);
              if (r.error) { setNyala(!baru); setError(r.error); }
            });
          }} />
      </div>
      {error && <div className="alert" style={{ marginTop: 10 }}>{error}</div>}
      {!mesinAktif && (
        <div className="info-email">
          📮 Pengiriman email belum dinyalakan admin (menunggu domain resmi Bestari). Sementara ini semua notifikasi
          tetap muncul di lonceng 🔔. Setelanmu tetap tersimpan.
        </div>
      )}
    </div>
  );
}
