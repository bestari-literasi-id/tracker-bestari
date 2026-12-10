import { createClient } from "@/lib/supabase/server";
import { getSaya, inisial, NAMA_PERAN, type Anggota } from "@/lib/anggota";
import { hariIni, sapaan } from "@/lib/tanggal";

export default async function Dashboard() {
  const { saya, adaProfil } = await getSaya();
  const supabase = await createClient();
  const { data: tim } = await supabase
    .from("anggota")
    .select("id, nama, email, peran, bidang, warna, aktif")
    .eq("aktif", true)
    .order("nama");

  return (
    <>
      <header>
        <div className="page-date">{hariIni()}</div>
        <h1 className="page-title">{sapaan()}, {saya.nama.split(" ")[0]} 👋</h1>
        <div className="page-sub">{saya.bidang ?? "Tim Bestari Literasi Indonesia"}</div>
      </header>

      {!adaProfil && (
        <div className="alert">
          Profil kamu belum terdaftar di tabel anggota. Hubungi Admin supaya nama dan peranmu diatur.
        </div>
      )}

      <section className="card welcome">
        <div style={{ fontSize: 26 }} aria-hidden="true">🎉</div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 16 }}>Login berhasil!</div>
          <div style={{ marginTop: 4, lineHeight: 1.6, opacity: 0.92 }}>
            Ini versi awal Tracker Tim Bestari (modul <b>Login</b>). Menu Tugas, Program, Konten, dan lainnya
            akan diisi bertahap sesuai urutan yang sudah disepakati.
          </div>
        </div>
      </section>

      <section>
        <h2 style={{ fontSize: 17, margin: "0 0 12px" }}>Tim inti</h2>
        <div className="grid3">
          {((tim as Anggota[] | null) ?? []).map((a) => (
            <div key={a.id} className="card team-card">
              <span className="avatar" style={{ background: a.warna, width: 44, height: 44, fontSize: 14 }}>
                {inisial(a.nama)}
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700 }}>{a.nama}</div>
                <div style={{ fontSize: 13, color: "var(--muted)", margin: "2px 0 6px" }}>{a.bidang ?? "-"}</div>
                <span className="chip admin">{NAMA_PERAN[a.peran]}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
