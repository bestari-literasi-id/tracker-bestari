"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { simpanTemplate, simpanTugas } from "@/app/(app)/tugas/actions";
import { inisial } from "@/lib/inisial";
import { KATEGORI, NAMA_HARI, PRIORITAS, type Kategori, type Orang, type Prioritas } from "@/lib/tugas";

export type NilaiForm = {
  id?: string;
  nama?: string;
  judul?: string;
  deskripsi?: string | null;
  kategori?: Kategori;
  prioritas?: Prioritas;
  pic_id?: string;
  deadline?: string | null;
  pakai_review?: boolean;
  kolaborator?: string[];
  checklist?: string[];
  template_id?: string;
  program_id?: string | null;
  asal?: "chat" | "rapat" | "kendala";
  asal_id?: string;
  /** Tugas baru langsung masuk kolom ini (dari tombol + di papan). */
  status_awal?: "proses";
  // khusus template
  pola?: string;
  hari_minggu?: number | null;
  tanggal_bulan?: number | null;
  pic_berulang?: string;
};

export default function FormTugas({
  jenis,
  nilai,
  anggota,
  batalHref,
  program = [],
}: {
  jenis: "tugas-baru" | "tugas-ubah" | "template";
  nilai: NilaiForm;
  anggota: Orang[];
  batalHref: string;
  program?: { id: string; nama: string }[];
}) {
  const [state, action, pending] = useActionState(jenis === "template" ? simpanTemplate : simpanTugas, null);
  const [kategori, setKategori] = useState<Kategori>(nilai.kategori ?? "admin");
  const [pic, setPic] = useState(nilai.pic_id ?? "");
  const [pola, setPola] = useState(nilai.pola ?? "");
  const isTemplate = jenis === "template";

  return (
    <form action={action} className="card form-tugas">
      {state?.error && <div className="alert" role="alert">{state.error}</div>}
      {nilai.id && <input type="hidden" name="id" value={nilai.id} />}
      {nilai.template_id && <input type="hidden" name="template_id" value={nilai.template_id} />}
      {nilai.status_awal && <input type="hidden" name="status_awal" value={nilai.status_awal} />}
      {nilai.asal && nilai.asal_id && (
        <>
          <input type="hidden" name="asal" value={nilai.asal} />
          <input type="hidden" name="asal_id" value={nilai.asal_id} />
        </>
      )}

      {isTemplate && (
        <div className="field">
          <label htmlFor="nama">Nama template</label>
          <input id="nama" name="nama" className="input" defaultValue={nilai.nama ?? ""} placeholder="Contoh: Rekap insight mingguan" />
        </div>
      )}

      <div className="field">
        <label htmlFor="judul">{isTemplate ? "Judul tugas yang dibuat" : "Judul tugas"} *</label>
        <input id="judul" name="judul" className="input" required defaultValue={nilai.judul ?? ""} placeholder="Contoh: Desain poster webinar literasi" autoFocus={!isTemplate} />
      </div>

      <div className="field">
        <label htmlFor="deskripsi">Deskripsi</label>
        <textarea id="deskripsi" name="deskripsi" className="input area" rows={3} defaultValue={nilai.deskripsi ?? ""} placeholder="Detail, brief, atau catatan tambahan (boleh kosong)" />
      </div>

      <div className="field">
        <span className="lbl">Kategori</span>
        <div className="pilih-chip">
          {KATEGORI.map((k) => (
            <label key={k.id} className={"pchip" + (kategori === k.id ? " on" : "")} style={kategori === k.id ? { background: k.bg, color: k.warna, borderColor: k.warna } : undefined}>
              <input type="radio" name="kategori" value={k.id} checked={kategori === k.id} onChange={() => setKategori(k.id)} />
              {k.label}
            </label>
          ))}
        </div>
      </div>

      <div className="grid-form">
        <div className="field">
          <label htmlFor="prioritas">Prioritas</label>
          <select id="prioritas" name="prioritas" className="input" defaultValue={nilai.prioritas ?? "sedang"}>
            {PRIORITAS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </div>
        {!isTemplate && (
          <>
            <div className="field">
              <label htmlFor="pic_id">PIC (penanggung jawab) *</label>
              <select id="pic_id" name="pic_id" className="input" required value={pic} onChange={(e) => setPic(e.target.value)}>
                <option value="">Pilih orang…</option>
                {anggota.map((a) => <option key={a.id} value={a.id}>{a.nama}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="deadline">Deadline</label>
              <input id="deadline" name="deadline" type="date" className="input" defaultValue={nilai.deadline ?? ""} />
            </div>
          </>
        )}
      </div>

      {!isTemplate && (
        <div className="field">
          <label htmlFor="program_id">Bagian dari program</label>
          <select id="program_id" name="program_id" className="input" defaultValue={nilai.program_id ?? ""}>
            <option value="">Tidak terkait program</option>
            {program.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
          </select>
          <small className="muted">Tugas yang disambungkan ke program ikut menghitung progres program itu.</small>
        </div>
      )}

      {!isTemplate && (
        <div className="field">
          <span className="lbl">Kolaborator (ikut bantu)</span>
          <div className="pilih-chip">
            {anggota.filter((a) => a.id !== pic).map((a) => (
              <label key={a.id} className="pchip cek">
                <input type="checkbox" name="kolaborator" value={a.id} defaultChecked={nilai.kolaborator?.includes(a.id)} />
                <span className="avatar" style={{ background: a.warna, width: 20, height: 20, fontSize: 9 }}>{inisial(a.nama)}</span>
                {a.nama}
              </label>
            ))}
            {anggota.filter((a) => a.id !== pic).length === 0 && <span className="muted">Belum ada anggota lain.</span>}
          </div>
        </div>
      )}

      <label className="toggle-row">
        <input type="checkbox" name="pakai_review" defaultChecked={nilai.pakai_review ?? false} />
        <span>
          <b>Pakai tahap Review</b>
          <small>Centang kalau tugas ini perlu dicek dulu sebelum Selesai.</small>
        </span>
      </label>

      {(jenis === "tugas-baru" || isTemplate) && (
        <div className="field">
          <label htmlFor="checklist">Checklist {isTemplate ? "bawaan" : ""}</label>
          <textarea id="checklist" name="checklist" className="input area" rows={4} defaultValue={(nilai.checklist ?? []).join("\n")} placeholder={"Satu langkah per baris, misalnya:\nBuat draft\nMinta masukan\nFinalisasi"} />
          <small className="muted">Progres % dihitung otomatis dari checklist yang dicentang.</small>
        </div>
      )}

      {jenis === "tugas-baru" && (
        <div className="field">
          <label htmlFor="lampiran">Lampiran link (Drive/Canva)</label>
          <textarea id="lampiran" name="lampiran" className="input area" rows={2} placeholder={"Satu link per baris. Boleh pakai nama: Draft poster | https://canva.com/..."} />
        </div>
      )}

      {isTemplate && (
        <fieldset className="berulang">
          <legend>Tugas berulang (opsional)</legend>
          <div className="grid-form">
            <div className="field">
              <label htmlFor="pola">Ulangi</label>
              <select id="pola" name="pola" className="input" value={pola} onChange={(e) => setPola(e.target.value)}>
                <option value="">Tidak berulang</option>
                <option value="harian">Setiap hari</option>
                <option value="mingguan">Setiap minggu</option>
                <option value="bulanan">Setiap bulan</option>
              </select>
            </div>
            {pola === "mingguan" && (
              <div className="field">
                <label htmlFor="hari_minggu">Hari</label>
                <select id="hari_minggu" name="hari_minggu" className="input" defaultValue={nilai.hari_minggu ?? 1}>
                  {NAMA_HARI.slice(1).map((h, i) => <option key={h} value={i + 1}>{h}</option>)}
                </select>
              </div>
            )}
            {pola === "bulanan" && (
              <div className="field">
                <label htmlFor="tanggal_bulan">Tanggal</label>
                <select id="tanggal_bulan" name="tanggal_bulan" className="input" defaultValue={nilai.tanggal_bulan ?? 1}>
                  {Array.from({ length: 28 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
                </select>
              </div>
            )}
            {pola && (
              <div className="field">
                <label htmlFor="pic_berulang">PIC</label>
                <select id="pic_berulang" name="pic_berulang" className="input" defaultValue={nilai.pic_berulang ?? ""} required>
                  <option value="">Pilih orang…</option>
                  {anggota.map((a) => <option key={a.id} value={a.id}>{a.nama}</option>)}
                </select>
              </div>
            )}
          </div>
          {pola && <small className="muted">Tugas otomatis dibuat jam 00.05 WIB di hari jadwalnya, dengan deadline hari itu juga.</small>}
        </fieldset>
      )}

      <div className="form-aksi">
        <Link href={batalHref} className="btn-garis">Batal</Link>
        <button type="submit" className="btn-utama sm" disabled={pending}>
          {pending ? "Menyimpan…" : isTemplate ? "Simpan template" : jenis === "tugas-baru" ? "Buat tugas" : "Simpan perubahan"}
        </button>
      </div>
    </form>
  );
}
