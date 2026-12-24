import assert from "node:assert/strict";
import test from "node:test";
import { getBossCrystalMultiplier, getCombatLoot, getFallenUnits, isEncounterCleared, parseTreasure } from "../src/combatLoot.js";
import { creatureCatalog, getCreatureById } from "../src/creatureCatalog/index.js";

const creature = (creatureId, quantity, extra) => {
  const { name, challengeRating } = getCreatureById(creatureId);
  const labels = { 0.25: "1/4", 0.5: "1/2" };
  return { kind: "creature", creatureId, name, quantity, challengeLabel: labels[challengeRating] ?? String(challengeRating), ...extra };
};
const scene = (items, extra) => ({ id: "cena", type: "normal", ...extra, resolvedEncounter: { items } });
const all = (node) => new Set(node.resolvedEncounter.items.flatMap(({ quantity }, item) =>
  Array.from({ length: quantity }, (_, unit) => `${item}:${unit}`)));
const show = (lines) => lines.map(({ quantity, name }) => `${quantity}× ${name}`);

test("lê o tesouro impresso: tipo, observação e cada material com a regra dele", () => {
  const parse = (id) => parseTreasure(getCreatureById(id).treasure);
  assert.deepEqual(parse("ganchador"), {
    kind: "Metade", note: "",
    materials: [{ name: "Duas garras", rule: "CD 20 para extrair; cada garra conta como T$ 500 em matéria-prima para fabricar armas de corte superiores." }]
  });
  assert.deepEqual(parse("espada-da-floresta").materials.map(({ name }) => name), ["Espada espinhenta", "50% de chance de 1d4 frutos da espada-mãe"]);
  assert.equal(parse("aranha-matriarca").kind, "Padrão");
  assert.deepEqual(parse("aranha-matriarca").materials[1], { name: "Seda alva endurecida", rule: "T$ 200." });
  assert.equal(parse("ameba-gigante").note, "apenas material inorgânico");
  assert.equal(parse("stagh").materials[0].name, "1 dose de éter elemental (frio)");
  assert.deepEqual(parse("carruagem-de-comando").materials.map(({ rule }) => rule), Array(2).fill("CD 20 para extrair."));
  assert.deepEqual(parse("urso-engenhoca"), { kind: null, note: "", materials: [] });
  assert.match(parse("reishid").materials[0].rule, /^Esta é uma arma mágica/u);
  assert.deepEqual(parseTreasure(undefined), { kind: null, note: "", materials: [] });
});

