"use client";

import { useState } from "react";

export type Tema = "terang" | "gelap";

/** Tombol ganti mode terang/gelap. Pilihan disimpan di cookie supaya tidak berkedip saat halaman dibuka lagi. */
export default function TombolTema({ awal }: { awal: Tema }) {
  const [tema, setTema] = useState<Tema>(awal);
  const ganti = () => {
    const baru: Tema = tema === "gelap" ? "terang" : "gelap";
    setTema(baru);
    document.documentElement.dataset.tema = baru;
    document.cookie = `tema=${baru}; path=/; max-age=31536000; samesite=lax`;
  };
  const gelap = tema === "gelap";
  return (
    <button type="button" className="nav tema-btn" onClick={ganti} aria-pressed={gelap}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {gelap ? (
          <path d="M12 3v2M12 19v2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M3 12h2M19 12h2M5.6 18.4L7 17M17 7l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" />
        ) : (
          <path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z" />
        )}
      </svg>
      <span>{gelap ? "Mode terang" : "Mode gelap"}</span>
    </button>
  );
}
