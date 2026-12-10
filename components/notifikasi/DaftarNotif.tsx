"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { INFO_JENIS, kapan, type Notif } from "@/lib/notifikasi";
import { hapusNotifDibaca, tandaiSemuaDibaca } from "@/app/(app)/notifikasi/actions";

const isoWIB = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(d);

function grupHari(ts: string) {
  const kini = new Date();
  const t = isoWIB(new Date(ts));
  if (t === isoWIB(kini)) return "Hari ini";
  if (t === isoWIB(new Date(kini.getTime() - 86400000))) return "Kemarin";
  if (t >= isoWIB(new Date(kini.getTime() - 6 * 86400000))) return "7 hari terakhir";
  return "Lebih lama";
}

export function AksiNotif({ adaBelum, adaDibaca }: { adaBelum: boolean; adaDibaca: boolean }) {
  const [pending, start] = useTransition();
  return (
    <div className="notif-aksi">
      <button type="button" className="btn-garis sm" disabled={!adaBelum || pending}
        onClick={() => start(async () => { await tandaiSemuaDibaca(); window.dispatchEvent(new Event("notif-berubah")); })}>
        ✓ Tandai semua dibaca
      </button>
      <button type="button" className="btn-teks merah" disabled={!adaDibaca || pending}
        onClick={() => start(async () => { await hapusNotifDibaca(); window.dispatchEvent(new Event("notif-berubah")); })}>
        Bersihkan yang sudah dibaca
      </button>
    </div>
  );
}

export default function DaftarNotif({ items }: { items: Notif[] }) {
  const router = useRouter();
  async function buka(n: Notif) {
    if (!n.dibaca_pada) {
      await createClient().from("notifikasi").update({ dibaca_pada: new Date().toISOString() }).eq("id", n.id);
      window.dispatchEvent(new Event("notif-berubah"));
    }
    router.push(n.tautan);
  }
  const grup = items.map((n) => grupHari(n.dibuat_pada));
  return (
    <div>
      {items.map((n, i) => {
        const judulGrup = i === 0 || grup[i] !== grup[i - 1] ? grup[i] : null;
        const info = INFO_JENIS[n.jenis];
        return (
          <div key={n.id}>
            {judulGrup && <div className="notif-grup">{judulGrup}</div>}
            <button type="button" className={"notif-item" + (n.dibaca_pada ? "" : " baru")} onClick={() => buka(n)}>
              <span className="ni-ikon" aria-hidden="true">{info?.ikon ?? "🔔"}</span>
              <span className="ni-teks">
                <span className="ni-judul">{n.judul}</span>
                {n.isi && <span className="ni-isi">{n.isi}</span>}
                <span className="ni-waktu">{info?.label ?? "Notifikasi"} · {kapan(n.dibuat_pada)}</span>
              </span>
              {!n.dibaca_pada && <span className="ni-dot" aria-label="belum dibaca" />}
            </button>
          </div>
        );
      })}
    </div>
  );
}
