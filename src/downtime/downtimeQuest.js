import { PRAXIS_AREAS, drawRumor } from "../praxis/praxisCity.js";
import { subjectName, subjectRumors, subjectWatchers } from "../praxis/praxisRumors.js";
import { COLUMN_LABELS } from "../treasure/treasureBatch.js";
import { pick, randomInt } from "../random.js";
import {
  CURSE_EFFECTS,
  questDc,
  questOutcome,
  ruinLoss,
  trainingBenefits,
} from "./downtimeRules.js";

/** O que o personagem procura (LB p. 278-279). Sem objetivo, toda recompensa é sorteada. */
export const QUEST_GOALS = ["information", "other", "none"];

const VALID_COLUMNS = new Set(["money", "items", "both"]);

function assertValidColumns(columns) {
  if (!VALID_COLUMNS.has(columns)) {
    throw new RangeError(`Colunas de tesouro inválidas: ${columns}`);
  }
}

/** Lista todos os NPCs de locais de Práxis (sem segredos). */
export function praxisNpcs() {
  const npcs = [];
  for (const area of PRAXIS_AREAS) {
    for (const place of area.places) {
      if (place.npc) {
        npcs.push({
          name: place.npc.name,
          place: place.name,
          text: place.npc.text,
        });
      }
    }
  }
  return npcs;
}

/** Lista os locais de Práxis que possuem rumores. */
export function praxisRumorPlaces() {
  const places = [];
  for (const area of PRAXIS_AREAS) {
    for (const place of area.places) {
      if (Array.isArray(place.rumors) && place.rumors.length > 0) {
        places.push(place);
      }
    }
  }
  return places;
}

/** Monta uma linha de pedido de tesouro no formato aceito por buildBatch/rollBatch. */
export function treasureRequest(level, columns) {
  assertValidColumns(columns);
  return {
    challengeRating: String(level),
    columns,
    mode: "padrão",
    quantity: 1,
  };
}

/** Rótulo legível para um tesouro de recompensa da busca. */
export function treasureLabel(level, columns) {
  assertValidColumns(columns);
  return `Tesouro · ND ${level} · Padrão · ${COLUMN_LABELS[columns]}`;
}

function rollReward(level, usedNpcNames, rng) {
  const die = randomInt(rng, 1, 6);
  if (die === 1) {
    return { die, side: "reward", type: "treasure", title: treasureLabel(level, "money"), level, columns: "money" };
  }
  if (die === 3) {
    return { die, side: "reward", type: "treasure", title: treasureLabel(level, "items"), level, columns: "items" };
  }
  if (die === 5) {
    return { die, side: "reward", type: "treasure", title: treasureLabel(level, "both"), level, columns: "both" };
  }
  if (die === 2) {
    const allNpcs = praxisNpcs();
    const available = allNpcs.filter((n) => !usedNpcNames.has(n.name));
    const npc = pick(rng, available.length > 0 ? available : allNpcs);
    usedNpcNames.add(npc.name);
    return { die, side: "reward", type: "favor", title: "Favor", npc };
  }
  if (die === 4) {
    const place = pick(rng, praxisRumorPlaces());
    const rumor = drawRumor(place, undefined, rng);
    return { die, side: "reward", type: "information", title: "Informação", place: place.name, rumor };
  }
  const training = trainingBenefits(level);
  if (!training.applicable) {
    return rollReward(level, usedNpcNames, rng);
  }
  const benefit = pick(rng, training.benefits);
  return { die, side: "reward", type: "power", title: "Poder", benefit };
}

/**
 * Rumor sobre o assunto escolhido: pista ou revelação.
 * `current` é o texto em cena: "Outro rumor" não o repete quando há alternativa.
 */
export function drawSubjectRumor({ subject, depth, current }, rng) {
  const all = subjectRumors(subject, depth);
  const others = all.filter(({ text }) => text !== current);
  const rumor = pick(rng, others.length ? others : all);
  return {
    side: "reward",
    type: "rumor",
    title: `${depth === "revelation" ? "Revelação" : "Pista"}: ${rumor.npc}`,
    subject,
    depth,
    alternatives: all.length - 1,
    ...rumor,
  };
}

/** Primeira recompensa de uma busca com objetivo: o que o personagem queria. */
function wantedReward({ goal, subject, successes }, rng) {
  if (goal === "information") {
    return drawSubjectRumor({ subject, depth: successes === 3 ? "revelation" : "clue" }, rng);
  }
  return { side: "reward", type: "wanted", title: "O que procurava" };
}

