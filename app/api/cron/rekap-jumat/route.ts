import { kirimEmailTertunda, kirimRekapJumat } from "@/lib/email";
import { cronSah } from "@/lib/cron";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Jadwal Jumat sore (lihat vercel.json): email rekap mingguan ke tiap anggota.
export async function GET(req: Request) {
  if (!cronSah(req)) return new Response("Tidak diizinkan", { status: 401 });
  const rekap = await kirimRekapJumat();
  const antre = await kirimEmailTertunda(20);
  return Response.json({ rekap, antre });
}
