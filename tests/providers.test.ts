import test from "node:test";
import assert from "node:assert/strict";
import {
  buildModelRequest,
  callModel,
  readModelResult,
  validateEndpoint,
} from "../server/providers";
import type { Provider } from "../lib/types";

const provider = (
  type: Provider["type"],
  extra: Partial<Provider> = {},
): Provider => ({
  id: "test",
  name: "Protocol fixture",
  type,
  model: "fixture-model",
  baseUrl: "https://fixture.invalid/v1",
  maxTokens: 2048,
  temperature: 0.4,
  apiKey: "FAKE-TEST-KEY-NEVER-LIVE",
  ...extra,
});
const messages = [
  {
    role: "user" as const,
    content: "Project brief",
    images: [{ mime: "image/png", base64: "ZmFrZQ==" }],
  },
];

test("Anthropic uses native messages, version header, system and image blocks", () => {
  const request = buildModelRequest(
    provider("anthropic", { workspaceId: "fixture-workspace" }),
    "system",
    messages,
  );
  assert.equal(request.url, "https://fixture.invalid/v1/messages");
  assert.equal(request.headers["x-api-key"], "FAKE-TEST-KEY-NEVER-LIVE");
  assert.equal(request.headers["anthropic-version"], "2026-10-21");
  assert.equal(request.headers["anthropic-workspace-id"], "fixture-workspace");
  assert.equal(request.body.system, "system");
  assert.equal(
    (request.body.messages as any[])[0].content[1].source.media_type,
    "image/png",
  );
  const result = readModelResult(provider("anthropic"), {
    content: [
      { type: "thinking", thinking: "private" },
      { type: "text", text: "PRD" },
    ],
    stop_reason: "end_turn",
    usage: { input_tokens: 12, output_tokens: 22 },
  });
  assert.deepEqual(result, { text: "PRD", inputTokens: 12, outputTokens: 22 });
});
test("Gemini maps assistant to model and preserves inline image data", () => {
  const request = buildModelRequest(
    provider("gemini", {
      baseUrl: "https://fixture.invalid/v1beta",
      model: "models/custom",
    }),
    "rules",
    [...messages, { role: "assistant", content: "prior" }],
  );
  assert.match(request.url, /\/models\/custom:generateContent$/);
  assert.equal(request.headers["x-goog-api-key"], "FAKE-TEST-KEY-NEVER-LIVE");
  assert.equal((request.body.contents as any[])[1].role, "model");
  assert.equal(
    (request.body.contents as any[])[0].parts[1].inlineData.data,
    "ZmFrZQ==",
  );
  assert.equal(
    readModelResult(provider("gemini"), {
      candidates: [
        {
          content: {
            parts: [{ text: "hidden", thought: true }, { text: "visible" }],
          },
          finishReason: "STOP",
        },
      ],
      usageMetadata: { promptTokenCount: 3, candidatesTokenCount: 4 },
    }).text,
    "visible",
  );
});
test("OpenAI Responses uses instructions, no storage and correct content types", () => {
  const p = provider("openai", {
    apiStyle: "responses",
    extraBody: { reasoning: { effort: "low" } },
  });
  const request = buildModelRequest(p, "instructions", messages);
  assert.match(request.url, /\/responses$/);
  assert.equal(request.body.store, false);
  assert.equal(request.body.max_output_tokens, 2048);
  assert.equal((request.body.input as any[])[0].content[1].type, "input_image");
  assert.deepEqual(
    readModelResult(p, {
      status: "completed",
      output: [{ content: [{ type: "output_text", text: "Answer" }] }],
      usage: { input_tokens: 2, output_tokens: 5 },
    }),
    { text: "Answer", inputTokens: 2, outputTokens: 5 },
  );
});
test("Compatible API supports custom model, base URL and completion token field", () => {
  const p = provider("compatible", {
    baseUrl: "https://gateway.invalid/custom/v1/",
    model: "vendor/model",
    tokenField: "max_completion_tokens",
  });
  const r = buildModelRequest(p, "rules", messages);
  assert.equal(r.url, "https://gateway.invalid/custom/v1/chat/completions");
  assert.equal(r.body.model, "vendor/model");
  assert.equal(r.body.max_completion_tokens, 2048);
  assert.equal((r.body.messages as any[])[1].content[1].type, "image_url");
  assert.equal(
    readModelResult(p, {
      choices: [{ message: { content: "OK" }, finish_reason: "stop" }],
    }).text,
    "OK",
  );
});
test("Ollama disables streaming and maps local image/options protocol", () => {
  const p = provider("ollama", {
    baseUrl: "http://localhost:11434",
    apiKey: "",
  });
  const r = buildModelRequest(p, "rules", messages);
  assert.equal(r.url, "http://localhost:11434/api/chat");
  assert.equal(r.body.stream, false);
  assert.equal((r.body.messages as any[])[1].images[0], "ZmFrZQ==");
  assert.equal((r.body.options as any).num_predict, 2048);
  assert.equal(r.headers.authorization, undefined);
  assert.deepEqual(
    readModelResult(p, {
      message: { content: "Local result" },
      prompt_eval_count: 11,
      eval_count: 8,
    }),
    { text: "Local result", inputTokens: 11, outputTokens: 8 },
  );
});
test("Truncated, blocked and empty model output are rejected instead of saved", () => {
  for (const [p, data] of [
    [
      provider("anthropic"),
      {
        stop_reason: "max_tokens",
        content: [{ type: "text", text: "partial" }],
      },
    ],
    [provider("gemini"), { candidates: [{ finishReason: "MAX_TOKENS" }] }],
    [provider("openai", { apiStyle: "responses" }), { status: "incomplete" }],
    [provider("compatible"), { choices: [{ finish_reason: "length" }] }],
    [provider("ollama"), { message: { content: "" } }],
  ] as [Provider, unknown][])
    assert.throws(() => readModelResult(p, data));
});
test("HTTP adapter handles response and usage using an isolated fake transport", async () => {
  let submitted: any;
  const transport = (async (_url: any, options: any) => {
    submitted = JSON.parse(options.body);
    return Response.json({
      choices: [
        {
          message: { content: "Generated specification" },
          finish_reason: "stop",
        },
      ],
      usage: { prompt_tokens: 9, completion_tokens: 12 },
    });
  }) as typeof fetch;
  const result = await callModel(
    provider("compatible"),
    "rules",
    [{ role: "user", content: "Brief" }],
    undefined,
    transport,
  );
  assert.equal(submitted.messages[0].content, "rules");
  assert.equal(result.outputTokens, 12);
});
test("Provider errors never echo upstream secrets or prompt text", async () => {
  const transport = (async () =>
    new Response("FAKE-TEST-KEY-NEVER-LIVE confidential brief", {
      status: 401,
    })) as typeof fetch;
  await assert.rejects(
    callModel(provider("compatible"), "rules", messages, undefined, transport),
    (e: Error) => !e.message.includes("FAKE-TEST") && e.message.includes("401"),
  );
});
test("Network policy permits explicitly trusted local Ollama but rejects metadata and private networks", async () => {
  await validateEndpoint("http://127.0.0.1:11434/api/chat");
  await assert.rejects(
    validateEndpoint("http://169.254.169.254/latest/meta-data"),
  );
  await assert.rejects(validateEndpoint("https://10.0.0.1/v1"));
  await assert.rejects(validateEndpoint("https://[::ffff:127.0.0.1]/v1"));
});
