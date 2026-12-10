export default function BelumSiap({
  pesan, modul = "Tugas", file = "0003_tugas.sql",
}: { pesan: string; modul?: string; file?: string }) {
  const belumAdaTabel = /relation|does not exist|schema cache|could not find|relationship/i.test(pesan);
  return (
    <div className="alert">
      {belumAdaTabel
        ? `Database untuk modul ${modul} belum dipasang. Jalankan file SQL ${file} di Supabase > SQL Editor dulu, ya.`
        : `Gagal memuat ${modul.toLowerCase()}: ` + pesan}
    </div>
  );
}
