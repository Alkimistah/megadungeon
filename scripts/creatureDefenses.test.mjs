import test from "node:test";
import assert from "node:assert/strict";
import { creatureCatalog, getCreatureById } from "../src/creatureCatalog/index.js";
import { calculateCreatureDamage, parseCreatureDefenses } from "../src/creatureDefenses.js";
import {
  getCreatureUnits,
  withoutCombatAdjustments,
  withCreatureAdded,
  withCreatureHealthChange,
  withCreaturesHealthChange,
  withLastHealthChangeUndone
} from "../src/encounterCreatureHealth.js";
import { getEncounterUnitLabels } from "../src/tacticalEncounterSession.js";

function byId(id) {
  const creature = getCreatureById(id);
  assert.ok(creature, `Criatura ${id} não encontrada no catálogo`);
  return creature;
}

test("calculateCreatureDamage aplica regras de dano, imunidade, vulnerabilidade, RD e review", () => {
  const dracomante = byId("dracomante");
  assert.deepEqual(calculateCreatureDamage(dracomante, { amount: 25, typeId: "fire" }), {
    amount: 15,
    reasons: ["RD 10"],
    review: false
  });
  assert.deepEqual(calculateCreatureDamage(dracomante, { amount: 25, typeId: "fire", half: true }), {
    amount: 2,
    reasons: ["RD 10"],
    review: false
  });
  assert.deepEqual(calculateCreatureDamage(dracomante, { amount: 25 }), {
    amount: 25,
    reasons: [],
    review: false
  });
  assert.deepEqual(calculateCreatureDamage(dracomante, { amount: 25, half: true }), {
    amount: 12,
    reasons: [],
    review: false
  });

  const lobo = byId("lobo-das-cavernas");
  assert.deepEqual(calculateCreatureDamage(lobo, { amount: 25, typeId: "fire", half: true }), {
    amount: 12,
    reasons: [],
    review: false
  });

  const cao = byId("cao-do-inferno");
  assert.deepEqual(calculateCreatureDamage(cao, { amount: 25, typeId: "fire" }), {
    amount: 0,
    reasons: ["imune"],
    review: false
  });
  assert.deepEqual(calculateCreatureDamage(cao, { amount: 25, typeId: "slashing" }), {
    amount: 15,
    reasons: ["RD 10"],
    review: false
  });
  assert.deepEqual(calculateCreatureDamage(cao, { amount: 25, typeId: "slashing", magical: true }), {
    amount: 25,
    reasons: [],
    review: false
  });
  assert.deepEqual(calculateCreatureDamage(cao, { amount: 25, typeId: "cold" }), {
    amount: 27,
    reasons: ["vuln.", "RD 10"],
    review: false
  });
  assert.deepEqual(calculateCreatureDamage(cao, { amount: 25, typeId: "cold", magical: true, half: true }), {
    amount: 18,
    reasons: ["vuln."],
    review: false
  });

  const espada = byId("espada-da-floresta");
  assert.deepEqual(calculateCreatureDamage(espada, { amount: 25, typeId: "fire" }), {
    amount: 37,
    reasons: ["vuln."],
    review: false
  });
  assert.deepEqual(calculateCreatureDamage(espada, { amount: 25, typeId: "fire", half: true }), {
    amount: 18,
    reasons: ["vuln."],
    review: false
  });
  assert.deepEqual(calculateCreatureDamage(espada, { amount: 25, typeId: "electricity" }), {
    amount: 25,
    reasons: [],
    review: true
  });

  const urso = byId("urso-das-neves");
  assert.deepEqual(calculateCreatureDamage(urso, { amount: 25, typeId: "cold" }), {
    amount: 15,
    reasons: ["RD 10"],
    review: false
  });

  const golem = byId("golem-de-barro");
  assert.deepEqual(calculateCreatureDamage(golem, { amount: 25, typeId: "fire" }), {
    amount: 25,
    reasons: [],
    review: false
  });
  assert.deepEqual(calculateCreatureDamage(golem, { amount: 25, typeId: "slashing" }), {
    amount: 5,
    reasons: ["RD 20"],
    review: false
  });
  assert.deepEqual(calculateCreatureDamage(golem, { amount: 25, typeId: "fire", magical: true }), {
    amount: 0,
    reasons: ["imune a magia"],
    review: true
  });

  const fera = byId("fera-mae");
  assert.deepEqual(calculateCreatureDamage(fera, { amount: 25, typeId: "slashing" }), {
    amount: 10,
    reasons: ["RD 15"],
    review: false
  });
  assert.deepEqual(calculateCreatureDamage(fera, { amount: 25, typeId: "slashing", magical: true }), {
    amount: 25,
    reasons: [],
    review: false
  });

  const driade = byId("driade");
  assert.deepEqual(calculateCreatureDamage(driade, { amount: 25, typeId: "slashing" }), {
    amount: 20,
    reasons: ["RD 5"],
    review: true
  });

  const zumbi = byId("zumbi");
  assert.deepEqual(calculateCreatureDamage(zumbi, { amount: 25, typeId: "darkness" }), {
    amount: -25,
    reasons: ["morto-vivo"],
    review: false
  });
  assert.deepEqual(calculateCreatureDamage(zumbi, { amount: 25, typeId: "darkness", half: true }), {
    amount: -12,
    reasons: ["morto-vivo"],
    review: false
  });

  const fantasma = byId("fantasma-ancestral");
  assert.deepEqual(calculateCreatureDamage(fantasma, { amount: 25, typeId: "slashing" }), {
    amount: 0,
    reasons: ["só mágico"],
    review: false
  });
  assert.deepEqual(calculateCreatureDamage(fantasma, { amount: 25, typeId: "slashing", magical: true }), {
    amount: 25,
    reasons: [],
    review: false
  });

  const glacioll = byId("glacioll");
  assert.deepEqual(calculateCreatureDamage(glacioll, { amount: 25, typeId: "cold" }), {
    amount: 0,
    reasons: ["imune"],
    review: true
  });

  // "ácido" começa com letra acentuada, que \b não reconhece como começo de palavra.
  assert.deepEqual(calculateCreatureDamage(byId("guardiao-do-equilibrio"), { amount: 25, typeId: "acid" }), {
    amount: 5,
    reasons: ["RD 20"],
    review: true
  });

  const reishid = byId("reishid");
  assert.deepEqual(calculateCreatureDamage(reishid, { amount: 25, typeId: "fire" }), {
    amount: 0,
    reasons: ["imune"],
    review: false
  });

  const luminar = byId("luminar-deuses-de-arton");
  assert.deepEqual(calculateCreatureDamage(luminar, { amount: 25, typeId: "fire" }), {
    amount: 25,
    reasons: [],
    review: true
  });

  const guardian = {
    id: "guardiao-ficticio",
    type: "monster",
    stats: {
      defensesText: "redução de dano 10, redução de fogo 5; Vulnerabilidade a fogo (+50% de dano desse tipo, antes da RD); −5 na maior redução de dano da ficha (mínimo 0; em empate, o mestre escolhe uma)"
    },
    abilities: []
  };
  assert.deepEqual(calculateCreatureDamage(guardian, { amount: 25, typeId: "fire" }), {
    amount: 27,
    reasons: ["vuln.", "RD 10"],
    review: false
  });
});

