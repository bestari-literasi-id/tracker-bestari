"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { simpanRapat, tugasDariRapat } from "@/app/(app)/diskusi/actions";
import { Avatar } from "@/components/tugas/Avatar";
import { KATEGORI, type Kategori, type Orang } from "@/lib/tugas";

export type NilaiRapat = {
  id?: string;
  judul?: string;
  tanggal?: string;
  agenda_id?: string | null;
  peserta?: string[];
  isi?: string | null;
  keputusan?: string | null;
};

export default function FormRapat({
  nilai, anggota, agenda, batalHref,
}: { nilai: NilaiRapat; anggota: Orang[]; agenda: { id: string; judul: string }[]; batalHref: string }) {
  const [state, action, pending] = useActionState(simpanRapat, null);
  const [peserta, setPeserta] = useState<string[]>(nilai.peserta ?? []);

  return (
    <form action={action} className="card form-tugas">
      {state?.error && <div className="alert" role="alert">{state.error}</div>}
      {nilai.id && <input type="hidden" name="id" value={nilai.id} />}

      <div className="field">
        <label htmlFor="judul">Judul rapat *</label>
        <input id="judul" name="judul" className="input" required defaultValue={nilai.judul ?? ""} placeholder="Contoh: Rapat bagi tugas minggu ini" />
      </div>

      <div className="grid-form">
        <div className="field">
          <label htmlFor="tanggal">Tanggal *</label>
          <input id="tanggal" name="tanggal" type="date" className="input" required defaultValue={nilai.tanggal ?? ""} />
        </div>
        <div className="field">
          <label htmlFor="agenda_id">Dari agenda Kalender (opsional)</label>
          <select id="agenda_id" name="agenda_id" className="input" defaultValue={nilai.agenda_id ?? ""}>
            <option value="">— Tidak terhubung —</option>
            {agenda.map((a) => <option key={a.id} value={a.id}>{a.judul}</option>)}
          </select>
        </div>
      </div>

      <div className="field">
        <span className="lbl">Yang hadir</span>
        <div className="pilih-chip">
          {anggota.map((o) => {
            const on = peserta.includes(o.id);
            return (
              <label key={o.id} className={"pchip" + (on ? " on" : "")}>
                <input type="checkbox" name="peserta" value={o.id} checked={on}
                  onChange={() => setPeserta((p) => (on ? p.filter((x) => x !== o.id) : [...p, o.id]))} />
                <Avatar o={o} size={20} /> {o.nama.split(" ")[0]}
              </label>
            );
          })}
          <button type="button" className="btn-teks" onClick={() => setPeserta(anggota.map((a) => a.id))}>Semua hadir</button>
        </div>
      </div>

      <div className="field">
        <label htmlFor="isi">Poin pembahasan / notulen</label>
        <textarea id="isi" name="isi" className="input area" rows={8} defaultValue={nilai.isi ?? ""}
          placeholder={"- Evaluasi konten minggu lalu\n- Persiapan webinar literasi\n- ..."} />
      </div>

      <div className="field">
        <label htmlFor="keputusan">Keputusan / kesimpulan</label>
        <textarea id="keputusan" name="keputusan" className="input area" rows={4} defaultValue={nilai.keputusan ?? ""}
          placeholder="Apa saja yang sudah disepakati. Tindak lanjut bisa langsung dijadikan tugas setelah disimpan." />
      </div>

      <div className="form-aksi">
        <Link href={batalHref} className="btn-garis">Batal</Link>
        <button type="submit" className="btn-utama sm" disabled={pending}>
          {pending ? "Menyimpan…" : nilai.id ? "Simpan perubahan" : "Simpan catatan"}
        </button>
      </div>
    </form>
  );
}

/** Form cepat: tindak lanjut rapat → tugas. */
export function FormTindakLanjut({ rapatId, anggota, sayaId }: { rapatId: string; anggota: Orang[]; sayaId: string }) {
  const [state, action, pending] = useActionState(tugasDariRapat.bind(null, rapatId), null);
  const [kunci, setKunci] = useState(0);
  const [kategori, setKategori] = useState<Kategori>("admin");
  const [okTerakhir, setOkTerakhir] = useState<typeof state>(null);
  if (state?.ok && state !== okTerakhir) {
    setOkTerakhir(state);
    setKunci((k) => k + 1);
  }

  return (
    <form key={kunci} action={action} className="tindak-form">
      {state?.error && <div className="alert" role="alert">{state.error}</div>}
      {state?.ok && <div className="sukses" role="status">✓ Tugas dibuat. Tambah lagi kalau perlu.</div>}
      <input name="judul" className="input sm" placeholder="Tindak lanjut, mis. Kirim proposal ke sponsor" aria-label="Tindak lanjut" required />
      <div className="row">
        <select name="pic_id" className="input sm" style={{ width: "auto" }} defaultValue={sayaId} aria-label="PIC">
          {anggota.map((o) => <option key={o.id} value={o.id}>PIC: {o.nama.split(" ")[0]}</option>)}
        </select>
        <select name="kategori" className="input sm" style={{ width: "auto" }} value={kategori} onChange={(e) => setKategori(e.target.value as Kategori)} aria-label="Kategori">
          {KATEGORI.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </select>
        <input type="date" name="deadline" className="input sm" style={{ width: "auto" }} aria-label="Deadline" />
        <button className="btn-utama sm" disabled={pending}>{pending ? "…" : "＋ Jadikan tugas"}</button>
      </div>
    </form>
  );
}
