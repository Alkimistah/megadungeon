import test from "node:test";
import assert from "node:assert/strict";
import { createRng } from "../src/random.js";
import {
  ATTRIBUTES,
  T20_SKILLS,
  TABLE_6_6,
  STARTING_MONEY,
  CURSE_EFFECTS,
  trainingDc,
  trainingCost,
  trainingBenefits,
  questDc,
  rollThirdSkill,
  questOutcome,
  sustenanceWeek,
  sustenanceTotal,
  formatMoney,
  craftPlan,
  craftOutcome,
  ruinLoss,
  summarizeTraining,
  summarizeWork,
} from "../src/downtime/downtimeRules.js";

test("constantes básicas possuem tamanho e chaves esperadas", () => {
  assert.equal(ATTRIBUTES.length, 6);
  assert.equal(T20_SKILLS.length, 29);
  assert.deepEqual(
    [...T20_SKILLS].sort((a, b) => a.localeCompare(b, "pt-BR")),
    T20_SKILLS,
  );
  for (let roll = 2; roll <= 24; roll++) {
    assert.ok(TABLE_6_6[roll], `Tabela 6-6 deve ter entrada ${roll}`);
  }
  assert.equal(STARTING_MONEY[1], "4d6");
  assert.equal(STARTING_MONEY[6], 3000);
  assert.equal(STARTING_MONEY[20], 260000);
  assert.deepEqual(
    CURSE_EFFECTS.map((c) => c.name),
    ["Debilidade", "Doença", "Fraqueza", "Isolamento"],
  );
});

test("treinamento: CD, custo e benefícios por nível", () => {
  assert.equal(trainingDc(6), 13);
  assert.equal(trainingCost(6), 600);

  const b6 = trainingBenefits(6);
  assert.equal(b6.applicable, true);
  assert.equal(b6.benefits.includes("+1 em todas as perícias"), false);

  const b5 = trainingBenefits(5);
  assert.equal(b5.applicable, true);
  assert.equal(b5.benefits.includes("+1 em todas as perícias"), true);

  const b20 = trainingBenefits(20);
  assert.equal(b20.applicable, false);
  assert.deepEqual(b20.benefits, []);
});

test("busca: CD, consequências e rolagem da 3ª perícia", () => {
  assert.equal(questDc(6, false), 23);
  assert.equal(questDc(6, true), 28);

  assert.deepEqual(questOutcome(0, true), { punishments: 1, rewards: 0 });
  assert.deepEqual(questOutcome(1, true), { punishments: 0, rewards: 0 });
  assert.deepEqual(questOutcome(2, false), { punishments: 0, rewards: 1 });
  assert.deepEqual(questOutcome(2, true), { punishments: 0, rewards: 2 });
  assert.deepEqual(questOutcome(3, true), { punishments: 0, rewards: 3 });

  // rng fixo que gera 6 no primeiro d12 e 7 no segundo d12
  const values = [5 / 12 + 0.01, 6 / 12 + 0.01];
  let idx = 0;
  const fixedRng = () => values[idx++];
  assert.deepEqual(rollThirdSkill(fixedRng), { roll: 13, skill: "Sobrevivência" });

  // rng determinístico com createRng mantém faixa válida
  const rng = createRng("semente-teste");
  for (let i = 0; i < 20; i++) {
    const res = rollThirdSkill(rng);
    assert.ok(res.roll >= 2 && res.roll <= 24);
    assert.equal(res.skill, TABLE_6_6[res.roll]);
  }
});

test("sustento: cálculo semanal, total e validação", () => {
  assert.equal(sustenanceWeek(14), 0);
  assert.equal(sustenanceWeek(15), 1);
  assert.equal(sustenanceWeek(18), 4);
  assert.equal(sustenanceWeek(21), 7);

  const res = sustenanceTotal([18, 12, 21]);
  assert.deepEqual(res.weeks, [4, 0, 7]);
  assert.equal(res.total, 11);

  assert.throws(() => sustenanceTotal([]), RangeError);
  assert.throws(() => sustenanceTotal([15, 16, 17, 18, 19]), RangeError);
  assert.throws(() => sustenanceTotal([18, Number.NaN]), RangeError);
  assert.throws(() => sustenanceTotal([18, Infinity]), RangeError);
  assert.throws(() => sustenanceTotal([18, "15"]), RangeError);
});

test("formatMoney exibe T$ e TC no formato pt-BR", () => {
  assert.equal(formatMoney(11667), "T$ 1.166 e 7 TC");
  assert.equal(formatMoney(50), "T$ 5");
  assert.equal(formatMoney(4), "4 TC");
  assert.equal(formatMoney(0), "T$ 0");
  assert.equal(formatMoney(94), "T$ 9 e 4 TC");
});

