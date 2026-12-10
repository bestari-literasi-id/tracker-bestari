"use client";

import Link from "next/link";
import { useActionState } from "react";
import { simpanKonten } from "@/app/(app)/konten/actions";
import { FORMAT_KONTEN, PLATFORM, STATUS_KONTEN, type Platform, type StatusKonten } from "@/lib/program";
import type { Orang } from "@/lib/tugas";

export type NilaiKonten = {
  id?: string;
  judul?: string;
  platform?: Platform;
  format?: string;
  status?: StatusKonten;
  tanggal_tayang?: string | null;
  jam_tayang?: string | null;
  pic_id?: string;
  program_id?: string | null;
  caption?: string | null;
  link_tayang?: string | null;
};

export default function FormKonten({
  nilai, anggota, program, batalHref,
}: { nilai: NilaiKonten; anggota: Orang[]; program: { id: string; nama: string }[]; batalHref: string }) {
  const [state, action, pending] = useActionState(simpanKonten, null);
  const baru = !nilai.id;
  const formatAda = FORMAT_KONTEN.includes(nilai.format ?? "Feed");
  return (
    <form action={action} className="card form-tugas">
      {state?.error && <div className="alert" role="alert">{state.error}</div>}
      {nilai.id && <input type="hidden" name="id" value={nilai.id} />}

      <div className="field">
        <label htmlFor="judul">Judul / ide konten *</label>
        <input id="judul" name="judul" className="input" required defaultValue={nilai.judul ?? ""} placeholder="Contoh: Tips menulis cerpen untuk pemula" autoFocus />
      </div>

      <div className="grid-form">
        <div className="field">
          <label htmlFor="platform">Platform</label>
          <select id="platform" name="platform" className="input" defaultValue={nilai.platform ?? "ig"}>
            {PLATFORM.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="format">Format</label>
          <select id="format" name="format" className="input" defaultValue={nilai.format ?? "Feed"}>
            {!formatAda && <option>{nilai.format}</option>}
            {FORMAT_KONTEN.map((f) => <option key={f}>{f}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="status">Status</label>
          <select id="status" name="status" className="input" defaultValue={nilai.status ?? "ide"}>
            {STATUS_KONTEN.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </div>
      </div>

      <div className="grid-form">
        <div className="field">
          <label htmlFor="tanggal_tayang">Tanggal tayang</label>
          <input id="tanggal_tayang" name="tanggal_tayang" type="date" className="input" defaultValue={nilai.tanggal_tayang ?? ""} />
        </div>
        <div className="field">
          <label htmlFor="jam_tayang">Jam tayang (WIB)</label>
          <input id="jam_tayang" name="jam_tayang" type="time" className="input" defaultValue={nilai.jam_tayang?.slice(0, 5) ?? ""} />
        </div>
        <div className="field">
          <label htmlFor="pic_id">PIC *</label>
          <select id="pic_id" name="pic_id" className="input" required defaultValue={nilai.pic_id ?? ""}>
            <option value="">Pilih orang…</option>
            {anggota.map((a) => <option key={a.id} value={a.id}>{a.nama}</option>)}
          </select>
        </div>
      </div>

      <div className="field">
        <label htmlFor="program_id">Terkait program</label>
        <select id="program_id" name="program_id" className="input" defaultValue={nilai.program_id ?? ""}>
          <option value="">Tidak terkait program (konten rutin)</option>
          {program.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
        </select>
      </div>

      <div className="field">
        <label htmlFor="caption">Caption / brief</label>
        <textarea id="caption" name="caption" className="input area" rows={6} defaultValue={nilai.caption ?? ""} placeholder={"Tulis draft caption, hashtag, atau brief desain di sini.\n\n#BestariLiterasi #RuangBestari"} />
      </div>

      {!baru && (
        <div className="field">
          <label htmlFor="link_tayang">Link postingan (setelah tayang)</label>
          <input id="link_tayang" name="link_tayang" className="input" defaultValue={nilai.link_tayang ?? ""} placeholder="https://instagram.com/p/..." />
        </div>
      )}

      <div className="form-aksi">
        <Link href={batalHref} className="btn-garis">Batal</Link>
        <button type="submit" className="btn-utama sm" disabled={pending}>
          {pending ? "Menyimpan…" : baru ? "Simpan konten" : "Simpan perubahan"}
        </button>
      </div>
    </form>
  );
}
