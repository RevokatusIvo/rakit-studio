import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  symlinkSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { scanContext } from "../cli/context";
test("Codebase scanner respects nested ignores and always excludes credentials and build output", () => {
  const folder = mkdtempSync(path.join(tmpdir(), "rakit-context-"));
  try {
    mkdirSync(path.join(folder, "src"));
    mkdirSync(path.join(folder, "node_modules"));
    writeFileSync(path.join(folder, ".env"), "SECRET=fixture-only");
    writeFileSync(
      path.join(folder, ".npmrc"),
      "//registry/:_authToken=fixture",
    );
    writeFileSync(
      path.join(folder, "node_modules", "secret.ts"),
      "not uploaded",
    );
    writeFileSync(
      path.join(folder, "package.json"),
      JSON.stringify({ dependencies: { react: "fixture" } }),
    );
    writeFileSync(path.join(folder, ".gitignore"), "ignored.txt\n");
    writeFileSync(path.join(folder, "ignored.txt"), "ignored");
    writeFileSync(path.join(folder, "src", ".gitignore"), "private.ts\n");
    writeFileSync(path.join(folder, "src", "private.ts"), "ignored nested");
    writeFileSync(
      path.join(folder, "src", "safe.ts"),
      'export const hello = "world";',
    );
    writeFileSync(
      path.join(folder, "src", "oops.ts"),
      'const api_key = "FAKE-test-secret-fixture-value";',
    );
    const basic = scanContext(folder);
    assert.equal(basic.mode, "metadata-only");
    assert.ok(basic.files.every((f) => f.snippet === undefined));
    assert.ok(
      !basic.files.some((f) =>
        /\.env|\.npmrc|node_modules|ignored.txt|private.ts/.test(f.path),
      ),
    );
    assert.ok(basic.frameworks.includes("react"));
    const snippets = scanContext(folder, true);
    assert.ok(
      snippets.files
        .find((f) => f.path === "src/safe.ts")
        ?.snippet?.includes("world"),
    );
    assert.ok(!snippets.files.some((f) => f.path === "src/oops.ts"));
    assert.ok(snippets.warnings.some((w) => w.includes("Potential secret")));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
