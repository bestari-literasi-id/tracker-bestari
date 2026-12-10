"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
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

function NavLink({ m, path, badge = 0 }: { m: MenuItem; path: string; badge?: number }) {
  const href = "/" + m.slug;
  const on = m.slug === "" ? path === "/" : path === href || path.startsWith(href + "/");
  return (
    <Link href={href} className={"nav" + (on ? " on" : "")} aria-current={on ? "page" : undefined}>
      <Icon d={m.icon} />
      <span>{m.label}</span>
      {badge > 0 && <span className="badge-n" aria-label={`${badge} pesan belum dibaca`}>{badge > 99 ? "99+" : badge}</span>}
    </Link>
  );
}

export default function Sidebar({
  nama,
  peran,
  warna,
  init,
  isAdmin,
  logoutAction,
}: {
  nama: string;
  peran: string;
  warna: string;
  init: string;
  isAdmin: boolean;
  logoutAction: () => Promise<void>;
}) {
  const path = usePathname();
  const belum = useBelumDibaca(path);
  return (
    <aside className="sidebar">
      <div className="sb-head">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-bestari.png" alt="Bestari Literasi Indonesia" />
        <small>Tracker Tim</small>
      </div>
      <nav className="nav-list" aria-label="Menu utama">
        {MENU_UTAMA.map((m) => (
          <NavLink key={m.slug} m={m} path={path} badge={m.slug === "diskusi" ? belum : 0} />
        ))}
      </nav>
      <div className="sb-foot">
        {MENU_BAWAH.filter((m) => m.slug !== "pengaturan" || isAdmin).map((m) => (
          <NavLink key={m.slug} m={m} path={path} />
        ))}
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
  );
}