test("parseCreatureDefenses cobre todo o catálogo com os números esperados", () => {
  assert.equal(creatureCatalog.length, 909);

  let immuneCount = 0;
  let vulnerableCount = 0;
  let reductionCount = 0;
  let incorporealCount = 0;
  let undeadCount = 0;
  let unknownReductionCount = 0;
  const reviewIds = [];

  for (const creature of creatureCatalog) {
    const parsed = parseCreatureDefenses(creature);
    if (parsed.immune.size > 0) immuneCount += 1;
    if (parsed.vulnerable.size > 0) vulnerableCount += 1;
    if (parsed.reductions.length > 0) reductionCount += 1;
    if (parsed.incorporeal) incorporealCount += 1;
    if (parsed.undead) undeadCount += 1;
    if (parsed.reductions.some(r => r.unknown)) unknownReductionCount += 1;
    if (parsed.review.length > 0) reviewIds.push(creature.id);
  }

  assert.equal(immuneCount, 228);
  assert.equal(vulnerableCount, 95);
  assert.equal(reductionCount, 409);
  assert.equal(incorporealCount, 23);
  assert.equal(undeadCount, 105);
  assert.equal(unknownReductionCount, 20);
  assert.deepEqual(reviewIds.sort(), [
    "enxame-taturana",
    "gigante-maximo",
    "luminar-deuses-de-arton",
    "orquidea-carnivora",
    "rhandomm",
    "vagalhao-kobold"
  ]);
});

