"use client";

import { useState, useTransition } from "react";
import { hapusKomentar, kirimKomentar, ubahKomentar } from "@/app/(app)/diskusi/actions";
import { InputSebut } from "@/components/diskusi/InputSebut";
import { TeksPesan } from "@/components/diskusi/TeksPesan";
import { Avatar } from "@/components/tugas/Avatar";
import { cariSebutan } from "@/lib/diskusi";
import { formatWaktu, type Orang } from "@/lib/tugas";

export type KomentarBaris = {
  id: string;
  penulis_id: string;
  isi: string;
  diedit_pada: string | null;
  dihapus_pada: string | null;
  dibuat_pada: string;
};

export default function Komentar({
  tugasId, items, anggota, sayaId,
}: { tugasId: string; items: KomentarBaris[]; anggota: Orang[]; sayaId: string }) {
  const [teks, setTeks] = useState("");
  const [edit, setEdit] = useState<{ id: string; teks: string } | null>(null);
  const [hapus, setHapus] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const orang = new Map(anggota.map((a) => [a.id, a]));

  function jalan(fn: () => Promise<{ error?: string; ok?: boolean } | null>, lalu?: () => void) {
    setError(null);
    start(async () => {
      const r = await fn();
      if (r?.error) setError(r.error);
      else lalu?.();
    });
  }

  function kirim() {
    const isi = teks.trim();
    if (!isi || pending) return;
    jalan(() => kirimKomentar(tugasId, isi, cariSebutan(isi, anggota)), () => setTeks(""));
  }

  return (
    <div className="komentar">
      {error && <div className="alert" role="alert">{error}</div>}
      <ul className="kom-list">
        {items.map((k) => {
          const o = orang.get(k.penulis_id) ?? { id: k.penulis_id, nama: "Anggota", warna: "#888" };
          const milikku = k.penulis_id === sayaId;
          return (
            <li key={k.id} className="kom">
              <Avatar o={o} size={30} />
              <div className="kom-body">
                <div className="msg-meta">
                  <b style={{ color: o.warna }}>{o.nama}</b>
                  <small>{formatWaktu(k.dibuat_pada)}{k.diedit_pada && !k.dihapus_pada ? " · diubah" : ""}</small>
                </div>
                {k.dihapus_pada ? (
                  <div className="msg-hapus">🚫 Komentar dihapus</div>
                ) : edit?.id === k.id ? (
                  <div className="msg-edit">
                    <InputSebut value={edit.teks} onChange={(v) => setEdit({ id: k.id, teks: v })} anggota={anggota} rows={2} label="Ubah komentar" />
                    <div className="row">
                      <button className="btn-garis sm" onClick={() => setEdit(null)}>Batal</button>
                      <button className="btn-utama sm" disabled={pending}
                        onClick={() => jalan(() => ubahKomentar(tugasId, k.id, edit.teks, cariSebutan(edit.teks, anggota)), () => setEdit(null))}>
                        Simpan
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="msg-isi"><TeksPesan isi={k.isi} anggota={anggota} sayaId={sayaId} /></div>
                )}
                {milikku && !k.dihapus_pada && edit?.id !== k.id && (
                  hapus === k.id ? (
                    <div className="konfirmasi mini">
                      <span>Hapus komentar ini?</span>
                      <button className="btn-garis sm" onClick={() => setHapus(null)}>Batal</button>
                      <button className="btn-merah sm" disabled={pending} onClick={() => jalan(() => hapusKomentar(tugasId, k.id), () => setHapus(null))}>Ya, hapus</button>
                    </div>
                  ) : (
                    <div className="kom-aksi">
                      <button className="btn-teks" onClick={() => setEdit({ id: k.id, teks: k.isi })}>Ubah</button>
                      <button className="btn-teks merah" onClick={() => setHapus(k.id)}>Hapus</button>
                    </div>
                  )
                )}
              </div>
            </li>
          );
        })}
        {items.length === 0 && <li className="muted kosong-li">Belum ada komentar. Tanya progres atau kasih masukan di sini, ketik @ untuk menyebut nama.</li>}
      </ul>
      <form className="kom-tulis" onSubmit={(e) => { e.preventDefault(); kirim(); }}>
        <InputSebut value={teks} onChange={setTeks} anggota={anggota} onKirim={kirim} rows={2}
          placeholder="Tulis komentar… (ketik @ untuk sebut nama, Enter = kirim)" label="Tulis komentar" />
        <button className="btn-utama sm" disabled={pending || !teks.trim()}>Kirim</button>
      </form>
    </div>
  );
}
