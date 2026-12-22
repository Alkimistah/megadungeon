import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

// As instruções dos agentes ficam fora do Git: no GitHub estes testes são pulados, e na pasta do projeto rodam.
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = file => readFileSync(join(ROOT, file), "utf8").replaceAll("\r\n", "\n");
const local = existsSync(join(ROOT, ".claude/agents")) && existsSync(join(ROOT, ".agents/agents"));
const skip = local ? false : "instruções dos agentes não estão nesta cópia";

// Trechos que só existem no Antigravity e nomes de ferramenta que mudam de um para outro.
const ONLY_ANTIGRAVITY = [/\*\*Shell restrito:\*\* use `run_command` apenas para comandos de busca[^\n]*/, /\*\*Sem acesso ao Git:\*\*[^\n]*/];
function profileText(file) {
  let body = read(file).replace(/^---\n.*?\n---\n/s, "");
  for (const pattern of ONLY_ANTIGRAVITY) body = body.replace(pattern, "");
  return body.replaceAll("`run_command`", "Bash").replaceAll("Shell restrito", "Bash restrito").replace(/\s+/g, " ").trim();
}

test("perfis do Claude e do Antigravity dizem a mesma coisa", { skip }, () => {
  const names = readdirSync(join(ROOT, ".claude/agents")).sort();
  assert.deepEqual(readdirSync(join(ROOT, ".agents/agents")).sort(), names);
  for (const name of names) assert.equal(profileText(`.agents/agents/${name}`), profileText(`.claude/agents/${name}`), name);
});

test("CLAUDE.md e AGENTS.md trazem as mesmas regras", { skip }, () => {
  const rules = file => read(file).split("\n").filter(line => line && !line.startsWith("- Retorne status"));
  assert.deepEqual(rules("AGENTS.md"), rules("CLAUDE.md"));
});

test("as instruções citam só arquivos e comandos que existem", { skip }, () => {
  const { scripts } = JSON.parse(read("package.json"));
  const files = ["CLAUDE.md", "AGENTS.md", "docs/superpowers/processo-de-trabalho.md", "docs/superpowers/ferramentas-dos-agentes.md", "docs/superpowers/receitas-de-etapa.md",
    ...readdirSync(join(ROOT, ".claude/agents")).map(name => `.claude/agents/${name}`)];
  const missing = [];
  for (const file of files) {
    for (const [, code] of read(file).matchAll(/`([^`\n]+)`/g)) {
      const command = code.match(/^npm run ([\w:-]+)$/)?.[1];
      if (command && !scripts[command]) missing.push(`${file}: ${code}`);
      if (/^(src|scripts|docs|tools)\/[\w./-]+\.\w+$/.test(code) && !existsSync(join(ROOT, code))) missing.push(`${file}: ${code}`);
    }
  }
  assert.deepEqual(missing, []);
});
