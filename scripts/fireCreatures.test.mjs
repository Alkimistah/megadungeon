import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { catalogCreatureIds } from "./ecology/catalogIds.mjs";
import { creatureCatalog, creaturesByType, getAutomaticCreatureCatalog, getCreatureById } from "../src/creatureCatalog/index.js";
import { getWaterVariants } from "../src/creatureCatalog/waterVariants.js";
import { getAirVariants } from "../src/creatureCatalog/airVariants.js";
import { getDarkVariants } from "../src/creatureCatalog/darkVariants.js";
import { getEarthVariants } from "../src/creatureCatalog/earthVariants.js";
import { getLightVariants } from "../src/creatureCatalog/lightVariants.js";
import { FLOOR_RANGES } from "../src/floorRanges.js";
import { getThreatRole } from "../src/threatCreationRules.js";

const APPROVED = {
  "cao-do-inferno-nd-6": "385d40740ee5", "cao-do-inferno-nd-8": "ec27f9de6016",
  "diabrete-explosivo-nd-5": "c5fdaa5cd250", "diabrete-explosivo-nd-8": "54699bd9ce5a",
  "pakk-nd-7": "53709c152fd5", "pakk-nd-9": "b28797f5de4f",
  "salamandra-plebeia-nd-5": "f07e98ce1200", "salamandra-plebeia-nd-8": "c8e03eb01015",
  "salamandra-guerreira-nd-9": "141909080b82", "salamandra-nobre-nd-10": "d66a7dd77b12",
  "dracomante-nd-8": "dd7156c9a275", "uraghian-jovem-nd-8": "954d5ceb860f",
  "uraghian-adulto-nd-10": "f7e0575b90d6", "centopeia-dragao-nd-9": "71483df8c7e4",
  "ber-baram-nd-10": "4c2ae52f98c3", "mashin-samurai-nd-6": "e09619ab4950",
  "mashin-samurai-nd-8": "8c26b7d8e3da", "golem-de-ferro-nd-8": "b446aec2cf90",
  "fenix-nd-9": "6ee610b8e800", "gigante-do-fogo-nd-9": "e510a2c28788",
  "gigante-do-fogo-nd-13": "3a2b3043d4ac", "serpentaar-nd-15": "35baa3b3d7c5"
};

// Ordem dos ids por tipo no catálogo de 36203e7.
const BASE_ORDER = {
  animal: "d50a12c6692e",
  construct: "8ccfdd5ef636",
  spirit: "ddd04fef19c7",
  humanoid: "adc563f28677",
  monster: "7554ed105793",
  undead: "ed574b97ed49",
  event: "e1133167216b"
};

const fireIds = new Set([...Object.keys(APPROVED), "hidra-nd-9", "hidra-nd-11"]);
const waterIds = new Set([...creatureCatalog.flatMap(getWaterVariants), ...creatureCatalog.flatMap(getEarthVariants), ...creatureCatalog.flatMap(getAirVariants), ...creatureCatalog.flatMap(getDarkVariants), ...creatureCatalog.flatMap(getLightVariants)].map(({ id }) => id));

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(Object.keys(value).sort()
    .filter((key) => value[key] !== undefined)
    .map((key) => [key, canonical(value[key])]));
}

function hash(value) {
  return createHash("sha256").update(JSON.stringify(canonical(value))).digest("hex").slice(0, 12);
}

function findCreature(id) {
  const creature = getCreatureById(id);
  assert.ok(creature, `Ficha ausente: ${id}`);
  return creature;
}

test("as fichas são as aprovadas", () => {
  for (const [id, approved] of Object.entries(APPROVED)) {
    const { name, size, role, challengeRating, stats, actions, abilities, skillsText = null, treasure } = findCreature(id);
    assert.equal(hash({ name, size, role, challengeRating, stats, actions, abilities, skillsText, treasure }), approved, id);
  }
});

