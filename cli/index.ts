#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { scanContext } from "./context";

if (existsSync(".env")) process.loadEnvFile(".env");
const args = process.argv.slice(2);
const command = args[0];
const option = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const rootUrl = (process.env.RAKIT_URL || "http://127.0.0.1:3000").replace(
  /\/+$/,
  "",
);
async function request(endpoint: string, method = "GET", body?: unknown) {
  if (!process.env.RAKIT_TOKEN)
    throw new Error(
      "Set RAKIT_TOKEN from Model & API > coding agent. Never put tokens in shell arguments.",
    );
  const response = await fetch(rootUrl + "/api" + endpoint, {
    method,
    headers: {
      authorization: "Bearer " + process.env.RAKIT_TOKEN,
      ...(body ? { "content-type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    const error = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new Error(error.error || `HTTP ${response.status}`);
  }
  return response;
}
const print = (value: unknown) =>
  console.log(
    typeof value === "string" ? value : JSON.stringify(value, null, 2),
  );
async function main() {
  if (!command || command === "help")
    return print(
      `Rakit CLI\n\nSet RAKIT_URL and RAKIT_TOKEN in your environment.\n\n  doctor\n  projects\n  plan PROJECT_ID\n  next PROJECT_ID\n  task PROJECT_ID TASK_ID start|complete|fail|reset --note "evidence/reason" [--reopen]\n  export PROJECT_ID --out project.zip\n  index --root PATH [--snippets]\n  sync PROJECT_ID --root PATH --confirm [--snippets]\n\nIndex never uploads. Sync uploads reviewed context to YOUR Rakit instance. Secret files and suspected secrets are excluded. Raw snippets are opt-in. No commands execute generated code.`,
    );
  if (command === "doctor") {
    const health = await fetch(rootUrl + "/api/health", {
      signal: AbortSignal.timeout(10000),
    });
    if (!health.ok) throw new Error("Rakit server is not healthy.");
    const own = (await (await request("/settings")).json()) as any;
    return print({
      ok: true,
      url: rootUrl,
      account: own.profile.email,
      models: own.providers.length,
    });
  }
  if (command === "index" || command === "sync") {
    const folder = path.resolve(option("--root") || ".");
    const result = scanContext(folder, args.includes("--snippets"));
    const local = path.join(folder, ".rakit");
    mkdirSync(local, { recursive: true });
    writeFileSync(
      path.join(local, "context.json"),
      JSON.stringify(result, null, 2),
    );
    const serialized = JSON.stringify(result, null, 2);
    print({
      mode: result.mode,
      files: result.files.length,
      skipped: result.skipped,
      warnings: result.warnings,
      local: path.join(local, "context.json"),
    });
    if (command === "index") return;
    if (!args.includes("--confirm"))
      throw new Error(
        "No upload performed. Review .rakit/context.json, then use sync --confirm.",
      );
    if (result.warnings.some((w) => w.startsWith("Potential secret")))
      throw new Error(
        "Potential secrets found. Remove them from context inputs, rerun index, and review before syncing.",
      );
    if (!args[1] || args[1].startsWith("--"))
      throw new Error("sync requires PROJECT_ID.");
    if (serialized.length > 100000)
      throw new Error(
        "Context exceeds 100k characters. Narrow the scanned folder.",
      );
    return print(
      await (
        await request(
          `/projects/${encodeURIComponent(args[1])}/references`,
          "POST",
          {
            name: `Codebase context (${result.mode}) ${new Date().toISOString()}`,
            type: "text/plain",
            text: serialized,
          },
        )
      ).json(),
    );
  }
  if (command === "projects")
    return print(await (await request("/projects")).json());
  const project = args[1];
  if (!project || project.startsWith("--"))
    throw new Error("PROJECT_ID required.");
  const projectPath = "/projects/" + encodeURIComponent(project);
  if (command === "plan") {
    const data = (await (await request(projectPath + "/agent")).json()) as {
      prompt: string;
    };
    return print(data.prompt);
  }
  if (command === "next")
    return print(await (await request(projectPath + "/next")).json());
  if (command === "task") {
    if (!args[2] || !["start", "complete", "fail", "reset"].includes(args[3]))
      throw new Error("Use task PROJECT_ID TASK_ID start|complete|fail|reset.");
    return print(
      await (
        await request(
          projectPath + "/tasks/" + encodeURIComponent(args[2]),
          "PATCH",
          {
            action: args[3],
            note: option("--note") || "",
            reopen: args.includes("--reopen"),
          },
        )
      ).json(),
    );
  }
  if (command === "export") {
    const target = option("--out");
    if (!target) throw new Error("Set --out FILE.zip.");
    const output = path.resolve(target);
    if (existsSync(output))
      throw new Error("Output exists; choose a new filename.");
    const response = await request(projectPath + "/export?format=zip");
    mkdirSync(path.dirname(output), { recursive: true });
    writeFileSync(output, Buffer.from(await response.arrayBuffer()), {
      flag: "wx",
    });
    return print({ saved: output });
  }
  throw new Error("Unknown command. Run npm run cli -- help.");
}
main().catch((error) => {
  console.error(JSON.stringify({ error: (error as Error).message }));
  process.exitCode = 1;
});
