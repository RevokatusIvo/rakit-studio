"use client";
import { useState } from "react";
import {
  Plus,
  Sparkles,
  Terminal,
  Circle,
  CircleCheck,
  CircleDashed,
  CircleAlert,
  Play,
  Check,
  RotateCcw,
  ListTodo,
  Search,
  Layers,
  Code2,
  Upload,
  Save,
  History,
} from "lucide-react";
import type { Task, Workspace } from "../lib/types";
import { api, CopyButton, Empty, Field, Modal, Spinner } from "./ui";
const statuses = [
  ["todo", "Belum dimulai", CircleDashed],
  ["doing", "Dikerjakan", Circle],
  ["done", "Selesai", CircleCheck],
  ["failed", "Terhambat", CircleAlert],
] as const;
export default function TaskBoard({
  ws,
  notify,
  refresh,
  onGenerate,
  onAgent,
}: {
  ws: Workspace;
  notify: (s: string) => void;
  refresh: () => Promise<void>;
  onGenerate: () => void;
  onAgent: () => void;
}) {
  const [selected, setSelected] = useState<Task | null>(null);
  const [phase, setPhase] = useState("all");
  const [search, setSearch] = useState("");
  const [create, setCreate] = useState(false);
  const [importing, setImporting] = useState(false);
  const [json, setJson] = useState("");
  const [history, setHistory] = useState<any[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const map = new Map(ws.tasks.map((t) => [t.id, t]));
  const next =
    ws.tasks.find((t) => t.status === "doing") ||
    ws.tasks.find(
      (t) =>
        t.status === "todo" &&
        t.depends_on.every((id) => map.get(id)?.status === "done"),
    );
  const shown = ws.tasks.filter(
    (t) =>
      (phase === "all" || t.phase === Number(phase)) &&
      `${t.id} ${t.title} ${t.feature}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const phases = [...new Set(ws.tasks.map((t) => t.phase))].sort(
    (a, b) => a - b,
  );
  return (
    <section className="task-workspace">
      <div className="section-heading">
        <div>
          <h2>Rencana yang bisa dikerjakan.</h2>
          <p>Dependency menjaga urutan. Catatan verifikasi menjaga kualitas.</p>
        </div>
        <div className="toolbar-actions">
          <button
            className="button secondary small"
            onClick={async () => {
              try {
                setHistory(await api(`/projects/${ws.project.id}/history`));
              } catch (e) {
                notify((e as Error).message);
              }
            }}
          >
            <History size={15} />
            Riwayat
          </button>
          <button className="button secondary small" onClick={onAgent}>
            <Terminal size={15} />
            Agent handoff
          </button>
          <button className="button primary small" onClick={onGenerate}>
            <Sparkles size={15} />
            Susun task
          </button>
        </div>
      </div>
      {next && (
        <div className="next-task-banner">
          <div className="next-task-symbol">
            <Play size={18} />
          </div>
          <div>
            <span>
              {next.status === "doing"
                ? "SEDANG DIKERJAKAN"
                : "SIAP DIKERJAKAN"}
            </span>
            <strong>
              {next.id} · {next.title}
            </strong>
          </div>
          <button
            className="button secondary small"
            onClick={() => setSelected(next)}
          >
            Buka task
          </button>
        </div>
      )}
      <div className="task-toolbar">
        <div className="toolbar-actions">
          <select
            aria-label="Filter fase task"
            value={phase}
            onChange={(e) => setPhase(e.target.value)}
          >
            <option value="all">Semua fase</option>
            {phases.map((p) => (
              <option key={p} value={p}>
                Fase {p}
              </option>
            ))}
          </select>
          <div className="search-input">
            <Search size={15} />
            <input
              aria-label="Cari task"
              placeholder="Cari task…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="toolbar-actions">
          <button
            className="text-button"
            onClick={() => {
              setImporting(true);
              setError("");
            }}
          >
            <Upload size={15} />
            Impor JSON
          </button>
          <button
            className="button secondary small"
            onClick={() => setCreate(true)}
          >
            <Plus size={15} />
            Tambah task
          </button>
        </div>
      </div>
      {ws.tasks.length ? (
        <div className="kanban-board">
          {statuses.map(([status, label, Icon]) => (
            <div className={`kanban-column ${status}`} key={status}>
              <div className="kanban-heading">
                <Icon size={16} />
                <h3>{label}</h3>
                <span>{shown.filter((t) => t.status === status).length}</span>
              </div>
              <div className="kanban-cards">
                {shown
                  .filter((t) => t.status === status)
                  .map((t) => (
                    <button
                      className={`task-card ${next?.id === t.id ? "next" : ""}`}
                      key={t.id}
                      onClick={() => setSelected(t)}
                    >
                      <div className="task-tags">
                        <span>{t.feature}</span>
                        <small>Fase {t.phase}</small>
                      </div>
                      <h4>{t.title}</h4>
                      <p>{t.description}</p>
                      {t.status === "failed" && (
                        <div className="task-blocker">{t.note}</div>
                      )}
                      <footer>
                        <code>{t.id}</code>
                        <span>{t.layer}</span>
                      </footer>
                      {t.depends_on.length > 0 && (
                        <div className="dependency-caption">
                          <Layers size={12} />
                          {
                            t.depends_on.filter(
                              (id) => map.get(id)?.status === "done",
                            ).length
                          }
                          /{t.depends_on.length} dependency selesai
                        </div>
                      )}
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="panel">
          <Empty
            icon={<ListTodo size={34} />}
            title="Ubah PRD jadi langkah nyata."
            description="Susun task dengan AI, impor JSON, atau tambahkan sendiri. Mulai dari PRD yang sudah jelas."
          >
            <button className="button primary" onClick={onGenerate}>
              <Sparkles size={16} />
              Susun roadmap & task
            </button>
            <button
              className="button secondary"
              onClick={() => setCreate(true)}
            >
              <Plus size={16} />
              Tambah task manual
            </button>
          </Empty>
        </div>
      )}
      {selected && (
        <TaskDetails
          task={ws.tasks.find((t) => t.id === selected.id) || selected}
          ws={ws}
          ready={next?.id === selected.id}
          onClose={() => setSelected(null)}
          refresh={refresh}
          notify={notify}
        />
      )}
      {create && (
        <TaskCreate
          ws={ws}
          onClose={() => setCreate(false)}
          onSaved={async () => {
            await refresh();
            setCreate(false);
            notify("Task baru tersimpan.");
          }}
        />
      )}
      {importing && (
        <Modal title="Impor task JSON" wide onClose={() => setImporting(false)}>
          <p className="modal-intro">
            Gunakan format <code>{'{"tasks": [...]}'}</code>. Task baru
            ditambahkan; edit task yang sudah dimulai ditolak agar riwayat tetap
            utuh.
          </p>
          <textarea
            className="code-editor"
            rows={16}
            value={json}
            onChange={(e) => setJson(e.target.value)}
            placeholder={'{"tasks": [{"id":"F01-T01", ...}]}'}
            aria-label="JSON task"
          />
          {error && (
            <p className="error-banner" role="alert">
              {error}
            </p>
          )}
          <div className="modal-actions">
            <button
              className="button secondary"
              onClick={() => setImporting(false)}
            >
              Batal
            </button>
            <button
              className="button primary"
              disabled={busy || !json.trim()}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  let data;
                  try {
                    data = JSON.parse(json);
                  } catch {
                    throw new Error("JSON tidak valid.");
                  }
                  await api(`/projects/${ws.project.id}/tasks`, "POST", data);
                  await refresh();
                  setImporting(false);
                  notify("Task berhasil diimpor.");
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? <Spinner /> : <Upload size={15} />}Impor task
            </button>
          </div>
        </Modal>
      )}
      {history && (
        <Modal title="Riwayat task" wide onClose={() => setHistory(null)}>
          {history.length ? (
            <div className="task-history">
              {history.map((e) => (
                <article key={e.id}>
                  <span className="badge neutral">{e.action}</span>
                  <strong>{e.task_id}</strong>
                  <small>{new Date(e.created).toLocaleString("id-ID")}</small>
                  <p>{e.note || "—"}</p>
                </article>
              ))}
            </div>
          ) : (
            <p>Belum ada aktivitas task.</p>
          )}
        </Modal>
      )}
    </section>
  );
}
function TaskDetails({
  task: t,
  ws,
  ready,
  onClose,
  refresh,
  notify,
}: {
  task: Task;
  ws: Workspace;
  ready: boolean;
  onClose: () => void;
  refresh: () => Promise<void>;
  notify: (s: string) => void;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [reopen, setReopen] = useState(false);
  const [error, setError] = useState("");
  async function action(value: string) {
    setBusy(true);
    setError("");
    try {
      await api(`/projects/${ws.project.id}/tasks/${t.id}`, "PATCH", {
        action: value,
        note,
        reopen,
      });
      await refresh();
      setNote("");
      notify("Status task tersimpan.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={t.title} wide onClose={onClose}>
      <div className="task-detail-meta">
        <code>{t.id}</code>
        <span className={`badge ${t.status}`}>
          {statuses.find((s) => s[0] === t.status)?.[1]}
        </span>
        <span>
          Fase {t.phase} · {t.layer}
        </span>
      </div>
      <p>{t.description}</p>
      <h3>Acceptance criteria</h3>
      <ul className="acceptance-list">
        {t.acceptance.map((a, i) => (
          <li key={i}>
            <CircleCheck size={16} />
            {a}
          </li>
        ))}
      </ul>
      {t.depends_on.length > 0 && (
        <>
          <h3>Dependency</h3>
          <div className="dependency-list">
            {t.depends_on.map((id) => (
              <div key={id}>
                <span
                  className={`badge ${ws.tasks.find((x) => x.id === id)?.status}`}
                >
                  {ws.tasks.find((x) => x.id === id)?.status}
                </span>
                <code>{id}</code>
                {ws.tasks.find((x) => x.id === id)?.title}
              </div>
            ))}
          </div>
        </>
      )}
      {t.files.length > 0 && (
        <>
          <h3>File terkait</h3>
          <div className="file-hints">
            {t.files.map((f) => (
              <code key={f}>{f}</code>
            ))}
          </div>
        </>
      )}
      {t.note && (
        <div className="recorded-note">
          <h3>Catatan terakhir</h3>
          <p>{t.note}</p>
        </div>
      )}
      {t.status !== "todo" && (
        <Field
          label={
            t.status === "doing"
              ? "Hasil verifikasi atau blocker"
              : "Alasan membuka kembali task"
          }
        >
          <textarea
            rows={4}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Tulis apa yang benar-benar dicek, hasilnya, dan file yang terkait…"
            maxLength={10000}
          />
        </Field>
      )}
      {t.status === "done" && (
        <label className="check-field">
          <input
            type="checkbox"
            checked={reopen}
            onChange={(e) => setReopen(e.target.checked)}
          />
          Saya ingin membuka kembali task yang sudah selesai.
        </label>
      )}
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      {t.status === "todo" && !ready && (
        <p className="inline-info">
          Task belum menjadi giliran berikutnya. Selesaikan task aktif dan
          dependency terlebih dahulu.
        </p>
      )}
      <div className="modal-actions">
        <CopyButton text={JSON.stringify(t, null, 2)} label="Salin task" />
        {t.status === "todo" ? (
          <button
            className="button primary"
            disabled={!ready || busy}
            onClick={() => action("start")}
          >
            <Play size={15} />
            Mulai kerjakan
          </button>
        ) : t.status === "doing" ? (
          <>
            <button
              className="button secondary"
              disabled={!note.trim() || busy}
              onClick={() => action("fail")}
            >
              <CircleAlert size={15} />
              Catat blocker
            </button>
            <button
              className="button primary"
              disabled={!note.trim() || busy}
              onClick={() => action("complete")}
            >
              {busy ? <Spinner /> : <Check size={15} />}Selesai & terverifikasi
            </button>
          </>
        ) : (
          <button
            className="button secondary"
            disabled={!note.trim() || busy || (t.status === "done" && !reopen)}
            onClick={() => action("reset")}
          >
            <RotateCcw size={15} />
            Kembali ke todo
          </button>
        )}
      </div>
    </Modal>
  );
}
function TaskCreate({
  ws,
  onClose,
  onSaved,
}: {
  ws: Workspace;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    id: "",
    title: "",
    feature: "",
    phase: 1,
    layer: "frontend",
    description: "",
    acceptance: "",
    depends: [] as string[],
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Modal title="Tambah task" wide onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await api(`/projects/${ws.project.id}/tasks`, "POST", {
              tasks: [
                {
                  id: form.id,
                  title: form.title,
                  feature: form.feature,
                  phase: form.phase,
                  layer: form.layer,
                  description: form.description,
                  acceptance: form.acceptance
                    .split("\n")
                    .map((s) => s.trim())
                    .filter(Boolean),
                  depends_on: form.depends,
                  files: [],
                  order: ws.tasks.length + 1,
                },
              ],
            });
            await onSaved();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="form-grid">
          <Field label="Task ID">
            <input
              required
              value={form.id}
              onChange={(e) => setForm({ ...form, id: e.target.value })}
              placeholder="F01-T01"
              pattern="[A-Za-z0-9][A-Za-z0-9._-]*"
            />
          </Field>
          <Field label="Feature ID">
            <input
              required
              value={form.feature}
              onChange={(e) => setForm({ ...form, feature: e.target.value })}
              placeholder="F01"
            />
          </Field>
        </div>
        <Field label="Judul">
          <input
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            maxLength={300}
          />
        </Field>
        <Field label="Hasil yang harus dibuat">
          <textarea
            required
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </Field>
        <Field
          label="Acceptance criteria"
          hint="Satu kriteria yang bisa diverifikasi per baris."
        >
          <textarea
            required
            rows={4}
            value={form.acceptance}
            onChange={(e) => setForm({ ...form, acceptance: e.target.value })}
          />
        </Field>
        <div className="form-grid">
          <Field label="Fase">
            <input
              required
              type="number"
              min={1}
              max={100}
              value={form.phase}
              onChange={(e) =>
                setForm({ ...form, phase: Number(e.target.value) })
              }
            />
          </Field>
          <Field label="Layer">
            <select
              value={form.layer}
              onChange={(e) => setForm({ ...form, layer: e.target.value })}
            >
              {[
                "planning",
                "frontend",
                "backend",
                "integration",
                "qa",
                "delivery",
              ].map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </Field>
        </div>
        {ws.tasks.length > 0 && (
          <Field label="Dependency">
            <div className="dependency-checks">
              {ws.tasks.map((t) => (
                <label key={t.id} className="check-field">
                  <input
                    type="checkbox"
                    checked={form.depends.includes(t.id)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        depends: e.target.checked
                          ? [...form.depends, t.id]
                          : form.depends.filter((id) => id !== t.id),
                      })
                    }
                  />
                  {t.id} · {t.title}
                </label>
              ))}
            </div>
          </Field>
        )}
        {error && (
          <p role="alert" className="error-banner">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            Batal
          </button>
          <button className="button primary" disabled={busy}>
            {busy ? <Spinner /> : <Save size={16} />}Simpan task
          </button>
        </div>
      </form>
    </Modal>
  );
}
