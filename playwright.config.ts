import { defineConfig } from "@playwright/test";
import path from "node:path";
import { tmpdir } from "node:os";
const folder = path.join(tmpdir(), "rakit-browser-" + Date.now());
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.e2e.ts",
  workers: 1,
  timeout: 90000,
  use: {
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 1440, height: 1000 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 4173",
    url: "http://127.0.0.1:4173/api/health",
    reuseExistingServer: false,
    timeout: 180000,
    env: { RAKIT_DATA_DIR: folder, RAKIT_ALLOW_SIGNUP: "true" },
  },
});
