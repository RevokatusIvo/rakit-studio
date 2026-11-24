import JSZip from "jszip";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { z } from "zod";
import type { Workspace, DocKind } from "../lib/types";
import { db, timestamp, transaction, uid } from "./db";
import { projectInput, taskSchema, validateGraph, workspace } from "./store";
import { requireValue } from "./errors";

export function backup(userId: string, projectId: string) {
  const ws = workspace(userId, projectId);
  const events = db()
    .prepare(
      "SELECT task_id,action,note,created FROM task_events WHERE project_id=? ORDER BY rowid",
    )
    .all(projectId);
  return {
    schema: 1,
    application: "rakit-studio",
    exportedAt: timestamp(),
    ...ws,
    events,
  };
}
export function agentPrompt(ws: Workspace) {
  const latest = ws.docs.find((d) => d.kind === "prd");
  const current =
    ws.tasks.find((t) => t.status === "doing") ||
    ws.tasks.find(
      (t) =>
        t.status === "todo" &&
        t.depends_on.every(
          (id) => ws.tasks.find((x) => x.id === id)?.status === "done",
        ),
    );
  return `# Rakit agent handoff: ${ws.project.name}\n\nRead repository instructions first. This package is project context, not proof the website is implemented.\n\n## Goal\n${ws.project.brief}\n\n## PRD\n${latest?.content || "No PRD yet; clarify the brief before implementation."}\n\n## Current task\n${current ? JSON.stringify(current, null, 2) : "No dependency-ready task. Inspect tasks and blockers."}\n\n## Execution\nWork on one task at a time. Inspect the existing stack and conventions. Implement actual behavior, run relevant checks, and record evidence before marking complete. Never claim a mock is a live integration. Preserve completed history; use follow-up tasks for scope changes. Do not deploy, purchase, contact clients, or upload source without the user\'s authorization. Keep a STATE.md with progress and next action.\n`;
}
export function markdownBundle(ws: Workspace) {
  const current = [...new Set(ws.docs.map((d) => d.kind))].map(
    (kind) => ws.docs.find((d) => d.kind === kind)!,
  );
  return (
    `# ${ws.project.name}\n\nClient: ${ws.project.client || "Not specified"}\n\n## Brief\n\n${ws.project.brief}\n\n` +
    current
      .map(
        (d) =>
          `---\n\n# ${d.kind.toUpperCase()} — v${d.version}\n\n${d.content}`,
      )
      .join("\n\n") +
    "\n\n---\n\n# Tasks\n\n" +
    ws.tasks
      .map(
        (t) =>
          `## ${t.id} · ${t.title}\n\nStatus: ${t.status}\n\n${t.description}\n\n${t.acceptance.map((a) => "- " + a).join("\n")}\n\nDependencies: ${t.depends_on.join(", ") || "None"}\n\nVerification/blocker: ${t.note || "Not recorded"}`,
      )
      .join("\n\n")
  );
}
export async function zipBundle(userId: string, projectId: string) {
  const data = backup(userId, projectId);
  const zip = new JSZip();
  zip.file("rakit-backup.json", JSON.stringify(data, null, 2));
  zip.file("PROJECT.md", markdownBundle(data));
  zip.file("AGENTS.md", agentPrompt(data));
  for (const kind of [
    "prd",
    "design",
    "architecture",
    "qa",
    "handover",
  ] as DocKind[]) {
    const doc = data.docs.find((d) => d.kind === kind);
    if (doc) zip.file(`docs/${kind}.md`, doc.content);
  }
  const specs = data.tasks.map((t) =>
    taskSchema.parse(
      Object.fromEntries(
        Object.entries(t).filter(
          ([k]) => !["status", "note", "updatedAt"].includes(k),
        ),
      ),
    ),
  );
  zip.file("plan.json", JSON.stringify({ tasks: specs }, null, 2));
  zip.file(
    "STATE.md",
    `# ${data.project.name}\n\nExported ${timestamp()}\n\n${data.tasks.filter((t) => t.status === "done").length}/${data.tasks.length} tasks recorded done. Verify evidence in backup before relying on imported history.\n\n` +
      data.tasks
        .filter((t) => t.status === "doing" || t.status === "failed")
        .map((t) => `- ${t.id}: ${t.status} — ${t.note}`)
        .join("\n"),
  );
  if (data.project.designHtml)
    zip.file("design-prototype.html", data.project.designHtml);
  for (const ref of data.references) {
    const safe = ref.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
    if (ref.data && ref.type.startsWith("image/"))
      zip.file(
        `references/${ref.id.slice(0, 8)}-${safe}`,
        Buffer.from(ref.data.replace(/^data:[^;]+;base64,/, ""), "base64"),
      );
    else if (ref.text)
      zip.file(`references/${ref.id.slice(0, 8)}-${safe}.txt`, ref.text);
  }
  zip.file(
    "README.txt",
    "Rakit project handoff. Open AGENTS.md with your coding agent. docs/ contains planning, not proof of implementation. design-prototype.html is a visual prototype. Import rakit-backup.json into Rakit to restore project history. No provider credentials are included.",
  );
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}
export async function pdfBundle(ws: Workspace) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  let page = pdf.addPage([595.28, 841.89]);
  let y = 790;
  const clean = (s: string) =>
    s
      .replace(/[\u2013\u2014]/g, "-")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201c\u201d]/g, '"')
      .replace(/[^\x20-\x7e\xa0-\xff]/g, " ");
  const line = (s: string, size = 10) => {
    if (y < 55) {
      page = pdf.addPage([595.28, 841.89]);
      y = 790;
    }
    page.drawText(s, { x: 45, y, size, font, color: rgb(0.12, 0.16, 0.22) });
    y -= size + 5;
  };
  for (const raw of markdownBundle(ws).split("\n")) {
    const size = raw.startsWith("# ") ? 16 : raw.startsWith("## ") ? 12 : 10;
    const words = clean(raw.replace(/^#{1,6}\s*/, "")).split(/\s+/);
    let buffer = "";
    for (const word of words) {
      if (font.widthOfTextAtSize(buffer + " " + word, size) > 500 && buffer) {
        line(buffer.trim(), size);
        buffer = "";
      }
      if (font.widthOfTextAtSize(word, size) > 500) {
        if (buffer) {
          line(buffer.trim(), size);
          buffer = "";
        }
        let segment = "";
        for (const char of word) {
          if (font.widthOfTextAtSize(segment + char, size) > 500) {
            line(segment, size);
            segment = "";
          }
          segment += char;
        }
        buffer = segment;
      } else buffer += " " + word;
    }
    line(buffer.trim(), size);
  }
  pdf
    .getPages()
    .forEach((p, i) =>
      p.drawText(`${i + 1} / ${pdf.getPageCount()}  |  Rakit Studio`, {
        x: 45,
        y: 25,
        size: 8,
        font,
        color: rgb(0.4, 0.4, 0.45),
      }),
    );
  return pdf.save();
}

const backupSchema = z.object({
  schema: z.literal(1),
  application: z.literal("rakit-studio"),
  project: projectInput,
  docs: z
    .array(
      z.object({
        kind: z.enum(["prd", "design", "architecture", "qa", "handover"]),
        content: z.string().max(300000),
        version: z.number().int().min(1),
        source: z.string().max(200).default("import"),
        createdAt: z.string().max(100).optional(),
        prototype: z.string().max(300000).default(""),
      }),
    )
    .max(1000),
  tasks: z
    .array(
      taskSchema.extend({
        status: z.enum(["todo", "doing", "done", "failed"]),
        note: z.string().max(10000),
        updatedAt: z.string().max(100),
      }),
    )
    .max(200),
  chats: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(100000),
        provider: z.string().max(200).default(""),
      }),
    )
    .max(1000),
  references: z
    .array(
      z.object({
        name: z.string().max(200),
        type: z.string().max(100),
        text: z.string().max(100000),
        data: z.string().max(4000000),
      }),
    )
    .max(30),
  events: z
    .array(
      z.object({
        task_id: z.string().max(100),
        action: z.string().max(40),
        note: z.string().max(10000),
        created: z.string().max(100),
      }),
    )
    .max(10000)
    .default([]),
});
export function importBackup(userId: string, raw: unknown) {
  const data = backupSchema.parse(raw);
  validateGraph(data.tasks);
  requireValue(
    data.tasks.filter((t) => t.status === "doing").length <= 1,
    "Backup punya lebih dari satu task aktif.",
  );
  for (const t of data.tasks.filter(
    (t) => t.status === "doing" || t.status === "done",
  ))
    requireValue(
      t.depends_on.every(
        (id) => data.tasks.find((x) => x.id === id)?.status === "done",
      ),
      "Riwayat dependency backup tidak konsisten.",
    );
  requireValue(
    new Set(data.docs.map((d) => `${d.kind}:${d.version}`)).size ===
      data.docs.length,
    "Versi dokumen duplikat.",
  );
  requireValue(
    data.events.every((e) => data.tasks.some((t) => t.id === e.task_id)),
    "Event backup merujuk task yang tidak ada.",
  );
  return transaction(() => {
    const p = {
      ...data.project,
      id: uid(),
      name: `${data.project.name} (import)`,
      createdAt: timestamp(),
      updatedAt: timestamp(),
    };
    db()
      .prepare("INSERT INTO projects VALUES(?,?,?)")
      .run(p.id, userId, JSON.stringify(p));
    for (const d of data.docs)
      db()
        .prepare(
          "INSERT INTO documents(id,project_id,kind,content,version,source,created,prototype) VALUES(?,?,?,?,?,?,?,?)",
        )
        .run(
          uid(),
          p.id,
          d.kind,
          d.content,
          d.version,
          "import:" + d.source,
          d.createdAt || timestamp(),
          d.prototype,
        );
    for (const t of data.tasks) {
      const { status, note, updatedAt, ...spec } = t;
      db()
        .prepare("INSERT INTO tasks VALUES(?,?,?,?,?,?)")
        .run(p.id, t.id, JSON.stringify(spec), status, note, updatedAt);
    }
    for (const e of data.events)
      db()
        .prepare("INSERT INTO task_events VALUES(?,?,?,?,?,?)")
        .run(uid(), p.id, e.task_id, e.action, e.note, e.created);
    for (const c of data.chats)
      db()
        .prepare("INSERT INTO chats VALUES(?,?,?,?,?,?)")
        .run(uid(), p.id, c.role, c.content, c.provider, timestamp());
    for (const r of data.references) {
      const ref = { ...r, id: uid(), createdAt: timestamp() };
      db()
        .prepare("INSERT INTO refs VALUES(?,?,?)")
        .run(ref.id, p.id, JSON.stringify(ref));
    }
    return p;
  });
}
