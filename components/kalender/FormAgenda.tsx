"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { simpanAgenda } from "@/app/(app)/kalender/actions";
import { JENIS_AGENDA, type JenisAgenda } from "@/lib/kalender";
import type { Orang } from "@/lib/tugas";

export type NilaiAgenda = {
  id?: string;
  judul?: string;
  jenis?: JenisAgenda;
  tanggal?: string | null;
  jam_mulai?: string | null;
  jam_selesai?: string | null;
  tempat?: string | null;
  deskripsi?: string | null;
  untuk_semua?: boolean;
  pic_id?: string | null;
  ulang?: "tidak" | "mingguan";
  ulang_sampai?: string | null;
};

export default function FormAgenda({
  nilai, anggota, batalHref,
}: { nilai: NilaiAgenda; anggota: Orang[]; batalHref: string }) {
  const [state, action, pending] = useActionState(simpanAgenda, null);
  const [ulang, setUlang] = useState(nilai.ulang ?? "tidak");
  const baru = !nilai.id;
  return (
    <form action={action} className="card form-tugas">
      {state?.error && <div className="alert" role="alert">{state.error}</div>}
      {nilai.id && <input type="hidden" name="id" value={nilai.id} />}

      <div className="field">
        <label htmlFor="judul">Judul agenda *</label>
        <input id="judul" name="judul" className="input" required defaultValue={nilai.judul ?? ""} placeholder="Contoh: Rapat persiapan Lomba Baca Puisi" autoFocus />
      </div>

      <div className="grid-form">
        <div className="field">
          <label htmlFor="jenis">Jenis</label>
          <select id="jenis" name="jenis" className="input" defaultValue={nilai.jenis ?? "rapat"}>
            {JENIS_AGENDA.map((j) => <option key={j.id} value={j.id}>{j.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="siapa">Untuk siapa</label>
          <select id="siapa" name="siapa" className="input" defaultValue={nilai.untuk_semua === false && nilai.pic_id ? nilai.pic_id : "semua"}>
            <option value="semua">Semua tim</option>
            {anggota.map((a) => <option key={a.id} value={a.id}>{a.nama}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="tempat">Tempat / link meeting</label>
          <input id="tempat" name="tempat" className="input" defaultValue={nilai.tempat ?? ""} placeholder="Sekretariat / link Zoom / Google Meet" />
        </div>
      </div>

      <div className="grid-form">
        <div className="field">
          <label htmlFor="tanggal">Tanggal *</label>
          <input id="tanggal" name="tanggal" type="date" className="input" required defaultValue={nilai.tanggal ?? ""} />
        </div>
        <div className="field">
          <label htmlFor="jam_mulai">Jam mulai (WIB)</label>
          <input id="jam_mulai" name="jam_mulai" type="time" className="input" defaultValue={nilai.jam_mulai?.slice(0, 5) ?? ""} />
        </div>
        <div className="field">
          <label htmlFor="jam_selesai">Jam selesai</label>
          <input id="jam_selesai" name="jam_selesai" type="time" className="input" defaultValue={nilai.jam_selesai?.slice(0, 5) ?? ""} />
        </div>
      </div>
      <p className="muted kecil" style={{ marginTop: -6 }}>Jam dikosongkan = agenda seharian.</p>

      <div className="grid-form">
        <div className="field">
          <label htmlFor="ulang">Berulang?</label>
          <select id="ulang" name="ulang" className="input" value={ulang} onChange={(e) => setUlang(e.target.value as "tidak" | "mingguan")}>
            <option value="tidak">Sekali saja</option>
            <option value="mingguan">Tiap minggu (hari yang sama)</option>
          </select>
        </div>
        {ulang === "mingguan" && (
          <div className="field">
            <label htmlFor="ulang_sampai">Berulang sampai (opsional)</label>
            <input id="ulang_sampai" name="ulang_sampai" type="date" className="input" defaultValue={nilai.ulang_sampai ?? ""} />
          </div>
        )}
      </div>

      <div className="field">
        <label htmlFor="deskripsi">Catatan / agenda pembahasan</label>
        <textarea id="deskripsi" name="deskripsi" className="input area" rows={5} defaultValue={nilai.deskripsi ?? ""} placeholder={"1. Evaluasi minggu lalu\n2. Bagi tugas minggu ini"} />
      </div>

      <div className="form-aksi">
        <Link href={batalHref} className="btn-garis">Batal</Link>
        <button type="submit" className="btn-utama sm" disabled={pending}>
          {pending ? "Menyimpan…" : baru ? "Simpan agenda" : "Simpan perubahan"}
        </button>
      </div>
    </form>
  );
}
