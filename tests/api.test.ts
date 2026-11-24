import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer, type Server } from "node:http";
import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { handleApi } from "../server/api";
import { closeDb, db } from "../server/db";
import type { Task } from "../lib/types";

let folder: string;
let cookie = "";
let cookie2 = "";
let project = "";
let fixture: Server;
let endpoint = "";
const spec = (id: string, depends_on: string[] = [], phase = 1) => ({
  id,
  title: `Task ${id}`,
  feature: "F01",
  phase,
  layer: "frontend",
  order: id === "A" ? 1 : 2,
  description: "Implement observable project behavior.",
  acceptance: ["Behavior is verified"],
  depends_on,
  files: [],
});
async function request(
  route: string,
  method = "GET",
  data?: unknown,
  session = cookie,
  origin = "http://localhost:3000",
) {
  return handleApi(
    new Request("http://localhost:3000/api" + route, {
      method,
      headers: {
        origin,
        cookie: session,
        ...(data !== undefined ? { "content-type": "application/json" } : {}),
      },
      body: data === undefined ? undefined : JSON.stringify(data),
    }),
  );
}
async function ok(
  route: string,
  method = "GET",
  data?: unknown,
  session = cookie,
) {
  const r = await request(route, method, data, session);
  const value = await r.json();
  assert.ok(r.ok, JSON.stringify(value));
  return value as any;
}
before(async () => {
  folder = mkdtempSync(path.join(tmpdir(), "rakit-api-"));
  process.env.RAKIT_DATA_DIR = folder;
  process.env.RAKIT_ALLOW_SIGNUP = "true";
  const r = await request(
    "/auth/register",
    "POST",
    {
      name: "Test Builder",
      email: "one@fixture.local",
      password: "Fixture-only-password-2026",
    },
    "",
  );
  assert.equal(r.status, 200);
  cookie = r.headers.get("set-cookie")!.split(";")[0];
  const r2 = await request(
    "/auth/register",
    "POST",
    {
      name: "Another Builder",
      email: "two@fixture.local",
      password: "Fixture-only-password-2026",
    },
    "",
  );
  cookie2 = r2.headers.get("set-cookie")!.split(";")[0];
  project = (
    await ok("/projects", "POST", {
      name: "Fixture studio",
      client: "Test-only client",
      brief: "A portfolio with a contact form.",
    })
  ).id;
  fixture = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(Buffer.from(chunk));
    const body = JSON.parse(Buffer.concat(chunks).toString());
    const all = JSON.stringify(body);
    res.setHeader("content-type", "application/json");
    if (all.includes("TRIGGER_INVALID")) {
      res.end(
        JSON.stringify({
          choices: [
            { message: { content: "{invalid json" }, finish_reason: "stop" },
          ],
        }),
      );
      return;
    }
    res.end(
      JSON.stringify({
        choices: [
          {
            message: {
              content:
                "# Fixture PRD\n\nGenerated through a local test provider, not a real model.",
            },
            finish_reason: "stop",
          },
        ],
        usage: { prompt_tokens: 12, completion_tokens: 18 },
      }),
    );
  });
  await new Promise<void>((resolve) => fixture.listen(0, "127.0.0.1", resolve));
  endpoint = `http://127.0.0.1:${(fixture.address() as any).port}/v1`;
});
after(async () => {
  await new Promise<void>((resolve) => fixture.close(() => resolve()));
  closeDb();
  if (folder.startsWith(tmpdir()))
    rmSync(folder, { recursive: true, force: true });
});
test("Anonymous reads, cross-origin mutations and wrong account access are rejected", async () => {
  assert.equal((await request("/projects", "GET", undefined, "")).status, 401);
  assert.equal(
    (
      await request(
        "/projects",
        "POST",
        { name: "x" },
        cookie,
        "https://evil.invalid",
      )
    ).status,
    403,
  );
  assert.equal(
    (await request("/projects/" + project, "GET", undefined, cookie2)).status,
    404,
  );
  assert.equal(
    (
      await request(
        `/projects/${project}/export?format=json`,
        "GET",
        undefined,
        cookie2,
      )
    ).status,
    404,
  );
});
test("Authentication cookies are httpOnly and login rejects wrong password", async () => {
  const r = await request(
    "/auth/login",
    "POST",
    { email: "one@fixture.local", password: "Fixture-only-password-2026" },
    "",
  );
  assert.match(r.headers.get("set-cookie")!, /HttpOnly/);
  assert.match(r.headers.get("set-cookie")!, /SameSite=Strict/);
  assert.equal(
    (
      await request(
        "/auth/login",
        "POST",
        { email: "one@fixture.local", password: "Wrong-fixture-password" },
        "",
      )
    ).status,
    401,
  );
});
test("Manual PRD import creates versions and preserves full Unicode content", async () => {
  await ok(`/projects/${project}/apply`, "POST", {
    stage: "prd",
    text: "# Brief → PRD\n\nKebutuhan klien tetap utuh.",
  });
  await ok(`/projects/${project}/docs`, "POST", {
    kind: "prd",
    content: "# PRD revisi\n\nSemua requirement + perubahan.",
  });
  const ws = await ok("/projects/" + project);
  assert.equal(ws.docs.length, 2);
  assert.equal(ws.docs[0].version, 2);
  assert.match(ws.docs[1].content, /→/);
});
test("Partial project updates preserve every unrelated brief field, client and preference", async () => {
  const original = await ok("/projects/" + project);
  await ok("/projects/" + project, "PATCH", {
    color: "#123456",
    stack: "Existing client stack",
    budget: "Fixed scope",
    description: "Preserve this description",
  });
  await ok("/projects/" + project, "PATCH", {
    questions: [{ id: "safe", question: "One question", answer: "" }],
  });
  const ws = await ok("/projects/" + project);
  assert.equal(ws.project.brief, original.project.brief);
  assert.equal(ws.project.client, original.project.client);
  assert.equal(ws.project.color, "#123456");
  assert.equal(ws.project.stack, "Existing client stack");
  assert.equal(ws.project.description, "Preserve this description");
  assert.equal(ws.project.budget, "Fixed scope");
});
test("Clarification validates structure and saved answers become model context", async () => {
  await ok(`/projects/${project}/apply`, "POST", {
    stage: "clarify",
    text: JSON.stringify({
      questions: [{ id: "Q1", question: "Siapa yang mengelola konten?" }],
    }),
  });
  await ok("/projects/" + project, "PATCH", {
    questions: [
      {
        id: "Q1",
        question: "Siapa yang mengelola konten?",
        answer: "Staf marketing",
      },
    ],
  });
  const prompt = await ok(`/projects/${project}/prompt`, "POST", {
    stage: "prd",
  });
  assert.match(JSON.stringify(prompt), /Staf marketing/);
  assert.equal(
    (
      await request(`/projects/${project}/apply`, "POST", {
        stage: "clarify",
        text: "not json",
      })
    ).status,
    422,
  );
});
test("Task import rejects cycles atomically, and next respects actual dependencies", async () => {
  await ok(`/projects/${project}/tasks`, "POST", {
    tasks: [spec("A"), spec("B", ["A"])],
  });
  const r = await request(`/projects/${project}/tasks`, "POST", {
    tasks: [spec("C", ["D"]), spec("D", ["C"])],
  });
  assert.equal(r.status, 400);
  assert.equal((await ok("/projects/" + project)).tasks.length, 2);
  assert.equal((await ok(`/projects/${project}/next`)).task.id, "A");
  assert.equal(
    (
      await request(`/projects/${project}/tasks/B`, "PATCH", {
        action: "start",
      })
    ).status,
    400,
  );
});
test("Tasks require an active state and evidence; completed work cannot be rewritten", async () => {
  await ok(`/projects/${project}/tasks/A`, "PATCH", { action: "start" });
  assert.equal(
    (
      await request(`/projects/${project}/tasks/A`, "PATCH", {
        action: "complete",
      })
    ).status,
    400,
  );
  await ok(`/projects/${project}/tasks/A`, "PATCH", {
    action: "complete",
    note: "Fixture verification recorded.",
  });
  assert.equal((await ok(`/projects/${project}/next`)).task.id, "B");
  assert.equal(
    (
      await request(`/projects/${project}/tasks`, "POST", {
        tasks: [{ ...spec("A"), title: "Overwrite history" }],
      })
    ).status,
    400,
  );
  assert.equal(
    (await ok("/projects/" + project)).tasks.find((t: Task) => t.id === "A")
      .title,
    "Task A",
  );
});
test("Failure records blockers; reset preserves dependent-task consistency", async () => {
  await ok(`/projects/${project}/tasks/B`, "PATCH", { action: "start" });
  await ok(`/projects/${project}/tasks/B`, "PATCH", {
    action: "fail",
    note: "Fixture missing integration access.",
  });
  assert.equal((await ok(`/projects/${project}/next`)).state, "blocked");
  assert.equal(
    (
      await request(`/projects/${project}/tasks/A`, "PATCH", {
        action: "reset",
        reopen: true,
        note: "retry",
      })
    ).status,
    400,
  );
  await ok(`/projects/${project}/tasks/B`, "PATCH", {
    action: "reset",
    note: "Access provided in fixture.",
  });
});
let providerId = "";
test("BYOK secrets are encrypted, never returned, and isolated by account", async () => {
  const p = await ok("/providers", "POST", {
    name: "Local protocol fixture",
    type: "compatible",
    model: "fixture-only",
    baseUrl: endpoint,
    apiKey: "FAKE-NOT-LIVE-PROVIDER-KEY",
  });
  providerId = p.id;
  assert.equal(p.hasKey, true);
  assert.equal(p.apiKey, undefined);
  const row = db()
    .prepare("SELECT secret FROM providers WHERE id=?")
    .get(p.id) as any;
  assert.ok(!row.secret.includes("FAKE-NOT-LIVE"));
  assert.equal((await ok("/providers", "GET", undefined, cookie2)).length, 0);
  const dbBytes = readFileSync(path.join(folder, "rakit.sqlite"));
  assert.ok(!dbBytes.includes(Buffer.from("FAKE-NOT-LIVE-PROVIDER-KEY")));
  assert.equal(
    (
      await request(
        "/providers",
        "POST",
        { ...p, apiKey: "another", id: p.id },
        cookie2,
      )
    ).status,
    404,
  );
});
test("Generation calls a real local HTTP fixture and stores artifact plus usage", async () => {
  const ws = await ok(`/projects/${project}/generate`, "POST", {
    stage: "prd",
    providerId,
  });
  assert.match(ws.docs[0].content, /Fixture PRD/);
  assert.equal(ws.usage[0].inputTokens, 12);
  assert.equal(ws.usage[0].outputTokens, 18);
  await ok("/settings", "PATCH", { stageProviders: { prd: providerId } });
  const s = await ok("/settings");
  assert.equal(s.settings.stageProviders.prd, providerId);
});
test("Malformed model JSON is recoverable and never replaces existing task graph", async () => {
  const r = await request(`/projects/${project}/generate`, "POST", {
    stage: "tasks",
    providerId,
    instruction: "TRIGGER_INVALID",
  });
  assert.equal(r.status, 422);
  const data = await r.json();
  assert.equal(data.recoverable, true);
  assert.equal(data.rawOutput, "{invalid json");
  assert.equal((await ok("/projects/" + project)).tasks.length, 2);
});
test("Multi-model chat compares separate providers, retains attribution and informs document revisions", async () => {
  const second = await ok("/providers", "POST", {
    name: "Second local fixture",
    type: "compatible",
    model: "another-fixture",
    baseUrl: endpoint,
  });
  const result = await ok(`/projects/${project}/compare`, "POST", {
    providerIds: [providerId, second.id],
    instruction: "Compare MVP scope for the fixture project.",
  });
  assert.equal(result.errors.length, 0);
  const replies = result.workspace.chats.filter(
    (c: any) => c.role === "assistant",
  );
  assert.equal(replies.length, 2);
  assert.match(replies[0].provider, /Local protocol fixture/);
  assert.match(replies[1].provider, /Second local fixture/);
  const prompt = await ok(`/projects/${project}/prompt`, "POST", {
    stage: "prd",
    instruction: "Apply discussion",
  });
  assert.match(JSON.stringify(prompt), /Compare MVP scope/);
});
test("Original downloadable starters include runnable files and explicit demo boundaries", async () => {
  for (const id of ["static", "react"]) {
    const response = await request("/starters/" + id);
    assert.equal(response.status, 200);
    const zip = await JSZip.loadAsync(await response.arrayBuffer());
    assert.ok(zip.file("index.html"));
    assert.ok(zip.file("README.md"));
    assert.ok(zip.file("AGENTS.md"));
    if (id === "react") {
      const manifest = JSON.parse(
        await zip.file("package.json")!.async("string"),
      );
      assert.ok(manifest.scripts.build);
      assert.match(
        await zip.file("src/main.tsx")!.async("string"),
        /No request is sent/,
      );
    }
  }
});
test("Reference text is included in prompts while image transmission is opt-in", async () => {
  await ok(`/projects/${project}/references`, "POST", {
    name: "Meeting notes",
    type: "text/plain",
    text: "Brand uses purple and focuses on mobile visitors.",
  });
  const prompt = await ok(`/projects/${project}/prompt`, "POST", {
    stage: "design",
  });
  assert.match(JSON.stringify(prompt), /mobile visitors/);
  assert.equal(
    (
      await request(`/projects/${project}/references`, "POST", {
        name: "fake.png",
        type: "image/png",
        data: "data:image/png;base64,ZmFrZQ==",
      })
    ).status,
    400,
  );
});
test("Design manual import persists self-contained prototype and design spec", async () => {
  const old = (await ok("/projects/" + project)).project;
  const output = {
    html: "<main><h1>Studio fixture</h1><p>Design prototype only.</p></main>",
    notes: "Use accessible contrast.",
    spec: "# Design specification\n\nResponsive layout.",
  };
  const ws = await ok(`/projects/${project}/apply`, "POST", {
    stage: "design",
    text: JSON.stringify(output),
  });
  assert.equal(ws.project.designHtml, output.html);
  assert.equal(
    ws.docs.find((d: any) => d.kind === "design").content,
    output.spec,
  );
  assert.equal(ws.project.brief, old.brief);
  assert.equal(ws.project.client, old.client);
  assert.equal(ws.project.color, old.color);
  const updated = output.html.replace("Studio fixture", "Revised fixture");
  await ok("/projects/" + project, "PATCH", { designHtml: updated });
  const revised = await ok("/projects/" + project);
  const designs = revised.docs.filter((d: any) => d.kind === "design");
  assert.equal(designs.length, 2);
  assert.equal(designs[1].prototype, output.html);
  assert.equal(designs[0].prototype, updated);
});
test("Markdown, PDF, ZIP and JSON backup exports are complete and contain no provider key", async () => {
  const md = await request(`/projects/${project}/export?format=md`);
  assert.match(await md.text(), /Fixture PRD/);
  const pdf = await request(`/projects/${project}/export?format=pdf`);
  assert.equal(pdf.headers.get("content-type"), "application/pdf");
  assert.ok(
    (await PDFDocument.load(await pdf.arrayBuffer())).getPageCount() >= 1,
  );
  const zip = await request(`/projects/${project}/export?format=zip`);
  const bytes = await zip.arrayBuffer();
  const archive = await JSZip.loadAsync(bytes);
  assert.ok(archive.file("AGENTS.md"));
  assert.ok(archive.file("docs/prd.md"));
  assert.ok(archive.file("design-prototype.html"));
  const data = await archive.file("rakit-backup.json")!.async("string");
  assert.ok(!data.includes("FAKE-NOT-LIVE-PROVIDER-KEY"));
  assert.ok(!data.includes("apiKey"));
});
test("JSON backup round-trip preserves document versions and task evidence in a new project", async () => {
  const backup = await ok(`/projects/${project}/export?format=json`);
  const restored = await ok("/projects/import", "POST", backup);
  assert.notEqual(restored.id, project);
  const ws = await ok("/projects/" + restored.id);
  assert.equal(ws.docs.length, backup.docs.length);
  assert.equal(ws.tasks.find((t: Task) => t.id === "A").status, "done");
  assert.equal(
    ws.tasks.find((t: Task) => t.id === "A").note,
    "Fixture verification recorded.",
  );
  assert.equal(
    (await ok(`/projects/${restored.id}/history`)).length,
    backup.events.length,
  );
  const invalid = {
    ...backup,
    tasks: backup.tasks.map((t: Task) => ({ ...t, status: "doing" })),
  };
  const beforeCount = (await ok("/projects")).length;
  assert.equal(
    (await request("/projects/import", "POST", invalid)).status,
    400,
  );
  assert.equal((await ok("/projects")).length, beforeCount);
});
test("Agent token works, can be revoked and cannot access another user workspace", async () => {
  const t = await ok("/tokens", "POST", { name: "Fixture agent" });
  const response = await handleApi(
    new Request(`http://localhost:3000/api/projects/${project}/next`, {
      headers: { authorization: "Bearer " + t.token },
    }),
  );
  assert.equal(response.status, 200);
  const tokens = await ok("/tokens");
  await ok("/tokens/" + tokens[0].hash, "DELETE");
  assert.equal(
    (
      await handleApi(
        new Request("http://localhost:3000/api/projects", {
          headers: { authorization: "Bearer " + t.token },
        }),
      )
    ).status,
    401,
  );
});
test("Deleting a provider clears stale routing and project deletion cascades history", async () => {
  await ok("/providers/" + providerId, "DELETE");
  assert.equal((await ok("/settings")).settings.stageProviders.prd, undefined);
  const p = await ok("/projects", "POST", { name: "Disposable fixture" });
  await ok(`/projects/${p.id}/tasks`, "POST", { tasks: [spec("X")] });
  await ok("/projects/" + p.id, "DELETE");
  assert.equal((await request("/projects/" + p.id)).status, 404);
  assert.equal(
    (
      db()
        .prepare("SELECT COUNT(*) AS n FROM task_events WHERE project_id=?")
        .get(p.id) as any
    ).n,
    0,
  );
});
