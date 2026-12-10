"use client";

import { useActionState, useState, useTransition } from "react";
import { arsipkanPengumuman, sematkanPengumuman, simpanPengumuman } from "@/app/(app)/diskusi/actions";
import { TeksPesan } from "@/components/diskusi/TeksPesan";
import { Avatar } from "@/components/tugas/Avatar";
import { formatTanggal, formatWaktu, type Orang } from "@/lib/tugas";
import type { Pengumuman } from "@/lib/diskusi";

export function FormPengumuman({ nilai, onSelesai }: { nilai?: Pengumuman; onSelesai?: () => void }) {
  const [kunci, setKunci] = useState(0);
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof simpanPengumuman>>, fd: FormData) => {
    const r = await simpanPengumuman(prev, fd);
    if (r?.ok) {
      if (onSelesai) onSelesai();
      else setKunci((k) => k + 1); // kosongkan form
    }
    return r;
  }, null);

  return (
    <form key={kunci} action={action} className="form-pengumuman">
      {state?.error && <div className="alert" role="alert">{state.error}</div>}
      {nilai && <input type="hidden" name="id" value={nilai.id} />}
      <div className="field">
        <label htmlFor={"pj-" + (nilai?.id ?? "baru")}>Judul *</label>
        <input id={"pj-" + (nilai?.id ?? "baru")} name="judul" className="input sm" required defaultValue={nilai?.judul ?? ""} placeholder="Contoh: Deadline laporan donatur Jumat ini" />
      </div>
      <div className="field">
        <label htmlFor={"pi-" + (nilai?.id ?? "baru")}>Isi</label>
        <textarea id={"pi-" + (nilai?.id ?? "baru")} name="isi" className="input area" rows={3} defaultValue={nilai?.isi ?? ""} placeholder="Detail pengumuman (boleh kosong). Link otomatis bisa diklik." />
      </div>
      <div className="row" style={{ gap: 16, alignItems: "flex-end" }}>
        <div className="field" style={{ marginBottom: 0 }}>
          <label htmlFor={"pb-" + (nilai?.id ?? "baru")}>Tampil sampai (opsional)</label>
          <input id={"pb-" + (nilai?.id ?? "baru")} type="date" name="berlaku_sampai" className="input sm" defaultValue={nilai?.berlaku_sampai ?? ""} />
        </div>
        <label className="toggle-row" style={{ margin: 0 }}>
          <input type="checkbox" name="disematkan" defaultChecked={nilai?.disematkan ?? true} /> 📌 Sematkan di atas chat
        </label>
        <div className="row" style={{ marginLeft: "auto" }}>
          {onSelesai && <button type="button" className="btn-garis" onClick={onSelesai}>Batal</button>}
          <button className="btn-utama sm" disabled={pending}>{pending ? "Menyimpan…" : nilai ? "Simpan" : "Umumkan"}</button>
        </div>
      </div>
    </form>
  );
}

export function KartuPengumuman({
  p, pembuat, anggota, sayaId, kedaluwarsa,
}: { p: Pengumuman; pembuat: Orang | null; anggota: Orang[]; sayaId: string; kedaluwarsa: boolean }) {
  const [ubah, setUbah] = useState(false);
  const [yakin, setYakin] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function jalan(fn: () => Promise<{ error?: string } | null>) {
    setError(null);
    start(async () => { const r = await fn(); if (r?.error) setError(r.error); });
  }

  if (ubah) {
    return <article className="card pengumuman"><FormPengumuman nilai={p} onSelesai={() => setUbah(false)} /></article>;
  }
  return (
    <article className={"card pengumuman" + (p.disematkan && !kedaluwarsa ? " pin" : "")}>
      {error && <div className="alert" role="alert">{error}</div>}
      <div className="peng-head">
        <h3>{p.disematkan && !kedaluwarsa && <span aria-label="Disematkan">📌 </span>}{p.judul}</h3>
        {kedaluwarsa && <span className="chip" style={{ background: "#f2f2ee", color: "var(--muted)" }}>Sudah lewat</span>}
      </div>
      {p.isi && <p className="peng-isi"><TeksPesan isi={p.isi} anggota={anggota} sayaId={sayaId} /></p>}
      <div className="peng-foot">
        <span className="pic-cell">
          {pembuat && <Avatar o={pembuat} size={22} />} {pembuat?.nama.split(" ")[0] ?? "—"} · {formatWaktu(p.dibuat_pada)}
          {p.berlaku_sampai && <> · tampil s/d {formatTanggal(p.berlaku_sampai)}</>}
        </span>
        <span className="row">
          <button className="btn-teks" disabled={pending} onClick={() => jalan(() => sematkanPengumuman(p.id, !p.disematkan))}>
            {p.disematkan ? "Lepas sematan" : "📌 Sematkan"}
          </button>
          <button className="btn-teks" onClick={() => setUbah(true)}>Ubah</button>
          {yakin ? (
            <>
              <button className="btn-garis sm" onClick={() => setYakin(false)}>Batal</button>
              <button className="btn-merah sm" disabled={pending} onClick={() => jalan(() => arsipkanPengumuman(p.id))}>Ya, hapus</button>
            </>
          ) : (
            <button className="btn-teks merah" onClick={() => setYakin(true)}>Hapus</button>
          )}
        </span>
      </div>
    </article>
  );
}
