/** Cek panggilan jadwal otomatis Vercel (header Authorization: Bearer CRON_SECRET). */
export function cronSah(req: Request) {
  const rahasia = process.env.CRON_SECRET;
  if (!rahasia) return process.env.NODE_ENV !== "production"; // di produksi wajib ada CRON_SECRET
  return req.headers.get("authorization") === `Bearer ${rahasia}`;
}
