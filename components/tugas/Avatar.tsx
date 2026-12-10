import { inisial } from "@/lib/inisial";
import type { Orang } from "@/lib/tugas";

export function Avatar({ o, size = 26 }: { o: Orang; size?: number }) {
  return (
    <span
      className="avatar"
      title={o.nama}
      style={{ background: o.warna, width: size, height: size, fontSize: Math.round(size * 0.38) }}
    >
      {inisial(o.nama)}
    </span>
  );
}

export function TumpukAvatar({ orang, size = 26 }: { orang: Orang[]; size?: number }) {
  return (
    <span className="av-stack">
      {orang.map((o) => (
        <Avatar key={o.id} o={o} size={size} />
      ))}
    </span>
  );
}
