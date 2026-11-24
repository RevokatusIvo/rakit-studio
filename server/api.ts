import { z, ZodError } from "zod";
import {
  authenticate,
  authStatus,
  createToken,
  logout,
  sessionCookie,
  signIn,
} from "./auth";
import { db, hash, timestamp, uid } from "./db";
import { AppError, requireValue } from "./errors";
import {
  listProviders,
  saveProvider,
  getProvider,
  callModel,
} from "./providers";
import {
  addChat,
  createProject,
  docs,
  importTasks,
  listProjects,
  nextTask,
  project,
  recordUsage,
  saveDoc,
  taskAction,
  tasks,
  updateProject,
  workspace,
} from "./store";
import {
  clarificationOutput,
  designOutput,
  makePrompt,
  parseJsonOutput,
  tasksOutput,
} from "./prompts";
import {
  agentPrompt,
  backup,
  importBackup,
  markdownBundle,
  pdfBundle,
  zipBundle,
} from "./export";
import { templates } from "../lib/templates";
import type { DocKind, Stage } from "../lib/types";
import { extractDocument } from "./references";
import { starterCatalog, starterZip } from "./starters";
import { assertLocalOwner, assertLocalRequest, agentStatus } from "./local-agents";

const stageSchema = z.enum([
  "clarify",
  "prd",
  "tasks",
  "design",
  "architecture",
  "chat",
  "qa",
  "handover",
]);
const generationInput = z.object({
  stage: stageSchema,
  providerId: z.string().max(100).optional(),
  instruction: z.string().max(30000).default(""),
  includeImages: z.boolean().default(false),
});
const busy = new Set<string>();
const json = (data: unknown, status = 200, headers?: HeadersInit) =>
  Response.json(data, { status, headers });
