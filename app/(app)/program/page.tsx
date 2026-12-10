import Link from "next/link";
import { Avatar } from "@/components/tugas/Avatar";
import { Progres } from "@/components/tugas/PapanTugas";
import BelumSiap from "@/components/tugas/BelumSiap";
import RealtimeRefresh from "@/components/RealtimeRefresh";
import { TombolAksi, TombolKonfirmasi } from "@/components/umum/Interaktif";
import { getSaya } from "@/lib/anggota";
import { createClient } from "@/lib/supabase/server";
import {
  INFO_STATUS_PROGRAM, SELECT_PROGRAM, STATUS_PROGRAM, formatRentang, progresProgram, type ProgramRingkas,
} from "@/lib/program";
import { hapusPermanenProgram, pulihkanProgram } from "./actions";

export const metadata = { title: "Program · Tracker Tim Bestari" };

const URUTAN = { berjalan: 0, rencana: 1, selesai: 2 } as const;

export default async function HalamanProgram({ searchParams }: PageProps<"/program">) {
  const { status } = await searchParams;
  const filter = typeof status === "string" ? status : "semua";
  const arsip = filter === "arsip";
  const { saya } = await getSaya();
  const supabase = await createClient();
  let q = supabase.from("program").select(SELECT_PROGRAM);
  q = arsip ? q.not("diarsipkan_pada", "is", null) : q.is("diarsipkan_pada", null);
  const { data, error } = await q.order("tanggal_mulai", { ascending: true, nullsFirst: false });
  const semua = ((data as unknown as ProgramRingkas[] | null) ?? []).sort((a, b) => URUTAN[a.status] - URUTAN[b.status]);
  const tampil = arsip || filter === "semua" ? semua : semua.filter((p) => p.status === filter);
  const hitung = (s: string) => semua.filter((p) => p.status === s).length;

  const pills = [
    { id: "semua", label: "Semua" },
    ...STATUS_PROGRAM.map((s) => ({ id: s.id, label: s.label })),
    { id: "arsip", label: "Arsip" },
  ];

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Program</h1>
          <div className="page-sub">Perencanaan program Bestari dan progresnya, dihitung otomatis dari tugas-tugasnya.</div>
        </div>
        <div className="head-aksi">
          <Link href="/program/baru" className="btn-oranye">+ Program baru</Link>
        </div>
      </header>

      {error ? (
        <BelumSiap pesan={error.message} modul="Program & Konten" file="0004_program_konten.sql" />
      ) : (
        <>
          {!arsip && (
            <div className="stat-grid">
              <div className="stat"><span className="dot" style={{ background: "#084c50" }} /><small>Total program</small><b>{semua.length}</b></div>
              {STATUS_PROGRAM.map((s) => (
                <div key={s.id} className="stat"><span className="dot" style={{ background: s.warna }} /><small>{s.label}</small><b>{hitung(s.id)}</b></div>
              ))}
            </div>
          )}

          <nav className="pill-row" aria-label="Saring program">
            {pills.map((p) => (
              <Link key={p.id} href={p.id === "semua" ? "/program" : `/program?status=${p.id}`} className={"pill" + (filter === p.id ? " on" : "")}>
                {p.label}
              </Link>
            ))}
          </nav>

          {tampil.length === 0 ? (
            <section className="card soon">
              <div style={{ fontSize: 40 }} aria-hidden="true">{arsip ? "🗂️" : "📚"}</div>
              <h2>{arsip ? "Arsip kosong" : "Belum ada program"}</h2>
              <p>{arsip ? "Program yang diarsipkan akan muncul di sini." : "Klik “+ Program baru” untuk mulai merencanakan program pertama."}</p>
            </section>
          ) : (
            <div className="prog-grid">
              {tampil.map((p) => {
                const pr = progresProgram(p.tugas);
                const st = INFO_STATUS_PROGRAM[p.status];
                const jmlKonten = p.konten.filter((k) => !k.diarsipkan_pada).length;
                return (
                  <div key={p.id} className="prog-card">
                    <Link href={`/program/${p.id}`} className="prog-link">
                      <div className="kartu-top">
                        <span className={"chip " + st.kelas}>{st.label}</span>
                        <span className="muted kecil">{formatRentang(p.tanggal_mulai, p.tanggal_selesai)}</span>
                      </div>
                      <h2 className="prog-nama">{p.nama}</h2>
                      {p.deskripsi && <p className="prog-desk">{p.deskripsi}</p>}
                      <div className="prog-bar">
                        <div className="row" style={{ justifyContent: "space-between" }}>
                          <span className="muted kecil">{pr.label}</span>
                        </div>
                        <Progres n={pr.persen} />
                      </div>
                      <div className="kartu-bawah">
                        {p.pic && <span className="pic-cell kecil"><Avatar o={p.pic} size={24} /> PIC {p.pic.nama.split(" ")[0]}</span>}
                        <span className="muted kecil">{jmlKonten ? `${jmlKonten} konten terhubung` : "Belum ada konten"}</span>
                      </div>
                    </Link>
                    {arsip && (
                      <div className="prog-arsip">
                        <TombolAksi label="Pulihkan" aksi={pulihkanProgram.bind(null, p.id)} />
                        {saya.peran === "admin" && (
                          <TombolKonfirmasi
                            label="Hapus permanen"
                            tanya="Hapus program selamanya? Tugas & kontennya tetap ada, hanya lepas dari program."
                            ya="Yakin hapus"
                            aksi={hapusPermanenProgram.bind(null, p.id)}
                          />
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
      <RealtimeRefresh tabel={["program", "tugas"]} />
    </>
  );
}
