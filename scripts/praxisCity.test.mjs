import assert from "node:assert/strict";
import test from "node:test";
import { planes31to50Profile } from "../src/floorProfiles/planes31to50.js";
import { PRAXIS_AREAS, PRAXIS_OVERVIEW, describeReturnCosts, drawRumor } from "../src/praxis/praxisCity.js";
import { BUILDINGS, DISTRICTS, MAP_SIZE, frameMap } from "../src/praxis/praxisMap.js";

test("as sete áreas e os vinte locais seguem o conteúdo aprovado", () => {
  assert.deepEqual(PRAXIS_AREAS.map(a => a.id), ["coracao", "guilda", "comercial", "social", "arcano", "borda-viva", "arredores"]);
  assert.equal(PRAXIS_AREAS.flatMap(a => a.places).length, 20);
  for (const p of PRAXIS_AREAS.flatMap(a => a.places)) {
    assert.ok(p.description.length > 80, p.id);
    assert.ok(p.rumors.length >= 10, p.id);
    assert.equal(new Set(p.rumors).size, p.rumors.length, p.id);
  }
});

test("todo distrito tem placa no mapa e todo local da cidade tem edifício", () => {
  assert.deepEqual(Object.keys(DISTRICTS), PRAXIS_AREAS.map(a => a.id));
  const inCity = PRAXIS_AREAS.filter(a => a.id !== "arredores");
  assert.ok(inCity.every(a => DISTRICTS[a.id].outline && DISTRICTS[a.id].focus));
  assert.deepEqual(Object.keys(BUILDINGS).sort(), inCity.flatMap(a => a.places.map(p => p.id)).sort());
  for (const area of inCity) {
    const [left, top, right, bottom] = DISTRICTS[area.id].focus;
    for (const { id } of area.places) {
      const { x, y } = BUILDINGS[id];
      assert.ok(x > left && x < right && y > top && y < bottom, `${id} fora do distrito`);
    }
  }
});

test("o enquadramento mostra a cidade inteira ou enche o quadro com o distrito", () => {
  const stage = { width: 728, height: 743 };
  const whole = frameMap(stage, null);
  assert.equal(whole.scale, 728 / MAP_SIZE);
  assert.equal(whole.x, 0);
  for (const { focus } of Object.values(DISTRICTS)) {
    if (!focus) continue;
    const { scale, x, y } = frameMap(stage, focus);
    assert.ok(scale > whole.scale);
    assert.ok(x <= 0 && x + MAP_SIZE * scale >= stage.width && y <= 0 && y + MAP_SIZE * scale >= stage.height);
  }
});

test("nenhum texto revela o segredo da campanha", () => {
  const all = JSON.stringify({ PRAXIS_OVERVIEW, PRAXIS_AREAS });
  assert.doesNotMatch(all, /archon|kallyadranoch|regente velado|\bselo\b/i);
  assert.doesNotMatch(all, /teto de nível|1 nível por exploração/i);
});

test("preços, pulseiras e tamanho batem com o design", () => {
  const place = id => PRAXIS_AREAS.flatMap(a => a.places).find(p => p.id === id);
  assert.ok(place("veu-da-nevoa").services.some(s => s.includes("T$ 1 por noite")));
  assert.ok(place("multiplas-trishas").services.some(s => s.includes("T$ 5 por noite")));
  assert.ok(place("rubro-andar").services.some(s => s.includes("T$ 25 por noite")));
  assert.ok(place("salao-de-registro").services.some(s => s.includes("A masmorra absorve a experiência")));
  assert.ok(place("entrada-da-masmorra").services.some(s => s.includes("T$ 100 por grupo de até 4")));
  assert.equal(place("mercado-dos-cristais").crystalTable, true);
  assert.ok(["arena-de-simulacao", "salao-de-registro"].every(id => place(id).services.some(s => /acesso gratuito|é gratuito/.test(s))));
  assert.match(PRAXIS_OVERVIEW.size, /3,2 km/);
  assert.equal(PRAXIS_OVERVIEW.travel.length, 8);
});

test("o sorteio não repete o último rumor e aguenta um rumor só", () => {
  const p = { rumors: ["a", "b"] };
  for (let i = 0; i < 20; i++) assert.equal(drawRumor(p, "a", Math.random), "b");
  assert.equal(drawRumor({ rumors: ["único"] }, "único"), "único");
  assert.equal(drawRumor(p, undefined, () => 0), "a");
});

test("os custos dos Planos vêm do perfil e só entram no guia com a faixa visível", () => {
  const entrance = PRAXIS_AREAS.flatMap(a => a.places).find(p => p.id === "entrada-da-masmorra");
  assert.ok(!entrance.services.some(s => /andar (31|36|41|46)/.test(s)), "faixa oculta no acesso normal");
  assert.deepEqual(describeReturnCosts([{ id: "sem-entradas" }, planes31to50Profile]), [
    "Retorno ao andar 31: T$ 800 mais T$ 200 por extra.",
    "Retorno ao andar 36: T$ 1.200 mais T$ 300 por extra.",
    "Retorno ao andar 41: T$ 1.600 mais T$ 400 por extra.",
    "Retorno ao andar 46: T$ 2.400 mais T$ 600 por extra."
  ]);
});
