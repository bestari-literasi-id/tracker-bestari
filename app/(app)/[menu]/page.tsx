import { notFound } from "next/navigation";
import { MENU_UTAMA } from "@/lib/menu";

export default async function MenuSegeraHadir({ params }: PageProps<"/[menu]">) {
  const { menu } = await params;
  const m = MENU_UTAMA.find((x) => x.slug === menu && x.slug !== "");
  if (!m) notFound();
  return (
    <>
      <header>
        <h1 className="page-title">{m.label}</h1>
        <div className="page-sub">{m.desc}</div>
      </header>
      <section className="card soon">
        <div style={{ fontSize: 40 }} aria-hidden="true">🛠️</div>
        <h2>Segera hadir</h2>
        <p>Menu ini sedang dibangun dan akan aktif di tahap berikutnya.</p>
      </section>
    </>
  );
}
