import { formatChallengeRating } from "./challenge.js";
import { pickWeighted } from "./random.js";

const FORMAT_WEIGHTS = { test: 60, trap: 30, free: 10 };

const CLIMATE_FAMILIES = {
  chuva: ["Chuva", "Tempestade"],
  vento: ["Vento forte", "Vendaval", "Furacão", "Tornado"],
  frio: ["Frio", "Frio extremo", "Neve"],
  calor: ["Calor", "Calor extremo"],
  neblina: ["Neblina"],
  granizo: ["Granizo"],
};

export function climateFamilyOf(climateName) {
  for (const [family, names] of Object.entries(CLIMATE_FAMILIES)) {
    if (names.includes(climateName)) return family;
  }
  return null;
}

const CLIMATE_PRIORITY = ["chuva", "granizo", "neblina", "vento", "frio", "calor"];

export function pickClimateName(climateNames) {
  const candidates = (climateNames ?? []).filter((name) => climateFamilyOf(name));
  if (candidates.length === 0) return null;
  const rank = (name) => CLIMATE_PRIORITY.indexOf(climateFamilyOf(name));
  return candidates.reduce((best, name) => (rank(name) < rank(best) ? name : best));
}

function isEligible(scene, environment) {
  if (scene.terrain != null && scene.terrain !== environment.terrain) return false;
  const features = scene.features ?? [];
  if (features.length === 0) return true;
  const present = environment.features ?? [];
  return features.some((feature) => present.includes(feature));
}

function pickUniform(rng, list) {
  return pickWeighted(rng, list.map((item) => ({ item, weight: 1 }))).item;
}

function trapCandidates(scene, traps) {
  const excluded = scene.excludedTrapTags ?? [];
  return (traps ?? []).filter((trap) => !(trap.tags ?? []).some((tag) => excluded.includes(tag)));
}

export function pickTreasureScene({ environment, scenes, climateNotes, traps, baseDC, treasureChallenge, rng }) {
  const eligible = scenes.filter((scene) => isEligible(scene, environment));
  const byFormat = (format) => eligible.filter((scene) => scene.format === format);

  if (eligible.length === 0) {
    throw new Error(`Nenhuma cena de tesouro elegível para o terreno ${environment.terrain}.`);
  }

  const formats = Object.keys(FORMAT_WEIGHTS).filter((format) => byFormat(format).length > 0);
  let format = pickWeighted(rng, formats.map((name) => ({ name, weight: FORMAT_WEIGHTS[name] }))).name;
  let scene = pickUniform(rng, byFormat(format));
  let trap = null;

  if (format === "trap") {
    const candidates = trapCandidates(scene, traps);
    if (candidates.length > 0) {
      trap = pickUniform(rng, candidates);
    } else if (byFormat("test").length > 0) {
      format = "test";
      scene = pickUniform(rng, byFormat("test"));
    } else {
      const rest = formats.filter((name) => name !== "trap");
      if (rest.length === 0) {
        throw new Error(`Nenhuma cena de tesouro utilizável para o terreno ${environment.terrain}.`);
      }
      format = pickWeighted(rng, rest.map((name) => ({ name, weight: FORMAT_WEIGHTS[name] }))).name;
      scene = pickUniform(rng, byFormat(format));
    }
  }

  const family = climateFamilyOf(environment.climate);
  const familyNotes = family ? (climateNotes ?? []).filter((note) => note.family === family) : [];
  const note = familyNotes.length > 0 ? pickUniform(rng, familyNotes) : null;

  const result = {
    sceneId: scene.id,
    format,
    climateNoteId: note?.id ?? null,
    trap,
    treasureChallenge,
    dc: baseDC,
  };

  if (format === "test") {
    const adjustment = note?.dcAdjustment ?? 0;
    const affected = note?.affectsSkills ?? [];
    result.steps = (scene.steps ?? []).map((step) => {
      const skillDcs = step.skills.map((skill) => ({ skill, dc: baseDC + (affected.includes(skill) ? adjustment : 0) }));
      return {
        skills: step.skills,
        text: step.text,
        dc: baseDC + (step.skills.some((skill) => affected.includes(skill)) ? adjustment : 0),
        skillDcs,
      };
    });
  }

  return result;
}

export function describeTreasureScene(treasureScene, { scenes, climateNotes }) {
  const scene = scenes.find((item) => item.id === treasureScene.sceneId);
  const note = treasureScene.climateNoteId
    ? (climateNotes ?? []).find((item) => item.id === treasureScene.climateNoteId)
    : null;
  const nd = formatChallengeRating(treasureScene.treasureChallenge);
  const isTest = treasureScene.format === "test";
  const isTrap = treasureScene.format === "trap";

  return {
    description: scene?.description ?? "",
    climate: note?.text ?? null,
    test: isTest
      ? {
          successes: scene?.successes ?? 0,
          dc: treasureScene.dc,
          steps: treasureScene.steps ?? [],
          failure: scene?.failure ?? "",
          failureLine: `Na segunda falha: ${scene?.failure ? `${scene.failure.charAt(0).toLowerCase()}${scene.failure.slice(1)} → ` : ""}Tesouro Metade (ND ${nd}).`,
        }
      : null,
    trapPlacement: isTrap ? scene?.trapPlacement ?? null : null,
    outcome: isTest
      ? ""
      : isTrap
        ? "O grupo pega o tesouro mesmo se falhar contra a armadilha."
        : "O grupo pega o tesouro.",
    treasureLine: `Tesouro ND ${nd}`,
  };
}
