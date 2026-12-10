// Alamat & kunci publik Supabase. Kunci "publishable" memang aman dipakai di browser
// (data tetap dijaga aturan RLS di database). Kunci rahasia (service role) TIDAK boleh ada di sini.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://lztboazgycpssaxrwbmz.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
