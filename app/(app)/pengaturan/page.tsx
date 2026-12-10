import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSaya, inisial, NAMA_PERAN, type Anggota } from "@/lib/anggota";

export default async function Pengaturan() {
  const { saya } = await getSaya();
  if (saya.peran !== "admin") redirect("/");
  const supabase = await createClient();
  const { data } = await supabase
    .from("anggota")
    .select("id, nama, email, peran, bidang, warna, aktif")
    .order("nama");
  const list = (data as Anggota[] | null) ?? [];
  return (
    <>
      <header>
        <h1 className="page-title">Pengaturan</h1>
        <div className="page-sub">Daftar anggota dan peran. Tambah/ubah anggota dari sini akan aktif di tahap berikutnya.</div>
      </header>
      <section className="card" style={{ padding: 0, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr style={{ textAlign: "left", color: "var(--muted)" }}>
              <th style={{ padding: "14px 20px" }}>Anggota</th>
              <th style={{ padding: "14px 20px" }}>Email</th>
              <th style={{ padding: "14px 20px" }}>Bidang</th>
              <th style={{ padding: "14px 20px" }}>Peran</th>
              <th style={{ padding: "14px 20px" }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {list.map((a) => (
              <tr key={a.id} style={{ borderTop: "1px solid var(--line)" }}>
                <td style={{ padding: "12px 20px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 10, fontWeight: 600 }}>
                    <span className="avatar" style={{ background: a.warna }}>{inisial(a.nama)}</span>
                    {a.nama}
                  </span>
                </td>
                <td style={{ padding: "12px 20px" }}>{a.email}</td>
                <td style={{ padding: "12px 20px" }}>{a.bidang ?? "-"}</td>
                <td style={{ padding: "12px 20px" }}><span className="chip admin">{NAMA_PERAN[a.peran]}</span></td>
                <td style={{ padding: "12px 20px" }}>{a.aktif ? "Aktif" : "Nonaktif"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
