"use client";
import { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  FileText,
  Layers,
  Palette,
  ListTodo,
  MessagesSquare,
  Paperclip,
  ClipboardCheck,
  PackageCheck,
  Download,
  MoreHorizontal,
  Trash2,
  Save,
  Plus,
  Check,
  Code2,
  Monitor,
  Smartphone,
  RefreshCw,
  Copy,
  Terminal,
  Upload,
  X,
  Send,
  Pencil,
  Eye,
  History,
  ChevronDown,
  CircleHelp,
  FolderKanban,
  Clock3,
  Building2,
  Cpu,
  AlertCircle,
} from "lucide-react";
import type {
  Workspace,
  Provider,
  Stage,
  DocKind,
  Project,
  Task,
} from "../lib/types";
import {
  api,
  allowNavigation,
  ApiError,
  CopyButton,
  Empty,
  Field,
  localDate,
  MarkdownView,
  Modal,
  safePreview,
  Spinner,
  useUnsavedChanges,
} from "./ui";
import TaskBoard from "./tasks";

const tabs = [
  ["brief", "Brief", FileText],
  ["prd", "PRD", Layers],
  ["architecture", "Arsitektur", Code2],
  ["design", "Desain", Palette],
  ["tasks", "Task", ListTodo],
  ["chat", "Chat", MessagesSquare],
  ["references", "Referensi", Paperclip],
  ["qa", "QA", ClipboardCheck],
  ["handover", "Handover", PackageCheck],
  ["activity", "Aktivitas AI", Clock3],
] as const;
const stageLabels: Record<Stage, string> = {
  clarify: "Pertanyaan klarifikasi",
  prd: "Product requirements",
  architecture: "Arsitektur teknis",
  design: "Desain & prototype",
  tasks: "Task & roadmap",
  chat: "Diskusi proyek",
  qa: "Rencana verifikasi",
  handover: "Dokumen handover",
};
export default function WorkspaceView({
  id,
  providers,
  notify,
  onUpdated,
  onSettings,
  onDeleted,
}: {
  id: string;
  providers: Provider[];
  notify: (s: string) => void;
  onUpdated: () => Promise<void>;
  onSettings: () => void;
  onDeleted: () => void;
}) {
  const [ws, setWs] = useState<Workspace | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("brief");
  const [generation, setGeneration] = useState<{
    stage: Stage;
    instruction?: string;
  } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [agent, setAgent] = useState("");
  async function load() {
    const value = await api<Workspace>("/projects/" + id);
    setWs(value);
  }
  useEffect(() => {
    load().catch((e) => setError(e.message));
    const initial = new URLSearchParams(location.search).get("tab");
    if (initial && tabs.some((t) => t[0] === initial)) setTab(initial);
  }, [id]);
  const switchTab = (value: string) => {
    if (!allowNavigation()) return;
    setTab(value);
    const params = new URLSearchParams(location.search);
    params.set("tab", value);
    history.replaceState({}, "", "/?" + params);
    window.scrollTo(0, 0);
  };
  const refresh = async () => {
    await load();
    await onUpdated();
  };
  const generate = (stage: Stage, instruction = "") =>
    setGeneration({ stage, instruction });
  if (error)
    return (
      <main className="content">
        <Empty
          icon={<AlertCircle size={28} />}
          title="Project belum bisa dibuka"
          description={error}
        >
          <button
            className="button primary"
            onClick={() => {
              setError("");
              load().catch((e) => setError(e.message));
            }}
          >
            Coba lagi
          </button>
        </Empty>
      </main>
    );
  if (!ws)
    return (
      <main className="content">
        <Spinner label="Membuka project…" />
      </main>
    );
  const p = ws.project;
  const done = ws.tasks.filter((t) => t.status === "done").length;
  return (
    <main className="content project-workspace">
      <div className="project-heading">
        <div className="project-heading-main">
          <div
            className="project-icon large"
            style={{ color: p.color, background: p.color + "16" }}
          >
            <FolderKanban size={28} />
          </div>
          <div>
            <div className="eyebrow">
              {p.category}{" "}
              {p.client && (
                <>
                  <span> / </span>
                  {p.client}
                </>
              )}
            </div>
            <h1>{p.name}</h1>
            <p>
              {p.description || "Satu workspace dari brief sampai handover."}
            </p>
          </div>
        </div>
        <div className="project-heading-actions">
          <select
            aria-label="Status proyek"
            className="status-select"
            value={p.status}
            onChange={async (e) => {
              try {
                await api(`/projects/${id}`, "PATCH", {
                  status: e.target.value,
                });
                await refresh();
              } catch (err) {
                notify((err as Error).message);
              }
            }}
          >
            <option value="planning">Perencanaan</option>
            <option value="building">Dikerjakan</option>
            <option value="delivered">Selesai</option>
            <option value="archived">Arsip</option>
          </select>
          <details className="dropdown">
            <summary className="button secondary">
              <Download size={16} />
              Ekspor
              <ChevronDown size={14} />
            </summary>
            <div className="dropdown-menu">
              {[
                ["zip", "Handoff ZIP"],
                ["md", "Dokumen Markdown"],
                ["pdf", "PDF teks"],
                ["json", "Backup JSON"],
              ].map(([format, label]) => (
                <a
                  key={format}
                  href={`/api/projects/${id}/export?format=${format}`}
                  download
                >
                  {label}
                </a>
              ))}
              <button
                onClick={async () => {
                  const r = await api(`/projects/${id}/agent`);
                  setAgent(r.prompt);
                }}
              >
                Prompt coding agent
              </button>
            </div>
          </details>
          <button
            className="icon-button danger"
            aria-label="Hapus proyek"
            title="Hapus proyek"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 size={17} />
          </button>
        </div>
      </div>
      <div className="project-meta">
        <span>
          <Clock3 size={14} />
          Diperbarui {localDate(p.updatedAt)}
        </span>
        <span>
          <FileText size={14} />
          {new Set(ws.docs.map((d) => d.kind)).size} dokumen
        </span>
        <span>
          <ListTodo size={14} />
          {done}/{ws.tasks.length} task selesai
        </span>
        <div className="mini-progress">
          <span
            style={{
              width:
                (ws.tasks.length ? (done / ws.tasks.length) * 100 : 0) + "%",
            }}
          />
        </div>
      </div>
      <nav className="workspace-tabs" aria-label="Tahap project">
        {tabs.map(([key, label, Icon]) => (
          <button
            key={key}
            className={tab === key ? "active" : ""}
            onClick={() => switchTab(key)}
          >
            <Icon size={17} />
            {label}
            {key === "tasks" && ws.tasks.length > 0 && (
              <span>{ws.tasks.length}</span>
            )}
            {key === "references" && ws.references.length > 0 && (
              <span>{ws.references.length}</span>
            )}
          </button>
        ))}
      </nav>
      {tab === "brief" ? (
        <BriefEditor
          key={p.id}
          project={p}
          onSave={async (value) => {
            await api(`/projects/${id}`, "PATCH", value);
            await refresh();
            notify("Brief tersimpan.");
          }}
          onGenerate={() => generate("clarify")}
          onPrd={() => generate("prd")}
          notify={notify}
        />
      ) : tab === "tasks" ? (
        <TaskBoard
          ws={ws}
          notify={notify}
          refresh={refresh}
          onGenerate={() => generate("tasks")}
          onAgent={async () => {
            const r = await api(`/projects/${id}/agent`);
            setAgent(r.prompt);
          }}
        />
      ) : tab === "design" ? (
        <DesignView
          ws={ws}
          onGenerate={() => generate("design")}
          refresh={refresh}
          notify={notify}
        />
      ) : tab === "chat" ? (
        <ChatView
          ws={ws}
          onSend={(message) => generate("chat", message)}
          onRevision={(kind, instruction) => generate(kind, instruction)}
        />
      ) : tab === "references" ? (
        <References ws={ws} refresh={refresh} notify={notify} />
      ) : tab === "activity" ? (
        <Activity ws={ws} />
      ) : (
        <DocumentEditor
          key={tab}
          ws={ws}
          kind={tab as DocKind}
          refresh={refresh}
          onGenerate={(instruction) => generate(tab as Stage, instruction)}
          notify={notify}
        />
      )}
      {generation && (
        <GenerateModal
          projectId={id}
          stage={generation.stage}
          initialInstruction={generation.instruction || ""}
          providers={providers}
          onClose={() => setGeneration(null)}
          onDone={async (value) => {
            setWs(value);
            await onUpdated();
            setGeneration(null);
            notify(
              generation.stage === "chat"
                ? "Balasan tersimpan di chat."
                : "Artifact baru tersimpan.",
            );
          }}
          onSettings={onSettings}
        />
      )}
      {confirmDelete && (
        <Modal
          title="Hapus project ini?"
          onClose={() => setConfirmDelete(false)}
        >
          <p>
            <strong>{p.name}</strong>, semua dokumen, referensi, dan riwayat
            task akan dihapus dari workspace. Ekspor backup bila ingin
            menyimpannya.
          </p>
          <div className="modal-actions">
            <button
              className="button secondary"
              onClick={() => setConfirmDelete(false)}
            >
              Batal
            </button>
            <button
              className="button danger-solid"
              onClick={async () => {
                try {
                  await api(`/projects/${id}`, "DELETE");
                  onDeleted();
                } catch (e) {
                  notify((e as Error).message);
                }
              }}
            >
              Hapus project
            </button>
          </div>
        </Modal>
      )}
      {agent && (
        <Modal
          title="Handoff ke coding agent"
          wide
          onClose={() => setAgent("")}
        >
          <p className="modal-intro">
            Buka folder kode proyek di agent pilihanmu. Berikan konteks ini atau
            gunakan handoff ZIP.
          </p>
          <CopyButton text={agent} label="Salin prompt lengkap" />
          <textarea
            className="code-editor agent-prompt"
            rows={18}
            readOnly
            value={agent}
            aria-label="Prompt coding agent"
          />
        </Modal>
      )}
    </main>
  );
}
function BriefEditor({
  project: p,
  onSave,
  onGenerate,
  onPrd,
  notify,
}: {
  project: Project;
  onSave: (p: Partial<Project>) => Promise<void>;
  onGenerate: () => void;
  onPrd: () => void;
  notify: (s: string) => void;
}) {
  const [form, setForm] = useState(p);
  const [busy, setBusy] = useState(false);
  const briefKeys = [
    "name",
    "client",
    "description",
    "brief",
    "color",
    "stack",
    "budget",
    "deadline",
    "questions",
  ] as const;
  useUnsavedChanges(
    briefKeys.some(
      (key) => JSON.stringify(form[key]) !== JSON.stringify(p[key]),
    ),
  );
  // Merge newly generated questions while preserving unsaved edits in the main brief.
  useEffect(() => {
    setForm((f) => ({ ...f, questions: p.questions }));
  }, [JSON.stringify(p.questions)]);
  const edit = (key: keyof Project, value: string) =>
    setForm({ ...form, [key]: value });
  async function save() {
    setBusy(true);
    try {
      const value = Object.fromEntries(
        briefKeys.map((key) => [key, form[key]]),
      );
      await onSave(value);
      return true;
    } catch (e) {
      notify((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="workspace-two-col">
      <section className="panel brief-panel">
        <div className="section-heading">
          <div>
            <h2>Ceritakan proyeknya.</h2>
            <p>Brief yang jelas bikin langkah selanjutnya lebih ringan.</p>
          </div>
          <span className="badge neutral">PROJECT BRIEF</span>
        </div>
        <div className="form-grid">
          <Field label="Nama proyek">
            <input
              value={form.name}
              onChange={(e) => edit("name", e.target.value)}
              maxLength={120}
            />
          </Field>
          <Field label="Klien">
            <input
              value={form.client}
              onChange={(e) => edit("client", e.target.value)}
              maxLength={120}
            />
          </Field>
        </div>
        <Field label="Ringkasan">
          <input
            value={form.description}
            onChange={(e) => edit("description", e.target.value)}
            maxLength={500}
          />
        </Field>
        <Field label="Brief lengkap">
          <textarea
            rows={11}
            value={form.brief}
            onChange={(e) => edit("brief", e.target.value)}
            placeholder="Tujuan, pengguna, fitur, halaman, referensi, dan hal yang perlu dihindari…"
            maxLength={60000}
          />
        </Field>
        <div className="form-grid">
          <Field label="Preferensi stack">
            <input
              value={form.stack}
              onChange={(e) => edit("stack", e.target.value)}
              placeholder="Boleh dipilih setelah klarifikasi"
            />
          </Field>
          <Field label="Anggaran">
            <input
              value={form.budget}
              onChange={(e) => edit("budget", e.target.value)}
              placeholder="Belum ditetapkan"
            />
          </Field>
          <Field label="Target selesai">
            <input
              type="date"
              value={form.deadline}
              onChange={(e) => edit("deadline", e.target.value)}
            />
          </Field>
          <Field label="Warna penanda proyek">
            <input
              type="color"
              value={form.color}
              onChange={(e) => edit("color", e.target.value)}
            />
          </Field>
        </div>
        <div className="panel-footer">
          <span>Simpan perubahan sebelum menjalankan AI.</span>
          <button className="button primary" disabled={busy} onClick={save}>
            {busy ? <Spinner /> : <Save size={16} />}Simpan brief
          </button>
        </div>
      </section>
      <aside className="workspace-inspector">
        <div className="next-step-card">
          <div className="eyebrow">
            <Sparkles size={14} />
            WHAT'S NEXT
          </div>
          <h3>Gali yang belum jelas.</h3>
          <p>
            AI membantu menemukan pertanyaan penting, tanpa mengulang informasi
            yang sudah ada.
          </p>
          <button
            className="button primary full"
            onClick={async () => {
              if (await save()) onGenerate();
            }}
            disabled={busy}
          >
            <CircleHelp size={16} />
            Buat pertanyaan
          </button>
          <button
            className="button secondary full"
            onClick={async () => {
              if (await save()) onPrd();
            }}
            disabled={busy}
          >
            <Layers size={16} />
            Susun PRD
          </button>
        </div>
        <div className="panel tips-panel">
          <h3>Brief yang membantu</h3>
          <ul>
            <li>Masalah bisnis yang ingin diselesaikan</li>
            <li>Siapa yang akan memakai websitenya</li>
            <li>Fitur wajib dan yang di luar scope</li>
            <li>Brand, konten, dan integrasi yang tersedia</li>
            <li>Anggaran, deadline, dan hosting</li>
          </ul>
        </div>
      </aside>
      {form.questions.length > 0 && (
        <section className="panel clarification-panel">
          <div className="section-heading">
            <div>
              <h2>Hal yang perlu dipastikan</h2>
              <p>
                Jawaban ini akan ikut jadi konteks saat membuat atau merevisi
                dokumen.
              </p>
            </div>
            <CircleHelp size={23} />
          </div>
          {form.questions.map((q, i) => (
            <Field key={q.id} label={`${i + 1}. ${q.question}`}>
              <textarea
                rows={3}
                value={q.answer}
                onChange={(e) =>
                  setForm({
                    ...form,
                    questions: form.questions.map((x, index) =>
                      index === i ? { ...x, answer: e.target.value } : x,
                    ),
                  })
                }
                placeholder="Tulis jawaban, atau tandai belum diputuskan…"
              />
            </Field>
          ))}
          <div className="panel-footer">
            <span>
              Asumsi perlu dikonfirmasi, bukan dianggap persetujuan klien.
            </span>
            <button className="button primary" onClick={save} disabled={busy}>
              {busy ? <Spinner /> : <Save size={16} />}Simpan jawaban
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
function DocumentEditor({
  ws,
  kind,
  refresh,
  onGenerate,
  notify,
}: {
  ws: Workspace;
  kind: DocKind;
  refresh: () => Promise<void>;
  onGenerate: (s?: string) => void;
  notify: (s: string) => void;
}) {
  const versions = ws.docs.filter((d) => d.kind === kind);
  const latest = versions[0];
  const [selected, setSelected] = useState(latest?.id || "");
  const doc = versions.find((d) => d.id === selected) || latest;
  const [text, setText] = useState(doc?.content || "");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState("");
  useUnsavedChanges(editing && text !== (doc?.content || ""));
  useEffect(() => {
    setSelected(latest?.id || "");
    setText(latest?.content || "");
  }, [latest?.id]);
  return (
    <section className="panel document-panel">
      <div className="document-toolbar">
        <div>
          <div className="eyebrow">PROJECT DOCUMENT</div>
          <h2>{stageLabels[kind]}</h2>
        </div>
        <div className="toolbar-actions">
          {versions.length > 0 && (
            <>
              <select
                aria-label="Versi dokumen"
                value={doc?.id}
                onChange={(e) => {
                  const d = versions.find((d) => d.id === e.target.value)!;
                  setSelected(d.id);
                  setText(d.content);
                  setEditing(false);
                }}
              >
                {versions.map((d) => (
                  <option key={d.id} value={d.id}>
                    v{d.version} · {localDate(d.createdAt)}
                    {d.id === latest?.id ? " · terbaru" : ""}
                  </option>
                ))}
              </select>
              <button
                className="button secondary small"
                onClick={() => setEditing(!editing)}
              >
                {editing ? <Eye size={15} /> : <Pencil size={15} />}
                {editing ? "Preview" : "Edit"}
              </button>
              <CopyButton text={text} />
            </>
          )}
          <button className="button primary small" onClick={() => onGenerate()}>
            <Sparkles size={15} />
            {latest ? "Revisi dengan AI" : "Susun dengan AI"}
          </button>
        </div>
      </div>
      {doc && (
        <div className="document-source">
          <span className="badge neutral">v{doc.version}</span>
          <span>{doc.source}</span>
          {selected !== latest?.id && (
            <span className="badge warning">Versi historis</span>
          )}
        </div>
      )}
      {!latest && !editing ? (
        <Empty
          icon={<FileText size={32} />}
          title={`Ruang untuk ${kind === "prd" ? "rencana yang jelas" : stageLabels[kind].toLowerCase()}`}
          description="Susun dengan model pilihanmu, impor lewat mode manual, atau tulis dokumennya sendiri."
        >
          <button className="button primary" onClick={() => onGenerate()}>
            <Sparkles size={16} />
            Mulai susun
          </button>
          <button className="button secondary" onClick={() => setEditing(true)}>
            <Pencil size={16} />
            Tulis sendiri
          </button>
        </Empty>
      ) : editing ? (
        <textarea
          className="document-editor"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={25}
          aria-label={`Editor ${kind}`}
          placeholder="# Mulai dokumenmu…"
        />
      ) : (
        <div className="document-paper">
          <MarkdownView text={text} />
        </div>
      )}
      {(editing || (doc && text !== doc.content)) && (
        <div className="panel-footer">
          <span>
            Disimpan sebagai versi baru. Riwayat sebelumnya tetap ada.
          </span>
          <button
            className="button primary"
            disabled={busy || !text.trim()}
            onClick={async () => {
              setBusy(true);
              try {
                await api(`/projects/${ws.project.id}/docs`, "POST", {
                  kind,
                  content: text,
                });
                await refresh();
                setEditing(false);
                notify("Versi dokumen tersimpan.");
              } catch (e) {
                notify((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? <Spinner /> : <Save size={16} />}Simpan versi baru
          </button>
        </div>
      )}
      {latest && (
        <div className="revision-bar">
          <Sparkles size={18} />
          <input
            aria-label="Instruksi revisi dokumen"
            value={revision}
            onChange={(e) => setRevision(e.target.value)}
            placeholder="Apa yang perlu diubah? Misal: tambah role staf dan batasi akses laporan…"
          />
          <button
            className="button secondary small"
            onClick={() => onGenerate(revision)}
            disabled={!revision.trim()}
          >
            Revisi
          </button>
        </div>
      )}
    </section>
  );
}
function DesignView({
  ws,
  onGenerate,
  refresh,
  notify,
}: {
  ws: Workspace;
  onGenerate: () => void;
  refresh: () => Promise<void>;
  notify: (s: string) => void;
}) {
  const [mobile, setMobile] = useState(false);
  const [code, setCode] = useState(false);
  const [html, setHtml] = useState(ws.project.designHtml);
  const [busy, setBusy] = useState(false);
  const [modified, setModified] = useState(false);
  useUnsavedChanges(modified && html !== ws.project.designHtml);
  const versions = ws.docs.filter((d) => d.kind === "design");
  const [selected, setSelected] = useState(versions[0]?.id || "");
  useEffect(() => {
    setHtml(ws.project.designHtml);
    setSelected(versions[0]?.id || "");
    setModified(false);
  }, [ws.project.designHtml]);
  return (
    <section className="design-workspace">
      <div className="section-heading">
        <div>
          <h2>Rasakan idenya sebelum dibangun.</h2>
          <p>
            Prototype visual dengan HTML/CSS. Desainnya bisa kamu edit dan
            ekspor.
          </p>
        </div>
        <button className="button primary" onClick={onGenerate}>
          <Sparkles size={16} />
          {html ? "Rancang ulang dengan AI" : "Buat desain dengan AI"}
        </button>
      </div>
      {html ? (
        <>
          <div className="design-toolbar">
            <div className="segmented">
              <button
                className={!code ? "active" : ""}
                onClick={() => setCode(false)}
              >
                <Eye size={15} />
                Preview
              </button>
              <button
                className={code ? "active" : ""}
                onClick={() => setCode(true)}
              >
                <Code2 size={15} />
                HTML / CSS
              </button>
            </div>
            <div className="toolbar-actions">
              {versions.length > 0 && (
                <select
                  aria-label="Versi desain"
                  value={selected}
                  onChange={(e) => {
                    const version = versions.find(
                      (v) => v.id === e.target.value,
                    )!;
                    setSelected(version.id);
                    setHtml(version.prototype || ws.project.designHtml);
                    setModified(false);
                  }}
                >
                  {versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      Desain v{v.version}
                      {v.id === versions[0].id ? " · terbaru" : ""}
                    </option>
                  ))}
                </select>
              )}
              <div className="segmented">
                <button
                  aria-label="Preview desktop"
                  className={!mobile ? "active" : ""}
                  onClick={() => setMobile(false)}
                >
                  <Monitor size={17} />
                </button>
                <button
                  aria-label="Preview mobile"
                  className={mobile ? "active" : ""}
                  onClick={() => setMobile(true)}
                >
                  <Smartphone size={17} />
                </button>
              </div>
              <CopyButton text={html} label="Salin HTML" />
              {html !== ws.project.designHtml && (
                <button
                  className="button primary small"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await api(`/projects/${ws.project.id}`, "PATCH", {
                        designHtml: html,
                      });
                      await refresh();
                      notify("Versi prototype tersimpan.");
                    } catch (e) {
                      notify((e as Error).message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <Save size={15} />
                  Simpan versi
                </button>
              )}
            </div>
          </div>
          <div className={`design-canvas ${mobile ? "mobile" : ""}`}>
            {code ? (
              <textarea
                className="code-editor design-code"
                value={html}
                onChange={(e) => {
                  setHtml(e.target.value);
                  setModified(true);
                }}
                aria-label="HTML prototype"
              />
            ) : (
              <iframe
                title="Prototype website"
                sandbox=""
                srcDoc={safePreview(html)}
              />
            )}
          </div>
          <div className="design-caption">
            <Monitor size={15} />
            <span>
              Preview terisolasi. Script, request jaringan, dan submit form
              dinonaktifkan.
            </span>
          </div>
          {ws.project.designNotes && (
            <div className="panel design-notes">
              <h3>Catatan desain</h3>
              <MarkdownView text={ws.project.designNotes} />
            </div>
          )}
          <div className="panel design-notes">
            <h3>Design specification</h3>
            {versions.find((v) => v.id === selected) ? (
              <MarkdownView
                text={versions.find((v) => v.id === selected)!.content}
              />
            ) : (
              <p>Belum ada spesifikasi desain.</p>
            )}
          </div>
        </>
      ) : (
        <div className="panel">
          <Empty
            icon={<Palette size={34} />}
            title="Beri bentuk pada briefmu"
            description="AI akan merancang prototype responsif dan spesifikasi desain. Kamu juga bisa menempel HTML/CSS sendiri."
          >
            <button className="button primary" onClick={onGenerate}>
              <Sparkles size={16} />
              Rancang prototype
            </button>
            <button
              className="button secondary"
              onClick={() => {
                setHtml(
                  "<main><h1>Desain proyekmu</h1><p>Mulai dari HTML dan CSS sendiri.</p></main>",
                );
                setCode(true);
                setModified(true);
              }}
            >
              <Code2 size={16} />
              Mulai dari HTML
            </button>
          </Empty>
        </div>
      )}
    </section>
  );
}
function ChatView({
  ws,
  onSend,
  onRevision,
}: {
  ws: Workspace;
  onSend: (s: string) => void;
  onRevision: (stage: Stage, s: string) => void;
}) {
  const [message, setMessage] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [ws.chats.length]);
  return (
    <div className="chat-layout">
      <section className="panel chat-panel">
        <div className="section-heading">
          <div>
            <h2>Teman berpikir untuk proyek ini.</h2>
            <p>
              Brief, dokumen terbaru, task, dan referensi ikut jadi konteks.
            </p>
          </div>
          <span className="badge neutral">PROJECT CHAT</span>
        </div>
        <div className="chat-messages">
          {ws.chats.length ? (
            ws.chats.map((c) => (
              <div className={`chat-message ${c.role}`} key={c.id}>
                <div className="chat-avatar">
                  {c.role === "user" ? "K" : <BlocksIcon />}
                </div>
                <div>
                  <div className="chat-message-label">
                    {c.role === "user" ? "Kamu" : "Rakit"}
                    <span>{c.provider}</span>
                  </div>
                  <MarkdownView text={c.content} />
                </div>
              </div>
            ))
          ) : (
            <Empty
              icon={<MessagesSquare size={32} />}
              title="Ide makin jelas kalau dibahas."
              description="Tanyakan scope, pilihan stack, user flow, atau dampak perubahan kebutuhan."
            />
          )}
          <div ref={end} />
        </div>
        <form
          className="chat-compose"
          onSubmit={(e) => {
            e.preventDefault();
            if (message.trim()) {
              onSend(message);
              setMessage("");
            }
          }}
        >
          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Bahas sesuatu tentang proyek ini…"
            aria-label="Pesan chat"
          />
          <div>
            <span>Balasan chat tidak otomatis mengubah dokumen.</span>
            <button className="button primary small" disabled={!message.trim()}>
              <Send size={16} />
              Kirim
            </button>
          </div>
        </form>
      </section>
      <aside className="workspace-inspector">
        <div className="panel tips-panel">
          <h3>Coba bahas</h3>
          {[
            "Apa risiko terbesar dari scope proyek ini?",
            "Bagian mana yang sebaiknya masuk MVP?",
            "Bagaimana cara menguji alur utama?",
            "Apa dampak menambahkan role staf?",
          ].map((q) => (
            <button
              className="suggestion"
              key={q}
              onClick={() => setMessage(q)}
            >
              {q}
            </button>
          ))}
        </div>
        <div className="next-step-card">
          <h3>Terapkan keputusanmu.</h3>
          <p>
            Setelah diskusi, revisi artifact secara eksplisit. Riwayat versi
            tetap disimpan.
          </p>
          <button
            className="button secondary full"
            onClick={() =>
              onRevision(
                "prd",
                "Revisi PRD berdasarkan diskusi proyek terbaru. Pertahankan requirement lain dan jelaskan dampak scope.",
              )
            }
          >
            Revisi PRD dari diskusi
          </button>
        </div>
      </aside>
    </div>
  );
}
function BlocksIcon() {
  return <Layers size={18} />;
}
function Activity({ ws }: { ws: Workspace }) {
  return (
    <section className="panel">
      <div className="section-heading">
        <div>
          <h2>Aktivitas model di proyek ini</h2>
          <p>
            Token dan waktu yang dilaporkan provider. Tidak ada estimasi biaya
            yang dibuat-buat.
          </p>
        </div>
        <Cpu size={23} />
      </div>
      {ws.usage.length ? (
        <div className="usage-table">
          <table>
            <thead>
              <tr>
                <th>Tahap</th>
                <th>Model</th>
                <th>Token input</th>
                <th>Token output</th>
                <th>Durasi</th>
                <th>Waktu</th>
              </tr>
            </thead>
            <tbody>
              {ws.usage.map((u) => (
                <tr key={u.id}>
                  <td>{stageLabels[u.stage as Stage] || u.stage}</td>
                  <td>
                    <strong>{u.provider}</strong>
                    <code>{u.model}</code>
                  </td>
                  <td>{u.inputTokens.toLocaleString("id-ID")}</td>
                  <td>{u.outputTokens.toLocaleString("id-ID")}</td>
                  <td>{(u.durationMs / 1000).toFixed(1)} dtk</td>
                  <td>{new Date(u.createdAt).toLocaleString("id-ID")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="fine-print">
            Menampilkan 100 aktivitas terakhir. Nilai 0 dapat berarti provider
            tidak melaporkan token. Harga dan tagihan aktual dilihat di
            dashboard provider. Aktivitas manual tidak memakai API dan tidak
            dicatat sebagai panggilan model.
          </p>
        </div>
      ) : (
        <Empty
          icon={<Cpu size={29} />}
          title="Belum ada panggilan model"
          description="Aktivitas akan muncul setelah kamu menjalankan model lewat API. Penggunaan mode manual tidak menambah catatan token."
        />
      )}
    </section>
  );
}
function References({
  ws,
  refresh,
  notify,
}: {
  ws: Workspace;
  refresh: () => Promise<void>;
  notify: (s: string) => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  async function add(files: FileList | null) {
    if (!files) return;
    setBusy(true);
    try {
      for (const f of Array.from(files)) {
        if (f.size > 2_500_000) throw new Error("File maksimal 2.5 MB.");
        const image = ["image/png", "image/jpeg", "image/webp"].includes(
          f.type,
        );
        const documentType = /\.pdf$/i.test(f.name)
          ? "application/pdf"
          : /\.docx$/i.test(f.name)
            ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            : "";
        if (f.type.startsWith("image/") && !image)
          throw new Error("Gambar harus PNG, JPEG, atau WebP.");
        let data = "";
        let content = "";
        if (image || documentType)
          data = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () =>
              resolve(
                String(reader.result).replace(
                  /^data:[^;]*;/,
                  `data:${documentType || f.type};`,
                ),
              );
            reader.onerror = () => reject(new Error("Gagal membaca file."));
            reader.readAsDataURL(f);
          });
        else {
          if (
            !/\.(txt|md|json|csv|html|css|js|ts|tsx|jsx|yaml|yml)$/i.test(
              f.name,
            )
          )
            throw new Error(
              "Dokumen didukung: PDF, DOCX, TXT, Markdown, JSON, CSV, HTML, dan source teks.",
            );
          content = await f.text();
          if (content.length > 100000)
            throw new Error("Teks maksimal 100.000 karakter per referensi.");
        }
        await api(`/projects/${ws.project.id}/references`, "POST", {
          name: f.name,
          type: image ? f.type : documentType || "text/plain",
          text: content,
          data,
        });
      }
      await refresh();
      notify("Referensi tersimpan.");
    } catch (e) {
      notify((e as Error).message);
      await refresh();
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <div className="section-heading">
        <div>
          <h2>Konteks yang bikin hasil lebih tepat.</h2>
          <p>
            Simpan brand reference, screenshot, brief tambahan, dan konteks
            kode.
          </p>
        </div>
        <button
          className="button primary"
          onClick={() => file.current?.click()}
          disabled={busy}
        >
          {busy ? <Spinner /> : <Upload size={16} />}Unggah referensi
        </button>
      </div>
      <input
        ref={file}
        type="file"
        className="visually-hidden"
        multiple
        accept=".png,.jpg,.jpeg,.webp,.pdf,.docx,.txt,.md,.json,.csv,.html,.css,.js,.ts,.tsx,.jsx,.yaml,.yml"
        onChange={(e) => {
          add(e.target.files);
          e.target.value = "";
        }}
        aria-label="File referensi"
      />
      <div className="reference-grid">
        {ws.references.map((r) => (
          <article className="reference-card" key={r.id}>
            {r.data && r.type.startsWith("image/") ? (
              <img src={r.data} alt={r.name} />
            ) : (
              <div className="reference-text-preview">
                <FileText size={22} />
                <pre>{r.text.slice(0, 250)}</pre>
              </div>
            )}
            <div>
              <h3>{r.name}</h3>
              <span>
                {r.type.startsWith("image/")
                  ? "Referensi visual"
                  : `${r.text.length.toLocaleString("id-ID")} karakter`}
              </span>
              <button
                className="icon-button danger"
                aria-label={`Hapus referensi ${r.name}`}
                onClick={async () => {
                  await api(
                    `/projects/${ws.project.id}/references/${r.id}`,
                    "DELETE",
                  );
                  await refresh();
                }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </article>
        ))}
      </div>
      {!ws.references.length && (
        <div
          className="upload-zone"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            add(e.dataTransfer.files);
          }}
        >
          <Paperclip size={30} />
          <h3>Tempat buat referensi proyekmu.</h3>
          <p>
            Tarik gambar atau dokumen ke sini.
            <br />
            PNG, JPG, WebP, PDF teks, DOCX, Markdown, TXT, JSON, atau source
            teks. Maksimal 2.5 MB per file.
          </p>
          <button
            className="button secondary"
            onClick={() => file.current?.click()}
          >
            Pilih file
          </button>
        </div>
      )}
      <div className="panel note-reference">
        <h3>Tambahkan catatan atau konteks kode</h3>
        <Field label="Judul">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Misal: keputusan meeting atau hasil scan CLI"
          />
        </Field>
        <Field label="Isi referensi">
          <textarea
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Tempel teks yang relevan. Jangan sertakan API key, password, atau data pelanggan."
            maxLength={100000}
          />
        </Field>
        <div className="panel-footer">
          <span>
            Referensi teks ikut dalam konteks AI; gambar hanya saat kamu memilih
            menyertakannya.
          </span>
          <button
            className="button primary small"
            disabled={!text.trim() || !name.trim() || busy}
            onClick={async () => {
              setBusy(true);
              try {
                await api(`/projects/${ws.project.id}/references`, "POST", {
                  name,
                  type: "text/plain",
                  text,
                });
                setName("");
                setText("");
                await refresh();
                notify("Catatan tersimpan.");
              } catch (e) {
                notify((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Simpan catatan
          </button>
        </div>
      </div>
    </section>
  );
}
function GenerateModal({
  projectId,
  stage,
  initialInstruction,
  providers,
  onClose,
  onDone,
  onSettings,
}: {
  projectId: string;
  stage: Stage;
  initialInstruction: string;
  providers: Provider[];
  onClose: () => void;
  onDone: (ws: Workspace) => Promise<void>;
  onSettings: () => void;
}) {
  const [provider, setProvider] = useState("");
  const [instruction, setInstruction] = useState(initialInstruction);
  const [images, setImages] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [prompt, setPrompt] = useState("");
  const [output, setOutput] = useState("");
  const [manual, setManual] = useState(false);
  const [compare, setCompare] = useState(false);
  const [selectedModels, setSelectedModels] = useState<string[]>([]);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    api("/settings")
      .then((s) => {
        const selected = s.settings.stageProviders?.[stage];
        if (providers.some((p) => p.id === selected)) setProvider(selected);
        else if (providers.length) setProvider(providers[0].id);
      })
      .catch(() => {});
    return () => controller.current?.abort();
  }, []);
  async function run() {
    setBusy(true);
    setError("");
    controller.current = new AbortController();
    try {
      if (compare) {
        const result = await api<{ workspace: Workspace; errors: string[] }>(
          `/projects/${projectId}/compare`,
          "POST",
          { providerIds: selectedModels, instruction, includeImages: images },
          controller.current.signal,
        );
        if (result.errors.length) {
          setError(result.errors.join("\n"));
          if (result.workspace.chats.at(-1)?.role !== "assistant") return;
        }
        await onDone(result.workspace);
      } else if (!provider) {
        const data = await api(`/projects/${projectId}/prompt`, "POST", {
          stage,
          instruction,
          includeImages: images,
        });
        setPrompt(
          `SYSTEM:\n${data.system}\n\n${data.messages.map((m: { role: string; content: string }) => `${m.role.toUpperCase()}:\n${m.content}`).join("\n\n")}`,
        );
        setManual(true);
      } else
        await onDone(
          await api<Workspace>(
            `/projects/${projectId}/generate`,
            "POST",
            { stage, providerId: provider, instruction, includeImages: images },
            controller.current.signal,
          ),
        );
    } catch (e) {
      if ((e as Error).name === "AbortError")
        setError(
          "Request dibatalkan. Provider mungkin sudah memproses sebagian token.",
        );
      else {
        setError((e as Error).message);
        const raw = (e as ApiError).data?.rawOutput;
        if (raw) {
          setOutput(raw);
          setManual(true);
        }
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={stageLabels[stage]}
      wide
      onClose={() => {
        if (busy) controller.current?.abort();
        onClose();
      }}
    >
      <p className="modal-intro">
        {stage === "chat"
          ? "Bahas proyek dengan konteks brief dan dokumen terbaru."
          : "Hasil baru akan disimpan di project. Riwayat dokumen sebelumnya tetap tersedia."}
      </p>
      {!manual && (
        <>
          <Field label="Model untuk tahap ini">
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              disabled={busy}
            >
              <option value="">Mode manual — salin prompt & impor hasil</option>
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.model}
                </option>
              ))}
            </select>
          </Field>
          {!providers.length && (
            <div className="inline-info">
              Belum ada model terhubung. Mode manual bisa langsung dipakai.{" "}
              <button
                className="text-button"
                onClick={() => {
                  onClose();
                  onSettings();
                }}
              >
                Hubungkan model
              </button>
            </div>
          )}
          {stage === "chat" && providers.length >= 2 && (
            <>
              <label className="check-field">
                <input
                  type="checkbox"
                  checked={compare}
                  onChange={(e) => setCompare(e.target.checked)}
                  disabled={busy}
                />
                Bandingkan jawaban 2–4 model sekaligus
              </label>
              {compare && (
                <div className="comparison-options">
                  {providers.map((p) => (
                    <label className="check-field" key={p.id}>
                      <input
                        type="checkbox"
                        checked={selectedModels.includes(p.id)}
                        disabled={
                          busy ||
                          (!selectedModels.includes(p.id) &&
                            selectedModels.length >= 4)
                        }
                        onChange={(e) =>
                          setSelectedModels(
                            e.target.checked
                              ? [...selectedModels, p.id]
                              : selectedModels.filter((id) => id !== p.id),
                          )
                        }
                      />
                      {p.name} · {p.model}
                    </label>
                  ))}
                </div>
              )}
            </>
          )}
          <Field
            label={stage === "chat" ? "Pesanmu" : "Arahan tambahan (opsional)"}
          >
            <textarea
              rows={4}
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder="Misal: fokus MVP sederhana, gunakan Laravel + MySQL…"
              maxLength={30000}
              disabled={busy}
            />
          </Field>
          <label className="check-field">
            <input
              type="checkbox"
              checked={images}
              onChange={(e) => setImages(e.target.checked)}
              disabled={busy || !provider}
            />
            Sertakan maksimal 4 referensi gambar ke provider (model perlu
            mendukung vision)
          </label>
          <p className="fine-print">
            Brief, dokumen, referensi teks, dan status task dikirim ke provider
            yang dipilih. Tidak ada retry otomatis yang menambah pemakaian API.
          </p>
        </>
      )}
      {manual && (
        <>
          {prompt && (
            <>
              <div className="section-heading">
                <div>
                  <h3>Salin ke model pilihanmu</h3>
                  <p>
                    Gunakan chat yang kamu punya aksesnya, lalu tempel output
                    lengkap di bawah.
                  </p>
                </div>
                <CopyButton text={prompt} label="Salin prompt" />
              </div>
              <details className="advanced">
                <summary>Lihat prompt lengkap</summary>
                <textarea
                  readOnly
                  className="code-editor"
                  rows={8}
                  value={prompt}
                  aria-label="Prompt manual"
                />
              </details>
            </>
          )}
          <Field
            label={error ? "Periksa dan perbaiki output" : "Tempel hasil model"}
            hint={
              ["clarify", "tasks", "design"].includes(stage)
                ? "Tahap ini memerlukan JSON sesuai schema yang tertera di prompt."
                : "Tempel dokumen Markdown atau balasan lengkap."
            }
          >
            <textarea
              rows={14}
              className="code-editor"
              value={output}
              onChange={(e) => setOutput(e.target.value)}
              placeholder="Output lengkap dari model…"
              maxLength={400000}
            />
          </Field>
        </>
      )}
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      {busy && (
        <div className="generation-progress">
          <Spinner label="Model sedang menyusun hasil…" />
          <p>
            Biasanya perlu beberapa saat. Jangan tutup tab sampai hasil
            tersimpan.
          </p>
        </div>
      )}
      <div className="modal-actions">
        <button
          className="button secondary"
          onClick={() => {
            if (busy) controller.current?.abort();
            else onClose();
          }}
        >
          {busy ? "Batalkan request" : "Batal"}
        </button>
        {manual ? (
          <button
            className="button primary"
            disabled={busy || !output.trim()}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                await onDone(
                  await api<Workspace>(`/projects/${projectId}/apply`, "POST", {
                    stage,
                    text: output,
                    instruction,
                  }),
                );
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <Save size={16} />
            Simpan hasil ke project
          </button>
        ) : (
          <button
            className="button primary"
            disabled={
              busy ||
              (compare && (selectedModels.length < 2 || !instruction.trim()))
            }
            onClick={run}
          >
            {busy ? <Spinner /> : <Sparkles size={16} />}
            {compare
              ? "Bandingkan model"
              : provider
                ? "Jalankan model"
                : "Siapkan prompt manual"}
          </button>
        )}
      </div>
    </Modal>
  );
}
