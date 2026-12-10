"use client";

import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { Avatar } from "@/components/tugas/Avatar";
import { namaDepan } from "@/lib/diskusi";
import type { Orang } from "@/lib/tugas";

export type InputSebutRef = { fokus: () => void };

/**
 * Kotak tulis dengan @mention: ketik "@" lalu pilih nama.
 * Enter = kirim, Shift+Enter = baris baru (kalau onKirim diisi).
 */
export const InputSebut = forwardRef<InputSebutRef, {
  value: string;
  onChange: (v: string) => void;
  anggota: Orang[];
  onKirim?: () => void;
  placeholder?: string;
  rows?: number;
  disabled?: boolean;
  label?: string;
}>(function InputSebut({ value, onChange, anggota, onKirim, placeholder, rows = 1, disabled, label }, ref) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const [cari, setCari] = useState<{ kata: string; mulai: number } | null>(null);
  const [aktif, setAktif] = useState(0);
  const caret = useRef<number | null>(null);

  // Taruh kursor tepat setelah nama yang baru disisipkan.
  useLayoutEffect(() => {
    if (caret.current === null || !ta.current) return;
    ta.current.focus();
    ta.current.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [value]);

  useImperativeHandle(ref, () => ({ fokus: () => ta.current?.focus() }));

  const pilihan = cari
    ? [
        ...anggota.filter((a) => namaDepan(a.nama).toLowerCase().startsWith(cari.kata.toLowerCase())),
        ...("semua".startsWith(cari.kata.toLowerCase()) ? [{ id: "semua", nama: "semua", warna: "#084c50" }] : []),
      ]
    : [];

  function cekSebut(v: string, pos: number) {
    const sebelum = v.slice(0, pos);
    const m = sebelum.match(/(^|\s)@([\p{L}\p{N}_]*)$/u);
    if (m) {
      setCari({ kata: m[2], mulai: pos - m[2].length - 1 });
      setAktif(0);
    } else setCari(null);
  }

  function masukkan(o: Orang) {
    if (!cari) return;
    const el = ta.current;
    const pos = el?.selectionStart ?? value.length;
    const sisip = "@" + (o.id === "semua" ? "semua" : namaDepan(o.nama)) + " ";
    const baru = value.slice(0, cari.mulai) + sisip + value.slice(pos);
    caret.current = cari.mulai + sisip.length;
    onChange(baru);
    setCari(null);
  }

  return (
    <div className="input-sebut">
      {cari && pilihan.length > 0 && (
        <ul className="sebut-pop" role="listbox" aria-label="Sebut anggota">
          {pilihan.map((o, i) => (
            <li key={o.id} role="option" aria-selected={i === aktif}>
              <button
                type="button"
                className={i === aktif ? "on" : ""}
                onMouseDown={(e) => { e.preventDefault(); masukkan(o); }}
              >
                {o.id === "semua" ? <span className="avatar" style={{ background: o.warna, width: 24, height: 24, fontSize: 11 }}>@</span> : <Avatar o={o} size={24} />}
                <span>{o.id === "semua" ? "semua (seluruh tim)" : o.nama}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <textarea
        ref={ta}
        className="input area"
        aria-label={label ?? placeholder}
        rows={rows}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => {
          onChange(e.target.value);
          cekSebut(e.target.value, e.target.selectionStart);
        }}
        onBlur={() => setTimeout(() => setCari(null), 150)}
        onKeyDown={(e) => {
          if (cari && pilihan.length) {
            if (e.key === "ArrowDown") { e.preventDefault(); setAktif((a) => (a + 1) % pilihan.length); return; }
            if (e.key === "ArrowUp") { e.preventDefault(); setAktif((a) => (a - 1 + pilihan.length) % pilihan.length); return; }
            if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); masukkan(pilihan[aktif]); return; }
            if (e.key === "Escape") { setCari(null); return; }
          }
          if (onKirim && e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            onKirim();
          }
        }}
      />
    </div>
  );
});
