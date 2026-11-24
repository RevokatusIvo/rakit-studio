import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import net from "node:net";
const folder = mkdtempSync(path.join(tmpdir(), "rakit-production-"));
const probe = net.createServer();
await new Promise((resolve) => probe.listen(0, "127.0.0.1", resolve));
const port = probe.address().port;
await new Promise((resolve) => probe.close(resolve));
const url = `http://127.0.0.1:${port}`;
const server = spawn(
  process.execPath,
  [
    "node_modules/vinext/dist/cli.js",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    String(port),
  ],
  {
    env: { ...process.env, RAKIT_DATA_DIR: folder, RAKIT_ALLOW_SIGNUP: "true" },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
let logs = "";
let terminal = false;
server.stdout.on("data", (data) => {
  logs = (logs + data).slice(-12000);
});
server.stderr.on("data", (data) => {
  logs = (logs + data).slice(-12000);
});
server.on("exit", () => {
  terminal = true;
});
async function stop() {
  if (!terminal) {
    const exited = new Promise((resolve) => server.once("exit", resolve));
    server.kill();
    await Promise.race([
      exited,
      new Promise((resolve) => setTimeout(resolve, 5000)),
    ]);
  }
}
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    if (terminal) throw new Error("Production server exited early.\n" + logs);
    try {
      const r = await fetch(url + "/api/health", {
        signal: AbortSignal.timeout(1000),
      });
      if (r.ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  if (!ready)
    throw new Error("Production server did not become ready.\n" + logs);
  const runner = spawn(process.execPath, ["tests/production-smoke.mjs"], {
    stdio: "inherit",
    env: { ...process.env, RAKIT_SMOKE_URL: url },
  });
  const code = await new Promise((resolve) => runner.once("exit", resolve));
  process.exitCode = typeof code === "number" ? code : 1;
  if (process.exitCode) console.error("Production server log:\n" + logs);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await stop();
  if (terminal) rmSync(folder, { recursive: true, force: true });
}
