"use client";
import { useEffect, useState } from "react";
import { Blocks, Check, Fingerprint, Sparkles } from "lucide-react";
import { api, Field, Spinner } from "./ui";
import type { Profile } from "../lib/types";

export default function Auth({
  setup,
  allowSignup,
  onSuccess,
}: {
  setup: boolean;
  allowSignup: boolean;
  onSuccess: (p: Profile) => void;
}) {
  const [register, setRegister] = useState(setup);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => setRegister(setup), [setup]);
  return (
    <main className="auth-layout">
      <section className="auth-story">
        <div className="wordmark">
          <Blocks size={29} />
          <strong>
            rakit<span>studio</span>
          </strong>
        </div>
        <div className="auth-story-content">
          <div className="eyebrow">
            <span className="mini-line" />
            YOUR IDEAS, YOUR MODELS
          </div>
          <h1>
            Ide bagus.
            <br />
            Rencana jelas.
            <br />
            <em>Siap dibangun.</em>
          </h1>
          <p>
            Workspace buat merakit brief klien jadi proyek yang bisa kamu
            kerjakan, satu langkah pada satu waktu.
          </p>
          <div className="auth-checks">
            <span>
              <Check size={17} />
              Semua proyek di satu tempat
            </span>
            <span>
              <Check size={17} />
              Pakai model AI pilihanmu
            </span>
            <span>
              <Check size={17} />
              Open source, milikmu sepenuhnya
            </span>
          </div>
        </div>
        <div className="auth-orbit">
          <div />
          <div />
          <Sparkles size={40} />
        </div>
        <footer>Built for independent builders.</footer>
      </section>
      <section className="auth-form">
        <div className="auth-form-inner">
          <div className="auth-symbol">
            <Fingerprint size={27} />
          </div>
          <div className="eyebrow">WORKSPACE PRIBADIMU</div>
          <h2>{register ? "Mulai merakit." : "Selamat datang kembali."}</h2>
          <p>
            {setup
              ? "Buat akun pertama untuk menyiapkan workspace di server ini."
              : register
                ? "Buat akun untuk menyimpan proyek dan konfigurasi model sendiri."
                : "Masuk dan lanjutkan proyek berikutnya."}
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              try {
                const data = await api(
                  "/auth/" + (register ? "register" : "login"),
                  "POST",
                  register ? { name, email, password } : { email, password },
                );
                onSuccess(data.profile);
              } catch (err) {
                setError((err as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {register && (
              <Field label="Nama">
                <input
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama kamu"
                  required
                  maxLength={100}
                />
              </Field>
            )}
            <Field label="Email">
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="kamu@contoh.com"
                required
              />
            </Field>
            <Field
              label="Password"
              hint={register ? "Minimal 10 karakter." : undefined}
            >
              <input
                type="password"
                autoComplete={register ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={10}
                maxLength={200}
                required
                placeholder="Masukkan password"
              />
            </Field>
            {error && (
              <p role="alert" className="error-banner">
                {error}
              </p>
            )}
            <button className="button primary full" disabled={busy}>
              {busy ? (
                <Spinner label="Menyiapkan workspace…" />
              ) : register ? (
                "Buat workspace"
              ) : (
                "Masuk ke workspace"
              )}
            </button>
          </form>
          {!setup && allowSignup && (
            <button
              className="text-button auth-switch"
              onClick={() => {
                setRegister(!register);
                setError("");
              }}
            >
              {register
                ? "Sudah punya akun? Masuk"
                : "Belum punya akun? Daftar"}
            </button>
          )}
          <div className="auth-footnote">
            Data disimpan pada server yang menjalankan Rakit.
            <br />
            Tidak perlu akun layanan Rakit atau langganan aplikasi.
          </div>
        </div>
      </section>
    </main>
  );
}
