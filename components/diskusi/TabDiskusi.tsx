"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TAB = [
  { href: "/diskusi/chat", label: "💬 Grup Chat" },
  { href: "/diskusi/pengumuman", label: "📌 Pengumuman" },
  { href: "/diskusi/rapat", label: "📝 Catatan Rapat" },
];

export default function TabDiskusi() {
  const path = usePathname();
  return (
    <nav className="tab-diskusi" aria-label="Bagian Diskusi">
      {TAB.map((t) => {
        const on = path === t.href || path.startsWith(t.href + "/");
        return (
          <Link key={t.href} href={t.href === "/diskusi/chat" ? "/diskusi/chat/umum" : t.href} className={"pill" + (on ? " on" : "")} aria-current={on ? "page" : undefined}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
