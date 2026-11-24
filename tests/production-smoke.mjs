// Run against an isolated, already-running Rakit server. Uses synthetic data and
// a loopback-only fake model server. NEVER supplies real provider credentials.
import { createServer } from "node:http";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
const origin = process.env.RAKIT_SMOKE_URL || "http://127.0.0.1:3001";
assert.ok(
  new URL(origin).hostname === "127.0.0.1" ||
    new URL(origin).hostname === "localhost",
  "Smoke target must be local.",
);
let cookie = "";
const seen = [];
const task = {
  id: "FIX-01",
  title: "Review fixture scope",
  feature: "F01",
  phase: 1,
  layer: "planning",
  order: 1,
  description: "Verify the synthetic planning output, not a client website.",
  acceptance: ["Fixture scope is readable"],
  depends_on: [],
  files: [],
};
const fixture = createServer(async (req, res) => {
  let raw = "";
  for await (const part of req) raw += part;
  const body = JSON.parse(raw);
  const system =
    body.system ||
    body.instructions ||
    body.systemInstruction?.parts?.[0]?.text ||
    body.messages?.[0]?.content ||
    "";
  let text =
    "# Production protocol fixture\n\nSynthetic output from a local fake provider. No actual model inference or client implementation.";
  if (system.includes("Ask the most consequential"))
    text = JSON.stringify({
      questions: [
        { id: "Q1", question: "Who supplies the final licensed content?" },
      ],
    });
  else if (system.includes("Turn the approved/current PRD"))
    text = JSON.stringify({ tasks: [task] });
  else if (system.includes("Create an original, polished"))
    text = JSON.stringify({
      html: "<main><h1>Production design fixture</h1><p>Local fixture, not a working client site.</p></main>",
      notes: "Synthetic design.",
      spec: "# Design fixture\n\nResponsive prototype specification for test only.",
    });
  seen.push(req.url);
  res.setHeader("content-type", "application/json");
  if (req.url === "/v1/messages")
    res.end(
      JSON.stringify({
        content: [{ type: "text", text }],
        stop_reason: "end_turn",
        usage: { input_tokens: 9, output_tokens: 10 },
      }),
    );
  else if (req.url?.includes(":generateContent"))
    res.end(
      JSON.stringify({
        candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP" }],
        usageMetadata: { promptTokenCount: 9, candidatesTokenCount: 10 },
      }),
    );
  else if (req.url === "/v1/responses")
    res.end(
      JSON.stringify({
        status: "completed",
        output: [{ content: [{ type: "output_text", text }] }],
        usage: { input_tokens: 9, output_tokens: 10 },
      }),
    );
  else if (req.url === "/api/chat")
    res.end(
      JSON.stringify({
        message: { content: text },
        done: true,
        done_reason: "stop",
        prompt_eval_count: 9,
        eval_count: 10,
      }),
    );
  else
    res.end(
      JSON.stringify({
        choices: [{ message: { content: text }, finish_reason: "stop" }],
        usage: { prompt_tokens: 9, completion_tokens: 10 },
      }),
    );
});
await new Promise((resolve) => fixture.listen(0, "127.0.0.1", resolve));
const modelOrigin = `http://127.0.0.1:${fixture.address().port}`;
async function api(route, method = "GET", data) {
  let r;
  try {
    r = await fetch(origin + "/api" + route, {
      method,
      headers: {
        origin,
        cookie,
        connection: "close",
        ...(data ? { "content-type": "application/json" } : {}),
      },
      body: data ? JSON.stringify(data) : undefined,
    });
  } catch (error) {
    throw new Error(
      `${method} ${route}: connection failed (${error.cause?.code || error.message})`,
    );
  }
  if (r.headers.get("set-cookie"))
    cookie = r.headers.get("set-cookie").split(";")[0];
  assert.ok(
    r.ok,
    `${method} ${route}: ${r.status} ${!r.ok ? await r.text() : ""}`,
  );
  return r;
}
try {
  assert.equal((await (await api("/health")).json()).ok, true);
  const account = {
    name: "Production fixture",
    email: `production-${Date.now()}@fixture.local`,
    password: "Fixture-only-password-2026",
  };
  await api("/auth/register", "POST", account);
  const p = await (
    await api("/projects", "POST", {
      name: "Production smoke fixture",
      client: "Synthetic client",
      description: "Built output verification",
      brief: "A studio portfolio with a private inquiry form.",
      color: "#123456",
      stack: "Client preference retained",
    })
  ).json();
  let providerId;
  for (const type of [
    "anthropic",
    "gemini",
    "openai",
    "compatible",
    "ollama",
  ]) {
    const provider = await (
      await api("/providers", "POST", {
        name: `Fixture ${type}`,
        type,
        model: "fixture-only",
        baseUrl:
          modelOrigin +
          (type === "gemini" ? "/v1beta" : type === "ollama" ? "" : "/v1"),
        apiStyle: type === "openai" ? "responses" : "chat",
        apiKey: type === "ollama" ? "" : "FAKE-LOCAL-FIXTURE-KEY",
      })
    ).json();
    assert.equal(provider.apiKey, undefined);
    const ws = await (
      await api(`/projects/${p.id}/generate`, "POST", {
        stage: "prd",
        providerId: provider.id,
      })
    ).json();
    assert.match(ws.docs[0].content, /Production protocol fixture/);
    assert.equal(ws.project.client, "Synthetic client");
    assert.equal(ws.project.brief, p.brief);
    providerId = provider.id;
  }
  for (const stage of [
    "clarify",
    "architecture",
    "design",
    "tasks",
    "qa",
    "handover",
    "chat",
  ]) {
    const ws = await (
      await api(`/projects/${p.id}/generate`, "POST", {
        stage,
        providerId,
        instruction: "Use the synthetic fixture.",
      })
    ).json();
    assert.equal(ws.project.brief, p.brief);
    assert.equal(ws.project.color, "#123456");
  }
  const next = await (await api(`/projects/${p.id}/next`)).json();
  assert.equal(next.task.id, "FIX-01");
  await api(`/projects/${p.id}/tasks/FIX-01`, "PATCH", { action: "start" });
  await api(`/projects/${p.id}/tasks/FIX-01`, "PATCH", {
    action: "complete",
    note: "Synthetic fixture scope verified. No client website claimed.",
  });
  assert.equal((await (await api(`/projects/${p.id}/next`)).json()).done, true);
  const zip = await JSZip.loadAsync(
    await (await api(`/projects/${p.id}/export?format=zip`)).arrayBuffer(),
  );
  assert.ok(zip.file("AGENTS.md"));
  assert.ok(zip.file("docs/prd.md"));
  const data = await zip.file("rakit-backup.json").async("string");
  assert.ok(!data.includes("FAKE-LOCAL-FIXTURE-KEY"));
  const restored = await (
    await api("/projects/import", "POST", JSON.parse(data))
  ).json();
  assert.equal(
    (await (await api(`/projects/${restored.id}`)).json()).tasks[0].status,
    "done",
  );
  assert.ok(
    (
      await PDFDocument.load(
        await (await api(`/projects/${p.id}/export?format=pdf`)).arrayBuffer(),
      )
    ).getPageCount() > 0,
  );
  for (const id of ["static", "react"])
    assert.ok(
      (
        await JSZip.loadAsync(
          await (await api("/starters/" + id)).arrayBuffer(),
        )
      ).file("index.html"),
    );
  const referencePdf = await PDFDocument.create();
  referencePdf
    .addPage()
    .drawText("Production upload fixture: mobile-first inquiry.");
  const uploaded = await (
    await api(`/projects/${p.id}/references`, "POST", {
      name: "fixture.pdf",
      type: "application/pdf",
      data:
        "data:application/pdf;base64," +
        Buffer.from(await referencePdf.save()).toString("base64"),
    })
  ).json();
  assert.match(uploaded.text, /mobile-first inquiry/);
  const token = await (
    await api("/tokens", "POST", { name: "Production CLI fixture" })
  ).json();
  const local = mkdtempSync(path.join(tmpdir(), "rakit-cli-smoke-"));
  try {
    writeFileSync(
      path.join(local, "index.ts"),
      'export const feature = "synthetic portfolio";',
    );
    writeFileSync(path.join(local, ".env"), "SECRET=FAKE-LOCAL-FIXTURE-ONLY");
    const cli = (...args) => {
      const result = spawnSync(
        process.execPath,
        ["node_modules/tsx/dist/cli.mjs", "cli/index.ts", ...args],
        {
          env: { ...process.env, RAKIT_URL: origin, RAKIT_TOKEN: token.token },
          encoding: "utf8",
          timeout: 30000,
        },
      );
      assert.equal(result.status, 0, result.stderr);
      return result.stdout;
    };
    assert.equal(JSON.parse(cli("doctor")).ok, true);
    assert.equal(JSON.parse(cli("next", p.id)).done, true);
    assert.match(cli("plan", p.id), /Production protocol fixture/);
    cli("index", "--root", local);
    assert.ok(
      !readFileSync(path.join(local, ".rakit/context.json"), "utf8").includes(
        "FAKE-LOCAL-FIXTURE-ONLY",
      ),
    );
    cli("sync", p.id, "--root", local, "--confirm");
    cli("export", p.id, "--out", path.join(local, "handoff.zip"));
    assert.ok(
      (
        await JSZip.loadAsync(readFileSync(path.join(local, "handoff.zip")))
      ).file("AGENTS.md"),
    );
  } finally {
    rmSync(local, { recursive: true, force: true });
  }
  const ws = await (await api(`/projects/${p.id}`)).json();
  console.log(
    JSON.stringify(
      {
        status: "passed",
        target: origin,
        providerProtocols: seen.slice(0, 5),
        stages: 8,
        documentVersions: ws.docs.length,
        usageRecords: ws.usage.length,
        taskEvidence: true,
        exportsAndRestore: true,
        codeStarters: true,
        pdfUpload: true,
        authenticatedCli: true,
        liveModelCalls: 0,
      },
      null,
      2,
    ),
  );
} finally {
  await new Promise((resolve) => fixture.close(resolve));
}
