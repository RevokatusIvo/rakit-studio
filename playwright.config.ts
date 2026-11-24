import { defineConfig } from "@playwright/test";
import path from "node:path";
import { tmpdir } from "node:os";
const folder = path.join(tmpdir(), "rakit-browser-" + Date.now());
const port = Number(process.env.RAKIT_TEST_PORT || 4173);
const baseURL = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.e2e.ts",
  workers: 1,
  timeout: 90000,
  use: {
    baseURL,
    viewport: { width: 1440, height: 1000 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npm run start -- --hostname 127.0.0.1 --port ${port}`,
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    timeout: 180000,
    env: { RAKIT_DATA_DIR: folder, RAKIT_ALLOW_SIGNUP: "true", RAKIT_LOCAL_SUBSCRIPTIONS: "true" },
  },
});
