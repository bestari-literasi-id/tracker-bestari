import Link from "next/link";
import BelumSiap from "@/components/tugas/BelumSiap";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import DaftarNotif, { AksiNotif } from "@/components/notifikasi/DaftarNotif";
import SaklarEmail from "@/components/notifikasi/SaklarEmail";
import { getSaya } from "@/lib/anggota";
import { statusEmail } from "@/lib/email";
import { SELECT_NOTIF, type Notif } from "@/lib/notifikasi";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Notifikasi · Tracker Tim Bestari" };

export default async function HalamanNotifikasi({ searchParams }: PageProps<"/notifikasi">) {
  const sp = await searchParams;
  const hanyaBelum = sp.tampil === "belum";
  const { saya } = await getSaya();
  const supabase = await createClient();

  let q = supabase.from("notifikasi").select(SELECT_NOTIF).eq("penerima_id", saya.id).order("dibuat_pada", { ascending: false }).limit(100);
  if (hanyaBelum) q = q.is("dibaca_pada", null);
  const [r, rBelum, rDibaca, rSaya] = await Promise.all([
    q,
    supabase.from("notifikasi").select("id", { count: "exact", head: true }).eq("penerima_id", saya.id).is("dibaca_pada", null),
    supabase.from("notifikasi").select("id", { count: "exact", head: true }).eq("penerima_id", saya.id).not("dibaca_pada", "is", null),
    supabase.from("anggota").select("notif_email").eq("id", saya.id).maybeSingle(),
  ]);

  if (r.error) {
    return (
      <>
        <h1 className="page-title">Notifikasi</h1>
        <BelumSiap pesan={r.error.message} modul="Notifikasi" file="0008_notifikasi.sql" />
      </>
    );
  }
  const items = (r.data as unknown as Notif[]) ?? [];
  const belum = rBelum.count ?? 0;

  return (
    <>
      <RealtimeRefresh tabel={["notifikasi"]} />
      <header className="page-head">
        <div>
          <h1 className="page-title">Notifikasi</h1>
          <div className="page-sub">
            {belum ? <>Ada <b>{belum}</b> notifikasi belum dibaca.</> : "Semua notifikasi sudah kamu baca. Mantap! 🎉"}
          </div>
        </div>
        <div className="row">
          <div className="seg" role="tablist" aria-label="Tampilkan">
            <Link href="/notifikasi" role="tab" aria-selected={!hanyaBelum} className={"seg-link" + (!hanyaBelum ? " on" : "")}>Semua</Link>
            <Link href="/notifikasi?tampil=belum" role="tab" aria-selected={hanyaBelum} className={"seg-link" + (hanyaBelum ? " on" : "")}>
              Belum dibaca{belum ? ` (${belum})` : ""}
            </Link>
          </div>
          <AksiNotif adaBelum={belum > 0} adaDibaca={(rDibaca.count ?? 0) > 0} />
        </div>
      </header>

      <section className="card notif-halaman">
        {items.length ? (
          <DaftarNotif items={items} />
        ) : (
          <div className="notif-kosong">
            <div className="besar">🔔</div>
            <p className="muted">{hanyaBelum ? "Tidak ada notifikasi yang belum dibaca." : "Belum ada notifikasi. Nanti muncul di sini kalau ada tugas baru, mention, atau kendala untukmu."}</p>
          </div>
        )}
      </section>

      <section className="card" id="email">
        <h2 style={{ margin: "0 0 12px", fontSize: 17 }}>Setelan email</h2>
        <SaklarEmail awal={rSaya.data?.notif_email ?? true} email={saya.email} mesinAktif={statusEmail().aktif} />
      </section>
    </>
  );
}
