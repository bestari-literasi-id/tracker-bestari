"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import {
  centangTahapan, hapusTahapan, serahTerimaKonten, tambahTahapan, ubahStatusProgram,
} from "@/app/(app)/program/actions";
import { FORMAT_KONTEN, PLATFORM, STATUS_PROGRAM, formatRentang, type StatusProgram } from "@/lib/program";
import type { Orang } from "@/lib/tugas";

export function PilihStatusProgram({ id, status }: { id: string; status: StatusProgram }) {
  const [pending, start] = useTransition();
  const [lokal, setLokal] = useState(status);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="aksi-status">
      <div className="alur" role="group" aria-label="Status program">
        {STATUS_PROGRAM.map((s) => (
          <button
            key={s.id}
            type="button"
            className={"alur-step tombol" + (lokal === s.id ? " kini" : "")}
            disabled={pending}
            aria-pressed={lokal === s.id}
            onClick={() => {
              if (s.id === lokal) return;
              const lama = lokal;
              setLokal(s.id);
              setError(null);
              start(async () => {
                const r = await ubahStatusProgram(id, s.id);
                if (r?.error) { setError(r.error); setLokal(lama); }
              });
            }}
          >
            {s.label}
          </button>
        ))}
      </div>
      {error && <div className="alert" role="alert">{error}</div>}
    </div>
  );
}

type Tahap = { id: string; nama: string; tanggal_mulai: string | null; tanggal_selesai: string | null; selesai: boolean };

export function TahapanEditor({ programId, items }: { programId: string; items: Tahap[] }) {
  const [nama, setNama] = useState("");
  const [mulai, setMulai] = useState("");
  const [selesai, setSelesai] = useState("");
  const [lokal, setLokal] = useState<Record<string, boolean>>({});
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function jalan(fn: () => Promise<{ error?: string } | null>, lalu?: () => void) {
    setError(null);
    start(async () => {
      const r = await fn();
      if (r?.error) setError(r.error);
      else lalu?.();
    });
  }

  return (
    <div className="tahapan">
      {error && <div className="alert" role="alert">{error}</div>}
      <ol>
        {items.map((t, i) => {
          const on = lokal[t.id] ?? t.selesai;
          const sebelumnyaSelesai = i === 0 || (lokal[items[i - 1].id] ?? items[i - 1].selesai);
          const kini = !on && sebelumnyaSelesai;
          return (
            <li key={t.id} className={(on ? "done" : "") + (kini ? " kini" : "")}>
              <label>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={(e) => {
                    const v = e.target.checked;
                    setLokal((l) => ({ ...l, [t.id]: v }));
                    jalan(() => centangTahapan(programId, t.id, v));
                  }}
                />
                <span className="tahap-bulat" aria-hidden="true">{on ? "✓" : ""}</span>
                <span className="tahap-teks">
                  <b>{t.nama}</b>
                  {(t.tanggal_mulai || t.tanggal_selesai) && <small>{formatRentang(t.tanggal_mulai, t.tanggal_selesai)}</small>}
                </span>
              </label>
              <button className="x" aria-label={`Hapus tahapan ${t.nama}`} onClick={() => jalan(() => hapusTahapan(programId, t.id))}>×</button>
            </li>
          );
        })}
        {items.length === 0 && <li className="muted kosong-li">Belum ada tahapan. Tambahkan tahapan besar program, misalnya Pendaftaran, Pelaksanaan, Evaluasi.</li>}
      </ol>
      <form
        className="tambah-row"
        onSubmit={(e) => {
          e.preventDefault();
          jalan(() => tambahTahapan(programId, nama, mulai, selesai), () => { setNama(""); setMulai(""); setSelesai(""); });
        }}
      >
        <input className="input sm" placeholder="Tahapan baru…" value={nama} onChange={(e) => setNama(e.target.value)} />
        <input className="input sm" type="date" aria-label="Tanggal mulai tahapan" title="Mulai" style={{ maxWidth: 160 }} value={mulai} onChange={(e) => setMulai(e.target.value)} />
        <input className="input sm" type="date" aria-label="Tanggal selesai tahapan" title="Selesai (opsional)" style={{ maxWidth: 160 }} value={selesai} onChange={(e) => setSelesai(e.target.value)} />
        <button className="btn-utama sm" disabled={pending || !nama.trim()}>Tambah</button>
      </form>
    </div>
  );
}

export function FormSerahTerima({
  programId, anggota, picBawaan,
}: { programId: string; anggota: Orang[]; picBawaan: string | null }) {
  const [buka, setBuka] = useState(false);
  const [state, action, pending] = useActionState(serahTerimaKonten, null);
  const formRef = useRef<HTMLFormElement>(null);
  const namaPic = anggota.find((a) => a.id === picBawaan)?.nama.split(" ")[0] ?? "Medsos";

  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  if (!buka) {
    return (
      <button type="button" className="btn-tambah-garis" onClick={() => setBuka(true)}>
        + Buat tugas publikasi untuk {namaPic}
      </button>
    );
  }
  return (
    <form ref={formRef} action={action} className="serah-form">
      <input type="hidden" name="program_id" value={programId} />
      {state?.error && <div className="alert" role="alert">{state.error}</div>}
      {state?.ok && <div className="sukses" role="status">✓ Tersimpan. Konten masuk kalender & tugas publikasi sudah dibuat.</div>}
      <div className="field">
        <label htmlFor="st-judul">Ide / judul konten *</label>
        <input id="st-judul" name="judul" className="input sm" required placeholder="Contoh: Teaser pendaftaran kelas" />
      </div>
      <div className="grid-form">
        <div className="field">
          <label htmlFor="st-platform">Platform</label>
          <select id="st-platform" name="platform" className="input sm" defaultValue="ig">
            {PLATFORM.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="st-format">Format</label>
          <select id="st-format" name="format" className="input sm" defaultValue="Feed">
            {FORMAT_KONTEN.map((f) => <option key={f}>{f}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="st-tgl">Rencana tayang</label>
          <input id="st-tgl" name="tanggal_tayang" type="date" className="input sm" />
        </div>
        <div className="field">
          <label htmlFor="st-pic">Dikerjakan oleh *</label>
          <select id="st-pic" name="pic_id" className="input sm" required defaultValue={picBawaan ?? ""}>
            <option value="">Pilih orang…</option>
            {anggota.map((a) => <option key={a.id} value={a.id}>{a.nama}</option>)}
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="st-brief">Brief / info penting</label>
        <textarea id="st-brief" name="brief" className="input area" rows={3} placeholder="Poin yang wajib ada: tanggal acara, link daftar, narahubung, dll." />
      </div>
      <div className="form-aksi">
        <button type="button" className="btn-garis" onClick={() => setBuka(false)}>Tutup</button>
        <button type="submit" className="btn-utama sm" disabled={pending}>{pending ? "Menyimpan…" : "Serahkan ke Medsos"}</button>
      </div>
      <small className="muted">Otomatis dibuat: 1 konten (status Ide) di menu Konten + 1 tugas kategori Medsos dengan deadline = rencana tayang.</small>
    </form>
  );
}
