import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = file => readFileSync(join(ROOT, file), "utf8");
const list = folder => readdirSync(join(ROOT, folder), { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile())
  .map(entry => join(entry.parentPath, entry.name).slice(ROOT.length + 1).replaceAll("\\", "/"));

const guides = ["ARCHITECTURE.md", ...list("docs/arquitetura")];
const docs = [...guides, "README.md", "REQUISITOS_ANDARES_1_A_10.md", "REQUISITOS_ANDARES_11_A_20.md", "REQUISITOS_ANDARES_21_A_30.md"];
// Caminhos citados como exemplo de arquivo a criar.
const EXAMPLES = new Set(["src/floorProfiles/meuPerfil.js"]);
const withoutBlocks = text => text.replace(/```.*?```/gs, "");

test("links dos documentos apontam para arquivos que existem e estão no Git", () => {
  const broken = [];
  for (const doc of docs) {
    for (const [, target] of withoutBlocks(read(doc)).matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?:|#)/.test(target)) continue;
      const path = normalize(join(dirname(doc), target.split("#")[0])).replaceAll("\\", "/");
      if (path.startsWith("docs/superpowers") || !existsSync(join(ROOT, path))) broken.push(`${doc}: ${target}`);
    }
  }
  assert.deepEqual(broken, []);
});

test("arquivos citados no guia de arquitetura existem", () => {
  const files = [...list("src"), ...list("scripts"), ...list("build"), ...list("public")];
  const missing = [];
  for (const doc of guides) {
    for (const [, code] of withoutBlocks(read(doc)).matchAll(/`([^`\n]+)`/g)) {
      if (!/^[\w./-]+\.(js|mjs|css|json|svg|webp)$/.test(code) || EXAMPLES.has(code)) continue;
      const known = existsSync(join(ROOT, code)) || files.some(file => file.endsWith(`/${code}`));
      if (!known && code !== "dist/sw.js") missing.push(`${doc}: ${code}`);
    }
  }
  assert.deepEqual(missing, []);
});

test("todo módulo de src/ aparece no mapa de módulos", () => {
  const map = read("ARCHITECTURE.md").split("## Mapa de módulos")[1].split("\n## ")[0];
  const patterns = [...map.matchAll(/`(src\/[^`]+)`/g)].map(([, pattern]) => pattern.endsWith("/")
    ? file => file.startsWith(pattern)
    : file => new RegExp(`^${pattern.replaceAll(".", "\\.").replaceAll("*", "[^/]*")}$`).test(file));
  assert.deepEqual(list("src").filter(file => !patterns.some(matches => matches(file))), []);
  assert.deepEqual([...map.matchAll(/`(src\/[^`]+)`/g)].map(([, p]) => p)
    .filter((_, index) => !list("src").some(patterns[index])), []);
});