async function body(request: Request) {
  requireValue(
    request.headers.get("content-type")?.includes("application/json"),
    "Gunakan Content-Type application/json.",
    415,
  );
  requireValue(
    Number(request.headers.get("content-length") || 0) <= 16_000_000,
    "Request terlalu besar.",
    413,
  );
  const reader = request.body?.getReader();
  requireValue(reader, "Request body kosong.");
  let text = "";
  const decoder = new TextDecoder();
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    text += decoder.decode(part.value, { stream: true });
    if (text.length > 16_000_000) {
      await reader.cancel();
      throw new AppError(413, "Request terlalu besar.");
    }
  }
  try {
    return JSON.parse(text + decoder.decode());
  } catch {
    throw new AppError(400, "JSON request tidak valid.");
  }
}
function mutationOrigin(request: Request) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return;
  const origin = request.headers.get("origin");
  const expected = process.env.RAKIT_ORIGIN || new URL(request.url).origin;
  requireValue(
    !origin || origin === expected,
    "Origin request tidak diizinkan.",
    403,
  );
}
function artifact(
  userId: string,
  id: string,
  stage: Stage,
  text: string,
  source: string,
) {
  requireValue(
    text.trim() && text.length <= 400000,
    "Output kosong atau terlalu besar.",
  );
  if (stage === "clarify") {
    let result;
    try {
      result = clarificationOutput.parse(parseJsonOutput(text));
    } catch {
      throw new AppError(
        422,
        'Format klarifikasi harus JSON {"questions":[{"id":"Q1","question":"..."}]}.',
      );
    }
    requireValue(
      new Set(result.questions.map((q) => q.id)).size ===
        result.questions.length,
      "ID pertanyaan harus unik.",
    );
    const old = project(userId, id);
    const questions = result.questions.map((q) => ({
      ...q,
      answer:
        old.questions.find((x) => x.id === q.id && x.question === q.question)
          ?.answer || "",
    }));
    updateProject(userId, id, { questions });
  } else if (stage === "tasks") {
    let result;
    try {
      result = tasksOutput.parse(parseJsonOutput(text));
    } catch {
      throw new AppError(
        422,
        "Format task tidak sesuai schema. Gunakan JSON tasks dengan acceptance dan dependencies. Output sebelumnya tidak diubah.",
      );
    }
    importTasks(id, result.tasks);
  } else if (stage === "design") {
    let result;
    try {
      result = designOutput.parse(parseJsonOutput(text));
    } catch {
      throw new AppError(
        422,
        "Format desain harus JSON berisi html, notes, dan spec.",
      );
    }
    saveDoc(id, "design", result.spec, source, result.html);
    updateProject(userId, id, {
      designHtml: result.html,
      designNotes: result.notes,
    });
  } else if (stage === "chat") addChat(id, "assistant", text, source);
  else saveDoc(id, stage as DocKind, text, source);
}
async function routeApi(request: Request): Promise<Response> {
  try {
    mutationOrigin(request);
    const url = new URL(request.url);
    const parts = url.pathname
      .replace(/^\/api\/?/, "")
      .split("/")
      .filter(Boolean);
    const method = request.method;
    const [root, id, action, sub] = parts;
    if (root === "health")
      return json({ ok: true, application: "rakit-studio", version: "1.0.0" });
    if (root === "auth") {
      if (id === "status" && method === "GET") {
        let profile = null;
        try {
          profile = authenticate(request);
        } catch {
          /* anonymous */
        }
        return json({ ...authStatus(), profile });
      }
      if ((id === "login" || id === "register") && method === "POST") {
        const result = signIn(await body(request), id === "register");
        return json({ profile: result.profile }, 200, {
          "set-cookie": sessionCookie(result.token),
        });
      }
      if (id === "logout" && method === "POST") {
        logout(request);
        return json({ ok: true }, 200, {
          "set-cookie": sessionCookie("", true),
        });
      }
    }
    const user = authenticate(request);
    const modelForRequest = (providerId: string) => {
      const provider = getProvider(user.id, providerId);
      if (provider.localAgent) assertLocalRequest(request);
      return provider;
    };
    if (root === "subscriptions" && method === "POST") {
      assertLocalRequest(request);
      assertLocalOwner(user.id);
      return json(await Promise.all([agentStatus("codex"), agentStatus("claude-code")]));
    }
    if (root === "settings") {
      if (method === "GET") {
        const row = db()
          .prepare("SELECT settings FROM users WHERE id=?")
          .get(user.id) as { settings: string };
        return json({
          profile: user,
          settings: JSON.parse(row.settings),
          providers: listProviders(user.id),
        });
      }
      if (method === "PATCH") {
        const value = z
          .object({
            stageProviders: z
              .partialRecord(stageSchema, z.string().max(100))
              .default({}),
          })
          .parse(await body(request));
        requireValue(
          Object.values(value.stageProviders).every((id) =>
            listProviders(user.id).some((p) => p.id === id),
          ),
          "Mapping model tidak ditemukan.",
        );
        db()
          .prepare("UPDATE users SET settings=? WHERE id=?")
          .run(JSON.stringify(value), user.id);
        return json(value);
      }
    }
    if (root === "providers") {
      if (method === "GET") return json(listProviders(user.id));
      if (method === "POST" && !id) {
        const input = await body(request);
        if (input.localAgent) assertLocalRequest(request);
        return json(saveProvider(user.id, input));
      }
      if (id && method === "DELETE") {
        modelForRequest(id);
        db()
          .prepare("DELETE FROM providers WHERE id=? AND user_id=?")
          .run(id, user.id);
        const settings = JSON.parse(
          (
            db()
              .prepare("SELECT settings FROM users WHERE id=?")
              .get(user.id) as { settings: string }
          ).settings,
        );
        settings.stageProviders = Object.fromEntries(
          Object.entries(settings.stageProviders || {}).filter(
            ([, value]) => value !== id,
          ),
        );
        db()
          .prepare("UPDATE users SET settings=? WHERE id=?")
          .run(JSON.stringify(settings), user.id);
        return json({ ok: true });
      }
      if (id && action === "test" && method === "POST") {
        const p = modelForRequest(id);
        p.maxTokens = 64;
        const result = await callModel(
          p,
          "Reply briefly to confirm connectivity.",
          [{ role: "user", content: "Say: Rakit connected." }],
          request.signal,
        );
        return json({
          text: result.text,
          inputTokens: result.inputTokens,
          outputTokens: result.outputTokens,
        });
      }
    }
    if (root === "tokens") {
      if (method === "GET")
        return json(
          db()
            .prepare("SELECT hash,name,created FROM tokens WHERE user_id=?")
            .all(user.id),
        );
      if (method === "POST") {
        const data = z
          .object({ name: z.string().trim().min(1).max(100) })
          .parse(await body(request));
        return json({ token: createToken(user.id, data.name) });
      }
      if (id && method === "DELETE") {
        db()
          .prepare("DELETE FROM tokens WHERE hash=? AND user_id=?")
          .run(id, user.id);
        return json({ ok: true });
      }
    }
    if (root === "templates" && method === "GET") return json(templates);
    if (root === "starters" && method === "GET") {
      if (!id) return json(starterCatalog);
      return new Response((await starterZip(id)) as BodyInit, {
        headers: {
          "content-type": "application/zip",
          "content-disposition": `attachment; filename="rakit-${id}-starter.zip"`,
        },
      });
    }
    if (root === "projects") {
      if (!id && method === "GET")
        return json(
          listProjects(user.id).map((p) => ({
            ...p,
            taskCount: tasks(p.id).length,
            doneCount: tasks(p.id).filter((t) => t.status === "done").length,
            docCount: new Set(docs(p.id).map((d) => d.kind)).size,
          })),
        );
      if (!id && method === "POST")
        return json(createProject(user.id, await body(request)), 201);
      if (id === "import" && method === "POST")
        return json(importBackup(user.id, await body(request)), 201);
      requireValue(id, "Project ID wajib diisi.");
      project(user.id, id); // Ownership check before every project operation.
      if (!action && method === "GET") return json(workspace(user.id, id));
      if (!action && method === "PATCH") {
        const data = await body(request);
        const old = project(user.id, id);
        const updated = updateProject(user.id, id, data);
        if (updated.designHtml && updated.designHtml !== old.designHtml)
          saveDoc(
            id,
            "design",
            docs(id).find((d) => d.kind === "design")?.content ||
              "# Manual design prototype\n\nHTML/CSS prototype; implementation and verification remain pending.",
            "manual",
            updated.designHtml,
          );
        return json(updated);
      }
      if (!action && method === "DELETE") {
        requireValue(
          !busy.has(id),
          "Tunggu generasi selesai sebelum menghapus project.",
          409,
        );
        db()
          .prepare("DELETE FROM projects WHERE id=? AND user_id=?")
          .run(id, user.id);
        return json({ ok: true });
      }
      if (action === "next" && method === "GET") return json(nextTask(id));
      if (action === "history" && method === "GET")
        return json(
          db()
            .prepare(
              "SELECT * FROM task_events WHERE project_id=? ORDER BY rowid DESC LIMIT 1000",
            )
            .all(id),
        );
      if (action === "agent" && method === "GET")
        return json({
          prompt: agentPrompt(workspace(user.id, id)),
          next: nextTask(id),
        });
      if (action === "tasks" && !sub && method === "POST") {
        const input = z
          .object({ tasks: z.unknown() })
          .parse(await body(request));
        return json(importTasks(id, input.tasks));
      }
      if (action === "tasks" && sub && method === "PATCH") {
        const input = z
          .object({
            action: z.enum(["start", "complete", "fail", "reset"]),
            note: z.string().max(10000).default(""),
            reopen: z.boolean().default(false),
          })
          .parse(await body(request));
        return json(
          taskAction(id, sub, input.action, input.note, input.reopen),
        );
      }
      if (action === "docs" && method === "POST") {
        const input = z
          .object({
            kind: z.enum(["prd", "design", "architecture", "qa", "handover"]),
            content: z.string().trim().min(1).max(300000),
          })
          .parse(await body(request));
        return json(saveDoc(id, input.kind, input.content));
      }
      if (action === "references") {
        if (sub && method === "DELETE") {
          db()
            .prepare("DELETE FROM refs WHERE id=? AND project_id=?")
            .run(sub, id);
          return json({ ok: true });
        }
        if (method === "POST") {
          const input = z
            .object({
              name: z.string().trim().min(1).max(200),
              type: z.string().max(100),
              text: z.string().max(100000).default(""),
              data: z.string().max(4000000).default(""),
            })
            .parse(await body(request));
          requireValue(
            workspace(user.id, id).references.length < 30,
            "Maksimal 30 referensi per project.",
          );
          if (input.data) {
            const document = [
              "application/pdf",
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            ].includes(input.type);
            requireValue(
              document ||
                ["image/png", "image/jpeg", "image/webp"].includes(input.type),
              "File harus PNG, JPEG, WebP, PDF, atau DOCX.",
            );
            requireValue(
              new RegExp(`^data:${input.type};base64,[A-Za-z0-9+/=]+$`).test(
                input.data,
              ),
              "Data gambar tidak valid.",
            );
            const binary = Buffer.from(input.data.split(",")[1], "base64");
            requireValue(binary.length <= 2_500_000, "Gambar maksimal 2.5 MB.");
            if (document) {
              input.text = await extractDocument(input.type, binary);
              input.data = "";
            } else {
              const signature =
                input.type === "image/png"
                  ? binary
                      .subarray(0, 8)
                      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
                  : input.type === "image/jpeg"
                    ? binary[0] === 255 && binary[1] === 216
                    : binary.subarray(0, 4).toString() === "RIFF" &&
                      binary.subarray(8, 12).toString() === "WEBP";
              requireValue(
                signature,
                "Isi file tidak cocok dengan tipe gambar.",
              );
            }
          } else requireValue(input.text.trim(), "Referensi teks kosong.");
          const ref = { ...input, id: uid(), createdAt: timestamp() };
          db()
            .prepare("INSERT INTO refs VALUES(?,?,?)")
            .run(ref.id, id, JSON.stringify(ref));
          return json(ref, 201);
        }
      }
      if (action === "prompt" && method === "POST") {
        const input = generationInput.parse(await body(request));
        return json(
          makePrompt(
            input.stage,
            workspace(user.id, id),
            input.instruction,
            input.includeImages,
          ),
        );
      }
      if (action === "apply" && method === "POST") {
        const input = z
          .object({
            stage: stageSchema,
            text: z.string().max(400000),
            instruction: z.string().max(30000).default(""),
          })
          .parse(await body(request));
        requireValue(
          !busy.has(id),
          "Project sedang menghasilkan artifact.",
          409,
        );
        if (input.stage === "chat" && input.instruction)
          addChat(id, "user", input.instruction);
        artifact(user.id, id, input.stage, input.text, "manual import");
        return json(workspace(user.id, id));
      }
      if (action === "generate" && method === "POST") {
        const input = generationInput.parse(await body(request));
        requireValue(
          !busy.has(id),
          "Ada generasi lain untuk project ini. Tunggu selesai.",
          409,
        );
        const settings = JSON.parse(
          (
            db()
              .prepare("SELECT settings FROM users WHERE id=?")
              .get(user.id) as { settings: string }
          ).settings,
        );
        const providerId =
          input.providerId || settings.stageProviders?.[input.stage];
        requireValue(
          providerId,
          "Pilih model di Pengaturan, atau gunakan mode manual.",
        );
        const provider = modelForRequest(providerId);
        const ws = workspace(user.id, id);
        if (input.stage === "tasks")
          requireValue(
            ws.docs.some((d) => d.kind === "prd"),
            "Buat atau impor PRD sebelum menghasilkan task.",
          );
        const prompt = makePrompt(
          input.stage,
          ws,
          input.instruction,
          input.includeImages,
        );
        busy.add(id);
        const start = Date.now();
        try {
          const result = await callModel(
            provider,
            prompt.system,
            prompt.messages,
            request.signal,
          );
          recordUsage(id, {
            stage: input.stage,
            provider: provider.name,
            model: provider.model,
            inputTokens: result.inputTokens,
            outputTokens: result.outputTokens,
            durationMs: Date.now() - start,
          });
          if (request.signal.aborted)
            throw new AppError(
              499,
              "Generasi dibatalkan sebelum artifact disimpan.",
            );
          if (input.stage === "chat")
            addChat(id, "user", input.instruction || "Diskusikan proyek ini.");
          try {
            artifact(
              user.id,
              id,
              input.stage,
              result.text,
              `${provider.name} / ${provider.model}`,
            );
          } catch (error) {
            if (error instanceof AppError && error.status === 422)
              return json(
                {
                  error: error.message,
                  rawOutput: result.text,
                  recoverable: true,
                },
                422,
              );
            throw error;
          }
          return json(workspace(user.id, id));
        } finally {
          busy.delete(id);
        }
      }
      if (action === "compare" && method === "POST") {
        const input = z
          .object({
            providerIds: z.array(z.string().max(100)).min(2).max(4),
            instruction: z.string().trim().min(1).max(30000),
            includeImages: z.boolean().default(false),
          })
          .parse(await body(request));
        requireValue(
          new Set(input.providerIds).size === input.providerIds.length,
          "Pilih model yang berbeda.",
        );
        requireValue(
          !busy.has(id),
          "Ada generasi lain untuk project ini.",
          409,
        );
        const models = input.providerIds.map((modelId) =>
          modelForRequest(modelId),
        );
        const prompt = makePrompt(
          "chat",
          workspace(user.id, id),
          input.instruction,
          input.includeImages,
        );
        busy.add(id);
        try {
          const results = await Promise.allSettled(
            models.map(async (model) => {
              const start = Date.now();
              const result = await callModel(
                model,
                prompt.system,
                prompt.messages,
                request.signal,
              );
              recordUsage(id, {
                stage: "chat",
                provider: model.name,
                model: model.model,
                inputTokens: result.inputTokens,
                outputTokens: result.outputTokens,
                durationMs: Date.now() - start,
              });
              return result;
            }),
          );
          if (request.signal.aborted)
            throw new AppError(499, "Perbandingan model dibatalkan.");
          const errors: string[] = [];
          addChat(id, "user", input.instruction);
          results.forEach((result, i) => {
            if (result.status === "fulfilled")
              addChat(
                id,
                "assistant",
                result.value.text,
                `${models[i].name} / ${models[i].model}`,
              );
            else {
              const message =
                result.reason instanceof AppError
                  ? result.reason.message
                  : "Request gagal.";
              errors.push(`${models[i].name}: ${message}`);
              addChat(
                id,
                "assistant",
                `**Request model gagal.** ${message}`,
                models[i].name + " (gagal)",
              );
            }
          });
          return json({ workspace: workspace(user.id, id), errors });
        } finally {
          busy.delete(id);
        }
      }
      if (action === "export" && method === "GET") {
        const format = url.searchParams.get("format") || "zip";
        const ws = workspace(user.id, id);
        const basename =
          ws.project.name.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 80) ||
          "project";
        if (format === "json")
          return json(backup(user.id, id), 200, {
            "content-disposition": `attachment; filename="${basename}.json"`,
          });
        if (format === "md")
          return new Response(markdownBundle(ws), {
            headers: {
              "content-type": "text/markdown; charset=utf-8",
              "content-disposition": `attachment; filename="${basename}.md"`,
            },
          });
        if (format === "pdf")
          return new Response((await pdfBundle(ws)) as BodyInit, {
            headers: {
              "content-type": "application/pdf",
              "content-disposition": `attachment; filename="${basename}.pdf"`,
            },
          });
        requireValue(format === "zip", "Format ekspor tidak didukung.");
        return new Response((await zipBundle(user.id, id)) as BodyInit, {
          headers: {
            "content-type": "application/zip",
            "content-disposition": `attachment; filename="${basename}-handoff.zip"`,
          },
        });
      }
    }
    throw new AppError(404, "Endpoint tidak ditemukan.");
  } catch (error) {
    if (error instanceof ZodError)
      return json(
        {
          error: error.issues
            .map((i) => `${i.path.join(".") || "input"}: ${i.message}`)
            .slice(0, 8)
            .join("; "),
        },
        400,
      );
    if (error instanceof AppError)
      return json({ error: error.message }, error.status);
    // Avoid printing credentials, request bodies, or upstream contents to logs.
    console.error(
      "[rakit] Internal request failure:",
      error instanceof Error ? error.name : "unknown",
    );
    return json(
      {
        error:
          "Terjadi kesalahan internal. Coba lagi; data yang tersimpan tetap tersedia.",
      },
      500,
    );
  }
}
export async function handleApi(request: Request): Promise<Response> {
  const response = await routeApi(request);
  response.headers.set("cache-control", "no-store");
  response.headers.set("x-content-type-options", "nosniff");
  response.headers.set("referrer-policy", "no-referrer");
  return response;
}
