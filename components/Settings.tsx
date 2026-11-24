"use client";
import { useEffect, useState } from "react";
import {
  Plus,
  KeyRound,
  Cpu,
  Trash2,
  Pencil,
  Plug,
  ShieldCheck,
  Terminal,
  Copy,
  Check,
  SlidersHorizontal,
  Sparkles,
  Server,
  X,
} from "lucide-react";
import type { Provider, ProviderType, Stage } from "../lib/types";
import { api, CopyButton, Empty, Field, Modal, Spinner } from "./ui";
import SubscriptionConnections from "./SubscriptionConnections";
const stages: [Stage, string][] = [
  ["clarify", "Klarifikasi"],
  ["prd", "PRD"],
  ["architecture", "Arsitektur"],
  ["tasks", "Task"],
  ["design", "Desain"],
  ["chat", "Chat proyek"],
  ["qa", "QA"],
  ["handover", "Handover"],
];
const defaults: Record<ProviderType, string> = {
  openai: "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com/v1",
  gemini: "https://generativelanguage.googleapis.com/v1beta",
  compatible: "https://openrouter.ai/api/v1",
  ollama: "http://localhost:11434",
};
const typeLabels = {
  openai: "OpenAI",
  anthropic: "Anthropic / Claude",
  gemini: "Google Gemini",
  compatible: "OpenAI-compatible",
  ollama: "Ollama lokal",
};
export default function Settings({
  notify,
  onChanged,
}: {
  notify: (s: string) => void;
  onChanged: () => void;
}) {
  const [models, setModels] = useState<Provider[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<Provider | null | undefined>(
    undefined,
  );
  const [testing, setTesting] = useState("");
  const [tokens, setTokens] = useState<
    { hash: string; name: string; created: string }[]
  >([]);
  const [tokenName, setTokenName] = useState("Coding agent");
  const [newToken, setNewToken] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<Provider | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function load() {
    const data = await api("/settings");
    setModels(data.providers);
    setMapping(data.settings.stageProviders || {});
    setTokens(await api("/tokens"));
  }
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);
  return (
    <main className="content settings-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">BRING YOUR OWN INTELLIGENCE</div>
          <h1>Modelmu. Pilihanmu.</h1>
          <p>
            Hubungkan provider favorit dan pilih model untuk setiap tahap kerja.
          </p>
        </div>
        <button className="button primary" onClick={() => setEditing(null)}>
          <Plus size={17} />
          Tambah model
        </button>
      </div>
      <div className="settings-callout">
        <div className="settings-callout-icon">
          <KeyRound size={24} />
        </div>
        <div>
          <strong>Satu workspace, banyak kemungkinan.</strong>
          <p>
            Pakai subscription lewat CLI resmi di komputer sendiri, API key, atau model lokal. Key dienkripsi di server dan
            tidak disertakan dalam ekspor proyek. Biaya model mengikuti
            providermu.
          </p>
        </div>
        <span className="badge neutral">BYOK</span>
      </div>
      <SubscriptionConnections models={models} onSaved={async () => { await load(); onChanged(); notify("Model subscription tersimpan."); }} />
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      <section className="settings-section">
        <div className="section-heading">
          <div>
            <h2>
              Model terhubung{" "}
              <span className="count-chip">{models.length}</span>
            </h2>
            <p>Nama model bebas diisi sesuai akses API yang kamu miliki.</p>
          </div>
        </div>
        {models.length ? (
          <div className="provider-grid">
            {models.map((p) => (
              <article className="provider-card" key={p.id}>
                <div className="provider-card-head">
                  <div className={`provider-logo ${p.type}`}>
                    {p.type === "anthropic" ? (
                      "A"
                    ) : p.type === "gemini" ? (
                      <Sparkles size={23} />
                    ) : p.type === "ollama" ? (
                      <Server size={23} />
                    ) : (
                      <Cpu size={23} />
                    )}
                  </div>
                  <div>
                    <h3>{p.name}</h3>
                    <span>{typeLabels[p.type]}</span>
                  </div>
                  <button
                    className="icon-button"
                    disabled={!!p.localAgent}
                    aria-label={`Edit ${p.name}`}
                    onClick={() => setEditing(p)}
                  >
                    <Pencil size={16} />
                  </button>
                </div>
                <code>{p.model}</code>
                <div className="provider-url">{p.localAgent ? "Subscription · CLI resmi lokal" : p.baseUrl}</div>
                <footer>
                  <span>
                    {p.localAgent ? "Login dikelola CLI resmi" : p.hasKey ? (
                      <>
                        <ShieldCheck size={14} />
                        Key tersimpan
                      </>
                    ) : p.type === "ollama" ? (
                      "Model lokal"
                    ) : (
                      "Tanpa API key"
                    )}
                  </span>
                  <div>
                    <button
                      className="button secondary small"
                      disabled={!!testing}
                      onClick={async () => {
                        setTesting(p.id);
                        try {
                          const r = await api(
                            `/providers/${p.id}/test`,
                            "POST",
                            {},
                          );
                          notify("Koneksi berhasil: " + r.text);
                        } catch (e) {
                          notify((e as Error).message);
                        } finally {
                          setTesting("");
                        }
                      }}
                    >
                      {testing === p.id ? <Spinner /> : <Plug size={14} />}Tes
                    </button>
                    <button
                      className="icon-button danger"
                      aria-label={`Hapus ${p.name}`}
                      onClick={() => setConfirmDelete(p)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </footer>
              </article>
            ))}
          </div>
        ) : (
          <Empty
            icon={<Cpu size={30} />}
            title="Pilih partner berpikirmu"
            description="Tambahkan Claude, OpenAI, Gemini, provider kompatibel, atau Ollama lokal. Mode manual selalu tersedia."
          >
            <button className="button primary" onClick={() => setEditing(null)}>
              <Plus size={16} />
              Hubungkan model pertama
            </button>
          </Empty>
        )}
      </section>
      <section className="settings-section panel">
        <div className="section-heading">
          <div>
            <h2>Model per tahap</h2>
            <p>
              Kamu bisa memakai model berbeda untuk planning, desain, dan
              revisi.
            </p>
          </div>
          <SlidersHorizontal size={22} />
        </div>
        <div className="stage-model-grid">
          {stages.map(([id, label]) => (
            <Field key={id} label={label}>
              <select
                value={
                  models.some((p) => p.id === mapping[id]) ? mapping[id] : ""
                }
                onChange={(e) =>
                  setMapping({ ...mapping, [id]: e.target.value })
                }
              >
                <option value="">Mode manual / pilih saat bekerja</option>
                {models.map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.name} · {p.model}
                  </option>
                ))}
              </select>
            </Field>
          ))}
        </div>
        <div className="panel-footer">
          <span>Pengaturan bisa diganti saat menghasilkan artifact.</span>
          <button
            className="button primary small"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              try {
                const values = Object.fromEntries(
                  Object.entries(mapping).filter(([, v]) =>
                    models.some((p) => p.id === v),
                  ),
                );
                await api("/settings", "PATCH", { stageProviders: values });
                notify("Pilihan model tersimpan.");
              } catch (e) {
                notify((e as Error).message);
              } finally {
                setSaving(false);
              }
            }}
          >
            {saving ? <Spinner /> : <Check size={15} />}Simpan pilihan
          </button>
        </div>
      </section>
      <section className="settings-section panel">
        <div className="section-heading">
          <div>
            <h2>Hubungkan coding agent</h2>
            <p>Token milik akunmu untuk CLI lokal dan task handoff.</p>
          </div>
          <Terminal size={23} />
        </div>
        <div className="token-create">
          <Field label="Nama token">
            <input
              value={tokenName}
              onChange={(e) => setTokenName(e.target.value)}
              maxLength={100}
            />
          </Field>
          <button
            className="button secondary"
            onClick={async () => {
              try {
                const r = await api("/tokens", "POST", { name: tokenName });
                setNewToken(r.token);
                await load();
              } catch (e) {
                notify((e as Error).message);
              }
            }}
          >
            Buat token
          </button>
        </div>
        {newToken && (
          <div className="token-result">
            <strong>Salin sekarang. Token hanya ditampilkan sekali.</strong>
            <div>
              <code>{newToken}</code>
              <CopyButton text={newToken} />
            </div>
            <button className="text-button" onClick={() => setNewToken("")}>
              Sudah disimpan
            </button>
          </div>
        )}
        {tokens.map((t) => (
          <div className="token-row" key={t.hash}>
            <KeyRound size={16} />
            <strong>{t.name}</strong>
            <span>{new Date(t.created).toLocaleDateString("id-ID")}</span>
            <button
              className="button secondary small"
              onClick={async () => {
                await api(`/tokens/${t.hash}`, "DELETE");
                await load();
                notify("Token dicabut.");
              }}
            >
              Cabut
            </button>
          </div>
        ))}
        <div className="code-hint">
          Set <code>RAKIT_URL</code> dan <code>RAKIT_TOKEN</code> di shell, lalu{" "}
          <code>npm run cli -- next PROJECT_ID</code>. Panduan lengkap ada di
          README repo.
        </div>
      </section>
      {editing !== undefined && (
        <ProviderEditor
          provider={editing}
          onClose={() => setEditing(undefined)}
          onSaved={async () => {
            setEditing(undefined);
            await load();
            await onChanged();
            notify("Model tersimpan. Kamu bisa mengetes koneksinya.");
          }}
        />
      )}
      {confirmDelete && (
        <Modal
          title="Hapus konfigurasi model?"
          onClose={() => setConfirmDelete(null)}
        >
          <p>
            {confirmDelete.name} beserta key tersimpannya akan dihapus. Dokumen
            proyek tetap ada.
          </p>
          <div className="modal-actions">
            <button
              className="button secondary"
              onClick={() => setConfirmDelete(null)}
            >
              Batal
            </button>
            <button
              className="button danger-solid"
              onClick={async () => {
                try {
                  await api(`/providers/${confirmDelete.id}`, "DELETE");
                  setConfirmDelete(null);
                  await load();
                  await onChanged();
                } catch (e) {
                  notify((e as Error).message);
                }
              }}
            >
              Hapus model
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
function ProviderEditor({
  provider,
  onClose,
  onSaved,
}: {
  provider: Provider | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<Provider>(
    provider || {
      id: "",
      name: "",
      type: "anthropic",
      model: "",
      baseUrl: defaults.anthropic,
      maxTokens: 8192,
      temperature: 0.5,
      anthropicVersion: "2026-10-21",
      apiStyle: "chat",
      tokenField: "max_tokens",
    },
  );
  const [key, setKey] = useState("");
  const [clear, setClear] = useState(false);
  const [extra, setExtra] = useState(
    JSON.stringify(provider?.extraBody || {}, null, 2),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function update<K extends keyof Provider>(k: K, value: Provider[K]) {
    setForm((f) => ({ ...f, [k]: value }));
  }
  return (
    <Modal
      title={provider ? "Edit model" : "Hubungkan model"}
      wide
      onClose={onClose}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            let extraBody;
            try {
              extraBody = JSON.parse(extra);
            } catch {
              throw new Error("Parameter tambahan harus JSON valid.");
            }
            if (
              !extraBody ||
              typeof extraBody !== "object" ||
              Array.isArray(extraBody)
            )
              throw new Error("Parameter tambahan harus object JSON.");
            await api("/providers", "POST", {
              ...form,
              id: form.id || undefined,
              apiKey: key || undefined,
              clearKey: clear,
              extraBody,
            });
            await onSaved();
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="form-grid">
          <Field label="Nama konfigurasi">
            <input
              required
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              placeholder="Misal: Claude untuk planning"
              maxLength={100}
            />
          </Field>
          <Field label="Provider">
            <select
              value={form.type}
              onChange={(e) => {
                const type = e.target.value as ProviderType;
                setForm({
                  ...form,
                  type,
                  baseUrl: defaults[type],
                  apiStyle: type === "openai" ? "responses" : "chat",
                });
              }}
            >
              {Object.entries(typeLabels).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field
          label="Model ID"
          hint="Isi model ID persis dari dashboard provider atau daftar model lokalmu."
        >
          <input
            required
            value={form.model}
            onChange={(e) => update("model", e.target.value)}
            placeholder="Model ID dari provider"
            maxLength={150}
          />
        </Field>
        <Field
          label="Base URL"
          hint={
            form.type === "ollama"
              ? "Gunakan origin tanpa /api/chat. Docker: host.docker.internal dapat menunjuk Ollama host."
              : form.type === "gemini"
                ? "URL dasar berakhir /v1beta; bukan URL generateContent lengkap."
                : "URL dasar API, termasuk /v1 jika diperlukan. Endpoint operasi ditambahkan otomatis."
          }
        >
          <input
            type="url"
            required
            value={form.baseUrl}
            onChange={(e) => update("baseUrl", e.target.value)}
          />
        </Field>
        <Field
          label="API key"
          hint={
            provider?.hasKey
              ? "Key sudah tersimpan. Kosongkan untuk mempertahankan key lama."
              : form.type === "ollama"
                ? "Opsional untuk server lokal tanpa autentikasi."
                : "Key milikmu, dienkripsi di server."
          }
        >
          <input
            type="password"
            autoComplete="new-password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder={
              provider?.hasKey ? "•••••••• tersimpan" : "Tempel API key"
            }
          />
        </Field>
        {provider?.hasKey && (
          <label className="check-field">
            <input
              type="checkbox"
              checked={clear}
              onChange={(e) => setClear(e.target.checked)}
            />
            Hapus key yang tersimpan
          </label>
        )}
        <div className="form-grid">
          <Field label="Batas output token">
            <input
              type="number"
              min={64}
              max={64000}
              required
              value={form.maxTokens}
              onChange={(e) => update("maxTokens", Number(e.target.value))}
            />
          </Field>
          {["openai", "compatible"].includes(form.type) ? (
            <Field label="Protokol">
              <select
                value={form.apiStyle || "chat"}
                onChange={(e) =>
                  update("apiStyle", e.target.value as "chat" | "responses")
                }
              >
                <option value="chat">Chat Completions</option>
                <option value="responses">Responses API</option>
              </select>
            </Field>
          ) : form.type === "ollama" ? (
            <Field label="Temperature">
              <input
                type="number"
                min={0}
                max={2}
                step={0.1}
                value={form.temperature}
                onChange={(e) => update("temperature", Number(e.target.value))}
              />
            </Field>
          ) : null}
        </div>
        {form.type === "anthropic" && (
          <div className="form-grid">
            <Field label="Anthropic API version">
              <input
                value={form.anthropicVersion}
                onChange={(e) => update("anthropicVersion", e.target.value)}
              />
            </Field>
            <Field label="Workspace ID (opsional)">
              <input
                value={form.workspaceId || ""}
                onChange={(e) => update("workspaceId", e.target.value)}
                placeholder="Untuk key lintas workspace"
              />
            </Field>
          </div>
        )}
        {["openai", "compatible"].includes(form.type) &&
          form.apiStyle !== "responses" && (
            <Field label="Nama parameter batas token">
              <select
                value={form.tokenField || "max_tokens"}
                onChange={(e) =>
                  update("tokenField", e.target.value as Provider["tokenField"])
                }
              >
                <option value="max_tokens">max_tokens</option>
                <option value="max_completion_tokens">
                  max_completion_tokens
                </option>
              </select>
            </Field>
          )}
        <details className="advanced">
          <summary>Parameter model tambahan</summary>
          <p>
            JSON untuk parameter seperti temperature atau reasoning yang
            didukung model. Nama model dan pesan tidak dapat diganti dari sini.
          </p>
          <textarea
            className="code-editor"
            rows={5}
            value={extra}
            onChange={(e) => setExtra(e.target.value)}
            aria-label="Parameter tambahan JSON"
          />
        </details>
        {error && (
          <p className="error-banner" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            Batal
          </button>
          <button className="button primary" disabled={busy}>
            {busy ? <Spinner label="Menyimpan…" /> : "Simpan model"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
