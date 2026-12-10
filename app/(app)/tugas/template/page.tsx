import Link from "next/link";
import { TombolHapusTemplate } from "@/components/tugas/AksiArsip";
import BelumSiap from "@/components/tugas/BelumSiap";
import { createClient } from "@/lib/supabase/server";
import { INFO_KATEGORI, NAMA_HARI, formatTanggal, type Kategori } from "@/lib/tugas";

export const metadata = { title: "Template & tugas berulang · Tracker Tim Bestari" };

type Baris = {
  id: string; nama: string; judul: string; kategori: Kategori; checklist: string[];
  jadwal: { pola: string; hari_minggu: number | null; tanggal_bulan: number | null; aktif: boolean; jadwal_berikutnya: string; pic: { nama: string } | null }[];
};

function teksJadwal(j: Baris["jadwal"][number]) {
  const pic = j.pic?.nama.split(" ")[0] ?? "-";
  const pola = j.pola === "harian" ? "Setiap hari" : j.pola === "mingguan" ? `Setiap ${NAMA_HARI[j.hari_minggu ?? 1]}` : `Setiap tanggal ${j.tanggal_bulan}`;
  return `${pola} · PIC ${pic} · berikutnya ${formatTanggal(j.jadwal_berikutnya)}`;
}

export default async function HalamanTemplate() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("template_tugas")
    .select("id, nama, judul, kategori, checklist, jadwal:jadwal_berulang(pola, hari_minggu, tanggal_bulan, aktif, jadwal_berikutnya, pic:anggota!jadwal_berulang_pic_id_fkey(nama))")
    .is("diarsipkan_pada", null)
    .order("nama");
  const list = (data as unknown as Baris[] | null) ?? [];
  return (
    <>
      <div className="crumb"><Link href="/tugas">← Kembali ke Tugas</Link></div>
      <header className="page-head">
        <div>
          <h1 className="page-title">Template &amp; tugas berulang</h1>
          <div className="page-sub">Simpan cetakan tugas yang sering dipakai. Atur juga supaya dibuat otomatis harian, mingguan, atau bulanan.</div>
        </div>
        <div className="head-aksi"><Link href="/tugas/template/baru" className="btn-oranye">+ Template baru</Link></div>
      </header>
      {error ? <BelumSiap pesan={error.message} /> : (
        <div className="grid3">
          {list.map((t) => {
            const k = INFO_KATEGORI[t.kategori];
            const j = t.jadwal.find((x) => x.aktif);
            return (
              <div key={t.id} className="card tpl-card">
                <div className="kartu-top">
                  <span className="chip" style={{ background: k.bg, color: k.warna }}>{k.label}</span>
                  {j && <span className="chip berulang-chip">↻ Berulang</span>}
                </div>
                <div className="kartu-judul">{t.nama}</div>
                <div className="muted kecil">{t.judul} · {t.checklist.length} checklist</div>
                {j && <div className="kecil jadwal-teks">{teksJadwal(j)}</div>}
                <div className="tpl-aksi">
                  <Link href={`/tugas/baru?template=${t.id}`} className="btn-utama sm">Pakai sekarang</Link>
                  <Link href={`/tugas/template/${t.id}`} className="btn-garis">Ubah</Link>
                  <TombolHapusTemplate id={t.id} />
                </div>
              </div>
            );
          })}
          {list.length === 0 && (
            <div className="card soon" style={{ gridColumn: "1 / -1" }}>
              <h2>Belum ada template</h2>
              <p>Contoh: &quot;Rekap insight mingguan&quot; tiap Jumat, atau &quot;Laporan keuangan&quot; tiap tanggal 1.</p>
            </div>
          )}
        </div>
      )}
    </>
  );
}
