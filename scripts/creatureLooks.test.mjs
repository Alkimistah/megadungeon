import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { prepareChimeraHeads } from "../src/chimeraCombat.js";
import { creatureCatalog, getCreatureById, getCreatureEcology } from "../src/creatureCatalog/index.js";
import { CREATURES_WITHOUT_LOOK, creatureLooks } from "../src/creatureCatalog/looks.js";
import { createEliteVariant } from "../src/creatureEliteVariant.js";
import { getCreatureLook } from "../src/creatureLooks.js";
import { createMapHealth } from "../src/encounterCreatureHealthMap.js";

const HEADS = ["Águia", "Bode", "Dragão", "Gorlogg", "Hidra", "Javali", "Leão", "Serpente", "Tigre", "Tubarão"];

/** Fichas escritas à mão em alguma lista do app, e as que a ecologia pode sortear nos andares 11 a 50. */
function getCreaturesInUse() {
  const root = new URL("../src/", import.meta.url);
  const written = new Set();
  for (const file of readdirSync(root, { recursive: true })) {
    if (!file.endsWith(".js") || file.startsWith("creatureCatalog")) continue;
    for (const [, id] of readFileSync(new URL(file.replaceAll("\\", "/"), root), "utf8").matchAll(/"([a-z0-9-]+)"/g)) written.add(id);
  }
  return creatureCatalog.filter(({ id, challengeRating }) =>
    written.has(id) || (challengeRating <= 10 && getCreatureEcology(id) && !getCreatureEcology(id).manualOnly));
}

test("todo texto é de uma ficha do catálogo e cabe na leitura em voz alta", () => {
  for (const [id, { look, about }] of Object.entries(creatureLooks)) {
    assert.ok(getCreatureById(id), id);
    assert.match(look, /[.!]$/, id);
    assert.ok(look.length <= 240 && about.length <= 260, `${id}: ${look.length} e ${about.length}`);
    assert.doesNotMatch(look + about, /[—@|]|Kallyadranoch|Archon/, id);
  }
});

test("as criaturas dos andares 1 a 50 têm descrição, menos as da lista sem texto nos livros", () => {
  const missing = getCreaturesInUse().filter((creature) => !getCreatureLook(creature)).map(({ id }) => id);
  assert.deepEqual(missing.filter((id) => !CREATURES_WITHOUT_LOOK.includes(id)), []);
  for (const id of CREATURES_WITHOUT_LOOK) assert.equal(getCreatureLook(getCreatureById(id)), null, id);
});

test("a variante usa o texto da ficha de origem, e o livro citado é o dela", () => {
  const base = getCreatureLook(getCreatureById("fenix"));
  assert.match(base.source, /, p\. \d+$/);
  assert.deepEqual(getCreatureLook(getCreatureById("fenix-nd-9")), base);
  assert.equal(getCreatureLook(getCreatureById("cocatriz-de-vidro")).look.includes("vidro"), true, "texto próprio vence o da origem");
  assert.deepEqual(getCreatureLook(createEliteVariant(getCreatureById("lobo"), 2)), getCreatureLook(getCreatureById("lobo")), "variante de elite");
  assert.equal(getCreatureLook(null), null);
  assert.equal(getCreatureLook({ id: "criatura-de-fora" }), null);
});

test("as quatro cabeças sorteadas da Quimera aparecem no texto, na ordem da ficha", () => {
  const quimera = getCreatureById("quimera");
  const drawn = new Set();
  for (let seed = 0; seed < 60; seed += 1) {
    const boss = { type: "boss", fixedComposition: { creatures: [{ id: "quimera" }] } };
    prepareChimeraHeads([[boss]], `semente-${seed}`);
    boss.resolvedEncounter = { items: [{ kind: "creature", creatureId: "quimera", name: "Quimera", quantity: 1, challengeLabel: "8" }] };
    const names = boss.chimeraHeads.map(({ name }) => name);
    names.forEach((name) => drawn.add(name));
    const { look } = getCreatureLook(quimera, boss.chimeraHeads);
    const text = look.slice(look.indexOf("quatro cabeças:")).toLowerCase();
    const places = names.map((name) => text.indexOf(` ${name.toLowerCase()}`));
    assert.ok(places.every((place, index) => place > (places[index - 1] ?? 0)), `${names}: ${look}`);
    for (const other of HEADS) if (!names.includes(other)) assert.equal(text.includes(` ${other.toLowerCase()}`), false, `${other}: ${look}`);

    const sheet = createMapHealth(boss).getSheet("creature:0:quimera:0");
    assert.equal(sheet.description.look, look);
    assert.deepEqual(sheet.targets.map(([, name]) => name), names, "a ficha do mapa tem as mesmas cabeças");
  }
  assert.equal(drawn.size, HEADS.length, "o teste passou pelas dez cabeças");
  assert.match(getCreatureLook(quimera).look, /três cabeças/, "sem sorteio, vale o exemplo do livro");
});
