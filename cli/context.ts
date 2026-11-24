import {
  existsSync,
  lstatSync,
  readFileSync,
  readdirSync,
  realpathSync,
} from "node:fs";
import path from "node:path";
import ignore from "ignore";

const forbidden =
  /(^|\/)(\.env(?:\..*)?|\.git|\.rakit|\.freelance|node_modules|dist|build|out|coverage|\.next|\.wrangler|data|logs?|\.ssh|\.aws|\.npmrc|\.pypirc|id_rsa|id_ed25519)(\/|$)|\.(pem|key|p12|pfx|sqlite3?|db|dump|log|zip|tar|gz|exe|dll|node|png|jpg|jpeg|webp|pdf|docx)$/i;
const secret =
  /-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:sk-(?:proj-|ant-)?[A-Za-z0-9_-]{16,})|(?:AKIA[0-9A-Z]{16})|(?:gh[pousr]_[A-Za-z0-9]{20,})|(?:api[_-]?key|secret|password|token)\s*[:=]\s*["'][^"']{8,}["']/i;
export function scanContext(directory: string, snippets = false) {
  const root = realpathSync(directory);
  const files: { path: string; bytes: number; snippet?: string }[] = [];
  const warnings: string[] = [];
  let skipped = 0;
  let totalChars = 0;
  const initial = ignore();
  const walk = (
    folder: string,
    inherited: { base: string; matcher: ReturnType<typeof ignore> }[],
  ) => {
    const relativeFolder = path.relative(root, folder).replaceAll("\\", "/");
    const rules = [...inherited];
    for (const name of [".gitignore", ".rakitignore"]) {
      const filename = path.join(folder, name);
      if (
        existsSync(filename) &&
        lstatSync(filename).isFile() &&
        lstatSync(filename).size < 100000
      )
        rules.push({
          base: relativeFolder,
          matcher: ignore().add(readFileSync(filename, "utf8")),
        });
    }
    for (const item of readdirSync(folder, { withFileTypes: true })) {
      const absolute = path.join(folder, item.name);
      const relative = path.relative(root, absolute).replaceAll("\\", "/");
      if (
        item.isSymbolicLink() ||
        forbidden.test(relative) ||
        rules.some((rule) => {
          const local = rule.base
            ? relative.slice(rule.base.length + 1)
            : relative;
          return rule.matcher.ignores(local + (item.isDirectory() ? "/" : ""));
        })
      ) {
        skipped++;
        continue;
      }
      if (files.length >= 1500 || totalChars >= 80000) {
        warnings.push("Context limit reached; remaining files omitted.");
        return;
      }
      if (item.isDirectory()) {
        walk(absolute, rules);
        continue;
      }
      if (!item.isFile()) {
        skipped++;
        continue;
      }
      const stat = lstatSync(absolute);
      const entry: { path: string; bytes: number; snippet?: string } = {
        path: relative,
        bytes: stat.size,
      };
      if (
        snippets &&
        /\.(tsx?|jsx?|vue|svelte|php|py|go|rs|css|html|md|json|ya?ml)$/i.test(
          relative,
        ) &&
        stat.size <= 60000
      ) {
        const text = readFileSync(absolute, "utf8");
        if (text.includes("\0")) {
          skipped++;
          continue;
        }
        if (secret.test(text)) {
          skipped++;
          warnings.push(`Potential secret: ${relative} omitted.`);
          continue;
        }
        entry.snippet = text.slice(0, Math.min(3500, 75000 - totalChars));
        totalChars += entry.snippet.length;
      }
      files.push(entry);
    }
  };
  walk(root, [{ base: "", matcher: initial }]);
  const frameworks: string[] = [];
  const manifest = path.join(root, "package.json");
  if (existsSync(manifest) && lstatSync(manifest).size < 100000) {
    try {
      const p = JSON.parse(readFileSync(manifest, "utf8"));
      const deps = { ...p.dependencies, ...p.devDependencies };
      for (const key of [
        "next",
        "vinext",
        "react",
        "vue",
        "svelte",
        "astro",
        "express",
        "vite",
      ])
        if (key in deps) frameworks.push(key);
    } catch {
      warnings.push("package.json could not be parsed.");
    }
  }
  if (existsSync(path.join(root, "artisan"))) frameworks.push("laravel");
  return {
    version: 1,
    mode: snippets ? "selected-snippets" : "metadata-only",
    frameworks,
    files,
    skipped,
    warnings: [...new Set(warnings)],
    generatedAt: new Date().toISOString(),
  };
}
