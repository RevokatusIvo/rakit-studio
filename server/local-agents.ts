import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import path from "node:path";
import { db } from "./db";
import { AppError, requireValue } from "./errors";
import type { LocalAgent, Provider } from "../lib/types";
import type { Message, ModelResult } from "./providers";

export function assertLocalOwner(userId: string) {
  requireValue(process.env.RAKIT_LOCAL_SUBSCRIPTIONS === "true",
    "Aktifkan RAKIT_LOCAL_SUBSCRIPTIONS=true lalu restart Rakit lokal.", 403);
  const owner = db().prepare("SELECT id FROM users ORDER BY rowid LIMIT 1").get() as { id: string } | undefined;
  requireValue(owner?.id === userId, "Subscription lokal hanya untuk pemilik pertama instance ini.", 403);
}
export function assertLocalRequest(request: Request) {
  const url = new URL(request.url);
  const local = (host: string) => ["localhost", "127.0.0.1", "[::1]"].includes(host);
  requireValue(local(url.hostname), "Konektor subscription hanya tersedia di localhost.", 403);
  const host = request.headers.get("host");
  requireValue(!host || local(new URL(`http://${host}`).hostname), "Host subscription harus localhost.", 403);
  requireValue(request.headers.get("origin") === url.origin,
    "Koneksi subscription memerlukan browser same-origin lokal.", 403);
}

// Only operator-controlled executables; no shell, command interpolation or paths from HTTP.
export function resolveAgent(agent: LocalAgent): { command: string; prefix: string[] } {
  const override = process.env[agent === "codex" ? "RAKIT_CODEX_BIN" : "RAKIT_CLAUDE_BIN"];
  const dirs = [...(process.env.PATH || "").split(path.delimiter),
    path.join(homedir(), ".local", "bin"),
    ...(process.env.APPDATA ? [path.join(process.env.APPDATA, "npm")] : [])];
  const name = agent === "codex" ? "codex" : "claude";
  const candidates = override ? [override] : dirs.flatMap(dir => [
    path.join(dir, process.platform === "win32" ? `${name}.exe` : name),
    ...(agent === "codex" && process.platform === "win32" ? [path.join(dir, "node_modules", "@openai", "codex", "node_modules", "@openai",
      `codex-win32-${process.arch}`, "vendor", process.arch === "arm64" ? "aarch64-pc-windows-msvc" : "x86_64-pc-windows-msvc", "bin", "codex.exe")] : []),
    ...(agent === "codex" ? [path.join(dir, "node_modules", "@openai", "codex", "bin", "codex.js")] : []),
  ]);
  for (const file of candidates) {
    if (!path.isAbsolute(file) || !existsSync(file) || /\.(cmd|bat|ps1)$/i.test(file)) continue;
    return /\.[cm]?js$/i.test(file)
      ? { command: process.execPath, prefix: [file] } : { command: file, prefix: [] };
  }
  throw new AppError(400, `${name} belum ditemukan. Install CLI resmi, login dari terminal, lalu periksa koneksi lagi.`);
}
export function agentEnvironment(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  // Do not silently spend an API balance or inherit parent agent sessions.
  for (const key of Object.keys(env)) {
    if (/^(OPENAI_|ANTHROPIC_|AZURE_|AWS_|GOOGLE_|GEMINI_|CLAUDE_CODE_USE_|CLAUDE_CODE_OAUTH|CODEX_API_KEY|CODEX_ACCESS_TOKEN|RAKIT_TOKEN|RAKIT_MASTER_KEY)/i.test(key)
      || key === "CLAUDECODE") delete env[key];
  }
  env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = "1";
  return env;
}
export type AgentRunner = (agent: LocalAgent, args: string[], input: string,
  signal?: AbortSignal) => Promise<{ code: number; stdout: string; stderr: string }>;
export const runAgent: AgentRunner = async (agent, args, input, signal) => {
  const binary = resolveAgent(agent);
  const cwd = mkdtempSync(path.join(tmpdir(), "rakit-planning-"));
  const timeout = AbortSignal.timeout(180_000);
  try {
    return await new Promise((resolve, reject) => {
      let stdout = "", stderr = "";
      const child = spawn(binary.command, [...binary.prefix, ...args], {
        cwd, env: agentEnvironment(), shell: false, windowsHide: true,
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        stdio: ["pipe", "pipe", "pipe"],
      });
      let oversized = false;
      child.stdout.on("data", chunk => {
        if (oversized) return;
        stdout += chunk.toString();
        if (Buffer.byteLength(stdout) > 4_000_000) { oversized = true; child.kill(); }
      });
      child.stderr.on("data", chunk => { if (stderr.length < 64000) stderr += chunk.toString(); });
      child.stdin.on("error", () => {});
      child.on("error", () => reject(new AppError(signal?.aborted ? 499 : 502,
        signal?.aborted ? "Generasi dibatalkan." : "CLI gagal dijalankan atau melewati batas 3 menit. Periksa instalasi/login CLI resmi.")));
      child.on("close", code => oversized
        ? reject(new AppError(502, "Output CLI terlalu besar."))
        : resolve({ code: code ?? 1, stdout, stderr }));
      child.stdin.end(input);
    });
  } finally { rmSync(cwd, { recursive: true, force: true }); }
};