test("Hidra de Fogo", () => {
  const base = findCreature("hidra");
  const variants = [
    {
      nd: 9, initiative: 8, defense: 28, fortitude: 21, reflex: 15, will: 7, hitPoints: 360, healing: 65,
      action: "Três mordidas +27 (2d6+11 mais 2d6 fogo).", heads: "seis", breath: "9d6 com três", dc: 28,
      skills: "Furtividade +3 (+13 em lava)"
    },
    {
      nd: 11, initiative: 9, defense: 35, fortitude: 24, reflex: 18, will: 9, hitPoints: 550, healing: 100,
      action: "Cinco mordidas +34 (3d6+9 mais 2d6 fogo).", heads: "dez", breath: "15d6 com cinco", dc: 31,
      skills: "Furtividade +4 (+14 em lava)"
    }
  ];
  for (const { nd, initiative, defense, fortitude, reflex, will, hitPoints, healing, action, heads, breath, dc, skills } of variants) {
    const creature = findCreature(`hidra-nd-${nd}`);
    assert.equal(creature.name, "Hidra de Fogo");
    assert.equal(creature.challengeRating, nd);
    assert.equal(creature.size, base.size);
    assert.equal(creature.role, base.role);
    assert.equal(creature.treasure, base.treasure);
    assert.deepEqual(creature.stats, {
      ...base.stats, initiative, perception: initiative, defense, fortitude, reflex, will, hitPoints,
      defensesText: `cura acelerada ${healing}, imunidade a fogo`,
      speedText: "9m (6q), natação 9m (6q), inclusive em lava"
    });
    assert.equal(creature.skillsText, skills);
    assert.deepEqual(creature.actions, [{ name: "Corpo a Corpo", text: action }]);
    assert.deepEqual(creature.abilities, [
      {
        name: "Cortar Cabeças", timing: null,
        text: `Atacar uma cabeça impõe –2 no teste de ataque. Se o ataque causar pelo menos 25 pontos de dano de corte, a cabeça é decepada e a hidra perde uma mordida. Depois de 1d4 rodadas, duas novas nascem no lugar (até ${heads} cabeças). Para impedir isso, é preciso cauterizar o pescoço, causando 25 pontos de dano de ácido ou frio na hidra. Se todas as cabeças forem decepadas e todos os pescoços cauterizados, ela morre.`
      },
      {
        name: "Sopro das Cabeças", timing: "Padrão",
        text: `As cabeças sopram juntas num cone de 9m. Criaturas na área sofrem 3d6 pontos de dano de fogo por cabeça (${breath}; Ref CD ${dc} reduz à metade). Recarga (movimento).`
      }
    ]);
  }
});

test("toda forma diz de onde veio", () => {
  const variants = creatureCatalog.filter(({ id }) => fireIds.has(id));
  assert.equal(variants.length, 24);
  assert.deepEqual(new Set(variants.map(({ id }) => id)), fireIds);
  const knownIds = catalogCreatureIds();
  for (const variant of variants) {
    const { id, regionalVariantOf, adaptedFrom, source, sources, description, challengeRating, roleSource } = variant;
    const base = findCreature(id.replace(/-nd-\d+$/, ""));
    assert.equal(id, `${base.id}-nd-${challengeRating}`);
    assert.equal(regionalVariantOf, base.id);
    assert.equal(adaptedFrom, base.name);
    assert.deepEqual(source, { book: "Masmorra de Práxis" });
    assert.deepEqual(sources, [source]);
    assert.equal(roleSource, "explicit");
    const band = base.id === "pakk" ? " e pela regra de bandos (p. 388)" : "";
    const origin = `Adaptação de ${base.name}, ND ${base.challengeRating} (${base.source.book}, p. ${base.source.bookPage}), para o ND ${challengeRating} pela tabela de Ameaças de Arton (p. 387)${band}.`;
    assert.deepEqual(description, [...(base.description ?? []), origin]);
    assert.ok(knownIds.has(id), id);
    if (base.id === "salamandra-plebeia") {
      assert.equal(variant.role, "minion");
      assert.deepEqual(variant.roleMetadata, getThreatRole("minion"));
    }
  }
});

test("fora do sorteio das outras faixas", () => {
  for (const profile of [undefined, ...FLOOR_RANGES]) {
    assert.ok(getAutomaticCreatureCatalog(profile).every(({ id }) => !fireIds.has(id)), profile?.id);
  }
  for (const [type, creatures] of Object.entries(creaturesByType)) {
    const ids = creatures.map(({ id }) => id).filter((id) => !waterIds.has(id));
    const old = ids.filter((id) => !fireIds.has(id));
    const forms = ids.filter((id) => fireIds.has(id));
    assert.equal(hash(old), BASE_ORDER[type], type);
    assert.deepEqual(ids, [...old, ...forms], type);
  }
  assert.ok([...fireIds].every((id) => getCreatureById(id)));
});
