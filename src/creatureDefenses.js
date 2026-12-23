import { damageTypeCatalog, getDamageType } from "./damageTypes.js";

const CLAUSE_START = "imunidade|redução|vulnerabilidade|resistência|cura|fortificação|natureza|incorpóre|maior que|evasão|[−-]5 na maior|sofre";
const COMMA_CLAUSE_SPLIT = new RegExp(`,\\s*(?=${CLAUSE_START})`, "g");

function splitClauses(text) {
  if (!text) return [];
  return text
    .split(";")
    .flatMap(part => part.split(COMMA_CLAUSE_SPLIT))
    .map(clause => clause.trim())
    .filter(Boolean);
}

function stripParens(clause) {
  return clause
    .replace(/\([^)]*\)/g, " ")
    .replace(/[,.\s]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function splitList(text) {
  return text
    .split(/\s*(?:,|\be\b|\bou\b)\s*/)
    .map(item => item.trim())
    .filter(Boolean);
}

function resolveDamageTypeToken(raw) {
  const cleaned = raw.replace(/^dano(?:\s+de)?\s+/, "").trim();
  if (!cleaned) return null;
  if (cleaned === "mental") return getDamageType("psíquico");
  return getDamageType(cleaned);
}

function parseException(rawExcept) {
  const tokens = splitList(rawExcept.trim());
  if (tokens.length === 0) return { except: null, unknown: true };

  const types = [];
  let magical = false;

  for (const token of tokens) {
    const parts = token.split(/\s+/).filter(Boolean);
    let recognizedToken = false;
    let remaining = token;

    if (parts.length > 0 && /^mágic[oa]$/.test(parts[parts.length - 1])) {
      magical = true;
      recognizedToken = true;
      remaining = parts.slice(0, -1).join(" ").trim();
    }

    if (remaining) {
      const damageType = resolveDamageTypeToken(remaining);
      if (!damageType) {
        return { except: null, unknown: true };
      }
      types.push(damageType.id);
      recognizedToken = true;
    }

    if (!recognizedToken) {
      return { except: null, unknown: true };
    }
  }

  return { except: { types, magical }, unknown: false };
}

function applyMaxReductionPenalty(reductions, clause, review) {
  if (reductions.length === 0) {
    review.push(clause);
    return;
  }
  const maxAmount = Math.max(...reductions.map(r => r.amount));
  const ties = reductions.filter(r => r.amount === maxAmount);
  if (ties.length > 1) review.push(clause);
  ties[0].amount = Math.max(0, ties[0].amount - 5);
}

export function parseCreatureDefenses(creature) {
  const rawText = (creature?.stats?.defensesText || "").toLowerCase().replace(/\s+/g, " ").trim();
  const immune = new Set();
  const vulnerable = new Set();
  const reductions = [];
  const review = [];
  const incorporeal = rawText.includes("incorpóre");
  const undead = creature?.type === "undead";

  for (const clause of splitClauses(rawText)) {
    const parens = [...clause.matchAll(/\(([^)]*)\)/g)].map(m => m[1]);
    const clean = stripParens(clause);

    if (/^imunidade\s+a\s+/.test(clean)) {
      if (parens.some(p => /\b(?:exceto|conforme)\b/.test(p))) {
        review.push(clause);
      }
      const listPart = clean.replace(/^imunidade\s+a\s+/, "");
      for (const item of splitList(listPart)) {
        if (item === "dano") {
          review.push(clause);
          continue;
        }
        const type = resolveDamageTypeToken(item);
        if (type) immune.add(type.id);
      }
      continue;
    }

    if (/^vulnerabilidade\s+a\s+/.test(clean)) {
      const listPart = clean.replace(/^vulnerabilidade\s+a\s+/, "");
      for (const item of splitList(listPart)) {
        const type = resolveDamageTypeToken(item);
        if (type) vulnerable.add(type.id);
        else review.push(clause);
      }
      continue;
    }

    const generalRd = clean.match(/^(?:redução de dano|resistência a dano)\s+(\d+)(?:\s*\/\s*(.+))?$/);
    if (generalRd) {
      const amount = Number(generalRd[1]);
      const parsedExcept = generalRd[2] ? parseException(generalRd[2]) : { except: null, unknown: false };
      reductions.push({ amount, types: null, except: parsedExcept.except, unknown: parsedExcept.unknown });
      continue;
    }

    const typedRd = clean.match(/^redução\s+(?:de|a)\s+(.+?)\s+(\d+)(?:\s*\/\s*(.+))?$/);
    if (typedRd) {
      const items = splitList(typedRd[1]);
      const types = [];
      let allRecognized = items.length > 0;
      for (const item of items) {
        const type = resolveDamageTypeToken(item);
        if (type) types.push(type.id);
        else allRecognized = false;
      }
      if (!allRecognized) {
        review.push(clause);
        continue;
      }
      const amount = Number(typedRd[2]);
      const parsedExcept = typedRd[3] ? parseException(typedRd[3]) : { except: null, unknown: false };
      reductions.push({ amount, types, except: parsedExcept.except, unknown: parsedExcept.unknown });
      continue;
    }

    if (/^[−-]5 na maior redução de dano da ficha\b/.test(clean)) {
      applyMaxReductionPenalty(reductions, clause, review);
      continue;
    }

    if (clean.includes("redução de") || clean.includes("vulnerabilidade") || /\bdano\b/.test(clean)) {
      review.push(clause);
    }
  }

  for (const ability of creature?.abilities || []) {
    if (ability?.name === "Imunidades Lefeu") {
      const text = (ability.description || ability.text || "").toLowerCase().replace(/\s+/g, " ");
      const match = text.match(/imunes a ([^.]+)/);
      if (match) {
        for (const item of splitList(match[1])) {
          const type = resolveDamageTypeToken(item);
          if (type) immune.add(type.id);
        }
      }
    }
  }

  return { immune, vulnerable, reductions, review, incorporeal, undead };
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getTypeTerms(typeId) {
  const type = getDamageType(typeId);
  if (!type) return [];
  const terms = new Set([type.label.toLowerCase(), ...type.aliases.map(a => a.toLowerCase())]);
  if (typeId === "psychic") terms.add("mental");
  return [...terms];
}

const ALL_TERMS = damageTypeCatalog.flatMap(type => getTypeTerms(type.id)).map(escapeRegExp).join("|");
const ANY_TYPE = new RegExp(`(?:^|[^a-zà-ú])(?:${ALL_TERMS})(?![a-zà-ú])`, "i");
// Frases em que a própria criatura sofre metade do dano, como "…Para Morrer!" do ogro e a Carapaça do thuwarokk.
const HALVED_DAMAGE = new RegExp([
  "\\bdano\\b.*\\bsofre\\b.*\\breduzid[oa] à metade",
  "\\bsofre (?:apenas )?metade do dano\\b(?! se falhar)",
  "\\bquando sofre dano\\b.*\\breduz(?:ir)? esse dano à metade",
  "\\breduz todo dano\\b.*\\bsofre pela metade"
].join("|"), "i");

function hasAbilityReviewForType(creature, typeId) {
  const terms = getTypeTerms(typeId);
  if (terms.length === 0) return false;
  const typePattern = terms.map(escapeRegExp).join("|");
  const sufferRegex = new RegExp(
    `\\bsofr(?:e|er|esse)\\s+(?:\\d+\\s+)?(?:pontos\\s+de\\s+)?dano(?:\\s+m[aá]gico)?\\s+(?:de\\s+)?(?:${typePattern})\\b`,
    "i"
  );
  const mentionRegex = new RegExp(`(?:^|[^a-zà-ú])(?:${typePattern})(?![a-zà-ú])`, "i");

  for (const ability of creature?.abilities || []) {
    const name = ability?.name || "";
    const text = ability?.description || ability?.text || "";
    if (sufferRegex.test(text)) return true;
    if (text.split(/[.;]/).some(sentence => HALVED_DAMAGE.test(sentence)
      && (mentionRegex.test(sentence) || !ANY_TYPE.test(sentence)))) return true;
    if (/^(?:absorver|imunidade elemental)\b/i.test(name) && (mentionRegex.test(name) || mentionRegex.test(text))) {
      return true;
    }
  }
  return false;
}

function isReductionBypassed(reduction, typeId, magical) {
  if (!reduction.except) return false;
  const typeMatches = reduction.except.types.length === 0 || reduction.except.types.includes(typeId);
  const magicalMatches = !reduction.except.magical || magical;
  return typeMatches && magicalMatches;
}

export function calculateCreatureDamage(creature, { amount, typeId = null, magical = false, half = false }) {
  let value = Math.floor(amount);
  if (!Number.isFinite(value) || value <= 0) {
    return { amount: 0, reasons: [], review: false };
  }

  if (half) {
    value = Math.floor(value / 2);
  }

  if (!typeId) {
    return { amount: value, reasons: [], review: false };
  }

  const defenses = parseCreatureDefenses(creature);
  const baseReview = defenses.review.length > 0 || hasAbilityReviewForType(creature, typeId);

  if (magical && (creature?.abilities || []).some(a => a?.name === "Imunidade a Magia")) {
    return { amount: 0, reasons: ["imune a magia"], review: true };
  }

  if (defenses.undead && typeId === "darkness") {
    return { amount: value === 0 ? 0 : -value, reasons: ["morto-vivo"], review: baseReview };
  }

  if (defenses.immune.has(typeId)) {
    return { amount: 0, reasons: ["imune"], review: baseReview };
  }

  if (defenses.incorporeal && !magical && typeId !== "essence") {
    return { amount: 0, reasons: ["só mágico"], review: baseReview };
  }

  const reasons = [];
  if (defenses.vulnerable.has(typeId)) {
    value = Math.floor(value * 1.5);
    reasons.push("vuln.");
  }

  let totalRd = 0;
  let usedUnknownRd = false;
  for (const reduction of defenses.reductions) {
    if (reduction.types !== null && !reduction.types.includes(typeId)) continue;
    if (isReductionBypassed(reduction, typeId, magical)) continue;
    if (reduction.amount > 0) {
      totalRd += reduction.amount;
      if (reduction.unknown) usedUnknownRd = true;
    }
  }

  if (totalRd > 0) {
    value = Math.max(0, value - totalRd);
    reasons.push(`RD ${totalRd}`);
  }

  return {
    amount: value,
    reasons,
    review: baseReview || usedUnknownRd
  };
}