test("craftPlan e craftOutcome: casos do LB e regras de TC", () => {
  // Couraça superior com 2 melhorias (price 500, simples)
  const couraca = craftPlan({
    price: 500,
    kind: "superior",
    complex: false,
    improvements: 2,
  });
  assert.equal(couraca.itemPrice, 3500);
  assert.equal(couraca.dc, 25);
  assert.equal(couraca.unitMaterialTc, 11667);
  assert.equal(formatMoney(couraca.unitMaterialTc), "T$ 1.166 e 7 TC");

  // Espada longa (15, complexa) indo de 0 para 1 melhoria como item existente
  const espadaMelh = craftPlan({
    price: 15,
    kind: "superior",
    complex: true,
    improvements: 1,
    existingImprovements: 0,
  });
  assert.equal(espadaMelh.unitMaterialTc, 1000);
  assert.equal(espadaMelh.dc, 25);

  // Espada longa comum
  const espadaComum = craftPlan({
    price: 15,
    kind: "common",
    complex: true,
    weeks: 1,
  });
  assert.equal(espadaComum.unitMaterialTc, 50);
  assert.equal(formatMoney(espadaComum.unitMaterialTc), "T$ 5");

  // Consumível de T$ 1 com double e 2 semanas
  const cons = craftPlan({
    price: 1,
    kind: "consumable",
    complex: false,
    weeks: 2,
    double: true,
  });
  assert.equal(cons.perTest, 14);
  assert.equal(cons.unitMaterialTc, 4);
  assert.equal(formatMoney(cons.unitMaterialTc), "4 TC");
  assert.equal(cons.blockMaterialTc, 94);
  assert.equal(formatMoney(cons.blockMaterialTc), "T$ 9 e 4 TC");

  // Óleo (T$ 0,1)
  const oleo = craftPlan({
    price: 0.1,
    kind: "consumable",
    complex: false,
    weeks: 1,
  });
  assert.equal(oleo.unitMaterialTc, 1);

  // Validações de RangeError
  assert.throws(
    () => craftPlan({ price: 15, kind: "superior", complex: true, improvements: 2, existingImprovements: 2 }),
    RangeError,
  );
  assert.throws(
    () => craftPlan({ price: 15, kind: "common", complex: true, weeks: 0 }),
    RangeError,
  );
  assert.throws(
    () => craftPlan({ price: 0, kind: "common", complex: false, weeks: 1 }),
    RangeError,
  );

  // craftOutcome
  assert.deepEqual(craftOutcome(couraca, { passed: false, existing: false, failedBy5: true }), {
    made: 0,
    failedWeeks: 1,
    materialUsedTc: 0,
    itemRuined: false,
  });
  assert.deepEqual(craftOutcome(espadaMelh, { passed: false, existing: true, failedBy5: true }), {
    made: 0,
    failedWeeks: 1,
    materialUsedTc: 0,
    itemRuined: true,
  });
  assert.deepEqual(craftOutcome(espadaMelh, { passed: false, existing: true, failedBy5: false }), {
    made: 0,
    failedWeeks: 1,
    materialUsedTc: 0,
    itemRuined: false,
  });
  assert.deepEqual(craftOutcome(cons, { passed: 2, existing: false, failedBy5: false }), {
    made: 28,
    failedWeeks: 0,
    materialUsedTc: 94,
    itemRuined: false,
  });
  assert.throws(() => craftOutcome(cons, { passed: -1 }), RangeError);
  assert.throws(() => craftOutcome(cons, { passed: 3 }), RangeError);
  assert.throws(() => craftOutcome(cons, { passed: 1.5 }), RangeError);

  // Sucesso parcial sem arredondamento duplo (T$ 1 em 4 semanas, 3 sucessos -> 10 TC)
  const comum4Sem = craftPlan({
    price: 1,
    kind: "common",
    complex: false,
    weeks: 4,
  });
  assert.deepEqual(craftOutcome(comum4Sem, { passed: 3, existing: false, failedBy5: false }), {
    made: 3,
    failedWeeks: 1,
    materialUsedTc: 10,
    itemRuined: false,
  });
});

test("ruinLoss calcula perdas e trata nível 1 com 4d6", () => {
  assert.equal(ruinLoss(6, "minor").amount, 750);
  assert.equal(ruinLoss(6, "major").amount, 1500);

  const lvl1 = ruinLoss(1, "minor");
  assert.equal(lvl1.amount, null);
  assert.match(lvl1.text, /4d6/);
});

test("resumos de treinamento e trabalho seguem o formato da prévia", () => {
  const tr = summarizeTraining({
    level: 6,
    attr: "Força",
    paid: true,
    successes: 2,
  });
  assert.equal(
    tr,
    "Treinamento com Força, CD 13, pago T$ 600: 2 sucessos. Escolhe 1 benefício do próximo nível.",
  );

  const wk = summarizeWork({
    mode: "money",
    weeks: 3,
    skill: "Ofício (armeiro)",
    total: 11,
  });
  assert.equal(wk, "Trabalhou 3 semanas com Ofício (armeiro): T$ 11.");
});
