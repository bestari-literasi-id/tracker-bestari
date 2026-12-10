"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function pesanError(msg: string) {
  const m = msg.toLowerCase();
  if (m.includes("invalid login")) return "Email atau kata sandi salah. Coba cek lagi, ya.";
  if (m.includes("email not confirmed")) return "Email ini belum dikonfirmasi. Hubungi Admin.";
  if (m.includes("rate") || m.includes("too many")) return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
  if (m.includes("fetch") || m.includes("network")) return "Koneksi bermasalah. Cek internet kamu lalu coba lagi.";
  return "Gagal masuk: " + msg;
}

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      setError(pesanError(error.message));
      setLoading(false);
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} noValidate={false}>
      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}
      <div className="field">
        <label htmlFor="email">Email</label>
        <input
          id="email"
          className="input"
          type="email"
          autoComplete="email"
          placeholder="nama@gmail.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="password">Kata sandi</label>
        <div className="pw-wrap">
          <input
            id="password"
            className="input"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Kata sandi kamu"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button
            type="button"
            className="pw-toggle"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
          >
            {show ? "Tutup" : "Lihat"}
          </button>
        </div>
      </div>
      <button className="btn-utama" type="submit" disabled={loading}>
        {loading ? "Sedang masuk…" : "Masuk"}
      </button>
    </form>
  );
}
