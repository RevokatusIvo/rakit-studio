import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { closeDb, db } from "../server/db";
import { saveProvider, getProvider, listProviders } from "../server/providers";
import { handleApi } from "../server/api";
import { agentArguments, agentEnvironment, agentStatus, assertLocalOwner, assertLocalRequest,
  callLocalAgent, parseAgentResult, type AgentRunner } from "../server/local-agents";

let folder: string;
before(() => {
  folder = mkdtempSync(path.join(tmpdir(), "rakit-subscription-test-"));
  process.env.RAKIT_DATA_DIR = folder;
  process.env.RAKIT_LOCAL_SUBSCRIPTIONS = "true";
  db().prepare("INSERT INTO users VALUES(?,?,?,?,?)").run("owner", "owner@example.test", "Owner", "fake", "{}");
  db().prepare("INSERT INTO users VALUES(?,?,?,?,?)").run("other", "other@example.test", "Other", "fake", "{}");
});
after(() => { closeDb(); rmSync(folder, { recursive: true, force: true }); });
const config = { name: "ChatGPT subscription", type: "openai", model: "default", baseUrl: "http://localhost", localAgent: "codex" };
const result = [JSON.stringify({ type: "item.completed", item: { type: "agent_message", text: "# Fixture PRD" } }),
  JSON.stringify({ type: "turn.completed", usage: { input_tokens: 12, output_tokens: 8 } })].join("\n");
const fixture: AgentRunner = async (agent, args) => args.includes("status")
  ? { code: 0, stdout: agent === "codex" ? "" : JSON.stringify({ loggedIn: true, authMethod: "claude.ai" }), stderr: agent === "codex" ? "Logged in using ChatGPT" : "" }
  : { code: 0, stdout: agent === "codex" ? result : JSON.stringify({ type: "result", subtype: "success", result: "# Fixture PRD", usage: { input_tokens: 12, output_tokens: 8 } }), stderr: "" };

test("Subscription gates reject disabled connector, non-owner, remote and missing/cross origin", async () => {
  process.env.RAKIT_LOCAL_SUBSCRIPTIONS = "false";
  assert.throws(() => assertLocalOwner("owner"));
  process.env.RAKIT_LOCAL_SUBSCRIPTIONS = "true";
  assert.throws(() => assertLocalOwner("other"));
  for (const [url, origin] of [["https://remote.test/api/subscriptions", "https://remote.test"],
    ["http://localhost:3000/api/subscriptions", "https://evil.test"], ["http://localhost:3000/api/subscriptions", ""]]) {
    assert.throws(() => assertLocalRequest(new Request(url, { headers: { origin } })));
  }
  assert.doesNotThrow(() => assertLocalRequest(new Request("http://127.0.0.1:3000/api/subscriptions", { headers: { origin: "http://127.0.0.1:3000" } })));
  const anon = await handleApi(new Request("http://localhost:3000/api/subscriptions", { method: "POST", headers: { origin: "http://localhost:3000" } }));
  assert.equal(anon.status, 401);
});
test("Subscription provider ownership, type and credentials fail closed", () => {
  assert.throws(() => saveProvider("other", config));
  assert.throws(() => saveProvider("owner", { ...config, type: "anthropic" }));
  assert.throws(() => saveProvider("owner", { ...config, apiKey: "FAKE-SECRET" }));
  assert.throws(() => saveProvider("owner", { ...config, baseUrl: "https://evil.test" }));
  const saved = saveProvider("owner", { ...config, localOwnerId: "other" });
  assert.equal(getProvider("owner", saved.id).localOwnerId, "owner");
  assert.equal(listProviders("owner")[0].localOwnerId, undefined);
  assert.equal(saved.hasKey, false);
  assert.throws(() => getProvider("other", saved.id));
});
test("API-key-only login cannot be mistaken for subscription, status never exposes CLI output", async () => {
  for (const agent of ["codex", "claude-code"] as const) {
    const status = await agentStatus(agent, async () => ({ code: 0, stdout: '{"loggedIn":true,"authMethod":"api_key","apiKey":"FAKE-SECRET"}', stderr: "Logged in using API key FAKE-SECRET" }));
    assert.equal(status.ready, false);
    assert.ok(!JSON.stringify(status).includes("FAKE-SECRET"));
    assert.equal((await agentStatus(agent, fixture)).ready, true);
  }
});
test("Both native CLI outputs drive planning, preserve errors, reject partial/image responses", async () => {
  for (const localAgent of ["codex", "claude-code"] as const) {
    const p = { ...saveProvider("owner", { ...config, type: localAgent === "codex" ? "openai" : "anthropic", localAgent }), localOwnerId: "owner" };
    let received = "";
    const runner: AgentRunner = async (a, args, input) => { if (!args.includes("status")) received = input; return fixture(a, args, input); };
    assert.deepEqual(await callLocalAgent(p, "PRD rules", [{ role: "user", content: "fixture brief $() & %" }], undefined, runner),
      { text: "# Fixture PRD", inputTokens: 12, outputTokens: 8 });
    assert.ok(received.includes("PRD rules") && received.includes("fixture brief $() & %"));
    await assert.rejects(callLocalAgent(p, "", [{ role: "user", content: "", images: [{ mime: "image/png", base64: "fake" }] }], undefined, fixture));
    await assert.rejects(callLocalAgent(p, "", [], undefined, async (a, args, input) => args.includes("status") ? fixture(a, args, input) : { code: 1, stdout: "FAKE-SECRET", stderr: "FAKE-SECRET" }), error => !(error as Error).message.includes("FAKE-SECRET"));
  }
  assert.throws(() => parseAgentResult("codex", result.split("\n")[0]));
  assert.throws(() => parseAgentResult("codex", result + '\n{"type":"turn.failed"}'));
  assert.throws(() => parseAgentResult("claude-code", '{"type":"result","subtype":"error_max_turns","result":"partial"}'));
});
test("Agent command arguments disable tools/config and credential env never falls back to paid API", () => {
  const claude = agentArguments("claude-code", "default");
  assert.equal(claude[claude.indexOf("--tools") + 1], "");
  assert.ok(claude.includes("--strict-mcp-config") && claude.includes("--no-session-persistence"));
  const codex = agentArguments("codex", "default");
  assert.ok(codex.includes("--ignore-user-config") && codex.includes("features.shell_tool=false"));
  assert.ok(!codex.includes("--model"));
  process.env.OPENAI_API_KEY = "FAKE-SECRET";
  process.env.ANTHROPIC_API_KEY = "FAKE-SECRET";
  process.env.CLAUDE_CODE_OAUTH_TOKEN = "FAKE-SECRET";
  const env = agentEnvironment();
  assert.equal(env.OPENAI_API_KEY, undefined);
  assert.equal(env.ANTHROPIC_API_KEY, undefined);
  assert.equal(env.CLAUDE_CODE_OAUTH_TOKEN, undefined);
  delete process.env.OPENAI_API_KEY; delete process.env.ANTHROPIC_API_KEY; delete process.env.CLAUDE_CODE_OAUTH_TOKEN;
});
