// Liga os PV do encontro às peças do mapa tático: o mapa lê e lança por aqui, e a página do encontro é avisada.
import { getChimeraHeadAbility, withChimeraDamage, withChimeraHealthUndone } from "./chimeraCombat.js";
import { isEncounterCleared } from "./combatLoot.js";
import { openCombatLoot } from "./combatLootView.js";
import { getCreatureById } from "./creatureCatalog/index.js";
import { getCreatureLook } from "./creatureLooks.js";
import { calculateCreatureDamage } from "./creatureDefenses.js";
import { getCreatureReinforcement } from "./creatureReinforcement.js";
import { getDamageType } from "./damageTypes.js";
import {
  getCreatureUnits, withCreatureHealthChange, withCreaturesHealthChange, withLastHealthChangeUndone
} from "./encounterCreatureHealth.js";

const PIECE_ID = /^creature:(\d+):.*:(\d+)$/;
const listenersByNode = new WeakMap();

const formatModifier = (value) => (Number.isFinite(value) ? (value > 0 ? `+${value}` : String(value).replace("-", "–")) : "—");

/** Os PV do encontro mudaram fora do mapa, ou por ele: as peças se atualizam. */
export function notifyCreatureHealth(node) {
  for (const listener of [...listenersByNode.get(node) ?? []]) listener();
}

/**
 * PV e ficha rápida das peças de um encontro. `onAdjusted` salva e redesenha a página do encontro que ficou por baixo;
 * sem ele, a ficha é só leitura. A Quimera tem PV compartilhados e o dano escolhe entre o corpo e as cabeças.
 */
