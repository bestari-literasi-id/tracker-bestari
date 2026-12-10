"use client";

import { useState, useTransition } from "react";
import { simpanSolusi, teruskanKendala, ubahStatusKendala } from "@/app/(app)/kendala/actions";
import { STATUS_KENDALA, type StatusKendala, type OrangBidang } from "@/lib/kendala";

/** Alur status yang bisa diklik + tombol langkah berikutnya. */
export function AlurKendala({
  id, status, adaPenerima, adaSolusi,
}: { id: string; status: StatusKendala; adaPenerima: boolean; adaSolusi: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const idx = STATUS_KENDALA.findIndex((s) => s.id === status);
  const pindah = (s: StatusKendala) => {
    setError(null);
    if ((s === "diteruskan" || s === "ditangani") && !adaPenerima) { setError("Pilih dulu kendala ini diteruskan ke siapa (kotak di samping)."); return; }
    if (s === "selesai" && !adaSolusi) { setError("Tulis solusinya dulu di kotak Solusi di bawah, lalu tandai Selesai."); return; }
    start(async () => { const r = await ubahStatusKendala(id, s); if (r?.error) setError(r.error); });
  };
  const lanjut: { s: StatusKendala; label: string } | null =
    status === "baru" ? null
    : status === "diteruskan" ? { s: "ditangani", label: "Mulai tangani" }
    : status === "ditangani" ? { s: "selesai", label: "✓ Tandai selesai" }
    : null;
  return (
    <>
      <div className="alur" aria-label="Alur status">
        {STATUS_KENDALA.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className={"alur-step tombol" + (i < idx ? " lewat" : i === idx ? " kini" : "")}
            disabled={pending || i === idx}
            title={s.ket}
            onClick={() => pindah(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>
      {error && <div className="alert" role="alert">{error}</div>}
      <div className="row" style={{ gap: 8 }}>
        {lanjut && (
          <button className={lanjut.s === "selesai" ? "btn-hijau" : "btn-utama sm"} disabled={pending} onClick={() => pindah(lanjut.s)}>
            {pending ? "Memproses…" : lanjut.label}
          </button>
        )}
        {status === "selesai" && (
          <button className="btn-garis" disabled={pending} onClick={() => pindah("ditangani")}>Buka lagi</button>
        )}
        {status === "baru" && <span className="muted kecil">Langkah berikutnya: teruskan ke penanggung jawab lewat kotak di samping.</span>}
      </div>
    </>
  );
}

export function TeruskanKendala({
  id, penerimaId, saranId, anggota,
}: { id: string; penerimaId: string | null; saranId: string | null; anggota: OrangBidang[] }) {
  const [pilih, setPilih] = useState(penerimaId ?? saranId ?? "");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  return (
    <div className="teruskan">
      <select className="input sm" aria-label="Teruskan ke" value={pilih} onChange={(e) => { setPilih(e.target.value); setOk(false); }}>
        <option value="">Pilih anggota…</option>
        {anggota.map((a) => <option key={a.id} value={a.id}>{a.nama}</option>)}
      </select>
      <button
        className="btn-oranye"
        disabled={pending || !pilih || pilih === penerimaId}
        onClick={() => start(async () => {
          setError(null);
          const r = await teruskanKendala(id, pilih);
          if (r?.error) setError(r.error); else setOk(true);
        })}
      >
        {pending ? "Meneruskan…" : penerimaId ? "Pindahkan" : "Teruskan"}
      </button>
      {saranId && !penerimaId && <small className="muted" style={{ flexBasis: "100%" }}>Saran sesuai kategori: {anggota.find((a) => a.id === saranId)?.nama}</small>}
      {error && <span className="err-teks">{error}</span>}
      {ok && <span className="sukses-teks">Terkirim ✓</span>}
    </div>
  );
}

export function SolusiKendala({ id, solusi, status }: { id: string; solusi: string | null; status: StatusKendala }) {
  const [teks, setTeks] = useState(solusi ?? "");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [tersimpan, setTersimpan] = useState(false);
  const berubah = teks.trim() !== (solusi ?? "").trim();
  return (
    <div>
      <textarea
        className="input area"
        rows={4}
        value={teks}
        onChange={(e) => { setTeks(e.target.value); setTersimpan(false); }}
        placeholder="Apa jawaban / tindakan untuk peserta? Contoh: Sertifikat dikirim ulang ke email peserta 10 Des, sudah dikonfirmasi diterima."
      />
      {error && <div className="alert" role="alert" style={{ marginTop: 8 }}>{error}</div>}
      <div className="row" style={{ gap: 8, marginTop: 10, justifyContent: "flex-end" }}>
        {tersimpan && <span className="sukses-teks">Tersimpan ✓</span>}
        <button
          className="btn-garis"
          disabled={pending || !berubah}
          onClick={() => start(async () => {
            setError(null);
            const r = await simpanSolusi(id, teks);
            if (r?.error) setError(r.error); else setTersimpan(true);
          })}
        >
          Simpan solusi
        </button>
        {status !== "selesai" && (
          <button
            className="btn-hijau"
            disabled={pending || !teks.trim()}
            onClick={() => start(async () => {
              setError(null);
              const r = await ubahStatusKendala(id, "selesai", teks);
              if (r?.error) setError(r.error);
            })}
          >
            Simpan &amp; tandai selesai
          </button>
        )}
      </div>
    </div>
  );
}

/** Tombol salin teks (mis. ringkasan untuk ditempel ke WA). */
export function TombolSalin({ teks, label = "Salin" }: { teks: string; label?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      className="btn-garis"
      onClick={async () => {
        try { await navigator.clipboard.writeText(teks); setOk(true); setTimeout(() => setOk(false), 2000); } catch { /* abaikan */ }
      }}
    >
      {ok ? "Tersalin ✓" : label}
    </button>
  );
}
