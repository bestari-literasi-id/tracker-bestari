export default function BelumSiap({ pesan }: { pesan: string }) {
  const belumAdaTabel = /relation|does not exist|schema cache|could not find/i.test(pesan);
  return (
    <div className="alert">
      {belumAdaTabel
        ? "Database untuk modul Tugas belum dipasang. Jalankan file SQL 0003_tugas.sql di Supabase > SQL Editor dulu, ya."
        : "Gagal memuat tugas: " + pesan}
    </div>
  );
}
