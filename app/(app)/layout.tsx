import Sidebar from "@/components/Sidebar";
import { getSaya, inisial, NAMA_PERAN } from "@/lib/anggota";
import { logout } from "./actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { saya } = await getSaya();
  return (
    <div className="app">
      <input type="checkbox" id="menu-toggle" className="menu-toggle" aria-label="Buka menu" />
      <div className="topbar">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-bestari.png" alt="Bestari Literasi Indonesia" />
        <label htmlFor="menu-toggle">Menu</label>
      </div>
      <Sidebar
        sayaId={saya.id}
        nama={saya.nama}
        peran={NAMA_PERAN[saya.peran]}
        warna={saya.warna}
        init={inisial(saya.nama)}
        isAdmin={saya.peran === "admin"}
        logoutAction={logout}
      />
      <main className="main">{children}</main>
    </div>
  );
}
