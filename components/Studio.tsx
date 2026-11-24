"use client";
import { useEffect, useRef, useState } from "react";
import {
  Blocks,
  LayoutDashboard,
  FolderKanban,
  Layers,
  SlidersHorizontal,
  BookOpen,
  Plus,
  Search,
  Bell,
  Menu,
  X,
  Sparkles,
  Folder,
  CalendarDays,
  MoreHorizontal,
  FileText,
  CheckCheck,
  Upload,
  LogOut,
  PanelLeftClose,
  Building2,
  Store,
  Palette,
  Monitor,
  ChevronRight,
  Check,
  Download,
  Terminal,
  ExternalLink,
} from "lucide-react";
import type { Profile, Project, Provider } from "../lib/types";
import { templates } from "../lib/templates";
import Auth from "./Auth";
import WorkspaceView from "./Workspace";
import Settings from "./Settings";
import {
  api,
  allowNavigation,
  Empty,
  Field,
  localDate,
  Modal,
  safePreview,
  Spinner,
} from "./ui";

type ProjectSummary = Project & {
  taskCount: number;
  doneCount: number;
  docCount: number;
};
type Section = "overview" | "projects" | "templates" | "settings" | "guide";
const templateIcons = [
  Building2,
  CalendarDays,
  Store,
  LayoutDashboard,
  Palette,
  Layers,
];
const statusLabels = {
  planning: "Perencanaan",
  building: "Dikerjakan",
  delivered: "Selesai",
  archived: "Arsip",
};
export default function Studio() {
  const [auth, setAuth] = useState<{
    setup: boolean;
    allowSignup: boolean;
    profile: Profile | null;
  } | null>(null);
  const [section, setSection] = useState<Section>("overview");
  const [projectId, setProjectId] = useState("");
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [sidebar, setSidebar] = useState(false);
  const [newBrief, setNewBrief] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [toast, setToast] = useState("");
  const [fatal, setFatal] = useState("");
  const [loading, setLoading] = useState(true);
  const importer = useRef<HTMLInputElement>(null);
  const notify = (text: string) => {
    setToast(text);
    setTimeout(() => setToast(""), 5000);
  };
  async function refresh() {
    const [p, models] = await Promise.all([
      api<ProjectSummary[]>("/projects"),
      api<Provider[]>("/providers"),
    ]);
    setProjects(p);
    setProviders(models);
  }
  useEffect(() => {
    api("/auth/status")
      .then(setAuth)
      .catch((e) => setFatal(e.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    if (!auth?.profile) return;
    refresh().catch((e) => notify(e.message));
    const read = () => {
      const query = new URLSearchParams(location.search);
      setProjectId(query.get("project") || "");
      const s = query.get("view");
      if (
        s &&
        ["overview", "projects", "templates", "settings", "guide"].includes(s)
      )
        setSection(s as Section);
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [auth?.profile?.id]);
  function navigate(view: Section, project = "", tab = "") {
    if (!allowNavigation()) return;
    setSection(view);
    setProjectId(project);
    setSidebar(false);
    const params = new URLSearchParams();
    if (project) params.set("project", project);
    else if (view !== "overview") params.set("view", view);
    if (tab) params.set("tab", tab);
    history.pushState({}, "", "/?" + params);
    window.scrollTo(0, 0);
  }
  async function importFile(file?: File) {
    if (!file) return;
    try {
      if (file.size > 15_000_000) throw new Error("Backup maksimal 15 MB.");
      const p = await api<Project>(
        "/projects/import",
        "POST",
        JSON.parse(await file.text()),
      );
      await refresh();
      navigate("projects", p.id);
      notify("Project berhasil diimpor.");
    } catch (e) {
      notify((e as Error).message);
    }
  }
  if (loading)
    return (
      <div className="boot">
        <Blocks size={35} />
        <Spinner label="Membuka Rakit…" />
      </div>
    );
  if (fatal)
    return (
      <div className="boot">
        <h1>Workspace belum terhubung</h1>
        <p>{fatal}</p>
        <button className="button primary" onClick={() => location.reload()}>
          Coba lagi
        </button>
      </div>
    );
  if (!auth?.profile)
    return (
      <Auth
        setup={auth?.setup || false}
        allowSignup={auth?.allowSignup || false}
        onSuccess={(profile) =>
          setAuth({
            setup: false,
            allowSignup: auth?.allowSignup || false,
            profile,
          })
        }
      />
    );
  const filtered = projects.filter(
    (p) =>
      (status === "all" || p.status === status) &&
      `${p.name} ${p.client} ${p.description}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const totalDone = projects.reduce((s, p) => s + p.doneCount, 0);
  const nav = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "projects", label: "Semua proyek", icon: FolderKanban },
    { id: "templates", label: "Template", icon: Layers },
    { id: "settings", label: "Model & API", icon: SlidersHorizontal },
  ] as const;
  return (
    <div className="app-shell">
      {sidebar && (
        <div className="sidebar-scrim" onClick={() => setSidebar(false)} />
      )}
      <aside className={`sidebar ${sidebar ? "open" : ""}`}>
        <button className="wordmark" onClick={() => navigate("overview")}>
          <Blocks size={28} />
          <strong>
            rakit<span>studio</span>
          </strong>
        </button>
        <button
          className="workspace-switch"
          onClick={() => navigate("settings")}
        >
          <div className="workspace-avatar">
            {auth.profile.name[0].toUpperCase()}
          </div>
          <div>
            <strong>Personal workspace</strong>
            <small>{auth.profile.name}</small>
          </div>
          <SlidersHorizontal size={15} />
        </button>
        <div className="nav-label">WORKSPACE</div>
        <nav>
          {nav.map((n) => (
            <button
              key={n.id}
              className={section === n.id && !projectId ? "active" : ""}
              onClick={() => navigate(n.id)}
            >
              <n.icon size={19} />
              {n.label}
              {n.id === "projects" && (
                <span className="nav-count">{projects.length}</span>
              )}
            </button>
          ))}
        </nav>
        {projects.length > 0 && (
          <>
            <div className="nav-label recent-label">
              PROYEK TERBARU
              <button aria-label="Proyek baru" onClick={() => setNewBrief("")}>
                <Plus size={15} />
              </button>
            </div>
            <div className="recent-projects">
              {projects.slice(0, 4).map((p) => (
                <button
                  key={p.id}
                  className={projectId === p.id ? "selected" : ""}
                  onClick={() => navigate("projects", p.id)}
                >
                  <span style={{ background: p.color }} />
                  {p.name}
                </button>
              ))}
            </div>
          </>
        )}
        <div className="sidebar-spacer" />
        <div className="sidebar-callout">
          <div className="callout-spark">
            <Sparkles size={19} />
          </div>
          <strong>Modelmu. Caramu.</strong>
          <p>Hubungkan AI favoritmu, atau mulai dengan mode manual.</p>
          <button onClick={() => navigate("settings")}>
            Atur model <SlidersHorizontal size={14} />
          </button>
        </div>
        <button className="sidebar-guide" onClick={() => navigate("guide")}>
          <BookOpen size={18} />
          Panduan & open source
        </button>
        <div className="sidebar-user">
          <div className="user-avatar">
            {auth.profile.name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <strong>{auth.profile.name}</strong>
            <small>Builder workspace</small>
          </div>
          <button
            className="icon-button"
            title="Keluar"
            aria-label="Keluar"
            onClick={async () => {
              await api("/auth/logout", "POST", {});
              setAuth({ ...auth, profile: null });
              setProjects([]);
            }}
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label="Buka navigasi"
              onClick={() => setSidebar(true)}
            >
              <Menu size={20} />
            </button>
            <span>Workspace</span>
            <ChevronRight size={14} />
            <strong>
              {projectId
                ? projects.find((p) => p.id === projectId)?.name || "Project"
                : section === "overview"
                  ? "Overview"
                  : section === "projects"
                    ? "Semua proyek"
                    : section === "templates"
                      ? "Template"
                      : section === "settings"
                        ? "Model & API"
                        : "Panduan"}
            </strong>
          </div>
          <div className="topbar-actions">
            <span className="local-badge">
              <span />
              Self-hosted workspace
            </span>
            <button
              className="icon-button"
              aria-label="Panduan"
              onClick={() => navigate("guide")}
            >
              <BookOpen size={18} />
            </button>
            <div className="user-avatar small">
              {auth.profile.name[0].toUpperCase()}
            </div>
          </div>
        </header>
        {projectId ? (
          <WorkspaceView
            key={projectId}
            id={projectId}
            providers={providers}
            notify={notify}
            onUpdated={refresh}
            onSettings={() => navigate("settings")}
            onDeleted={async () => {
              await refresh();
              navigate("projects");
            }}
          />
        ) : section === "settings" ? (
          <Settings notify={notify} onChanged={refresh} />
        ) : section === "guide" ? (
          <Guide />
        ) : section === "templates" ? (
          <main className="content">
            <div className="page-heading">
              <div>
                <div className="eyebrow">A HEAD START, YOUR WAY</div>
                <h1>Mulai dari fondasi yang pas.</h1>
                <p>
                  Brief awal untuk berbagai jenis proyek. Sesuaikan dengan
                  kebutuhan klienmu.
                </p>
              </div>
            </div>
            <TemplateGrid onUse={setNewBrief} />
            <CodeStarters />
            <DesignGallery
              projects={projects}
              onOpen={(id) => navigate("projects", id, "design")}
            />
            <div className="info-strip">
              <BookOpen size={21} />
              <div>
                <strong>Template adalah titik awal.</strong>
                <p>
                  Scope, stack, dan integrasi tetap dirancang dari jawaban
                  klien. Tidak ada asumsi layanan sudah aktif.
                </p>
              </div>
            </div>
          </main>
        ) : (
          <main className="content dashboard">
            <div className="page-heading">
              <div>
                <div className="eyebrow">LET'S MAKE SOMETHING GOOD</div>
                <h1>
                  {section === "overview"
                    ? `Halo, ${auth.profile.name.split(" ")[0]}.`
                    : "Semua proyek."}
                  <span className="heading-dot">
                    {section === "overview" ? " Proyek berikutnya?" : ""}
                  </span>
                </h1>
                <p>
                  {section === "overview"
                    ? "Tempat ide mentah jadi rencana yang siap kamu bangun."
                    : "Brief, keputusan, dan progres. Semua tersimpan di workspace kamu."}
                </p>
              </div>
              <button
                className="button primary"
                onClick={() => setNewBrief("")}
              >
                <Plus size={17} />
                Proyek baru
              </button>
            </div>
            {section === "overview" && (
              <>
                <section className="hero-card">
                  <div className="hero-copy">
                    <div className="hero-kicker">
                      <Sparkles size={15} />
                      FROM BRIEF TO BUILD
                    </div>
                    <h2>
                      Jangan mulai dari
                      <br />
                      halaman kosong.
                    </h2>
                    <p>
                      Tuang brief klien. Rapikan idenya. Rakit PRD, desain,
                      <br className="desktop-only" /> dan task dengan AI
                      pilihanmu.
                    </p>
                    <div className="hero-actions">
                      <button
                        className="button dark"
                        onClick={() => setNewBrief("")}
                      >
                        <Plus size={17} />
                        Rakit proyek baru
                      </button>
                      <button
                        className="hero-link"
                        onClick={() => navigate("templates")}
                      >
                        Jelajahi template
                      </button>
                    </div>
                  </div>
                  <div className="hero-art" aria-hidden="true">
                    <div className="art-grid" />
                    <div className="art-card art-prd">
                      <div className="art-card-icon">
                        <FileText size={20} />
                      </div>
                      <span>Product requirements</span>
                      <div className="art-line long" />
                      <div className="art-line" />
                      <div className="art-line medium" />
                      <div className="art-tag">Ready for the next step</div>
                    </div>
                    <div className="art-card art-tasks">
                      <CheckCheck size={19} />
                      <span>A plan you can build.</span>
                      <div className="art-mini-check">
                        <Check size={12} />
                        Clear scope
                      </div>
                      <div className="art-mini-check">
                        <Check size={12} />
                        Actionable tasks
                      </div>
                    </div>
                    <div className="art-floating">
                      <Blocks size={30} />
                    </div>
                    <span className="art-dot one" />
                    <span className="art-dot two" />
                  </div>
                </section>
                <section className="stats-row">
                  <Stat
                    icon={<FolderKanban size={20} />}
                    value={
                      projects.filter((p) => p.status !== "archived").length
                    }
                    label="Proyek di workspace"
                  />
                  <Stat
                    icon={<FileText size={20} />}
                    value={projects.reduce((s, p) => s + p.docCount, 0)}
                    label="Dokumen tersusun"
                  />
                  <Stat
                    icon={<CheckCheck size={20} />}
                    value={totalDone}
                    label="Task selesai"
                  />
                  <Stat
                    icon={<Sparkles size={20} />}
                    value={providers.length}
                    label="Model terhubung"
                  />
                </section>
              </>
            )}
            <section className="projects-section">
              <div className="section-heading">
                <div>
                  <h2>
                    {section === "overview"
                      ? "Lanjutkan proyekmu"
                      : "Daftar proyek"}
                    <span className="count-chip">{projects.length}</span>
                  </h2>
                  <p>
                    {projects.length
                      ? "Satu langkah lebih dekat ke hasil yang kamu bayangkan."
                      : "Proyek pertamamu dimulai dari sebuah brief."}
                  </p>
                </div>
                <button
                  className="button secondary small"
                  onClick={() => importer.current?.click()}
                >
                  <Upload size={15} />
                  Impor project
                </button>
              </div>
              <div className="filterbar">
                <div className="filter-tabs">
                  {[
                    ["all", "Semua"],
                    ["planning", "Perencanaan"],
                    ["building", "Dikerjakan"],
                    ["delivered", "Selesai"],
                    ["archived", "Arsip"],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      className={status === key ? "active" : ""}
                      onClick={() => setStatus(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="search-input">
                  <Search size={16} />
                  <input
                    aria-label="Cari proyek"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari proyek…"
                  />
                </div>
              </div>
              {filtered.length ? (
                <div className="project-grid">
                  {filtered
                    .slice(0, section === "overview" ? 6 : undefined)
                    .map((p) => (
                      <button
                        className="project-card"
                        key={p.id}
                        onClick={() => navigate("projects", p.id)}
                      >
                        <div className="project-card-top">
                          <div
                            className="project-icon"
                            style={{
                              color: p.color,
                              background: p.color + "14",
                            }}
                          >
                            <Folder size={23} />
                          </div>
                          <span className={`badge ${p.status}`}>
                            {statusLabels[p.status]}
                          </span>
                        </div>
                        <h3>{p.name}</h3>
                        <p>
                          {p.description ||
                            p.brief.slice(0, 100) ||
                            "Brief siap diisi dan dikembangkan."}
                        </p>
                        <div className="project-client">
                          <Building2 size={13} />
                          {p.client || "Proyek personal"}
                          <span>{p.category}</span>
                        </div>
                        <div className="project-progress">
                          <div>
                            <span>Progress task</span>
                            <strong>
                              {p.doneCount}/{p.taskCount}
                            </strong>
                          </div>
                          <div className="progress-track">
                            <span
                              style={{
                                width:
                                  (p.taskCount
                                    ? (p.doneCount / p.taskCount) * 100
                                    : 0) + "%",
                                background: p.color,
                              }}
                            />
                          </div>
                        </div>
                        <footer>
                          <CalendarDays size={13} />
                          {localDate(p.updatedAt)}
                          <span>
                            Buka workspace <ChevronRight size={14} />
                          </span>
                        </footer>
                      </button>
                    ))}
                </div>
              ) : (
                <Empty
                  icon={<FolderKanban size={29} />}
                  title={
                    search || status !== "all"
                      ? "Belum ada yang cocok"
                      : "Ruang buat ide pertamamu"
                  }
                  description={
                    search || status !== "all"
                      ? "Coba kata kunci atau filter lain."
                      : "Masukkan brief klien, pilih model, dan mulai susun rencana proyekmu."
                  }
                >
                  <button
                    className="button primary"
                    onClick={() => setNewBrief("")}
                  >
                    <Plus size={16} />
                    Buat proyek pertama
                  </button>
                </Empty>
              )}
            </section>
            {section === "overview" && (
              <section className="template-section">
                <div className="section-heading">
                  <div>
                    <h2>Butuh titik awal?</h2>
                    <p>Pilih fondasi, lalu buat jadi milikmu.</p>
                  </div>
                  <button
                    className="text-button"
                    onClick={() => navigate("templates")}
                  >
                    Semua template <ChevronRight size={15} />
                  </button>
                </div>
                <TemplateGrid compact onUse={setNewBrief} />
              </section>
            )}
          </main>
        )}
        <footer className="app-footer">
          <span>
            Rakit Studio <span className="footer-dot">·</span> Made for
            independent builders.
          </span>
          <button onClick={() => navigate("guide")}>
            <Blocks size={14} />
            Open source, always yours.
          </button>
        </footer>
      </div>
      <input
        ref={importer}
        className="visually-hidden"
        type="file"
        accept=".json,application/json"
        aria-label="Impor backup project"
        onChange={(e) => {
          importFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {newBrief !== null && (
        <NewProject
          brief={newBrief}
          onClose={() => setNewBrief(null)}
          onCreate={async (p) => {
            setNewBrief(null);
            await refresh();
            navigate("projects", p.id);
            notify("Project siap. Mulai dengan melengkapi brief.");
          }}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={17} />
          {toast}
          <button
            className="icon-button"
            onClick={() => setToast("")}
            aria-label="Tutup notifikasi"
          >
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
function Stat({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: number;
  label: string;
}) {
  return (
    <div className="stat">
      <div className="stat-icon">{icon}</div>
      <div>
        <strong>{value}</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}
function TemplateGrid({
  compact,
  onUse,
}: {
  compact?: boolean;
  onUse: (s: string) => void;
}) {
  return (
    <div className={`template-grid ${compact ? "compact" : ""}`}>
      {templates.slice(0, compact ? 3 : undefined).map((t, i) => {
        const Icon = templateIcons[i];
        return (
          <button
            className="template-card"
            key={t.id}
            onClick={() => onUse(t.brief)}
          >
            <div
              className="template-preview"
              style={{ "--template-color": t.color } as React.CSSProperties}
            >
              <div className="mini-site">
                <div className="mini-nav">
                  <span />
                  <span />
                  <span />
                </div>
                <div className="mini-layout">
                  <div>
                    <i />
                    <i />
                    <i />
                    <b />
                  </div>
                  <Icon size={34} />
                </div>
                <div className="mini-boxes">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
              <span className="template-category">{t.category}</span>
            </div>
            <div className="template-description">
              <h3>
                {t.name}
                <Plus size={16} />
              </h3>
              <p>{t.description}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
function CodeStarters() {
  return (
    <section className="code-starters">
      <div className="section-heading">
        <div>
          <h2>Fondasi kode, langsung jadi milikmu.</h2>
          <p>
            Starter orisinal yang bisa dimodifikasi dan dikirim ke coding agent.
          </p>
        </div>
        <CodeStarterIcon />
      </div>
      <div className="starter-grid">
        {[
          {
            id: "static",
            title: "Static business site",
            stack: "HTML · CSS · tanpa build",
            text: "Untuk landing page, company profile, dan portfolio ringan.",
          },
          {
            id: "react",
            title: "React web app",
            stack: "React · TypeScript · Vite",
            text: "Fondasi aplikasi dengan komponen responsif dan form demo lokal.",
          },
        ].map((s) => (
          <article className="starter-card" key={s.id}>
            <Monitor size={24} />
            <div>
              <h3>{s.title}</h3>
              <span>{s.stack}</span>
              <p>{s.text}</p>
            </div>
            <a
              className="button secondary small"
              href={`/api/starters/${s.id}`}
              download
            >
              <Download size={15} />
              ZIP
            </a>
          </article>
        ))}
      </div>
      <p className="fine-print">
        Starter perlu disesuaikan dan diverifikasi untuk kebutuhan klien. Form
        demo tidak mengirim inquiry atau menyimpan data.
      </p>
    </section>
  );
}
function CodeStarterIcon() {
  return <Terminal size={22} />;
}
function DesignGallery({
  projects,
  onOpen,
}: {
  projects: Project[];
  onOpen: (id: string) => void;
}) {
  const designs = projects.filter((p) => p.designHtml);
  return (
    <section className="code-starters">
      <div className="section-heading">
        <div>
          <h2>Showcase dari workspace</h2>
          <p>Prototype yang kamu rakit. Tetap privat di workspace sendiri.</p>
        </div>
      </div>
      {designs.length ? (
        <div className="showcase-grid">
          {designs.map((p) => (
            <button
              key={p.id}
              className="showcase-card"
              onClick={() => onOpen(p.id)}
            >
              <div>
                <iframe
                  title={`Preview ${p.name}`}
                  sandbox=""
                  loading="lazy"
                  srcDoc={safePreview(p.designHtml)}
                  tabIndex={-1}
                />
              </div>
              <h3>{p.name}</h3>
              <span>{p.client || p.category}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="inline-info">
          Buat prototype di tab Desain suatu project. Hasilnya akan tampil di
          galeri ini tanpa dipublikasikan ke orang lain.
        </div>
      )}
    </section>
  );
}
function NewProject({
  brief,
  onClose,
  onCreate,
}: {
  brief: string;
  onClose: () => void;
  onCreate: (p: Project) => Promise<void>;
}) {
  const [form, setForm] = useState({
    name: "",
    client: "",
    description: "",
    brief,
    category: "Website",
    stack: "",
    budget: "",
    deadline: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const field = (key: keyof typeof form, value: string) =>
    setForm({ ...form, [key]: value });
  return (
    <Modal title="Rakit proyek baru" onClose={onClose} wide>
      <p className="modal-intro">
        Nggak perlu brief yang sempurna. Kita rapikan sambil jalan.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await onCreate(await api<Project>("/projects", "POST", form));
          } catch (err) {
            setError((err as Error).message);
            setBusy(false);
          }
        }}
      >
        <div className="form-grid">
          <Field label="Nama proyek">
            <input
              required
              value={form.name}
              onChange={(e) => field("name", e.target.value)}
              placeholder="Misal: Website Studio Senja"
              maxLength={120}
            />
          </Field>
          <Field label="Nama klien">
            <input
              value={form.client}
              onChange={(e) => field("client", e.target.value)}
              placeholder="Klien atau bisnis"
              maxLength={120}
            />
          </Field>
        </div>
        <Field label="Ringkasan singkat">
          <input
            value={form.description}
            onChange={(e) => field("description", e.target.value)}
            placeholder="Proyek ini mau menyelesaikan masalah apa?"
            maxLength={500}
          />
        </Field>
        <Field label="Brief & ide awal">
          <textarea
            rows={7}
            value={form.brief}
            onChange={(e) => field("brief", e.target.value)}
            placeholder="Ceritakan tujuan, pengguna, fitur, halaman, dan referensi yang kamu punya…"
            maxLength={60000}
          />
        </Field>
        <div className="form-grid">
          <Field label="Jenis proyek">
            <select
              value={form.category}
              onChange={(e) => field("category", e.target.value)}
            >
              {[
                "Website",
                "Company profile",
                "E-commerce",
                "Aplikasi web",
                "Landing page",
                "Portfolio",
                "Dashboard",
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </Field>
          <Field label="Preferensi stack">
            <input
              value={form.stack}
              onChange={(e) => field("stack", e.target.value)}
              placeholder="Opsional, misal Laravel + MySQL"
            />
          </Field>
          <Field label="Anggaran">
            <input
              value={form.budget}
              onChange={(e) => field("budget", e.target.value)}
              placeholder="Opsional"
            />
          </Field>
          <Field label="Target selesai">
            <input
              type="date"
              value={form.deadline}
              onChange={(e) => field("deadline", e.target.value)}
            />
          </Field>
        </div>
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
            {busy ? (
              <Spinner label="Membuat project…" />
            ) : (
              <>
                <Plus size={16} />
                Buat proyek
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
function Guide() {
  return (
    <main className="content guide">
      <div className="eyebrow">BUILDER'S NOTES</div>
      <h1>Workspace kamu. Kendali kamu.</h1>
      <p className="page-subtitle">
        Rakit merapikan alur kerja. Coding agent pilihanmu mengerjakan
        implementasinya.
      </p>
      <div className="guide-grid">
        {[
          [
            FileText,
            "Mulai dari brief",
            "Buat project dan tulis kebutuhan klien. Jawab pertanyaan klarifikasi, lalu susun PRD dan arsitektur. Semua dokumen dapat diedit dan punya histori versi.",
          ],
          [
            Sparkles,
            "Hubungkan model pilihanmu",
            "Tambah provider di Model & API. Claude dan Gemini punya adapter native; OpenAI mendukung Responses dan Chat Completions. Endpoint kompatibel dan Ollama juga tersedia. API key disimpan terenkripsi di server.",
          ],
          [
            Monitor,
            "Rancang, lalu pecah jadi task",
            "Buat prototype HTML/CSS di ruang desain. Susun task dengan acceptance criteria dan dependency. Prototype adalah referensi visual; backend website tetap dikerjakan coding agent.",
          ],
          [
            Terminal,
            "Lanjutkan di coding agent",
            "Ekspor handoff ZIP atau salin prompt agent. Coding agent membaca PRD dan mengerjakan task satu per satu. CLI bisa mengambil task berikutnya dan mengirim catatan hasil verifikasi.",
          ],
          [
            Layers,
            "Tanpa API? Pakai mode manual",
            "Di menu tindakan AI, pilih mode manual. Salin prompt ke chat/model yang kamu punya aksesnya, lalu impor hasilnya kembali. Tidak ada biaya aplikasi; akses model mengikuti penyedia yang kamu gunakan.",
          ],
          [
            Download,
            "Simpan & bagikan source",
            "Ekspor proyek sebagai Markdown, PDF teks, JSON backup, atau ZIP. JSON dapat diimpor kembali. Repo Rakit berlisensi MIT dan siap di-self-host. Jangan commit folder data atau API key.",
          ],
        ].map(([Icon, title, text], i) => {
          const I = Icon as typeof FileText;
          return (
            <article className="guide-card" key={i}>
              <I size={23} />
              <h2>{title as string}</h2>
              <p>{text as string}</p>
            </article>
          );
        })}
      </div>
      <div className="info-strip">
        <BookOpen size={22} />
        <div>
          <strong>Menambah provider baru?</strong>
          <p>
            Adapter ada di server/providers.ts. Ikuti panduan CONTRIBUTING dan
            jalankan tes protokol sebelum mengirim PR. Model ID diisi pengguna;
            dukungan fitur tetap mengikuti model dan protokolnya.
          </p>
        </div>
      </div>
    </main>
  );
}
