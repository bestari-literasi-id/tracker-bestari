"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/tugas/Avatar";
import { InputSebut, type InputSebutRef } from "@/components/diskusi/InputSebut";
import { TeksPesan } from "@/components/diskusi/TeksPesan";
import { createClient } from "@/lib/supabase/client";
import { kirimEmailSekarang } from "@/app/(app)/notifikasi/actions";
import {
  BATAS_FILE, BUCKET_LAMPIRAN, SELECT_PESAN, cariSebutan, jamWIB, labelHari, namaDepan, ringkas, tanggalWIB, ukuranFile,
  type LampiranPesan, type Pengumuman, type Pesan, type Ruang,
} from "@/lib/diskusi";
import type { Orang } from "@/lib/tugas";

const urlCache = new Map<string, string>();

function pesanGagal(msg: string) {
  const m = msg.toLowerCase();
  if (m.includes("row-level security")) return "Kamu tidak punya izin untuk ini.";
  if (m.includes("fetch") || m.includes("network")) return "Koneksi bermasalah. Coba lagi, ya.";
  if (m.includes("bucket not found")) return "Tempat file belum disiapkan. Jalankan SQL 0006 dulu.";
  if (m.includes("exceeded") || m.includes("too large")) return "File terlalu besar (maks 10 MB).";
  return "Gagal: " + msg;
}

function FileLampiran({ l }: { l: LampiranPesan }) {
  const [url, setUrl] = useState<string | null>(urlCache.get(l.path) ?? null);
  const gambar = l.tipe?.startsWith("image/");
  useEffect(() => {
    if (url) return;
    let batal = false;
    createClient().storage.from(BUCKET_LAMPIRAN).createSignedUrl(l.path, 60 * 60 * 6).then(({ data }) => {
      if (!batal && data?.signedUrl) {
        urlCache.set(l.path, data.signedUrl);
        setUrl(data.signedUrl);
      }
    });
    return () => { batal = true; };
  }, [l.path, url]);

  if (gambar && url) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="lamp-gambar">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={l.nama} loading="lazy" />
      </a>
    );
  }
  return (
    <a href={url ?? undefined} target="_blank" rel="noopener noreferrer" className="lamp-file" aria-disabled={!url}>
      <span aria-hidden="true">{gambar ? "🖼️" : l.tipe?.includes("pdf") ? "📕" : "📄"}</span>
      <span className="lf-nama">{l.nama}</span>
      <small>{ukuranFile(l.ukuran)}</small>
    </a>
  );
}

