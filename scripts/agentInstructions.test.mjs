import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

// As instruções dos agentes ficam fora do Git: no GitHub estes testes são pulados, e na pasta do projeto rodam.
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = file => readFileSync(join(ROOT, file), "utf8").replaceAll("\r\n", "\n");
const local = [".claude/agents", ".agents/agents", ".codex/agents"].every(folder => existsSync(join(ROOT, folder)));
const skip = local ? false : "instruções dos agentes não estão nesta cópia";

// Trechos que só existem em uma ferramenta e nomes de ferramenta que mudam de uma para outra.
const ONLY_ONE_TOOL = [/\*\*Shell restrito:\*\* use `run_command` apenas para comandos de busca[^\n]*/, /\*\*Sem acesso ao Git:\*\*[^\n]*/, /Não altere nenhum arquivo: o Codex não restringe[^\n]*/];
function profileText(body) {
  for (const pattern of ONLY_ONE_TOOL) body = body.replace(pattern, "");
  return body.replaceAll("`run_command`", "Bash").replaceAll("o terminal só", "Bash só").replaceAll("Shell restrito", "Bash restrito").replace(/\s+/g, " ").trim();
}
function markdownProfile(file) {
  const [, header, body] = read(file).match(/^---\n(.*?)\n---\n(.*)$/s);
  const field = name => header.match(new RegExp(`^${name}: (.*)$`, "m"))?.[1];
  return { name: field("name"), description: field("description"), model: field("model"), text: profileText(body) };
}
function codexProfile(file) {
  const source = read(file);
  const field = name => source.match(new RegExp(`^${name} = "(.*)"$`, "m"))?.[1];
  return {
    name: field("name"), description: field("description"), model: `${field("model")} ${field("model_reasoning_effort")}`,
    text: profileText(source.match(/^developer_instructions = '''\n(.*)\n'''\n$/ms)[1])
  };
}

// Nível de cada papel, como na tabela do processo de trabalho.
const LEVELS = { leve: { claude: "haiku", codex: "gpt-6-luna low" }, medio: { claude: "sonnet", codex: "gpt-6.1-sol medium" }, alto: { codex: "gpt-6.1-sol high" } };
const ROLES = { "consulta-livros": "leve", implementador: "medio", pesquisador: "leve", revisor: "leve", testador: "leve" };
const HIGH_ROLES = ["implementador", "revisor"];

test("Claude, Codex e Antigravity têm os mesmos papéis, com o mesmo texto", { skip }, () => {
  const names = Object.keys(ROLES);
  assert.deepEqual(readdirSync(join(ROOT, ".claude/agents")).sort(), names.map(name => `${name}.md`).sort());
  assert.deepEqual(readdirSync(join(ROOT, ".agents/agents")).sort(), names.map(name => `${name}.md`).sort());
  assert.deepEqual(readdirSync(join(ROOT, ".codex/agents")).sort(), [...names, ...HIGH_ROLES.map(name => `${name}-alto`)].map(name => `${name}.toml`).sort());
  for (const [name, level] of Object.entries(ROLES)) {
    const claude = markdownProfile(`.claude/agents/${name}.md`);
    assert.equal(claude.name, name);
    assert.equal(claude.model, LEVELS[level].claude, name);
    assert.deepEqual(markdownProfile(`.agents/agents/${name}.md`), { ...claude, model: "inherit" }, `Antigravity: ${name}`);
    assert.deepEqual(codexProfile(`.codex/agents/${name}.toml`), { ...claude, model: LEVELS[level].codex }, `Codex: ${name}`);
  }
});

test("os perfis de nível alto do Codex só mudam nome, descrição e raciocínio", { skip }, () => {
  for (const name of HIGH_ROLES) {
    const high = codexProfile(`.codex/agents/${name}-alto.toml`);
    assert.equal(high.name, `${name}-alto`);
    assert.equal(high.model, LEVELS.alto.codex);
    assert.equal(high.text, codexProfile(`.codex/agents/${name}.toml`).text);
  }
});

test("CLAUDE.md e AGENTS.md trazem as mesmas regras e indicam os perfis de cada ferramenta", { skip }, () => {
  const lines = file => read(file).trimEnd().split("\n");
  const rules = file => lines(file).filter(line => !line.startsWith("- Ao delegar"));
  const delegation = file => lines(file).find(line => line.startsWith("- Ao delegar"));
  assert.deepEqual(rules("AGENTS.md"), rules("CLAUDE.md"));
  assert.ok(lines("AGENTS.md").length <= 7, "AGENTS.md passou de 7 linhas");
  assert.match(delegation("CLAUDE.md"), /\.claude\/agents\//);
  assert.match(delegation("AGENTS.md"), /\.codex\/agents\/.*\.agents\/agents\//);
  for (const name of Object.keys(ROLES)) for (const file of ["CLAUDE.md", "AGENTS.md"]) assert.ok(delegation(file).includes(`\`${name}\``), `${file}: ${name}`);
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
