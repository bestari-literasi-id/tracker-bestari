import Link from "next/link";

export default function NotFound() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
      <div>
        <h1 style={{ fontSize: 28, margin: 0 }}>Halaman tidak ditemukan</h1>
        <p style={{ color: "var(--muted)" }}>Link-nya mungkin salah atau sudah dipindah.</p>
        <Link href="/">Kembali ke Dashboard</Link>
      </div>
    </main>
  );
}
