"use client";

import Link from "next/link";
import { useActionState } from "react";
import { simpanProgram } from "@/app/(app)/program/actions";
import { STATUS_PROGRAM, type StatusProgram } from "@/lib/program";
import type { Orang } from "@/lib/tugas";

export type NilaiProgram = {
  id?: string;
  nama?: string;
  deskripsi?: string | null;
  status?: StatusProgram;
  pic_id?: string;
  tanggal_mulai?: string | null;
  tanggal_selesai?: string | null;
};

export default function FormProgram({
  nilai, anggota, batalHref,
}: { nilai: NilaiProgram; anggota: Orang[]; batalHref: string }) {
  const [state, action, pending] = useActionState(simpanProgram, null);
  const baru = !nilai.id;
  return (
    <form action={action} className="card form-tugas">
      {state?.error && <div className="alert" role="alert">{state.error}</div>}
      {nilai.id && <input type="hidden" name="id" value={nilai.id} />}

      <div className="field">
        <label htmlFor="nama">Nama program *</label>
        <input id="nama" name="nama" className="input" required defaultValue={nilai.nama ?? ""} placeholder="Contoh: Kelas Menulis Cerpen Batch 4" autoFocus />
      </div>

      <div className="field">
        <label htmlFor="deskripsi">Deskripsi singkat</label>
        <textarea id="deskripsi" name="deskripsi" className="input area" rows={3} defaultValue={nilai.deskripsi ?? ""} placeholder="Tujuan, sasaran peserta, dan gambaran kegiatannya" />
      </div>

      <div className="grid-form">
        <div className="field">
          <label htmlFor="pic_id">PIC program *</label>
          <select id="pic_id" name="pic_id" className="input" required defaultValue={nilai.pic_id ?? ""}>
            <option value="">Pilih orang…</option>
            {anggota.map((a) => <option key={a.id} value={a.id}>{a.nama}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="status">Status</label>
          <select id="status" name="status" className="input" defaultValue={nilai.status ?? "rencana"}>
            {STATUS_PROGRAM.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </div>
      </div>

      <div className="grid-form">
        <div className="field">
          <label htmlFor="tanggal_mulai">Tanggal mulai</label>
          <input id="tanggal_mulai" name="tanggal_mulai" type="date" className="input" defaultValue={nilai.tanggal_mulai ?? ""} />
        </div>
        <div className="field">
          <label htmlFor="tanggal_selesai">Tanggal selesai</label>
          <input id="tanggal_selesai" name="tanggal_selesai" type="date" className="input" defaultValue={nilai.tanggal_selesai ?? ""} />
        </div>
      </div>

      {baru && (
        <div className="field">
          <label htmlFor="tahapan">Tahapan program</label>
          <textarea id="tahapan" name="tahapan" className="input area" rows={4} placeholder={"Satu tahapan per baris, misalnya:\nPendaftaran\nSesi kelas\nSertifikat & evaluasi"} />
          <small className="muted">Tanggal tiap tahapan bisa diatur nanti di halaman detail program.</small>
        </div>
      )}

      <div className="form-aksi">
        <Link href={batalHref} className="btn-garis">Batal</Link>
        <button type="submit" className="btn-utama sm" disabled={pending}>
          {pending ? "Menyimpan…" : baru ? "Buat program" : "Simpan perubahan"}
        </button>
      </div>
    </form>
  );
}
