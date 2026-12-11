"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Hasil = { jenis: string; ikon: string; judul: string; sub: string; href: string };

const BATAS = 5;

/** Bersihkan kata kunci supaya aman dipakai di filter PostgREST (or / ilike). */
function bersihkan(q: string) {
  return q.replace(/[%_*,()\\"]/g, " ").replace(/\s+/g, " ").trim();
}

async function cari(q: string): Promise<Hasil[]> {
  const supabase = createClient();
  const pola = `%${q}%`;
  const [tugas, program, konten, kendala, agenda] = await Promise.all([
    supabase.from("tugas").select("id, judul, status, deadline").is("diarsipkan_pada", null).ilike("judul", pola).limit(BATAS),
    supabase.from("program").select("id, nama, status").is("diarsipkan_pada", null).ilike("nama", pola).limit(BATAS),
    supabase.from("konten").select("id, judul, status, tanggal_tayang").is("diarsipkan_pada", null).ilike("judul", pola).limit(BATAS),
    supabase
      .from("kendala_peserta")
      .select("id, nama_peserta, isi, status")
      .is("diarsipkan_pada", null)
      .or(`nama_peserta.ilike.*${q}*,isi.ilike.*${q}*`)
      .limit(BATAS),
    supabase.from("agenda").select("id, judul, tanggal").ilike("judul", pola).limit(BATAS),
  ]);
  const out: Hasil[] = [];
  for (const t of tugas.data ?? [])
    out.push({ jenis: "Tugas", ikon: "✅", judul: t.judul, sub: t.deadline ? `Deadline ${t.deadline.split("-").reverse().join("/")}` : "Tanpa deadline", href: `/tugas/${t.id}` });
  for (const p of program.data ?? [])
    out.push({ jenis: "Program", ikon: "📚", judul: p.nama, sub: "Program", href: `/program/${p.id}` });
  for (const k of konten.data ?? [])
    out.push({ jenis: "Konten", ikon: "🎬", judul: k.judul, sub: k.tanggal_tayang ? `Tayang ${k.tanggal_tayang.split("-").reverse().join("/")}` : "Belum dijadwalkan", href: `/konten/${k.id}` });
  for (const k of kendala.data ?? [])
    out.push({ jenis: "Kendala", ikon: "🙋", judul: k.nama_peserta, sub: k.isi.length > 60 ? k.isi.slice(0, 60) + "…" : k.isi, href: `/kendala/${k.id}` });
  for (const a of agenda.data ?? [])
    out.push({ jenis: "Agenda", ikon: "📅", judul: a.judul, sub: a.tanggal.split("-").reverse().join("/"), href: `/kalender/agenda/${a.id}` });
  return out;
}

/** Tombol "Cari cepat" + jendela pencarian (Ctrl/⌘ + K) untuk tugas, program, konten, kendala, dan agenda. */
export default function CariCepat({ ringkas = false }: { ringkas?: boolean }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [q, setQ] = useState("");
  const [hasil, setHasil] = useState<Hasil[]>([]);
  const [memuat, setMemuat] = useState(false);
  const [aktif, setAktif] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ringkas) return; // pintasan keyboard cukup dipasang di versi sidebar (laptop)
    const pintas = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setBuka(true);
      }
    };
    window.addEventListener("keydown", pintas);
    return () => window.removeEventListener("keydown", pintas);
  }, [ringkas]);

  const tutup = () => {
    setBuka(false);
    setQ("");
    setHasil([]);
  };

  useEffect(() => {
    if (buka) setTimeout(() => input.current?.focus(), 0);
  }, [buka]);

  useEffect(() => {
    const kata = bersihkan(q);
    if (kata.length < 2) return;
    let batal = false;
    const t = setTimeout(async () => {
      setMemuat(true);
      const h = await cari(kata).catch(() => []);
      if (!batal) {
        setHasil(h);
        setAktif(0);
        setMemuat(false);
      }
    }, 250);
    return () => {
      batal = true;
      clearTimeout(t);
    };
  }, [q]);

  const kata = bersihkan(q);
  // Hasil lama tidak ditampilkan kalau kata kunci sudah dihapus jadi < 2 huruf.
  const daftar = kata.length >= 2 ? hasil : [];

  const pergi = (h: Hasil) => {
    tutup();
    router.push(h.href);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") tutup();
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      setAktif((a) => Math.min(a + 1, daftar.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setAktif((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && daftar[aktif]) {
      e.preventDefault();
      pergi(daftar[aktif]);
    }
  };

  return (
    <>
      <button
        type="button"
        className={ringkas ? "cari-btn ringkas" : "cari-btn"}
        onClick={() => setBuka(true)}
        aria-label="Cari cepat"
        title="Cari cepat (Ctrl + K)"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
        {!ringkas && (
          <>
            <span>Cari cepat…</span>
            <kbd>Ctrl K</kbd>
          </>
        )}
      </button>

      {buka && (
        <div className="modal-latar cari-latar" onClick={tutup}>
          <div className="cari-modal" role="dialog" aria-modal="true" aria-label="Cari cepat" onClick={(e) => e.stopPropagation()} onKeyDown={onKey}>
            <div className="cari-input">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
              <input
                ref={input}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari tugas, program, konten, kendala, agenda…"
                aria-label="Kata kunci"
              />
              <button type="button" className="cari-esc" onClick={tutup}>Esc</button>
            </div>
            <div className="cari-hasil" role="listbox">
              {kata.length < 2 && <p className="cari-info">Ketik minimal 2 huruf. Tips: tekan <kbd>Ctrl K</kbd> dari halaman mana pun.</p>}
              {kata.length >= 2 && memuat && daftar.length === 0 && <p className="cari-info">Mencari…</p>}
              {kata.length >= 2 && !memuat && daftar.length === 0 && <p className="cari-info">Nggak ketemu apa-apa untuk “{kata}”. Coba kata lain, ya.</p>}
              {daftar.map((h, i) => (
                <Link
                  key={h.href}
                  href={h.href}
                  role="option"
                  aria-selected={i === aktif}
                  className={"cari-item" + (i === aktif ? " on" : "")}
                  onMouseEnter={() => setAktif(i)}
                  onClick={(e) => {
                    e.preventDefault();
                    pergi(h);
                  }}
                >
                  <span className="cari-ikon" aria-hidden="true">{h.ikon}</span>
                  <span className="cari-teks">
                    <b>{h.judul}</b>
                    <span>{h.sub}</span>
                  </span>
                  <span className="cari-jenis">{h.jenis}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
