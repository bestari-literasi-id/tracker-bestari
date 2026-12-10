import { getSaya, inisial, NAMA_PERAN } from "@/lib/anggota";

export default async function Profil() {
  const { saya } = await getSaya();
  const baris: [string, string][] = [
    ["Nama", saya.nama],
    ["Email login", saya.email],
    ["Peran", NAMA_PERAN[saya.peran]],
    ["Bidang", saya.bidang ?? "-"],
  ];
  return (
    <>
      <header>
        <h1 className="page-title">Profil</h1>
        <div className="page-sub">Data akun kamu. Ubah profil & foto akan ditambahkan nanti.</div>
      </header>
      <section className="card" style={{ display: "flex", gap: 20, alignItems: "flex-start", flexWrap: "wrap" }}>
        <span className="avatar" style={{ background: saya.warna, width: 72, height: 72, fontSize: 22 }}>
          {inisial(saya.nama)}
        </span>
        <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "max-content 1fr", gap: "10px 24px", fontSize: 15 }}>
          {baris.map(([k, v]) => (
            <div key={k} style={{ display: "contents" }}>
              <dt style={{ color: "var(--muted)" }}>{k}</dt>
              <dd style={{ margin: 0, fontWeight: 600 }}>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
