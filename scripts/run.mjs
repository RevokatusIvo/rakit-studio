import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
if (process.argv.includes("--local-subscriptions")) process.env.RAKIT_LOCAL_SUBSCRIPTIONS = "true";
if (Number(process.versions.node.split(".")[0]) < 22) {
  console.error("Rakit needs Node.js 22.13+ (Node 24 LTS recommended).");
  process.exit(1);
}
const child = spawn(
  process.execPath,
  [
    "node_modules/vinext/dist/cli.js",
    process.argv[2] || "dev",
    ...process.argv.slice(3).filter(arg => arg !== "--local-subscriptions"),
  ],
  { stdio: "inherit", env: process.env },
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code ?? 1));
