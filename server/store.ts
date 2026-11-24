import { z } from "zod";
import { db, timestamp, transaction, uid } from "./db";
import { requireValue } from "./errors";
import type {
  Project,
  Task,
  TaskStatus,
  Doc,
  DocKind,
  Workspace,
  Reference,
  Usage,
} from "../lib/types";

const text = (max = 1000) => z.string().max(max);
export const projectInput = z.object({
  name: z.string().trim().min(1).max(120),
  client: text(120).default(""),
  description: text(500).default(""),
  brief: text(60000).default(""),
  category: text(80).default("Website"),
  status: z
    .enum(["planning", "building", "delivered", "archived"])
    .default("planning"),
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .default("#7562e8"),
  stack: text(500).default(""),
  budget: text(120).default(""),
  deadline: text(80).default(""),
  questions: z
    .array(
      z.object({
        id: text(100),
        question: text(1200),
        answer: text(10000).default(""),
      }),
    )
    .max(30)
    .default([]),
  designHtml: text(300000).default(""),
  designNotes: text(10000).default(""),
});
export const taskSchema = z
  .object({
    id: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/),
    title: z.string().trim().min(1).max(300),
    feature: z.string().min(1).max(150),
    phase: z.number().int().min(1).max(100).default(1),
    layer: z.enum([
      "planning",
      "frontend",
      "backend",
      "integration",
      "qa",
      "delivery",
    ]),
    order: z.number().int().min(0).default(0),
    description: z.string().trim().min(1).max(15000),
    acceptance: z.array(z.string().trim().min(1).max(2000)).min(1).max(30),
    depends_on: z.array(z.string().max(100)).max(100).default([]),
    files: z.array(z.string().max(300)).max(50).default([]),
  })
  .strict();
