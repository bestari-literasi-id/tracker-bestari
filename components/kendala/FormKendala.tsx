"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { simpanKendala } from "@/app/(app)/kendala/actions";
import {
  KANAL, KATEGORI_KENDALA, saranPenerima,
  type KanalKendala, type KategoriKendala, type OrangBidang,
} from "@/lib/kendala";

export type NilaiKendala = {
  id?: string;
  nama_peserta?: string;
  kontak?: string | null;
  kanal?: KanalKendala;
  kategori?: KategoriKendala;
  isi?: string;
  mendesak?: boolean;
  dilaporkan_pada?: string;
  diteruskan_ke?: string | null;
  program_id?: string | null;
};

export default function FormKendala({
  nilai, anggota, program, batalHref,
}: { nilai: NilaiKendala; anggota: OrangBidang[]; program: { id: string; nama: string }[]; batalHref: string }) {
  const [state, action, pending] = useActionState(simpanKendala, null);
  const baru = !nilai.id;
  const [kanal, setKanal] = useState<KanalKendala>(nilai.kanal ?? "wa");
  const [kategori, setKategori] = useState<KategoriKendala>(nilai.kategori ?? "kelas");
  const [penerima, setPenerima] = useState(nilai.diteruskan_ke ?? (baru ? saranPenerima(nilai.kategori ?? "kelas", anggota)?.id ?? "" : ""));
  const [diubahManual, setDiubahManual] = useState(!baru);
  const saran = saranPenerima(kategori, anggota);

  return (
    <form action={action} className="card form-tugas">
      {state?.error && <div className="alert" role="alert">{state.error}</div>}
      {nilai.id && <input type="hidden" name="id" value={nilai.id} />}
      <input type="hidden" name="kanal" value={kanal} />

      <div className="grid-form">
        <div className="field">
          <label htmlFor="nama_peserta">Nama peserta *</label>
          <input id="nama_peserta" name="nama_peserta" className="input" required defaultValue={nilai.nama_peserta ?? ""} placeholder="Contoh: Nisa Aulia" autoFocus />
        </div>
        <div className="field">
          <label htmlFor="kontak">Kontak peserta</label>
          <input id="kontak" name="kontak" className="input" defaultValue={nilai.kontak ?? ""} placeholder="No. WA / @username / email" />
        </div>
        <div className="field">
          <label htmlFor="dilaporkan_pada">Tanggal masuk</label>
          <input id="dilaporkan_pada" name="dilaporkan_pada" type="date" className="input" defaultValue={nilai.dilaporkan_pada ?? ""} />
        </div>
      </div>

      <div className="field">
        <span className="lbl">Masuk lewat</span>
        <div className="pill-row" role="radiogroup" aria-label="Kanal">
          {KANAL.map((k) => (
            <button
              key={k.id}
              type="button"
              role="radio"
              aria-checked={kanal === k.id}
              className={"pill" + (kanal === k.id ? " on" : "")}
              onClick={() => setKanal(k.id)}
            >
              {k.ikon} {k.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label htmlFor="isi">Kendalanya apa? *</label>
        <textarea id="isi" name="isi" className="input area" rows={4} required defaultValue={nilai.isi ?? ""} placeholder="Tempel atau ringkas pesan peserta. Contoh: Sertifikat Kelas Menulis batch 3 belum masuk ke email." />
      </div>

      <div className="grid-form">
        <div className="field">
          <label htmlFor="kategori">Kategori</label>
          <select
            id="kategori"
            name="kategori"
            className="input"
            value={kategori}
            onChange={(e) => {
              const k = e.target.value as KategoriKendala;
              setKategori(k);
              const s = saranPenerima(k, anggota);
              if (!diubahManual && s) setPenerima(s.id);
            }}
          >
            {KATEGORI_KENDALA.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="diteruskan_ke">Teruskan ke</label>
          <select
            id="diteruskan_ke"
            name="diteruskan_ke"
            className="input"
            value={penerima}
            onChange={(e) => { setPenerima(e.target.value); setDiubahManual(true); }}
          >
            <option value="">Belum diteruskan</option>
            {anggota.map((a) => <option key={a.id} value={a.id}>{a.nama}{saran?.id === a.id ? " (disarankan)" : ""}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="program_id">Program terkait</label>
          <select id="program_id" name="program_id" className="input" defaultValue={nilai.program_id ?? ""}>
            <option value="">— Tidak ada —</option>
            {program.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
          </select>
        </div>
      </div>
      {saran && penerima !== saran.id && (
        <p className="saran-hint">
          Kategori {KATEGORI_KENDALA.find((k) => k.id === kategori)?.label} biasanya ditangani <b>{saran.nama}</b>.{" "}
          <button type="button" className="btn-teks" onClick={() => setPenerima(saran.id)}>Pakai saran</button>
        </p>
      )}

      <label className="toggle-row">
        <input type="checkbox" name="mendesak" defaultChecked={nilai.mendesak ?? false} />
        <span><b>Mendesak</b><small>Peserta butuh jawaban hari ini. Ditandai merah di daftar.</small></span>
      </label>

      <div className="form-aksi">
        <Link href={batalHref} className="btn-garis">Batal</Link>
        <button type="submit" className="btn-utama sm" disabled={pending}>
          {pending ? "Menyimpan…" : baru ? (penerima ? "Simpan & teruskan" : "Simpan kendala") : "Simpan perubahan"}
        </button>
      </div>
    </form>
  );
}