function rollPunishment(level, watchers, rng) {
  const die = randomInt(rng, 1, 6);
  if (die === 1) {
    return { die, side: "punishment", type: "ruin", title: "Ruína (menor)", severity: "minor", ...ruinLoss(level, "minor") };
  }
  if (die === 2) {
    return { die, side: "punishment", type: "shaken", title: "Abalo", pm: -level };
  }
  if (die === 3) {
    return { die, side: "punishment", type: "complication", title: "Complicação", npc: pick(rng, watchers) };
  }
  if (die === 4) {
    return { die, side: "punishment", type: "wound", title: "Ferimento", pv: -level };
  }
  if (die === 5) {
    return { die, side: "punishment", type: "curse", title: "Maldição", effects: CURSE_EFFECTS };
  }
  return { die, side: "punishment", type: "ruin", title: "Ruína (maior)", severity: "major", ...ruinLoss(level, "major") };
}

/** Consequências de uma busca. Com objetivo, a primeira recompensa é o que o personagem queria e o resto é sorteado. */
export function rollQuestConsequences({ level, successes, bold, goal = "none", subject = null }, rng) {
  if (!QUEST_GOALS.includes(goal)) throw new RangeError(`Objetivo de busca desconhecido: ${goal}`);
  if (goal === "information") subjectName(subject);
  const { punishments, rewards } = questOutcome(successes, bold);
  if (punishments > 0) {
    const watchers = goal === "information" ? subjectWatchers(subject) : praxisNpcs();
    return Array.from({ length: punishments }, () => rollPunishment(level, watchers, rng));
  }
  const usedNpcNames = new Set();
  const wanted = rewards > 0 && goal !== "none" ? [wantedReward({ goal, subject, successes }, rng)] : [];
  const drawn = Array.from({ length: rewards - wanted.length }, () => rollReward(level, usedNpcNames, rng));
  return [...wanted, ...drawn];
}

/** Textos prontos (título, corpo e resumo curto) para cada consequência da busca. */
export function entryText(entry) {
  switch (entry.type) {
    case "treasure":
      return {
        title: entry.title,
        body: 'Role depois em "Rolar tesouros".',
        short: `${entry.title}.`,
      };
    case "favor":
      return {
        title: "Favor",
        body: `Um favor de um NPC (sugestão: ${entry.npc.name}, ${entry.npc.place}) ou outro favor à escolha do jogador, com aprovação do mestre. Vale por uma cena.`,
        short: `Favor (sugestão: ${entry.npc.name}).`,
      };
    case "rumor":
      return {
        title: entry.title,
        body: `${entry.teller}: "${entry.text}"`,
        short: `${entry.title}. ${entry.teller}: "${entry.text}"`,
      };
    case "wanted":
      return {
        title: entry.title,
        body: "O personagem consegue o que queria, com aprovação do mestre.",
        short: "Consegue o que procurava.",
      };
    case "information":
      return {
        title: "Informação",
        body: `Um rumor (sugestão do ${entry.place}: "${entry.rumor}") ou outra informação à escolha do jogador, com aprovação do mestre.`,
        short: `Informação (rumor do ${entry.place}).`,
      };
    case "power":
      return {
        title: "Poder",
        body: `Benefício de treinamento sorteado: ${entry.benefit}. Some ao subir de nível.`,
        short: `Poder: ${entry.benefit}.`,
      };
    case "ruin":
      return {
        title: entry.title,
        body: entry.text,
        short: `${entry.title}.`,
      };
    case "shaken":
      return {
        title: "Abalo",
        body: `Na próxima aventura, PM máximos −${Math.abs(entry.pm)}.`,
        short: "Abalo.",
      };
    case "complication":
      return {
        title: "Complicação",
        body: `O mestre define a complicação (sugestão: ${entry.npc.name}, ${entry.npc.place}, passa a ficar de olho no personagem).`,
        short: "Complicação.",
      };
    case "wound":
      return {
        title: "Ferimento",
        body: `Na próxima aventura, PV máximos −${Math.abs(entry.pv)}. Cura não remove.`,
        short: "Ferimento.",
      };
    case "curse":
      return {
        title: "Maldição",
        body: `Um efeito de Rogar Maldição na próxima aventura, à escolha do mestre: ${entry.effects.map((e) => `${e.name}: ${e.text}`).join(" ")}`,
        short: "Maldição.",
      };
    default:
      throw new RangeError(`Tipo de consequência desconhecido: ${entry.type}`);
  }
}

/** Linha de resumo da busca para narrar, no formato da prévia. */
export function summarizeQuest({ level, bold, description = "", skills, successes, entries }) {
  const [p1, p2, third] = skills;
  const thirdText = typeof third === "string" ? third : `${third.roll} ${third.skill}`;
  const dc = questDc(level, bold);
  const descPart = description ? ` (${description})` : "";
  const plural = successes === 1 ? "" : "s";
  const shorts = entries.map((e) => entryText(e).short).join(" ") || "Nada acontece.";
  return `${bold ? "Busca ousada" : "Busca"}${descPart} — ${p1}, ${p2}, ${thirdText}; CD ${dc}: ${successes} sucesso${plural}. ${shorts}`;
}
