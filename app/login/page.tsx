import type { Metadata } from "next";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Masuk · Tracker Tim Bestari" };

export default function LoginPage() {
  return (
    <div className="login-wrap">
      <section className="login-brand" aria-hidden="true">
        <span className="deco1" />
        <span className="deco2" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo" src="/logo-bestari.png" alt="" />
        <div className="mid">
          <h1>
            Satu tempat untuk <span>kerja tim</span> Bestari.
          </h1>
          <p>
            Bagi tugas, pantau progres, atur jadwal program dan konten, sampai ngobrol bareng tim.
            Semua rapi di sini, nggak tenggelam di chat.
          </p>
        </div>
        <div className="tim">
          <span>Bisnis</span>
          <span>Medsos & Admin</span>
          <span>Program</span>
        </div>
      </section>

      <main className="login-form-side">
        <div className="login-card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="logo-m" src="/logo-bestari.png" alt="Bestari Literasi Indonesia" />
          <h2>Masuk</h2>
          <p className="sub">Tracker Tim Bestari Literasi Indonesia</p>
          <LoginForm />
          <p className="hint">
            Belum punya akun atau lupa kata sandi?
            <br />
            Hubungi Admin tim Bestari.
          </p>
        </div>
      </main>
    </div>
  );
}