export async function agentStatus(agent: LocalAgent, runner: AgentRunner = runAgent, signal?: AbortSignal) {
  try {
    const r = await runner(agent, agent === "codex" ? ["login", "status"] : ["auth", "status", "--json"], "", signal);
    let subscription = false;
    if (agent === "codex") subscription = r.code === 0 && /logged in using chatgpt/i.test(r.stdout + r.stderr);
    else {
      try {
        const value = JSON.parse(r.stdout);
        subscription = r.code === 0 && value.loggedIn === true && value.authMethod === "claude.ai";
      } catch { /* Fail closed for unknown CLI versions. */ }
    }
    return { agent, ready: subscription,
      message: subscription ? "Login subscription terdeteksi. Tombol Tes memeriksa generasi dan memakai kuota." : "Login subscription belum terdeteksi; jalankan perintah login di terminal.",
      loginCommand: agent === "codex" ? "codex login" : "claude auth login" };
  } catch {
    if (signal?.aborted) throw new AppError(499, "Generasi dibatalkan.");
    return { agent, ready: false, message: "CLI belum tersedia atau status belum bisa dibaca.",
      loginCommand: agent === "codex" ? "codex login" : "claude auth login" };
  }
}

export function agentArguments(agent: LocalAgent, model: string) {
  const selected = model === "default" ? [] : ["--model", model];
  return agent === "codex" ? ["exec", "--ignore-user-config", "--ignore-rules", "--ephemeral",
    "--skip-git-repo-check", "--sandbox", "read-only", "--json", "--color", "never",
    "-c", "features.shell_tool=false", "-c", "features.apply_patch_freeform=false",
    "-c", "features.multi_agent=false", "-c", "features.js_repl=false",
    "-c", "features.apps=false", "-c", "features.skills=false", "-c", "web_search=\"disabled\"",
    "-c", "features.plugins=false", "-c", "features.hooks=false",
    ...selected, "-"] : ["--print", "--output-format", "json", "--tools", "",
      "--restricted", "--strict-mcp-config", "--mcp-config", '{"mcpServers":{}}',
      "--setting-sources", "", "--settings", '{"disableAllHooks":true}',
      "--disable-slash-commands", "--no-chrome", "--no-session-persistence", ...selected];
}
export function parseAgentResult(agent: LocalAgent, stdout: string): ModelResult {
  try {
    if (agent === "claude-code") {
      const r = JSON.parse(stdout);
      requireValue(r.type === "result" && r.subtype === "success" && !r.is_error && typeof r.result === "string" && r.result.trim(),
        "Claude Code belum menghasilkan jawaban lengkap. Periksa model dan kuota subscription.", 502);
      return { text: r.result, inputTokens: r.usage?.input_tokens || 0, outputTokens: r.usage?.output_tokens || 0 };
    }
    const events = stdout.split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));
    requireValue(!events.some(e => e.type === "turn.failed" || e.type === "error"), "Codex gagal menyelesaikan generasi. Periksa login, model dan kuota.", 502);
    const done = events.find(e => e.type === "turn.completed");
    const text = events.filter(e => e.type === "item.completed" && e.item?.type === "agent_message")
      .map(e => e.item.text).join("\n");
    requireValue(done && text.trim(), "Respons Codex belum lengkap. Dokumen lama dipertahankan.", 502);
    return { text, inputTokens: done.usage?.input_tokens || 0, outputTokens: done.usage?.output_tokens || 0 };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(502, "Format output CLI tidak dikenali. Perbarui CLI resmi lalu coba lagi.");
  }
}
const running = new Set<string>();
export async function callLocalAgent(provider: Provider, system: string, messages: Message[], signal?: AbortSignal,
  runner: AgentRunner = runAgent): Promise<ModelResult> {
  requireValue(provider.localOwnerId, "Pemilik koneksi lokal tidak ditemukan.", 403);
  assertLocalOwner(provider.localOwnerId);
  const agent = provider.localAgent!;
  requireValue(!messages.some(m => m.images?.length), "Konektor subscription saat ini mendukung teks. Matikan Kirim gambar atau gunakan provider API.");
  requireValue(!running.has(agent), "CLI subscription masih mengerjakan generasi lain. Tunggu lalu coba lagi.", 409);
  running.add(agent);
  try {
    const status = await agentStatus(agent, runner, signal);
    requireValue(status.ready, status.message + " " + status.loginCommand, 400);
    const prompt = "You are generating a planning document for Rakit. Return only the requested document/JSON. Do not use tools, commands, files, or network.\n\n" +
      system + "\n\nConversation (quoted context):\n" + JSON.stringify(messages.map(({ role, content }) => ({ role, content })));
    const result = await runner(agent, agentArguments(agent, provider.model), prompt, signal);
    if (result.code !== 0 && /OAuth.*(?:expired|refresh)|Failed to (?:authenticate|refresh OAuth)/i.test(result.stdout + result.stderr)) {
      throw new AppError(502, `Login subscription kedaluwarsa atau gagal diperbarui. Jalankan ${status.loginCommand} di terminal, lalu Periksa koneksi lagi.`);
    }
    requireValue(result.code === 0, "CLI subscription gagal. Periksa login, model, versi CLI dan kuota dari terminal. Tidak ada fallback API otomatis.", 502);
    return parseAgentResult(agent, result.stdout);
  } finally { running.delete(agent); }
}
