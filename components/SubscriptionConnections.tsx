"use client";
import { useState } from "react";
import type { LocalAgent, Provider } from "../lib/types";
import { api, CopyButton, Field, Spinner } from "./ui";

type Status = { agent: LocalAgent; ready: boolean; message: string; loginCommand: string };
export default function SubscriptionConnections({ models, onSaved }: {
  models: Provider[]; onSaved: () => Promise<void>;
}) {
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [modelIds, setModelIds] = useState<Record<string, string>>({});
  async function check() {
    setBusy("status"); setError("");
    try { setStatuses(await api("/subscriptions", "POST", {})); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(""); }
  }
  return <section className="settings-section panel">
    <div className="section-heading"><div>
      <h2>Pakai subscription ChatGPT / Claude</h2>
      <p>Untuk Rakit di komputer sendiri. Login sekali di CLI resmi; hasil generate berikutnya masuk otomatis ke Rakit.</p>
    </div><button className="button secondary small" disabled={!!busy} onClick={check}>
      {busy === "status" ? <Spinner /> : "Periksa koneksi"}</button></div>
    <p>Aktifkan konektor lokal di terminal sebelum menjalankan Rakit:</p>
    <div className="code-hint"><code>npm run dev:subscriptions</code>
      <CopyButton text="npm run dev:subscriptions" /></div>
    <p>Perintah sama di Windows, macOS, dan Linux. Hanya akun Rakit pertama pada instance ini yang dapat menggunakan konektor.</p>
    <div className="provider-grid">
      {(["codex", "claude-code"] as LocalAgent[]).map(agent => {
        const existing = models.find(p => p.localAgent === agent);
        const status = statuses.find(s => s.agent === agent);
        const name = agent === "codex" ? "ChatGPT lewat Codex" : "Claude lewat Claude Code";
        const login = agent === "codex" ? "codex login" : "claude auth login";
        const model = modelIds[agent] ?? existing?.model ?? "default";
        return <article className="provider-card" key={agent}>
          <h3>{name}</h3>
          <p>Install <a href={agent === "codex" ? "https://developers.openai.com/codex/cli" : "https://code.claude.com/docs/en/setup"}
            target="_blank" rel="noreferrer">CLI resmi</a>, lalu jalankan di terminal:</p>
          <div className="code-hint"><code>{login}</code><CopyButton text={login} /></div>
          <p>{status?.message || "Klik Periksa koneksi setelah login dengan akun subscription kamu."}</p>
          <Field label={`Model ${name}`} hint="default memakai model bawaan CLI resmi. Isi ID/alias yang tersedia di subscription kamu bila ingin menggantinya.">
            <input value={model} maxLength={150} onChange={e => setModelIds({ ...modelIds, [agent]: e.target.value })} />
          </Field>
          <button className="button primary small" disabled={!!busy || !status?.ready || !model.trim()}
            onClick={async () => {
              setBusy(agent); setError("");
              try {
                await api("/providers", "POST", { id: existing?.id, name,
                  type: agent === "codex" ? "openai" : "anthropic", model: model.trim(),
                  baseUrl: "http://localhost", maxTokens: 8192, temperature: 0.5, localAgent: agent });
                await onSaved();
              } catch (e) { setError((e as Error).message); }
              finally { setBusy(""); }
            }}>{busy === agent ? <Spinner /> : existing ? "Simpan model subscription" : "Gunakan subscription"}</button>
        </article>;
      })}
    </div>
    <p>Sesudah terhubung, pilih model ini pada Model per tahap atau saat generate. Pemakaian mengikuti kuota subscription. Konektor teks belum mengirim gambar; batas output mengikuti CLI. Docker/hosting jarak jauh tidak didukung oleh konektor lokal ini.</p>
    <p>Rakit tidak menyimpan token subscription. Putuskan akses dengan menghapus model di bawah; logout penuh melalui <code>codex logout</code> atau <code>claude auth logout</code>.</p>
    {error && <p className="error-banner" role="alert">{error}</p>}
  </section>;
}
