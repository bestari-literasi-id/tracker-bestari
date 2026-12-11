import Sidebar from "@/components/Sidebar";
import Lonceng from "@/components/notifikasi/Lonceng";
import CariCepat from "@/components/umum/CariCepat";
import { getSaya, inisial, NAMA_PERAN } from "@/lib/anggota";
import { logout } from "./actions";
import { cookies } from "next/headers";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { saya } = await getSaya();
  const tema = (await cookies()).get("tema")?.value === "gelap" ? "gelap" : "terang";
  return (
    <div className="app">
      <input type="checkbox" id="menu-toggle" className="menu-toggle" aria-label="Buka menu" />
      <div className="topbar">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-bestari.png" alt="Bestari Literasi Indonesia" />
        <div className="topbar-kanan">
          <CariCepat ringkas />
          <Lonceng sayaId={saya.id} nama={saya.nama} />
        </div>
      </div>
      <Sidebar
        sayaId={saya.id}
        nama={saya.nama}
        peran={NAMA_PERAN[saya.peran]}
        warna={saya.warna}
        init={inisial(saya.nama)}
        isAdmin={saya.peran === "admin"}
        logoutAction={logout}
        tema={tema}
      />
      <main className="main">{children}</main>
    </div>
  );
}
