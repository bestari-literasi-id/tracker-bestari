import { kirimEmailPagi, kirimEmailTertunda } from "@/lib/email";
import { cronSah } from "@/lib/cron";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Jadwal harian ±07.00 WIB (lihat vercel.json): email pagi (agenda + deadline tim + chat belum dibaca),
// lalu kirim email pengingat yang dibuat database pukul 06.30 WIB & email lain yang masih antre.
export async function GET(req: Request) {
  if (!cronSah(req)) return new Response("Tidak diizinkan", { status: 401 });
  const pagi = await kirimEmailPagi();
  let total = { aktif: false, terkirim: 0, gagal: 0 } as Awaited<ReturnType<typeof kirimEmailTertunda>>;
  for (let i = 0; i < 10; i++) {
    const r = await kirimEmailTertunda(20);
    total = { ...r, terkirim: total.terkirim + r.terkirim, gagal: total.gagal + r.gagal };
    if (!r.aktif || r.terkirim + r.gagal < 20) break;
  }
  return Response.json({ pagi, antre: total });
}
