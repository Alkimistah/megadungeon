import assert from "node:assert/strict";
import test from "node:test";
import { prepareChimeraHeads } from "../src/chimeraCombat.js";
import { creatureCatalog, getCreatureById } from "../src/creatureCatalog/index.js";
import { CREATURES_WITHOUT_LOOK, creatureLooks } from "../src/creatureCatalog/looks.js";
import { createEliteVariant } from "../src/creatureEliteVariant.js";
import { getCreatureLook } from "../src/creatureLooks.js";
import { createMapHealth } from "../src/encounterCreatureHealthMap.js";

const HEADS = ["Águia", "Bode", "Dragão", "Gorlogg", "Hidra", "Javali", "Leão", "Serpente", "Tigre", "Tubarão"];

test("todo texto é de uma ficha do catálogo e cabe na leitura em voz alta", () => {
  for (const [id, { look, about }] of Object.entries(creatureLooks)) {
    assert.ok(getCreatureById(id), id);
    assert.match(look, /[.!]$/, id);
    assert.ok(look.length <= 240 && about.length <= 260, `${id}: ${look.length} e ${about.length}`);
    assert.doesNotMatch(look + about, /[—@|]|Kallyadranoch|Archon/, id);
  }
});

test("toda ficha do catálogo tem descrição, menos as da lista sem texto nos livros", () => {
  const missing = creatureCatalog.filter((creature) => !getCreatureLook(creature)).map(({ id }) => id);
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
