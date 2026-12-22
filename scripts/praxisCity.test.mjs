import assert from "node:assert/strict";
import test from "node:test";
import { planes31to50Profile } from "../src/floorProfiles/planes31to50.js";
import { PRAXIS_AREAS, PRAXIS_OVERVIEW, describeReturnCosts, drawRumor } from "../src/praxis/praxisCity.js";

test("as sete áreas e os vinte locais seguem o conteúdo aprovado", () => {
  assert.deepEqual(PRAXIS_AREAS.map(a => a.id), ["coracao", "guilda", "comercial", "social", "arcano", "borda-viva", "arredores"]);
  assert.equal(PRAXIS_AREAS.flatMap(a => a.places).length, 20);
  for (const p of PRAXIS_AREAS.flatMap(a => a.places)) {
    assert.ok(p.description.length > 80, p.id);
    assert.ok(p.rumors.length >= 10, p.id);
    assert.equal(new Set(p.rumors).size, p.rumors.length, p.id);
  }
  assert.ok(PRAXIS_AREAS.filter(a => a.id !== "arredores").every(a => a.hotspots.length >= 1));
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
