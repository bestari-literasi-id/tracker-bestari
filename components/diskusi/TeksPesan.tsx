import { Fragment, type ReactNode } from "react";
import { namaDepan } from "@/lib/diskusi";
import type { Orang } from "@/lib/tugas";

/** Tampilkan teks pesan/komentar: link bisa diklik, @nama disorot (lebih tebal kalau itu kamu). */
export function TeksPesan({ isi, anggota, sayaId }: { isi: string; anggota: Orang[]; sayaId: string }) {
  const depan = new Map(anggota.map((a) => [namaDepan(a.nama).toLowerCase(), a]));
  const bagian: ReactNode[] = [];
  const re = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])|@([\p{L}\p{N}_]+)/gu;
  let akhir = 0;
  let k = 0;
  for (const m of isi.matchAll(re)) {
    const i = m.index ?? 0;
    if (i > akhir) bagian.push(isi.slice(akhir, i));
    if (m[1]) {
      bagian.push(
        <a key={k++} href={m[1]} target="_blank" rel="noopener noreferrer">{m[1]}</a>,
      );
    } else {
      const kata = m[2].toLowerCase();
      const o = depan.get(kata);
      if (o || kata === "semua" || kata === "tim") {
        const saya = o ? o.id === sayaId : true;
        bagian.push(
          <span key={k++} className={"sebut" + (saya ? " saya" : "")} style={o ? { color: o.warna } : undefined}>
            {m[0]}
          </span>,
        );
      } else bagian.push(m[0]);
    }
    akhir = i + m[0].length;
  }
  if (akhir < isi.length) bagian.push(isi.slice(akhir));
  return <>{bagian.map((b, i) => <Fragment key={i}>{b}</Fragment>)}</>;
}
