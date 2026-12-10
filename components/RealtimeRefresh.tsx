"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/** Dengarkan perubahan tabel di Supabase, lalu muat ulang data halaman tanpa refresh browser. */
export default function RealtimeRefresh({ tabel }: { tabel: string[] }) {
  const router = useRouter();
  const kunci = tabel.join(",");
  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ch = supabase.channel("rt-" + kunci);
    for (const t of kunci.split(",")) {
      ch.on("postgres_changes", { event: "*", schema: "public", table: t }, () => {
        clearTimeout(timer);
        timer = setTimeout(() => router.refresh(), 400);
      });
    }
    ch.subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(ch);
    };
  }, [kunci, router]);
  return null;
}
