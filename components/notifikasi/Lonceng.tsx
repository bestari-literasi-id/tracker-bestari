"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";
import { INFO_JENIS, SELECT_NOTIF, kapan, type Notif } from "@/lib/notifikasi";

/**
 * Lonceng notifikasi + angka belum dibaca + panel 8 notifikasi terbaru.
 * Ikut berubah real-time. `utama` = instance yang juga memunculkan pop-up kecil saat ada notifikasi baru.
 */
export default function Lonceng({ sayaId, nama, utama = false }: { sayaId: string; nama: string; utama?: boolean }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [jumlah, setJumlah] = useState(0);
  const [daftar, setDaftar] = useState<Notif[] | null>(null);
  const [toast, setToast] = useState<Notif | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [supabase] = useState(() => createClient());

  const muat = useCallback(async () => {
    const [{ count }, { data, error }] = await Promise.all([
      supabase.from("notifikasi").select("id", { count: "exact", head: true }).eq("penerima_id", sayaId).is("dibaca_pada", null),
      supabase.from("notifikasi").select(SELECT_NOTIF).eq("penerima_id", sayaId).order("dibuat_pada", { ascending: false }).limit(8),
    ]);
    if (error) return; // tabel belum dibuat (SQL 0008 belum dijalankan)
    setJumlah(count ?? 0);
    setDaftar((data as unknown as Notif[]) ?? []);
  }, [supabase, sayaId]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tunda = () => {
      clearTimeout(timer);
      timer = setTimeout(muat, 300);
    };
    tunda();
    const ch = supabase
      .channel(`lonceng-${utama ? "a" : "b"}-${sayaId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifikasi", filter: `penerima_id=eq.${sayaId}` }, (p) => {
        tunda();
        if (utama) setToast(p.new as Notif);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "notifikasi", filter: `penerima_id=eq.${sayaId}` }, tunda)
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "notifikasi" }, tunda)
      .subscribe();
    window.addEventListener("notif-berubah", tunda);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("notif-berubah", tunda);
      supabase.removeChannel(ch);
    };
  }, [supabase, sayaId, muat, utama]);

  // Pop-up hilang sendiri setelah 6 detik
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  // Tutup panel saat klik di luar / tekan Esc
  useEffect(() => {
    if (!buka) return;
    const klik = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setBuka(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setBuka(false);
    document.addEventListener("mousedown", klik);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", klik);
      document.removeEventListener("keydown", esc);
    };
  }, [buka]);

  async function bukaNotif(n: Pick<Notif, "id" | "tautan" | "dibaca_pada">) {
    setBuka(false);
    setToast(null);
    if (!n.dibaca_pada) {
      setJumlah((j) => Math.max(0, j - 1));
      await supabase.from("notifikasi").update({ dibaca_pada: new Date().toISOString() }).eq("id", n.id);
      window.dispatchEvent(new Event("notif-berubah"));
    }
    router.push(n.tautan);
  }

  async function semuaDibaca() {
    setJumlah(0);
    setDaftar((d) => d?.map((x) => ({ ...x, dibaca_pada: x.dibaca_pada ?? new Date().toISOString() })) ?? d);
    await supabase.from("notifikasi").update({ dibaca_pada: new Date().toISOString() }).eq("penerima_id", sayaId).is("dibaca_pada", null);
    window.dispatchEvent(new Event("notif-berubah"));
    router.refresh();
  }

  const label = jumlah ? `Notifikasi, ${jumlah} belum dibaca` : "Notifikasi";

  return (
    <div className="lonceng" ref={wrap}>
      <button type="button" className="lonceng-btn" aria-label={label} title={label} aria-expanded={buka} onClick={() => setBuka((b) => !b)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {jumlah > 0 && <span className="lonceng-n">{jumlah > 99 ? "99+" : jumlah}</span>}
      </button>

      {buka && (
        <div className="lonceng-panel" role="dialog" aria-label="Notifikasi">
          <div className="lp-head">
            <b>Notifikasi</b>
            {jumlah > 0 && (
              <button type="button" className="btn-teks" onClick={semuaDibaca}>Tandai semua dibaca</button>
            )}
          </div>
          <div className="lp-list">
            {daftar === null ? (
              <p className="muted kecil lp-kosong">Memuat…</p>
            ) : daftar.length === 0 ? (
              <p className="muted kecil lp-kosong">Belum ada notifikasi, {nama.split(" ")[0]}. Santai dulu ☕</p>
            ) : (
              daftar.map((n) => (
                <button type="button" key={n.id} className={"notif-item" + (n.dibaca_pada ? "" : " baru")} onClick={() => bukaNotif(n)}>
                  <span className="ni-ikon" aria-hidden="true">{INFO_JENIS[n.jenis]?.ikon ?? "🔔"}</span>
                  <span className="ni-teks">
                    <span className="ni-judul">{n.judul}</span>
                    {n.isi && <span className="ni-isi">{n.isi}</span>}
                    <span className="ni-waktu">{kapan(n.dibuat_pada)}</span>
                  </span>
                  {!n.dibaca_pada && <span className="ni-dot" aria-label="belum dibaca" />}
                </button>
              ))
            )}
          </div>
          <Link href="/notifikasi" className="lp-semua" onClick={() => setBuka(false)}>Lihat semua notifikasi →</Link>
        </div>
      )}

      {toast &&
        createPortal(
          <div className="notif-toast" role="status">
            <button type="button" className="nt-isi" onClick={() => bukaNotif(toast)}>
              <span className="ni-ikon" aria-hidden="true">{INFO_JENIS[toast.jenis]?.ikon ?? "🔔"}</span>
              <span className="ni-teks">
                <span className="ni-judul">{toast.judul}</span>
                {toast.isi && <span className="ni-isi">{toast.isi}</span>}
              </span>
            </button>
            <button type="button" className="nt-tutup" aria-label="Tutup" onClick={() => setToast(null)}>×</button>
          </div>,
          document.body,
        )}
    </div>
  );
}
