import Link from "next/link";
import BelumSiap from "@/components/tugas/BelumSiap";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import { TumpukAvatar } from "@/components/tugas/Avatar";
import { ambilAnggota } from "@/lib/data-tugas";
import { createClient } from "@/lib/supabase/server";
import { formatTanggalPanjang } from "@/lib/program";
import { ringkas } from "@/lib/diskusi";
import type { Orang } from "@/lib/tugas";

type Baris = { id: string; judul: string; tanggal: string; peserta: string[]; isi: string | null; keputusan: string | null };

export default async function DaftarRapat() {
  const supabase = await createClient();
  const [{ data, error }, anggota, { data: tugas }] = await Promise.all([
    supabase
      .from("catatan_rapat")
      .select("id, judul, tanggal, peserta, isi, keputusan")
      .is("diarsipkan_pada", null)
      .order("tanggal", { ascending: false })
      .order("dibuat_pada", { ascending: false })
      .limit(100),
    ambilAnggota(),
    supabase.from("tugas").select("asal_id").eq("asal", "rapat").is("diarsipkan_pada", null),
  ]);
  if (error) return <BelumSiap pesan={error.message} modul="Diskusi" file="0006_diskusi.sql" />;
  const list = (data as Baris[]) ?? [];
  const peta = new Map(anggota.map((a) => [a.id, a]));
  const jmlTugas = new Map<string, number>();
  for (const t of (tugas as { asal_id: string | null }[] | null) ?? []) {
    if (t.asal_id) jmlTugas.set(t.asal_id, (jmlTugas.get(t.asal_id) ?? 0) + 1);
  }

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="muted kecil">Notulen rapat tim. Tindak lanjutnya bisa langsung dijadikan tugas.</span>
        <Link href="/diskusi/rapat/baru" className="btn-oranye">＋ Catatan rapat baru</Link>
      </div>
      <div className="rapat-list">
        {list.map((r) => {
          const hadir = r.peserta.map((id) => peta.get(id)).filter(Boolean) as Orang[];
          const n = jmlTugas.get(r.id) ?? 0;
          return (
            <Link key={r.id} href={`/diskusi/rapat/${r.id}`} className="card rapat-kartu">
              <div className="rapat-tgl">{formatTanggalPanjang(r.tanggal)}</div>
              <h3>{r.judul}</h3>
              {(r.keputusan || r.isi) && <p className="muted">{ringkas(r.keputusan || r.isi || "", 140)}</p>}
              <div className="row" style={{ justifyContent: "space-between" }}>
                {hadir.length ? <TumpukAvatar orang={hadir} size={24} /> : <span />}
                {n > 0 && <span className="chip" style={{ background: "var(--soft)", color: "var(--utama)" }}>✅ {n} tugas</span>}
              </div>
            </Link>
          );
        })}
        {list.length === 0 && (
          <div className="card kosong">Belum ada catatan rapat. Habis rapat Senin, catat di sini supaya keputusan & tugasnya nggak hilang.</div>
        )}
      </div>
      <RealtimeRefresh tabel={["catatan_rapat"]} />
    </>
  );
}
