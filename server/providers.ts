import { z } from "zod";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { db, seal, uid, unseal } from "./db";
import { AppError, requireValue } from "./errors";
import type { Provider } from "../lib/types";
import { assertLocalOwner, callLocalAgent } from "./local-agents";

export const providerSchema = z.object({
  id: z.string().max(100).optional(),
  name: z.string().trim().min(1).max(100),
  type: z.enum(["openai", "anthropic", "gemini", "compatible", "ollama"]),
  model: z.string().trim().min(1).max(150),
  baseUrl: z.string().url().max(500),
  maxTokens: z.number().int().min(64).max(64000).default(8192),
  temperature: z.number().min(0).max(2).default(0.5),
  apiKey: z.string().max(5000).optional(),
  clearKey: z.boolean().optional(),
  apiStyle: z.enum(["responses", "chat"]).default("chat"),
  tokenField: z
    .enum(["max_tokens", "max_completion_tokens"])
    .default("max_tokens"),
  anthropicVersion: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .default("2026-10-21"),
  workspaceId: z.string().max(150).optional(),
  extraBody: z.record(z.string(), z.unknown()).default({}),
  localAgent: z.enum(["codex", "claude-code"]).optional(),
});
export function listProviders(userId: string): Provider[] {
  return (
    db()
      .prepare(
        "SELECT id,config,secret FROM providers WHERE user_id=? ORDER BY rowid",
      )
      .all(userId) as { id: string; config: string; secret: string }[]
  ).map((r) => ({ ...JSON.parse(r.config), id: r.id, hasKey: !!r.secret }));
}
export function getProvider(userId: string, id: string): Provider {
  const row = db()
    .prepare("SELECT id,config,secret FROM providers WHERE id=? AND user_id=?")
    .get(id, userId) as
    | { id: string; config: string; secret: string }
    | undefined;
  requireValue(
    row,
    "Pilih dan konfigurasi model terlebih dahulu di Pengaturan.",
    400,
  );
  const config = JSON.parse(row.config);
  if (config.localAgent) assertLocalOwner(userId);
  return { ...config, id: row.id, apiKey: unseal(row.secret),
    ...(config.localAgent ? { localOwnerId: userId } : {}) };
}
export function saveProvider(userId: string, raw: unknown) {
  const parsed = providerSchema.parse(raw);
  const { apiKey, clearKey, ...config } = parsed;
  if (config.localAgent) {
    assertLocalOwner(userId);
    requireValue(!apiKey && !Object.keys(config.extraBody).length,
      "Koneksi subscription memakai login CLI resmi, tanpa key atau parameter API.");
    requireValue(config.type === (config.localAgent === "codex" ? "openai" : "anthropic"),
      "Provider subscription tidak sesuai dengan CLI.");
    requireValue(config.baseUrl === "http://localhost", "Base URL koneksi CLI harus http://localhost.");
  }
  const id = config.id || uid();
  const existing = db()
    .prepare("SELECT user_id,secret FROM providers WHERE id=?")
    .get(id) as { user_id: string; secret: string } | undefined;
  requireValue(
    !existing || existing.user_id === userId,
    "Provider tidak ditemukan.",
    404,
  );
  const url = new URL(config.baseUrl);
  requireValue(
    ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash,
    "Base URL harus HTTP(S) tanpa credential, query atau fragment.",
  );
  const forbidden = [
    "model",
    "messages",
    "input",
    "instructions",
    "system",
    "stream",
    "tools",
    "tool_choice",
    "store",
    "contents",
    "systemInstruction",
  ];
  requireValue(
    !Object.keys(config.extraBody).some((key) => forbidden.includes(key)),
    "Extra parameters tidak boleh mengganti model, pesan, tools atau instruksi.",
  );
  const secret = config.localAgent || clearKey ? "" : apiKey ? seal(apiKey) : existing?.secret || "";
  db()
    .prepare(
      "INSERT INTO providers VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET config=excluded.config,secret=excluded.secret",
    )
    .run(id, userId, JSON.stringify({ ...config, id }), secret);
  return listProviders(userId).find((p) => p.id === id)!;
}
export type Message = {
  role: "user" | "assistant";
  content: string;
  images?: { mime: string; base64: string }[];
};
export type ModelResult = {
  text: string;
  inputTokens: number;
  outputTokens: number;
};
type RequestSpec = {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
};
export function buildModelRequest(
  provider: Provider,
  system: string,
  messages: Message[],
): RequestSpec {
  const base = provider.baseUrl.replace(/\/+$/, "");
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  const extra = provider.extraBody || {};
  if (provider.type === "anthropic") {
    if (provider.apiKey) headers["x-api-key"] = provider.apiKey;
    headers["anthropic-version"] = provider.anthropicVersion || "2026-10-21";
    if (provider.workspaceId)
      headers["anthropic-workspace-id"] = provider.workspaceId;
    return {
      url: `${base}/messages`,
      headers,
      body: {
        ...extra,
        model: provider.model,
        max_tokens: provider.maxTokens,
        system,
        messages: messages.map((m) => ({
          role: m.role,
          content: [
            { type: "text", text: m.content },
            ...(m.images || []).map((i) => ({
              type: "image",
              source: { type: "base64", media_type: i.mime, data: i.base64 },
            })),
          ],
        })),
      },
    };
  }
  if (provider.type === "gemini") {
    if (provider.apiKey) headers["x-goog-api-key"] = provider.apiKey;
    return {
      url: `${base}/models/${encodeURIComponent(provider.model.replace(/^models\//, ""))}:generateContent`,
      headers,
      body: {
        ...extra,
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [
            { text: m.content },
            ...(m.images || []).map((i) => ({
              inlineData: { mimeType: i.mime, data: i.base64 },
            })),
          ],
        })),
        generationConfig: {
          maxOutputTokens: provider.maxTokens,
          ...((extra.generationConfig || {}) as object),
        },
      },
    };
  }
  if (provider.apiKey) headers.authorization = `Bearer ${provider.apiKey}`;
  if (provider.type === "ollama") {
    return {
      url: `${base}/api/chat`,
      headers,
      body: {
        ...extra,
        model: provider.model,
        stream: false,
        messages: [
          { role: "system", content: system },
          ...messages.map((m) => ({
            role: m.role,
            content: m.content,
            ...(m.images?.length
              ? { images: m.images.map((i) => i.base64) }
              : {}),
          })),
        ],
        options: {
          num_predict: provider.maxTokens,
          temperature: provider.temperature,
          ...((extra.options || {}) as object),
        },
      },
    };
  }
  if (provider.apiStyle === "responses") {
    return {
      url: `${base}/responses`,
      headers,
      body: {
        ...extra,
        model: provider.model,
        instructions: system,
        store: false,
        max_output_tokens: provider.maxTokens,
        input: messages.map((m) => ({
          role: m.role,
          content: [
            {
              type: m.role === "assistant" ? "output_text" : "input_text",
              text: m.content,
            },
            ...(m.images || []).map((i) => ({
              type: "input_image",
              image_url: `data:${i.mime};base64,${i.base64}`,
            })),
          ],
        })),
      },
    };
  }
  return {
    url: `${base}/chat/completions`,
    headers,
    body: {
      ...extra,
      model: provider.model,
      stream: false,
      [provider.tokenField || "max_tokens"]: provider.maxTokens,
      messages: [
        { role: "system", content: system },
        ...messages.map((m) => ({
          role: m.role,
          content: m.images?.length
            ? [
                { type: "text", text: m.content },
                ...m.images.map((i) => ({
                  type: "image_url",
                  image_url: { url: `data:${i.mime};base64,${i.base64}` },
                })),
              ]
            : m.content,
        })),
      ],
    },
  };
}
function privateAddress(address: string) {
  return (
    /^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.)/.test(
      address,
    ) || /^(::1$|fc|fd|fe80:|::ffff:)/i.test(address)
  );
}
export async function validateEndpoint(url: string) {
  const parsed = new URL(url);
  const trusted = (
    process.env.RAKIT_LOCAL_PROVIDER_HOSTS ||
    "localhost,127.0.0.1,[::1],host.docker.internal"
  )
    .split(",")
    .map((s) => s.trim());
  if (trusted.includes(parsed.hostname)) return;
  requireValue(
    parsed.protocol === "https:",
    "Endpoint publik harus HTTPS. Host HTTP lokal perlu ada di RAKIT_LOCAL_PROVIDER_HOSTS.",
  );
  const addresses = isIP(parsed.hostname)
    ? [{ address: parsed.hostname }]
    : await lookup(parsed.hostname, { all: true });
  requireValue(
    addresses.length && addresses.every((x) => !privateAddress(x.address)),
    "Alamat privat/metadata hanya boleh dipakai setelah host diizinkan oleh pemilik server.",
  );
}
export function readModelResult(provider: Provider, json: any): ModelResult {
  let text = "";
  let inputTokens = 0;
  let outputTokens = 0;
  if (provider.type === "anthropic") {
    requireValue(
      json.stop_reason !== "max_tokens",
      "Output model terpotong. Naikkan batas output token dan coba ulang.",
      502,
    );
    text = (json.content || [])
      .filter((c: any) => c.type === "text")
      .map((c: any) => c.text)
      .join("\n");
    inputTokens = json.usage?.input_tokens || 0;
    outputTokens = json.usage?.output_tokens || 0;
  } else if (provider.type === "gemini") {
    requireValue(
      json.candidates?.[0]?.finishReason !== "MAX_TOKENS",
      "Output model terpotong. Naikkan batas output token.",
      502,
    );
    text = (json.candidates?.[0]?.content?.parts || [])
      .filter((p: any) => !p.thought)
      .map((p: any) => p.text || "")
      .join("");
    inputTokens = json.usageMetadata?.promptTokenCount || 0;
    outputTokens = json.usageMetadata?.candidatesTokenCount || 0;
  } else if (provider.type === "ollama") {
    requireValue(
      json.done_reason !== "length",
      "Output model lokal terpotong. Naikkan batas output token.",
      502,
    );
    text = json.message?.content || "";
    inputTokens = json.prompt_eval_count || 0;
    outputTokens = json.eval_count || 0;
  } else if (provider.apiStyle === "responses") {
    requireValue(
      json.status !== "incomplete" && json.status !== "failed",
      "Respons model belum lengkap. Periksa parameter dan batas token.",
      502,
    );
    text =
      json.output_text ||
      (json.output || [])
        .flatMap((o: any) => o.content || [])
        .filter((c: any) => c.type === "output_text")
        .map((c: any) => c.text)
        .join("\n");
    inputTokens = json.usage?.input_tokens || 0;
    outputTokens = json.usage?.output_tokens || 0;
  } else {
    requireValue(
      json.choices?.[0]?.finish_reason !== "length",
      "Output model terpotong. Naikkan batas output token.",
      502,
    );
    text = json.choices?.[0]?.message?.content || "";
    inputTokens = json.usage?.prompt_tokens || 0;
    outputTokens = json.usage?.completion_tokens || 0;
  }
  requireValue(
    typeof text === "string" && text.trim(),
    "Model tidak mengembalikan teks. Periksa dukungan model, safety filter, dan parameter.",
    502,
  );
  return { text, inputTokens, outputTokens };
}
export async function callModel(
  provider: Provider,
  system: string,
  messages: Message[],
  signal?: AbortSignal,
  transport: typeof fetch = fetch,
): Promise<ModelResult> {
  if (provider.localAgent) return callLocalAgent(provider, system, messages, signal);
  const spec = buildModelRequest(provider, system, messages);
  if (transport === fetch) await validateEndpoint(spec.url);
  const timeout = AbortSignal.timeout(180_000);
  let response: Response;
  try {
    response = await transport(spec.url, {
      method: "POST",
      headers: spec.headers,
      body: JSON.stringify(spec.body),
      redirect: "error",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (error) {
    if (signal?.aborted) throw new AppError(499, "Generasi dibatalkan.");
    throw new AppError(
      502,
      timeout.aborted
        ? "Model belum merespons dalam 3 menit. Coba model atau batas output lain."
        : "Tidak dapat terhubung ke provider. Periksa base URL dan server model lokal.",
    );
  }
  if (!response.ok) {
    // Never echo upstream bodies: they may contain submitted context or credentials.
    throw new AppError(
      502,
      `Provider mengembalikan HTTP ${response.status}. ${response.status === 401 || response.status === 403 ? "Periksa API key dan akses model." : response.status === 429 ? "Kuota/rate limit tercapai." : "Periksa nama model, base URL, token limit, dan parameter tambahan."}`,
    );
  }
  const reader = response.body?.getReader();
  requireValue(reader, "Respons provider kosong.", 502);
  let buffer = "";
  const decoder = new TextDecoder();
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    buffer += decoder.decode(chunk.value, { stream: true });
    if (buffer.length > 4_000_000) {
      await reader.cancel();
      throw new AppError(502, "Respons provider terlalu besar.");
    }
  }
  buffer += decoder.decode();
  try {
    return readModelResult(provider, JSON.parse(buffer));
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(502, "Respons provider bukan JSON yang valid.");
  }
}