test("nenhuma ficha do catálogo perde tesouro nem vira nome quebrado", () => {
  const words = (text) => text.toLocaleLowerCase("pt-BR").match(/[\p{L}\d$%+]+/gu) ?? [];
  for (const { id, treasure } of creatureCatalog) {
    const { kind, note, materials } = parseTreasure(treasure);
    if (!treasure || /^Nenhum\./u.test(treasure)) {
      assert.equal(kind ?? materials.length, 0, id);
      continue;
    }
    assert.ok(kind || materials.length, id);
    for (const { name } of materials) {
      assert.match(name, /^[\p{Lu}\d]/u, id);
      assert.doesNotMatch(name, /^(?:Mais|E)\s|[(,;]$|\bCD\b/u, `${id}: ${name}`);
    }
    const kept = new Set(words([kind, note, ...materials.flatMap(({ name, rule }) => [name, rule])].join(" ")));
    const lost = words(treasure).filter((word) => !kept.has(word) && !["e", "mais", "além", "disso"].includes(word));
    assert.deepEqual(lost, [], id);
  }
});

test("soma linhas iguais em três grupos, do maior ND para o menor", () => {
  const node = scene([creature("drigg-cacador", 4), creature("ganchador", 4), creature("lobo", 2)]);
  const loot = getCombatLoot(node, all(node));
  assert.deepEqual(show(loot.treasures), ["4× Tesouro ND 5, metade", "4× Tesouro ND 1/2, metade"]);
  const wolf = getCreatureById("lobo").challengeRating;
  assert.deepEqual(show(loot.crystals), wolf === 0.5
    ? ["4× Cristal azul ND 5", "6× Cristal azul ND 1/2"]
    : ["4× Cristal azul ND 5", "4× Cristal azul ND 1/2", "2× Cristal azul ND 1/4"]);
  assert.deepEqual(show(loot.materials), ["4× Duas garras", "4× 1d4 doses de veneno ósseo"]);
  assert.deepEqual(show(getCombatLoot(node, new Set(["1:0", "1:3"])).treasures), ["2× Tesouro ND 5, metade"]);
  assert.deepEqual(getCombatLoot(node, new Set()), { treasures: [], crystals: [], materials: [], unknown: [] });
});

test("tesouros do mesmo ND vêm do triplo para a metade, e o ND S vem antes", () => {
  const items = ["Metade.", "Triplo.", "Padrão.", "Dobro."].map((treasure) =>
    creature("ogro", 1, { creatureData: { ...getCreatureById("ogro"), challengeRating: 4, treasure } }));
  items.push(creature("ogro", 1, { challengeLabel: "S", creatureData: { ...getCreatureById("ogro"), challengeRating: "S", treasure: "Padrão." } }));
  const node = scene(items);
  assert.deepEqual(getCombatLoot(node, all(node)).treasures.map(({ name }) => name),
    ["ND S, padrão", "ND 4, triplo", "ND 4, dobro", "ND 4, padrão", "ND 4, metade"].map((name) => `Tesouro ${name}`));
});

test("cristal verde: ×5 no chefe principal, ×2 no menor, e em todos os principais da ilha", () => {
  const crystals = (items, extra) => {
    const node = scene(items, extra);
    return show(getCombatLoot(node, all(node)).crystals);
  };
  assert.equal(getBossCrystalMultiplier(scene([])), 0);
  assert.equal(getBossCrystalMultiplier(scene([], { type: "unknown", contentType: "boss" })), 5);
  assert.deepEqual(crystals([creature("ogro", 1), creature("lobo", 2)], { type: "boss" }).slice(0, 1), ["1× Cristal verde (×5) ND 4"]);
  assert.deepEqual(crystals([creature("ogro", 4)], { bossCreatureId: "ogro" }), ["4× Cristal verde (×2) ND 4"]);
  // Principais: ND do mais forte ou 1 abaixo. Lacaios deixam azul.
  assert.deepEqual(crystals([creature("morgue-raz", 1), creature("falange", 1)], { bossCreatureId: "morgue-raz" }),
    ["1× Cristal verde (×2) ND 9", "1× Cristal verde (×2) ND 8"]);
  assert.deepEqual(crystals([creature("necromante", 1), creature("falso-vidente", 3), creature("zumbi-fantasmagorico", 2)], { bossCreatureId: "necromante" }),
    ["1× Cristal verde (×2) ND 7", "2× Cristal azul ND 4", "3× Cristal azul ND 3"]);
  // O chefe do 30 tem `type` de chefe e também `bossCreatureId`.
  assert.deepEqual(crystals([creature("ogro", 1)], { type: "boss", bossCreatureId: "ogro" }), ["1× Cristal verde (×5) ND 4"]);
});

test("chefes dos Planos: ×2 no 35 e no 45, ×5 no 40 e no 50", () => {
  for (const [floor, multiplier] of [[35, 2], [40, 5], [45, 2], [50, 5]]) {
    assert.equal(getBossCrystalMultiplier({ id: `planes-${floor}-boss`, type: "boss" }), multiplier);
  }
});

test("o combate acaba quando todo inimigo com PV chega a 0", () => {
  const down = (creatureId, quantity, fallen) => creature(creatureId, quantity, {
    unitDamage: Object.fromEntries(fallen.map((unit) => [unit, 9999]))
  });
  const trap = { kind: "trap", name: "Fosso", quantity: 1 };
  assert.equal(isEncounterCleared(scene([down("ogro", 2, [0]), trap])), false);
  assert.deepEqual([...getFallenUnits(scene([down("ogro", 2, [1])]))], ["0:1"]);
  assert.equal(isEncounterCleared(scene([down("ogro", 2, [0, 1]), trap])), true);
  assert.equal(isEncounterCleared(scene([trap])), false);
});

test("ficha sem tesouro no livro é avisada", () => {
  const node = scene([creature("grifo-rei", 1)]);
  assert.deepEqual(getCombatLoot(node, all(node)).unknown, ["Grifo-Rei"]);
});
