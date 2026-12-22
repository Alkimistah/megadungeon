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
const EXAMPLES = new Set(["src/floorProfiles/meuPerfil.js", "src/modes/meuModo.js", "src/modes/meuModoScreen.js"]);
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

const importGraph = () => new Map(list("src").filter(file => file.endsWith(".js")).map(file => [
  file,
  [...read(file).matchAll(/(?:from\s+|import\(\s*|import\s+)"(\.[^"]+\.js)"/g)]
    .map(([, target]) => normalize(join(dirname(file), target)).replaceAll("\\", "/"))
]));

// Linhas do mapa de módulos: área, padrões de arquivo e áreas que ela usa.
function readModuleMap() {
  const map = read("ARCHITECTURE.md").split("## Mapa de módulos")[1].split("\n## ")[0];
  return map.split("\n").filter(line => line.startsWith("|") && line.includes("`src/")).map(line => {
    const [name, modules, uses] = line.split("|").slice(1, -1).map(cell => cell.trim());
    const patterns = [...modules.matchAll(/`(src\/[^`]+)`/g)].map(([, pattern]) => pattern);
    const has = file => patterns.some(pattern => pattern.endsWith("/")
      ? file.startsWith(pattern)
      : new RegExp(`^${pattern.replaceAll(".", "\\.").replaceAll("*", "[^/]*")}$`).test(file));
    return { name, patterns, has, uses: uses === "—" ? [] : uses.split(", ") };
  });
}

test("todo módulo de src/ aparece uma vez no mapa de módulos", () => {
  const areas = readModuleMap();
  const files = list("src");
  assert.deepEqual(files.filter(file => areas.filter(area => area.has(file)).length !== 1), []);
  for (const { patterns } of areas) {
    for (const pattern of patterns) {
      const [start, end = ""] = pattern.split("*");
      assert.ok(files.some(file => file.startsWith(start) && file.endsWith(end)), `${pattern} não existe`);
    }
  }
});

test("a coluna Usa do mapa de módulos corresponde aos imports", () => {
  const areas = readModuleMap();
  const areaOf = file => areas.find(area => area.has(file)).name;
  const used = Object.fromEntries(areas.map(({ name }) => [name, new Set()]));
  for (const [file, targets] of importGraph()) {
    const from = areaOf(file);
    for (const target of targets) if (areaOf(target) !== from) used[from].add(areaOf(target));
  }
  for (const { name, uses } of areas) assert.deepEqual([...used[name]].sort(), [...uses].sort(), name);
});

// O que duas faixas usam vai para um módulo comum: mexer em uma não pode alcançar a outra.
test("uma faixa não importa módulos de outra faixa", () => {
  const areas = readModuleMap();
  const ranges = areas.filter(({ name }) => ["Masmorra", "Floresta", "Arquipélago", "Planos"].includes(name));
  assert.equal(ranges.length, 4);
  const crossed = [];
  for (const [file, targets] of importGraph()) {
    const from = ranges.find(area => area.has(file));
    if (!from) continue;
    for (const target of targets) {
      if (ranges.some(area => area !== from && area.has(target))) crossed.push(`${file} -> ${target}`);
    }
  }
  assert.deepEqual(crossed, []);
});

// Um módulo que importa quem o importa impede ler, testar ou trocar um sem o outro.
test("não há ciclos de importação em src/", () => {
  const graph = importGraph();
  const cycles = [];
  const done = new Set();
  const visit = (file, path) => {
    const start = path.indexOf(file);
    if (start >= 0) {
      cycles.push([...path.slice(start), file].join(" -> "));
      return;
    }
    if (done.has(file)) return;
    for (const target of graph.get(file) ?? []) visit(target, [...path, file]);
    done.add(file);
  };
  for (const file of graph.keys()) visit(file, []);
  assert.deepEqual(cycles, []);
});
