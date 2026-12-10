"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MENU_BAWAH, MENU_UTAMA, type MenuItem } from "@/lib/menu";

function Icon({ d }: { d: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

function NavLink({ m, path }: { m: MenuItem; path: string }) {
  const href = "/" + m.slug;
  const on = m.slug === "" ? path === "/" : path === href || path.startsWith(href + "/");
  return (
    <Link href={href} className={"nav" + (on ? " on" : "")} aria-current={on ? "page" : undefined}>
      <Icon d={m.icon} />
      <span>{m.label}</span>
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
  return (
    <aside className="sidebar">
      <div className="sb-head">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-bestari.png" alt="Bestari Literasi Indonesia" />
        <small>Tracker Tim</small>
      </div>
      <nav className="nav-list" aria-label="Menu utama">
        {MENU_UTAMA.map((m) => (
          <NavLink key={m.slug} m={m} path={path} />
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
