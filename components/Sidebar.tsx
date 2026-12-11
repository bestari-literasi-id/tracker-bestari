"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import TombolTema, { type Tema } from "@/components/TombolTema";
import Lonceng from "@/components/notifikasi/Lonceng";
import CariCepat from "@/components/umum/CariCepat";
import { MENU_BAWAH, MENU_UTAMA, type MenuItem } from "@/lib/menu";

function Icon({ d }: { d: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Jumlah pesan chat yang belum kamu baca (semua ruang), ikut berubah real-time. */
function useBelumDibaca(path: string) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let aktif = true;
    const hitung = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        const { data, error } = await supabase.rpc("jumlah_belum_dibaca");
        if (!aktif) return;
        setN(error ? 0 : ((data as { jumlah: number }[] | null) ?? []).reduce((a, b) => a + b.jumlah, 0));
      }, 500);
    };
    hitung();
    const ch = supabase
      .channel("badge-diskusi")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "pesan" }, hitung)
      .subscribe();
    window.addEventListener("diskusi-dibaca", hitung);
    return () => {
      aktif = false;
      clearTimeout(timer);
      window.removeEventListener("diskusi-dibaca", hitung);
      supabase.removeChannel(ch);
    };
  }, [path]);
  return n;
}

/** Jumlah kendala peserta yang diteruskan ke kamu dan belum mulai ditangani. */
function useKendalaBaru(sayaId: string, path: string) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let aktif = true;
    const hitung = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        const { count, error } = await supabase
          .from("kendala_peserta")
          .select("id", { count: "exact", head: true })
          .eq("diteruskan_ke", sayaId)
          .eq("status", "diteruskan")
          .is("diarsipkan_pada", null);
        if (aktif) setN(error ? 0 : count ?? 0);
      }, 500);
    };
    hitung();
    const ch = supabase
      .channel("badge-kendala")
      .on("postgres_changes", { event: "*", schema: "public", table: "kendala_peserta" }, hitung)
      .subscribe();
    return () => {
      aktif = false;
      clearTimeout(timer);
      supabase.removeChannel(ch);
    };
  }, [sayaId, path]);
  return n;
}

function NavLink({ m, path, badge = 0 }: { m: MenuItem; path: string; badge?: number }) {
  const href = "/" + m.slug;
  const on = m.slug === "" ? path === "/" : path === href || path.startsWith(href + "/");
  return (
    <Link href={href} className={"nav" + (on ? " on" : "")} aria-current={on ? "page" : undefined}>
      <Icon d={m.icon} />
      <span>{m.label}</span>
      {badge > 0 && <span className="badge-n" aria-label={m.slug === "kendala" ? `${badge} kendala baru untukmu` : `${badge} pesan belum dibaca`}>{badge > 99 ? "99+" : badge}</span>}
    </Link>
  );
}

export default function Sidebar({
  sayaId,
  nama,
  peran,
  warna,
  init,
  isAdmin,
  logoutAction,
  tema,
}: {
  sayaId: string;
  nama: string;
  peran: string;
  warna: string;
  init: string;
  isAdmin: boolean;
  logoutAction: () => Promise<void>;
  tema: Tema;
}) {
  const path = usePathname();
  const belum = useBelumDibaca(path);
  const kendalaBaru = useKendalaBaru(sayaId, path);

  // Di HP: tutup panel menu otomatis setiap pindah halaman.
  useEffect(() => {
    const t = document.getElementById("menu-toggle") as HTMLInputElement | null;
    if (t) t.checked = false;
  }, [path]);

  const badgeDari = (slug: string) => (slug === "diskusi" ? belum : slug === "kendala" ? kendalaBaru : 0);

  return (
    <>
    <label htmlFor="menu-toggle" className="sb-latar" aria-hidden="true" />
    <aside className="sidebar" id="sidebar">
      <div className="sb-head">
        <div className="sb-logo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-bestari.png" alt="Bestari Literasi Indonesia" />
          <small>Tracker Tim</small>
        </div>
        <Lonceng sayaId={sayaId} nama={nama} utama />
      </div>
      <div className="sb-cari"><CariCepat /></div>
      <nav className="nav-list" aria-label="Menu utama">
        {MENU_UTAMA.map((m) => (
          <NavLink key={m.slug} m={m} path={path} badge={badgeDari(m.slug)} />
        ))}
      </nav>
      <div className="sb-foot">
        {MENU_BAWAH.filter((m) => m.slug !== "pengaturan" || isAdmin).map((m) => (
          <NavLink key={m.slug} m={m} path={path} />
        ))}
        <TombolTema awal={tema} />
        <div className="me">
          <span className="avatar" style={{ background: warna }}>{init}</span>
          <div style={{ minWidth: 0 }}>
            <div className="nm">{nama}</div>
            <div className="rl">{peran}</div>
          </div>
        </div>
        <form action={logoutAction}>
          <button type="submit" className="nav logout">
            <Icon d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
            <span>Keluar</span>
          </button>
        </form>
      </div>
    </aside>

    {/* Menu bawah khusus HP */}
    <nav className="nav-bawah" aria-label="Menu cepat">
      {MENU_HP.map((slug) => {
        const m = MENU_UTAMA.find((x) => x.slug === slug)!;
        const href = "/" + m.slug;
        const on = m.slug === "" ? path === "/" : path === href || path.startsWith(href + "/");
        const n = badgeDari(m.slug);
        return (
          <Link key={m.slug} href={href} className={"nb-item" + (on ? " on" : "")} aria-current={on ? "page" : undefined}>
            <span className="nb-ikon">
              <Icon d={m.icon} />
              {n > 0 && <span className="nb-n">{n > 9 ? "9+" : n}</span>}
            </span>
            <span>{m.slug === "" ? "Beranda" : m.label}</span>
          </Link>
        );
      })}
      <label htmlFor="menu-toggle" className="nb-item" role="button" aria-label="Menu lainnya">
        <span className="nb-ikon">
          <Icon d="M4 6h16M4 12h16M4 18h16" />
          {kendalaBaru > 0 && <span className="nb-n">{kendalaBaru > 9 ? "9+" : kendalaBaru}</span>}
        </span>
        <span>Lainnya</span>
      </label>
    </nav>
    </>
  );
}

/** Menu yang tampil di bar bawah HP (sisanya ada di "Lainnya"). */
const MENU_HP = ["", "tugas", "kalender", "diskusi"];