export default function ChatRuang({
  ruang, daftarRuang, belumAwal, pesanAwal, adaLebihLamaAwal, anggota, sayaId, pengumuman,
}: {
  ruang: Ruang;
  daftarRuang: Ruang[];
  belumAwal: Record<string, number>;
  pesanAwal: Pesan[];
  adaLebihLamaAwal: boolean;
  anggota: (Orang & { aktif?: boolean })[];
  sayaId: string;
  pengumuman: Pengumuman[];
}) {
  const supabase = useMemo(() => createClient(), []);
  const [pesan, setPesan] = useState<Pesan[]>(pesanAwal);
  const [belum, setBelum] = useState<Record<string, number>>({ ...belumAwal, [ruang.id]: 0 });
  const [adaLebihLama, setAdaLebihLama] = useState(adaLebihLamaAwal);
  const [teks, setTeks] = useState("");
  const [balas, setBalas] = useState<Pesan | null>(null);
  const [file, setFile] = useState<File[]>([]);
  const [kirim, setKirim] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ id: string; teks: string } | null>(null);
  const [hapus, setHapus] = useState<string | null>(null);
  const [sorot, setSorot] = useState<string | null>(null);
  const [tutupPengumuman, setTutupPengumuman] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<InputSebutRef>(null);
  const keBawah = useRef(true);
  const tahanScroll = useRef<number | null>(null);

  const orang = useMemo(() => new Map(anggota.map((a) => [a.id, a])), [anggota]);
  const bisaDisebut = useMemo(() => anggota.filter((a) => a.aktif !== false), [anggota]);
  const hariIni = tanggalWIB(new Date().toISOString());

  // ---------- Tandai sudah dibaca ----------
  const tandaiBaca = useCallback(() => {
    if (document.visibilityState !== "visible") return;
    supabase
      .from("tanda_baca")
      .upsert({ ruang_id: ruang.id, anggota_id: sayaId, terakhir_baca: new Date().toISOString() })
      .then(() => window.dispatchEvent(new Event("diskusi-dibaca")));
  }, [supabase, ruang.id, sayaId]);

  useEffect(() => {
    tandaiBaca();
    const f = () => tandaiBaca();
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, [tandaiBaca]);

  // ---------- Real-time ----------
  useEffect(() => {
    const ch = supabase
      .channel("chat-" + ruang.id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "pesan" }, (p) => {
        const baru = p.new as Pesan;
        if (baru.ruang_id === ruang.id) {
          const el = listRef.current;
          keBawah.current = baru.pengirim_id === sayaId || !el || el.scrollHeight - el.scrollTop - el.clientHeight < 160;
          setPesan((l) => (l.some((x) => x.id === baru.id) ? l : [...l, baru]));
          tandaiBaca();
        } else if (baru.pengirim_id !== sayaId) {
          setBelum((b) => ({ ...b, [baru.ruang_id]: (b[baru.ruang_id] ?? 0) + 1 }));
        }
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "pesan", filter: `ruang_id=eq.${ruang.id}` }, (p) => {
        const baru = p.new as Pesan;
        keBawah.current = false;
        setPesan((l) => l.map((x) => (x.id === baru.id ? baru : x)));
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [supabase, ruang.id, sayaId, tandaiBaca]);

  // ---------- Scroll ----------
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (tahanScroll.current !== null) {
      el.scrollTop = el.scrollHeight - tahanScroll.current;
      tahanScroll.current = null;
    } else if (keBawah.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [pesan]);

  async function muatLama() {
    const tertua = pesan[0];
    if (!tertua) return;
    const { data, error: e } = await supabase
      .from("pesan").select(SELECT_PESAN).eq("ruang_id", ruang.id).lt("dibuat_pada", tertua.dibuat_pada)
      .order("dibuat_pada", { ascending: false }).limit(50);
    if (e) return setError(pesanGagal(e.message));
    const lama = ((data as Pesan[]) ?? []).reverse();
    setAdaLebihLama(lama.length === 50);
    tahanScroll.current = (listRef.current?.scrollHeight ?? 0) - (listRef.current?.scrollTop ?? 0);
    setPesan((l) => [...lama.filter((x) => !l.some((y) => y.id === x.id)), ...l]);
  }

  // ---------- Kirim ----------
  async function kirimPesan() {
    const isi = teks.trim();
    if ((!isi && !file.length) || kirim) return;
    setKirim(true);
    setError(null);
    try {
      const lampiran: LampiranPesan[] = [];
      for (const f of file) {
        const aman = f.name.normalize("NFKD").replace(/[^\w.\-]+/g, "_").slice(-80);
        const path = `chat/${ruang.slug}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${aman}`;
        const { error: e } = await supabase.storage.from(BUCKET_LAMPIRAN).upload(path, f, { contentType: f.type || undefined });
        if (e) throw new Error(e.message);
        lampiran.push({ jenis: "file", nama: f.name, path, tipe: f.type, ukuran: f.size });
      }
      const { data, error: e } = await supabase
        .from("pesan")
        .insert({ ruang_id: ruang.id, pengirim_id: sayaId, isi, lampiran, balas_ke: balas?.id ?? null, sebut: cariSebutan(isi, bisaDisebut) })
        .select(SELECT_PESAN)
        .single();
      if (e) throw new Error(e.message);
      if ((data as Pesan).sebut?.length || (data as Pesan).balas_ke) kirimEmailSekarang().catch(() => {});
      keBawah.current = true;
      setPesan((l) => (l.some((x) => x.id === (data as Pesan).id) ? l : [...l, data as Pesan]));
      setTeks("");
      setFile([]);
      setBalas(null);
      inputRef.current?.fokus();
    } catch (err) {
      setError(pesanGagal(err instanceof Error ? err.message : String(err)));
    } finally {
      setKirim(false);
    }
  }

  async function simpanEdit() {
    if (!edit) return;
    const isi = edit.teks.trim();
    const p = pesan.find((x) => x.id === edit.id);
    if (!isi && !p?.lampiran.length) return setError("Pesan tidak boleh kosong. Pakai Hapus kalau mau menghapus.");
    const { data, error: e } = await supabase
      .from("pesan").update({ isi, sebut: cariSebutan(isi, bisaDisebut) }).eq("id", edit.id).select(SELECT_PESAN).single();
    if (e) return setError(pesanGagal(e.message));
    keBawah.current = false;
    setPesan((l) => l.map((x) => (x.id === edit.id ? (data as Pesan) : x)));
    setEdit(null);
  }

  async function hapusPesan(id: string) {
    const { data, error: e } = await supabase
      .from("pesan").update({ dihapus_pada: new Date().toISOString() }).eq("id", id).select(SELECT_PESAN).single();
    setHapus(null);
    if (e) return setError(pesanGagal(e.message));
    keBawah.current = false;
    setPesan((l) => l.map((x) => (x.id === id ? (data as Pesan) : x)));
  }

  function pilihFile(fs: FileList | null) {
    if (!fs) return;
    const list = [...fs];
    const besar = list.find((f) => f.size > BATAS_FILE);
    if (besar) setError(`"${besar.name}" lebih dari 10 MB. Untuk file besar, tempel link Google Drive saja.`);
    setFile((x) => [...x, ...list.filter((f) => f.size <= BATAS_FILE)].slice(0, 5));
    if (fileRef.current) fileRef.current.value = "";
  }

  function lompatKe(id: string) {
    const el = document.getElementById("p-" + id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setSorot(id);
    setTimeout(() => setSorot(null), 1600);
  }

  const peta = useMemo(() => new Map(pesan.map((p) => [p.id, p])), [pesan]);
  const nama = (id: string) => orang.get(id)?.nama ?? "Anggota";

  return (
    <div className="chat-wrap">
      <nav className="chat-ruang" aria-label="Ruang chat">
        <div className="sb-label">Ruang chat</div>
        {daftarRuang.map((r) => {
          const n = r.id === ruang.id ? 0 : belum[r.id] ?? 0;
          return (
            <Link key={r.id} href={`/diskusi/chat/${r.slug}`} className={"ruang-link" + (r.id === ruang.id ? " on" : "")} aria-current={r.id === ruang.id ? "page" : undefined}>
              <span aria-hidden="true">{r.ikon}</span>
              <span className="rn">{r.nama}</span>
              {n > 0 && <span className="badge-n" aria-label={`${n} pesan belum dibaca`}>{n > 99 ? "99+" : n}</span>}
            </Link>
          );
        })}
      </nav>

      <section className="chat-panel" aria-label={`Chat ${ruang.nama}`}>
        <header className="chat-head">
          <div>
            <h2>{ruang.ikon} {ruang.nama}</h2>
            {ruang.deskripsi && <small className="muted">{ruang.deskripsi}</small>}
          </div>
        </header>

        {pengumuman.length > 0 && !tutupPengumuman && (
          <div className="pin-strip">
            {pengumuman.slice(0, 2).map((p) => (
              <Link key={p.id} href="/diskusi/pengumuman" className="pin-item">
                <span aria-hidden="true">📌</span>
                <b>{p.judul}</b>
                {p.isi && <span className="muted">— {ringkas(p.isi, 80)}</span>}
              </Link>
            ))}
            {pengumuman.length > 2 && <Link href="/diskusi/pengumuman" className="pin-lain">+{pengumuman.length - 2} pengumuman lain</Link>}
            <button className="x" aria-label="Sembunyikan pengumuman" onClick={() => setTutupPengumuman(true)}>×</button>
          </div>
        )}

        <div className="chat-list" ref={listRef}>
          {adaLebihLama && (
            <div className="muat-lama"><button className="btn-teks" onClick={muatLama}>Muat pesan sebelumnya</button></div>
          )}
          {pesan.length === 0 && (
            <div className="kosong chat-kosong">
              <div style={{ fontSize: 34 }} aria-hidden="true">{ruang.ikon}</div>
              Belum ada pesan di {ruang.nama}. Mulai obrolan, ya!
            </div>
          )}
          {pesan.map((p, i) => {
            const sebelum = pesan[i - 1];
            const tgl = tanggalWIB(p.dibuat_pada);
            const hariBaru = !sebelum || tanggalWIB(sebelum.dibuat_pada) !== tgl;
            const lanjutan = !hariBaru && sebelum && sebelum.pengirim_id === p.pengirim_id && !sebelum.dihapus_pada
              && Date.parse(p.dibuat_pada) - Date.parse(sebelum.dibuat_pada) < 5 * 60 * 1000;
            const o = orang.get(p.pengirim_id) ?? { id: p.pengirim_id, nama: "Anggota", warna: "#888" };
            const milikku = p.pengirim_id === sayaId;
            const induk = p.balas_ke ? peta.get(p.balas_ke) : null;
            const disebut = p.sebut.includes(sayaId) && !milikku;
            return (
              <div key={p.id}>
                {hariBaru && <div className="hari-sep"><span>{labelHari(tgl, hariIni)}</span></div>}
                <article
                  id={"p-" + p.id}
                  className={"msg" + (lanjutan ? " lanjut" : "") + (disebut ? " disebut" : "") + (sorot === p.id ? " sorot" : "")}
                >
                  <div className="msg-av">{!lanjutan && <Avatar o={o} size={34} />}</div>
                  <div className="msg-body">
                    {!lanjutan && (
                      <div className="msg-meta">
                        <b style={{ color: o.warna }}>{o.nama}</b>
                        <small>{jamWIB(p.dibuat_pada)}</small>
                      </div>
                    )}
                    {p.dihapus_pada ? (
                      <div className="msg-hapus">🚫 Pesan ini sudah dihapus</div>
                    ) : (
                      <>
                        {p.balas_ke && (
                          <button className="msg-kutip" onClick={() => lompatKe(p.balas_ke!)}>
                            {induk ? (
                              <>
                                <b>↩ {namaDepan(nama(induk.pengirim_id))}</b>{" "}
                                {induk.dihapus_pada ? <i>pesan dihapus</i> : ringkas(induk.isi || "📎 Lampiran", 80)}
                              </>
                            ) : <i>↩ Membalas pesan lama</i>}
                          </button>
                        )}
                        {edit?.id === p.id ? (
                          <div className="msg-edit">
                            <InputSebut value={edit.teks} onChange={(v) => setEdit({ id: p.id, teks: v })} anggota={bisaDisebut} onKirim={simpanEdit} rows={2} label="Ubah pesan" />
                            <div className="row">
                              <button className="btn-garis sm" onClick={() => setEdit(null)}>Batal</button>
                              <button className="btn-utama sm" onClick={simpanEdit}>Simpan</button>
                              <small className="muted">Enter = simpan</small>
                            </div>
                          </div>
                        ) : (
                          p.isi && (
                            <div className="msg-isi">
                              <TeksPesan isi={p.isi} anggota={anggota} sayaId={sayaId} />
                              {p.diedit_pada && <small className="muted"> (diubah)</small>}
                              {lanjutan && <small className="msg-jam-kecil">{jamWIB(p.dibuat_pada)}</small>}
                            </div>
                          )
                        )}
                        {p.lampiran.length > 0 && (
                          <div className="msg-lamp">{p.lampiran.map((l) => <FileLampiran key={l.path} l={l} />)}</div>
                        )}
                        {p.tugas_id && (
                          <Link href={`/tugas/${p.tugas_id}`} className="msg-tugas">✅ Sudah jadi tugas · lihat</Link>
                        )}
                        {hapus === p.id && (
                          <div className="konfirmasi mini">
                            <span>Hapus pesan ini untuk semua orang?</span>
                            <button className="btn-garis sm" onClick={() => setHapus(null)}>Batal</button>
                            <button className="btn-merah sm" onClick={() => hapusPesan(p.id)}>Ya, hapus</button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                  {!p.dihapus_pada && edit?.id !== p.id && (
                    <div className="msg-aksi" role="toolbar" aria-label="Aksi pesan">
                      <button onClick={() => { setBalas(p); inputRef.current?.fokus(); }} title="Balas">↩ Balas</button>
                      {!p.tugas_id && <Link href={`/tugas/baru?pesan=${p.id}`} title="Ubah jadi tugas">＋ Tugas</Link>}
                      {milikku && <button onClick={() => setEdit({ id: p.id, teks: p.isi })} title="Ubah">✎</button>}
                      {milikku && <button onClick={() => setHapus(p.id)} title="Hapus" className="merah">🗑</button>}
                    </div>
                  )}
                </article>
              </div>
            );
          })}
        </div>

        <form
          className="chat-tulis"
          onSubmit={(e) => { e.preventDefault(); kirimPesan(); }}
        >
          {error && (
            <div className="alert" role="alert" style={{ marginBottom: 8 }}>
              {error} <button type="button" className="btn-teks" onClick={() => setError(null)}>Tutup</button>
            </div>
          )}
          {balas && (
            <div className="balas-pratinjau">
              <span>↩ Membalas <b>{namaDepan(nama(balas.pengirim_id))}</b>: {ringkas(balas.isi || "📎 Lampiran", 70)}</span>
              <button type="button" className="x" aria-label="Batal membalas" onClick={() => setBalas(null)}>×</button>
            </div>
          )}
          {file.length > 0 && (
            <ul className="file-dipilih">
              {file.map((f, i) => (
                <li key={i}>
                  📎 {f.name} <small>{ukuranFile(f.size)}</small>
                  <button type="button" className="x" aria-label={`Batal lampirkan ${f.name}`} onClick={() => setFile((x) => x.filter((_, j) => j !== i))}>×</button>
                </li>
              ))}
            </ul>
          )}
          <div className="tulis-row">
            <input ref={fileRef} type="file" multiple hidden onChange={(e) => pilihFile(e.target.files)}
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip" />
            <button type="button" className="btn-ikon" title="Lampirkan file (maks 10 MB)" aria-label="Lampirkan file" onClick={() => fileRef.current?.click()}>📎</button>
            <InputSebut
              ref={inputRef}
              value={teks}
              onChange={setTeks}
              anggota={bisaDisebut}
              onKirim={kirimPesan}
              placeholder={`Tulis pesan di ${ruang.nama}… (ketik @ untuk sebut nama)`}
              label="Tulis pesan"
            />
            <button type="submit" className="btn-utama sm" disabled={kirim || (!teks.trim() && !file.length)}>
              {kirim ? "…" : "Kirim"}
            </button>
          </div>
          <small className="muted tulis-hint">Enter = kirim · Shift+Enter = baris baru · Arahkan kursor ke pesan untuk Balas / jadikan Tugas</small>
        </form>
      </section>
    </div>
  );
}