test("withCreaturesHealthChange aplica dano/cura em grupo, respeita limites e desfaz em bloco", () => {
  const encounter = {
    items: [
      { kind: "creature", creatureId: "dracomante", quantity: 2 },
      { kind: "creature", creatureId: "lobo-das-cavernas", quantity: 1 }
    ]
  };

  // Sem mudança real ou entradas inválidas -> mesmo objeto
  assert.equal(withCreaturesHealthChange(encounter, []), encounter);
  assert.equal(withCreaturesHealthChange(encounter, [
    { itemIndex: 99, unitIndex: 0, damage: 10 },
    { itemIndex: 0, unitIndex: -1, damage: 10 },
    { itemIndex: 0, unitIndex: 0, damage: 0 },
    { itemIndex: 0, unitIndex: 0, damage: -10 } // já está no máximo
  ]), encounter);

  // Dano em duas espécies de uma vez, incluindo limite em 0
  const damaged = withCreaturesHealthChange(encounter, [
    { itemIndex: 0, unitIndex: 0, damage: 15 },
    { itemIndex: 0, unitIndex: 1, damage: 500 },
    { itemIndex: 1, unitIndex: 0, damage: 25 },
    { itemIndex: 99, unitIndex: 0, damage: 10 } // inválida ignorada
  ]);

  assert.equal(getCreatureUnits(damaged.items[0])[0].current, 112 - 15);
  assert.equal(getCreatureUnits(damaged.items[0])[1].current, 0);
  assert.equal(getCreatureUnits(damaged.items[1])[0].current, 73 - 25);

  // Cura limitada ao máximo
  const healed = withCreaturesHealthChange(damaged, [
    { itemIndex: 0, unitIndex: 0, damage: -50 },
    { itemIndex: 1, unitIndex: 0, damage: -10 }
  ]);
  assert.equal(getCreatureUnits(healed.items[0])[0].current, 112);
  assert.equal(getCreatureUnits(healed.items[1])[0].current, 73 - 25 + 10);

  // Desfazer volta só o último lançamento em bloco
  const undone = withLastHealthChangeUndone(healed);
  assert.equal(getCreatureUnits(undone.items[0])[0].current, 112 - 15);
  assert.equal(getCreatureUnits(undone.items[1])[0].current, 73 - 25);

  // Desfazer depois de adicionar criatura volta só os PV do lançamento e mantém a criatura adicionada
  const added = withCreatureAdded(damaged, damaged.items[0]);
  assert.equal(added.items[0].quantity, 3);
  const undoneAfterAdd = withLastHealthChangeUndone(added);
  assert.equal(undoneAfterAdd.items[0].quantity, 3);
  assert.equal(getCreatureUnits(undoneAfterAdd.items[0])[0].current, 112);
  assert.equal(getCreatureUnits(undoneAfterAdd.items[0])[1].current, 112);
  assert.equal(getCreatureUnits(undoneAfterAdd.items[1])[0].current, 73);

  // withoutCombatAdjustments remove todo rastro temporário
  const saved = withoutCombatAdjustments(healed);
  assert.equal(saved.lastHealthEdit, undefined);
  assert.equal(saved.temporaryAdjustments, undefined);
  assert.equal(saved.items[0].unitDamage, undefined);
  assert.equal(saved.items[1].unitDamage, undefined);
});

test("withLastHealthChangeUndone continua compatível com o formato antigo de withCreatureHealthChange", () => {
  const encounter = {
    items: [
      { kind: "creature", creatureId: "dracomante", quantity: 2 }
    ]
  };
  const damaged = withCreatureHealthChange(encounter, encounter.items[0], 1, 20);
  assert.equal(getCreatureUnits(damaged.items[0])[1].current, 112 - 20);
  const undone = withLastHealthChangeUndone(damaged);
  assert.equal(getCreatureUnits(undone.items[0])[1].current, 112);
});

test("getEncounterUnitLabels gera os mesmos rótulos do mapa tático", () => {
  const labels = getEncounterUnitLabels([
    { kind: "creature", creatureId: "dracomante", quantity: 2 },
    { kind: "creature", creatureId: "lobo-das-cavernas", quantity: 1 }
  ]);
  assert.equal(labels.get("0:0"), "D1");
  assert.equal(labels.get("0:1"), "D2");
  assert.equal(labels.get("1:0"), "LC");
});