export function createMapHealth(node, onAdjusted = null) {
  if (!node?.resolvedEncounter?.items?.length) return null;

  function find(pieceId) {
    const match = PIECE_ID.exec(pieceId ?? "");
    const item = match && node.resolvedEncounter?.items[Number(match[1])];
    if (item?.kind !== "creature") return null;
    const unitIndex = Number(match[2]);
    return {
      item, itemIndex: Number(match[1]), unitIndex,
      unit: getCreatureUnits(item)[unitIndex] ?? null,
      creature: item.creatureData ?? getCreatureById(item.creatureId),
      heads: item.creatureId === "quimera" ? node.chimeraHeads ?? null : null
    };
  }

  function calculate({ item, creature, heads, unit }, { amount, typeId, magical, target }, half) {
    if (!heads) {
      return calculateCreatureDamage(creature, { amount, typeId: typeId || null, magical: Boolean(typeId && magical), half });
    }
    const value = half ? Math.floor(amount / 2) : amount;
    const { reduction = 0 } = withChimeraDamage(node.resolvedEncounter, item, heads[target], typeId, value).lastChimeraHit ?? {};
    const isLaunched = value > 0 && getDamageType(typeId) && unit.current > 0;
    return { amount: value - (isLaunched ? reduction : 0), reasons: isLaunched && reduction ? [`RD ${reduction}`] : [], review: false };
  }

  function commit(next) {
    if (next === node.resolvedEncounter) return false;
    const wasCleared = isEncounterCleared(node);
    node.resolvedEncounter = next;
    onAdjusted();
    notifyCreatureHealth(node);
    if (!wasCleared && isEncounterCleared(node)) openCombatLoot(node);
    return true;
  }

  function getUnitHealth(pieceId) {
    const unit = find(pieceId)?.unit;
    return unit ? { current: unit.current, max: unit.max } : null;
  }

  return {
    canEdit: Boolean(onAdjusted),
    get canUndo() { return Boolean(onAdjusted && node.resolvedEncounter?.lastHealthEdit); },

    /** Janela com o que os derrotados deixam. */
    openLoot: () => openCombatLoot(node),

    /** `{ current, max }`, ou null para quem não é do encontro ou não tem PV em número. */
    getHealth: getUnitHealth,

    /** O que a ficha rápida mostra, ou null se a peça não é uma criatura do encontro. */
    getSheet(pieceId) {
      const found = find(pieceId);
      if (!found) return null;
      const { item, creature, heads } = found;
      const stats = creature?.stats ?? {};
      const reinforcement = getCreatureReinforcement(item, stats.hitPoints);
      const abilities = heads
        ? [creature.abilities.find(({ name }) => name === "Mente Tripla"), ...heads.map(({ name, weakness }) => ({
          name, text: `Fraqueza: ${getDamageType(weakness).label}. ${getChimeraHeadAbility(name).text}`
        }))]
        : creature?.abilities ?? [];
      return {
        challenge: item.challengeLabel ?? "",
        description: getCreatureLook(creature, heads),
        health: getUnitHealth(pieceId),
        hitPointsText: stats.hitPointsText ?? "",
        targets: heads ? heads.map(({ name }, index) => [String(index), name]) : [],
        stats: [
          ["Defesa", stats.defense ?? "—"], ["Fort", formatModifier(stats.fortitude)],
          ["Ref", formatModifier(stats.reflex)], ["Von", formatModifier(stats.will)]
        ],
        lines: [
          ...(creature?.actions ?? []).map(({ name, text }) => [name || "Ataque", text]),
          reinforcement.attack && ["Reforço", `Some +${reinforcement.attack} às jogadas de ataque.`],
          stats.speedText && ["Deslocamento", stats.speedText],
          stats.defensesText && ["Defesas", stats.defensesText],
          stats.senses && ["Sentidos", stats.senses]
        ].filter(Boolean),
        abilities: abilities.filter(Boolean).map(({ name, timing, cost, text }) =>
          [[name, [timing, cost].filter(Boolean).join(", ")].filter(Boolean).join(" · "), text])
      };
    },

    /** Dano cheio e metade antes de lançar, com os motivos da conta. */
    preview(pieceId, launch) {
      const found = find(pieceId);
      if (!found?.unit) return null;
      const full = calculate(found, launch, false);
      const half = calculate(found, launch, true);
      return { full: full.amount, half: half.amount, reasons: full.reasons, review: full.review || half.review };
    },

    /** Lança dano, metade ou cura (`mode`: "damage", "half" ou "heal"). Devolve os PV que mudaram, ou null. */
    apply(pieceId, mode, launch) {
      const found = find(pieceId);
      if (!onAdjusted || !found?.unit || !Number.isSafeInteger(launch.amount) || launch.amount < 1) return null;
      const { item, itemIndex, unitIndex, unit, heads } = found;
      const encounter = node.resolvedEncounter;
      if (heads) {
        const value = mode === "half" ? Math.floor(launch.amount / 2) : launch.amount;
        if (mode === "heal") {
          const next = withCreatureHealthChange(encounter, item, unitIndex, -value);
          if (next === encounter) return 0;
          const { lastChimeraHit, ...healed } = next;
          commit(healed);
        } else commit(withChimeraDamage(encounter, item, heads[launch.target], launch.typeId, value));
      } else {
        const damage = mode === "heal" ? -launch.amount : calculate(found, launch, mode === "half").amount;
        commit(withCreaturesHealthChange(encounter, [{ itemIndex, unitIndex, damage }]));
      }
      return find(pieceId).unit.current - unit.current;
    },

    /** Desfaz o último lançamento, feito aqui ou na página do encontro. Devolve as peças que mudaram. */
    undo() {
      const encounter = node.resolvedEncounter;
      const edit = encounter?.lastHealthEdit;
      if (!onAdjusted || !edit) return [];
      const undo = node.chimeraHeads ? withChimeraHealthUndone : withLastHealthChangeUndone;
      commit(undo(encounter));
      return (edit.changes ?? [edit]).map(({ itemIndex, unitIndex }) =>
        `creature:${itemIndex}:${encounter.items[itemIndex]?.creatureId}:${unitIndex}`);
    },

    subscribe(listener) {
      if (!listenersByNode.has(node)) listenersByNode.set(node, new Set());
      const listeners = listenersByNode.get(node);
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}