export function project(userId: string, id: string): Project {
  const row = db()
    .prepare("SELECT data FROM projects WHERE id=? AND user_id=?")
    .get(id, userId) as { data: string } | undefined;
  requireValue(row, "Project tidak ditemukan.", 404);
  return JSON.parse(row.data);
}
export function listProjects(userId: string): Project[] {
  return (
    db().prepare("SELECT data FROM projects WHERE user_id=?").all(userId) as {
      data: string;
    }[]
  )
    .map((r) => JSON.parse(r.data) as Project)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
export function createProject(userId: string, raw: unknown): Project {
  const p = {
    ...projectInput.parse(raw),
    id: uid(),
    createdAt: timestamp(),
    updatedAt: timestamp(),
  };
  db()
    .prepare("INSERT INTO projects VALUES(?,?,?)")
    .run(p.id, userId, JSON.stringify(p));
  return p;
}
export function updateProject(userId: string, id: string, raw: unknown) {
  const old = project(userId, id);
  const parsed = projectInput.partial().parse(raw);
  // Zod 4 evaluates defaults inside optional fields. Only explicitly submitted keys
  // belong to a PATCH; defaulted absent fields must never erase the stored brief.
  const supplied = new Set(Object.keys(raw as Record<string, unknown>));
  const patch = Object.fromEntries(
    Object.entries(parsed).filter(([key]) => supplied.has(key)),
  );
  const p = { ...old, ...patch, updatedAt: timestamp() } as Project;
  db()
    .prepare("UPDATE projects SET data=? WHERE id=? AND user_id=?")
    .run(JSON.stringify(p), id, userId);
  return p;
}
export function touch(id: string) {
  const row = db().prepare("SELECT data FROM projects WHERE id=?").get(id) as {
    data: string;
  };
  const value = JSON.parse(row.data);
  value.updatedAt = timestamp();
  db()
    .prepare("UPDATE projects SET data=? WHERE id=?")
    .run(JSON.stringify(value), id);
}
export function docs(projectId: string): Doc[] {
  const rows = db()
    .prepare("SELECT * FROM documents WHERE project_id=? ORDER BY version DESC")
    .all(projectId) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    projectId,
    kind: r.kind as DocKind,
    content: String(r.content),
    version: Number(r.version),
    source: String(r.source),
    createdAt: String(r.created),
    prototype: String(r.prototype || ""),
  }));
}
export function saveDoc(
  projectId: string,
  kind: DocKind,
  content: string,
  source = "manual",
  prototype = "",
) {
  return transaction(() => {
    const row = db()
      .prepare(
        "SELECT MAX(version) AS version FROM documents WHERE project_id=? AND kind=?",
      )
      .get(projectId, kind) as { version: number | null };
    const doc: Doc = {
      id: uid(),
      projectId,
      kind,
      content,
      version: (row.version || 0) + 1,
      source,
      createdAt: timestamp(),
      prototype,
    };
    db()
      .prepare(
        "INSERT INTO documents(id,project_id,kind,content,version,source,created,prototype) VALUES(?,?,?,?,?,?,?,?)",
      )
      .run(
        doc.id,
        projectId,
        kind,
        content,
        doc.version,
        source,
        doc.createdAt,
        prototype,
      );
    touch(projectId);
    return doc;
  });
}
export function tasks(projectId: string): Task[] {
  return (
    db()
      .prepare("SELECT * FROM tasks WHERE project_id=?")
      .all(projectId) as Record<string, unknown>[]
  )
    .map(
      (r) =>
        ({
          ...JSON.parse(String(r.spec)),
          status: r.status as TaskStatus,
          note: String(r.note),
          updatedAt: String(r.updated),
        }) as Task,
    )
    .sort(
      (a, b) =>
        a.phase - b.phase || a.order - b.order || a.id.localeCompare(b.id),
    );
}
export function validateGraph(
  items: { id: string; phase: number; depends_on: string[] }[],
) {
  const map = new Map(items.map((t) => [t.id, t]));
  requireValue(map.size === items.length, "ID task duplikat.");
  const colors = new Map<string, number>();
  function visit(id: string) {
    requireValue(colors.get(id) !== 1, "Dependency task membentuk siklus.");
    if (colors.get(id) === 2) return;
    colors.set(id, 1);
    for (const dep of map.get(id)!.depends_on) {
      requireValue(map.has(dep), `Dependency ${dep} tidak ditemukan.`);
      requireValue(
        map.get(dep)!.phase <= map.get(id)!.phase,
        "Dependency tidak boleh berada di fase lebih lanjut.",
      );
      visit(dep);
    }
    colors.set(id, 2);
  }
  for (const id of map.keys()) visit(id);
}
export function importTasks(projectId: string, raw: unknown) {
  const input = z.array(taskSchema).min(1).max(200).parse(raw);
  requireValue(
    new Set(input.map((t) => t.id)).size === input.length,
    "ID task duplikat.",
  );
  return transaction(() => {
    const existing = tasks(projectId);
    const map = new Map(existing.map((t) => [t.id, t]));
    const combined = new Map(existing.map((t) => [t.id, { ...t }]));
    for (const item of input)
      combined.set(item.id, {
        ...item,
        status: "todo",
        note: "",
        updatedAt: timestamp(),
      });
    validateGraph([...combined.values()]);
    for (const item of input) {
      const old = map.get(item.id);
      const same =
        old &&
        JSON.stringify(
          taskSchema.parse(
            Object.fromEntries(
              Object.entries(old).filter(
                ([k]) => !["status", "note", "updatedAt"].includes(k),
              ),
            ),
          ),
        ) === JSON.stringify(item);
      if (same) continue;
      requireValue(
        !old || old.status === "todo",
        `Task ${item.id} sudah dimulai. Tambahkan task revisi baru.`,
      );
      db()
        .prepare(
          "INSERT INTO tasks VALUES(?,?,?,'todo','',?) ON CONFLICT(project_id,id) DO UPDATE SET spec=excluded.spec,updated=excluded.updated",
        )
        .run(projectId, item.id, JSON.stringify(item), timestamp());
      event(
        projectId,
        item.id,
        "import",
        old ? "Spesifikasi diperbarui" : "Task ditambahkan",
      );
    }
    touch(projectId);
    return tasks(projectId);
  });
}
function event(
  projectId: string,
  taskId: string,
  action: string,
  note: string,
) {
  db()
    .prepare("INSERT INTO task_events VALUES(?,?,?,?,?,?)")
    .run(uid(), projectId, taskId, action, note, timestamp());
}
export function nextTask(projectId: string) {
  const items = tasks(projectId);
  const map = new Map(items.map((t) => [t.id, t]));
  const active = items.find((t) => t.status === "doing");
  const next =
    active ||
    items.find(
      (t) =>
        t.status === "todo" &&
        t.depends_on.every((id) => map.get(id)?.status === "done"),
    );
  return {
    task: next || null,
    done: items.length > 0 && items.every((t) => t.status === "done"),
    state: !items.length
      ? "unplanned"
      : active
        ? "active"
        : next
          ? "ready"
          : items.every((t) => t.status === "done")
            ? "complete"
            : "blocked",
  };
}
export function taskAction(
  projectId: string,
  id: string,
  action: "start" | "complete" | "fail" | "reset",
  note: string,
  reopen = false,
) {
  return transaction(() => {
    const items = tasks(projectId);
    const task = items.find((t) => t.id === id);
    requireValue(task, "Task tidak ditemukan.", 404);
    let status: TaskStatus;
    if (action === "start") {
      requireValue(
        task.status === "todo" && nextTask(projectId).task?.id === id,
        "Mulai task berikutnya yang dependency-nya siap. Selesaikan task aktif dahulu.",
      );
      status = "doing";
    } else if (action === "complete" || action === "fail") {
      requireValue(task.status === "doing", "Task harus sedang dikerjakan.");
      requireValue(
        note.trim(),
        action === "complete"
          ? "Tulis hasil verifikasi sebelum menyelesaikan task."
          : "Tulis blocker task.",
      );
      status = action === "complete" ? "done" : "failed";
    } else {
      requireValue(task.status !== "todo", "Task sudah todo.");
      requireValue(
        task.status !== "done" || reopen,
        "Konfirmasi reopen diperlukan untuk task selesai.",
      );
      requireValue(note.trim(), "Tulis alasan reset.");
      requireValue(
        !items.some((t) => t.depends_on.includes(id) && t.status !== "todo"),
        "Task dependennya sudah dimulai.",
      );
      status = "todo";
    }
    db()
      .prepare(
        "UPDATE tasks SET status=?,note=?,updated=? WHERE project_id=? AND id=?",
      )
      .run(status, note, timestamp(), projectId, id);
    event(projectId, id, action, note);
    touch(projectId);
    return tasks(projectId).find((t) => t.id === id)!;
  });
}
export function workspace(userId: string, id: string): Workspace {
  const p = project(userId, id);
  return {
    project: p,
    docs: docs(id),
    tasks: tasks(id),
    chats: (
      db()
        .prepare(
          "SELECT * FROM chats WHERE project_id=? ORDER BY created,rowid",
        )
        .all(id) as Record<string, string>[]
    ).map((r) => ({
      id: r.id,
      role: r.role as "user" | "assistant",
      content: r.content,
      provider: r.provider,
      createdAt: r.created,
    })),
    references: (
      db()
        .prepare("SELECT data FROM refs WHERE project_id=? ORDER BY rowid")
        .all(id) as { data: string }[]
    ).map((r) => JSON.parse(r.data) as Reference),
    usage: (
      db()
        .prepare(
          "SELECT data FROM usage WHERE project_id=? ORDER BY rowid DESC LIMIT 100",
        )
        .all(id) as { data: string }[]
    ).map((r) => JSON.parse(r.data) as Usage),
  };
}
export function addChat(
  projectId: string,
  role: "user" | "assistant",
  content: string,
  provider = "",
) {
  db()
    .prepare("INSERT INTO chats VALUES(?,?,?,?,?,?)")
    .run(uid(), projectId, role, content, provider, timestamp());
}
export function recordUsage(
  projectId: string,
  raw: Omit<Usage, "id" | "createdAt">,
) {
  const value = { ...raw, id: uid(), createdAt: timestamp() };
  db()
    .prepare("INSERT INTO usage VALUES(?,?,?)")
    .run(value.id, projectId, JSON.stringify(value));
}
