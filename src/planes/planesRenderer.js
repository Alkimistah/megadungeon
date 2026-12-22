import { assetUrl } from "../assetUrl.js";
import { getCreatureById } from "../creatureCatalog/index.js";
import { rollIslandSectorTreasure } from "../archipelagoSectorTreasure.js";
import { createEncounterCombatPage } from "../encounterCombatPage.js";
import { createNodeTacticalMap } from "../nodeTacticalMap.js";
import { createFireTacticalMap } from "./fireMaps.js";
import { createWaterTacticalMap } from "./waterMaps.js";
import { createEarthTacticalMap } from "./earthMaps.js";
import { tacticalEncounterSession } from "../tacticalEncounterSession.js";
import { openTacticalMapFullscreen } from "../tacticalMapRenderer.js";
import { getPlane } from "./planesRegistry.js";
import { createMeeple, MEEPLE_SPECS } from "./meeples.js";
import { getPlanesTier, LAST_PLANES_FLOOR, PLANE_DOORS, PLANES_TIERS, PRESSURE_LEVELS } from "./planesContent.js";

const MAP_BUILDERS = { fogo: createFireTacticalMap, agua: createWaterTacticalMap, terra: createEarthTacticalMap };

function pct(x) {
  return `${(x / 15.36).toFixed(2)}%`;
}

function buildDoorMask(region) {
  const [start, end] = region;
  const left = start < 5 ? "#000 0" : `#0000 ${pct(start)},#000 ${pct(start + 12)}`;
  const right = end > 1530 ? "#000 100%" : `#000 ${pct(end - 12)},#0000 ${pct(end)}`;
  return `linear-gradient(90deg,${left},${right})`;
}

function getTrayStatusText(snapshot, selectedCount) {
  if (selectedCount > 0) {
    return "Toque no lugar para onde eles vão.";
  }
  if (snapshot.remaining === 0) {
    return "O caminho está aberto.";
  }
  const hasFree = snapshot.characters.some((c) => c.status === "free");
  if (hasFree) {
    if (snapshot.step === 5) {
      return "Toque em quem vai agir.";
    }
    const eventLabel = snapshot.remaining === 1 ? "Falta 1 evento" : `Faltam ${snapshot.remaining} eventos`;
    return `Toque em quem vai agir. ${eventLabel} para descer.`;
  }
  const hasSent = snapshot.characters.some((c) => c.status === "sent");
  if (hasSent || snapshot.hasStartedEvent) {
    return "Comece um dos eventos.";
  }
  return "Todos estão exaustos.";
}

function createKindBadge({ kind, optional, revealed }) {
  const wrap = document.createElement("div");
  wrap.className = "planes-event-kind";

  const icon = document.createElement("img");
  icon.alt = "";
  icon.className = "planes-kind-icon";

  const label = document.createElement("span");

  if (optional || (kind === "suspicious" && revealed?.outcome === "treasure")) {
    icon.src = assetUrl("/assets/icons/treasure.svg");
    label.textContent = optional ? "Tesouro guardado · opcional" : "Tesouro";
  } else if (kind === "suspicious") {
    icon.src = assetUrl("/assets/icons/unknown.svg");
    label.textContent = revealed ? "Pressão do plano" : "Algo suspeito";
  } else if (kind === "challenge") {
    icon.src = assetUrl("/assets/icons/arcticons--rpg-dice.svg");
    icon.classList.add("planes-kind-icon-dice");
    label.textContent = "Desafio de perícias";
  } else if (kind === "boss") {
    icon.src = assetUrl("/assets/icons/boss.svg");
    label.textContent = "Chefe da faixa";
  } else {
    icon.src = assetUrl("/assets/icons/normal.svg");
    label.textContent = "Combate";
  }

  wrap.append(icon, label);
  return wrap;
}

function revelationText(plane, { outcome, passed, pressure }) {
  switch (outcome) {
    case "pressure-up":
      if (passed) return "O plano reage, mas o grupo percebe a tempo. A pressão não muda.";
      return pressure.before === pressure.after
        ? "O plano reage. A pressão continua Extrema."
        : `O plano reage. A pressão sobe para ${PRESSURE_LEVELS[pressure.after].name}.`;
    case "pressure-down":
      if (!passed) return plane.revelation.missed;
      return pressure.before === pressure.after
        ? `${plane.revelation.calmed} A pressão continua Nula.`
        : `${plane.revelation.calmed} A pressão desce para ${PRESSURE_LEVELS[pressure.after].name}.`;
    case "treasure":
      return passed ? "Era um tesouro, e ele é do grupo." : plane.revelation.treasureLost;
    case "combat":
      return passed ? "São inimigos, e eles não esperavam o grupo: começam surpreendidos." : "São inimigos, e o combate começa.";
    case "challenge":
      return passed ? "É um desafio, e o grupo começa com 1 sucesso." : "É um desafio, e o grupo começa do zero.";
  }
}

function buildTreasureSummary({ challenge, seed }) {
  const summary = document.createElement("div");
  summary.className = "planes-treasure-summary";
  summary.setAttribute("aria-live", "polite");

  async function load() {
    const message = document.createElement("p");
    message.textContent = "Carregando tesouro…";
    summary.replaceChildren(message);
    try {
      const { renderSummary } = await import("../treasure/treasureDialog.js");
      renderSummary(summary, rollIslandSectorTreasure(challenge, seed).gains);
    } catch {
      message.textContent = "Não foi possível abrir o tesouro. Tente de novo.";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "planes-end";
      retry.textContent = "Tentar de novo";
      retry.addEventListener("click", load);
      summary.replaceChildren(message, retry);
    }
  }

  void load();
  return summary;
}

function captureFocusTarget(container) {
  const active = document.activeElement;
  if (!active || !container.contains(active)) return null;
  if (active.dataset.characterId && active.closest(".planes-tray")) {
    return `.planes-tray .planes-meeple[data-character-id="${active.dataset.characterId}"]`;
  }
  if (active.dataset.eventHit) {
    return `.planes-event-hit[data-event-hit="${active.dataset.eventHit}"]`;
  }
  if (active.dataset.containHit) {
    return ".planes-hold .planes-event-hit";
  }
  if (active.dataset.eventGo) {
    return `.planes-go[data-event-go="${active.dataset.eventGo}"]`;
  }
  if (active.dataset.containGo) {
    return ".planes-hold .planes-go";
  }
  if (active.dataset.phenomenonToggle) {
    return `.planes-phen-toggle[data-phenomenon-toggle="${active.dataset.phenomenonToggle}"]`;
  }
  if (active.dataset.action) {
    return `.planes-end[data-action="${active.dataset.action}"]`;
  }
  return null;
}

export function createPlanesRenderer({
  container,
  getSnapshot,
  actions,
  getRangeTitleElements,
  getParty,
  onChanged,
  onEncounterAdjusted,
  onThemeChange,
  onFinish
}) {
  let selectedDoorId = null;
  let selectedCharacterIds = [];
  let openPhenomenonId = null;
  let phenomenonDay = null;
  // Lutas com os avisos recolhidos, por andar, dia e evento. Não vai para o salvamento.
  const collapsedNotices = new Set();

  function syncChrome(snapshot) {
    const els = getRangeTitleElements?.();
    if (!els) return;
    if (snapshot.location === "hall") {
      if (els.titleElement) els.titleElement.textContent = "Planos Elementais · Salão das portas";
      if (els.headerProgress) {
        els.headerProgress.hidden = true;
        delete els.headerProgress.dataset.plane;
        els.headerProgress.replaceChildren();
      }
      if (els.dayCounters) els.dayCounters.hidden = false;
      if (els.floorDayTracker) els.floorDayTracker.hidden = true;
      if (els.expeditionDayValue) els.expeditionDayValue.textContent = String(snapshot.expeditionDays);
    } else {
      const plane = getPlane(snapshot.planeId);
      if (els.titleElement) els.titleElement.textContent = `${plane.name} · Andar ${snapshot.floor}`;
      if (els.headerProgress) {
        els.headerProgress.hidden = false;
        els.headerProgress.dataset.plane = snapshot.planeId;
        els.headerProgress.setAttribute("aria-label", `Andar ${snapshot.step} de 5 do plano`);
        const nodes = [];
        for (let i = 1; i <= 5; i += 1) {
          const pip = document.createElement("i");
          if (i <= snapshot.step) pip.classList.add("is-on");
          if (i === 5) pip.classList.add("is-boss");
          nodes.push(pip);
        }
        const text = document.createElement("span");
        text.textContent = `${snapshot.step} de 5`;
        nodes.push(text);
        els.headerProgress.replaceChildren(...nodes);
      }
      if (els.dayCounters) els.dayCounters.hidden = false;
      if (els.floorDayTracker) els.floorDayTracker.hidden = false;
      if (els.floorDayValue) els.floorDayValue.textContent = String(snapshot.dayOnFloor);
      if (els.expeditionDayValue) els.expeditionDayValue.textContent = String(snapshot.expeditionDays);
    }
  }

  function openPlanesDialog({ trigger, fallbackSelector, className = "", buildContent }) {
    const dialog = document.createElement("dialog");
    dialog.className = "planes-dialog";
    if (className) dialog.classList.add(className);
    const planeId = getSnapshot()?.planeId;
    if (planeId) dialog.dataset.plane = planeId;

    const inner = document.createElement("div");
    inner.className = "planes-dialog-in";

    const close = () => {
      if (dialog.open) dialog.close();
    };

    buildContent(inner, close);
    dialog.appendChild(inner);

    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) close();
    });

    dialog.addEventListener("close", () => {
      dialog.remove();
      if (trigger && trigger.isConnected) {
        trigger.focus();
      } else if (fallbackSelector) {
        container.querySelector(fallbackSelector)?.focus();
      } else {
        container.querySelector("button:not(:disabled)")?.focus();
      }
    });

    document.body.appendChild(dialog);
    dialog.showModal();
    dialog.querySelector("button:not(:disabled)")?.focus();
  }

  function openContainDialog(snapshot, tier, trigger) {
    openPlanesDialog({
      trigger,
      fallbackSelector: '.planes-end[data-action="end-day"]',
      buildContent: (inner, close) => {
        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "planes-dialog-close";
        closeBtn.textContent = "Voltar ao andar";
        closeBtn.addEventListener("click", close);

        const title = document.createElement("h2");
        title.textContent = "Conter o plano";

        const who = document.createElement("div");
        who.className = "planes-dialog-who";
        if (snapshot.containSent) {
          who.appendChild(createMeeple(snapshot.containSent, { disabled: true }));
        }

        const info = document.createElement("p");
        info.textContent = `Teste de ${snapshot.containSkill}, CD ${tier?.dc ?? 24}. Pressão agora: ${PRESSURE_LEVELS[snapshot.pressure].name}.`;

        const actionsWrap = document.createElement("div");
        actionsWrap.className = "planes-dialog-actions";

        const outcomes = [
          { key: "critical", label: "Sucesso crítico: desce 2", primary: false },
          { key: "success", label: "Sucesso: desce 1", primary: true },
          { key: "failure", label: "Falha: nada muda", primary: false },
          { key: "fumble", label: "Falha crítica: sobe 1", primary: false }
        ];

        for (const outcome of outcomes) {
          const btn = document.createElement("button");
          btn.type = "button";
          if (outcome.primary) btn.className = "is-primary";
          btn.textContent = outcome.label;
          btn.addEventListener("click", () => {
            if (actions.resolveContain(outcome.key)) {
              close();
              onChanged?.();
            }
          });
          actionsWrap.appendChild(btn);
        }

        inner.append(closeBtn, title, who, info, actionsWrap);
      }
    });
  }

  function openEndDayDialog(snapshot, trigger) {
    openPlanesDialog({
      trigger,
      fallbackSelector: '.planes-end[data-action="end-day"]',
      buildContent: (inner, close) => {
        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "planes-dialog-close";
        closeBtn.textContent = "Voltar ao andar";
        closeBtn.addEventListener("click", close);

        const title = document.createElement("h2");
        title.textContent = `Encerrar o dia ${snapshot.dayOnFloor}?`;

        inner.append(closeBtn, title);

        if (snapshot.hasStartedEvent) {
          const warn = document.createElement("p");
          warn.textContent = "Termine os eventos em andamento antes de encerrar o dia.";
          inner.appendChild(warn);
          return;
        }

        const notActed = snapshot.characters.filter((c) => c.status !== "exhausted").length;
        if (notActed > 0) {
          const pCount = document.createElement("p");
          pCount.textContent =
            notActed === 1
              ? "1 personagem ainda não agiu hoje."
              : `${notActed} personagens ainda não agiram hoje.`;
          inner.appendChild(pCount);
        }

        const restText = PRESSURE_LEVELS[snapshot.pressure].rest;
        const badRestHint =
          snapshot.pressure === 2 || snapshot.pressure === 3 ? " (recupera metade do nível)" : "";
        const pRest = document.createElement("p");
        pRest.textContent = `Esta noite: ${restText}${badRestHint}.`;
        inner.appendChild(pRest);

        const heat = snapshot.phenomena.find(({ id }) => id === "calor");
        if (heat) {
          const title = document.createElement("strong");
          title.textContent = "Depois do descanso: Calor extremo.";
          const rule = document.createElement("p");
          rule.textContent = heat.text;
          const notice = document.createElement("div");
          notice.className = "planes-phen-notice";
          notice.append(title, rule);
          inner.appendChild(notice);
        }

        const nextPressure = Math.min(4, snapshot.pressure + 1);
        const pNext = document.createElement("p");
        if (nextPressure === snapshot.pressure) {
          pNext.textContent = "A pressão continua Extrema.";
        } else {
          pNext.textContent = `A pressão sobe de ${PRESSURE_LEVELS[snapshot.pressure].name} para ${PRESSURE_LEVELS[nextPressure].name}.`;
        }
        inner.appendChild(pNext);
        const nextCount = PRESSURE_LEVELS[nextPressure].phenomena;
        const forecast = document.createElement("p");
        forecast.textContent = `Amanhã: ${nextCount} ${nextCount === 1 ? "fenômeno" : "fenômenos"}.`;
        inner.appendChild(forecast);

        const actionsWrap = document.createElement("div");
        actionsWrap.className = "planes-dialog-actions";

        const confirmBtn = document.createElement("button");
        confirmBtn.type = "button";
        confirmBtn.className = "is-primary";
        confirmBtn.textContent = "Encerrar o dia";
        confirmBtn.addEventListener("click", () => {
          if (actions.endDay()) {
            selectedCharacterIds = [];
            close();
            onChanged?.();
          }
        });

        actionsWrap.appendChild(confirmBtn);
        inner.appendChild(actionsWrap);
      }
    });
  }

  function openDescendDialog(snapshot, trigger) {
    openPlanesDialog({
      trigger,
      fallbackSelector: '.planes-end[data-action="end-day"]',
      buildContent: (inner, close) => {
        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "planes-dialog-close";
        closeBtn.textContent = "Voltar ao andar";
        closeBtn.addEventListener("click", close);

        const title = document.createElement("h2");
        title.textContent = `Descer ao andar ${snapshot.floor + 1}?`;

        const hasExhausted = snapshot.characters.some((c) => c.status === "exhausted");
        const msg = document.createElement("p");
        msg.textContent = hasExhausted
          ? `Quem já agiu chega exausto ao andar ${snapshot.floor + 1}.`
          : `O grupo segue para o andar ${snapshot.floor + 1}.`;

        const actionsWrap = document.createElement("div");
        actionsWrap.className = "planes-dialog-actions";

        const confirmBtn = document.createElement("button");
        confirmBtn.type = "button";
        confirmBtn.className = "is-primary";
        confirmBtn.textContent = `Descer ao andar ${snapshot.floor + 1}`;
        confirmBtn.addEventListener("click", () => {
          if (actions.descend()) {
            selectedCharacterIds = [];
            close();
            onChanged?.();
          }
        });

        actionsWrap.appendChild(confirmBtn);
        inner.append(closeBtn, title, msg, actionsWrap);
        if (snapshot.events.some((ev) => ev.optional && ev.status === "open")) {
          const warning = document.createElement("p");
          warning.textContent = "O tesouro guardado fica para trás.";
          inner.insertBefore(warning, actionsWrap);
        }
      }
    });
  }

  function buildSentMeeplesRow(sentIds) {
    const who = document.createElement("div");
    who.className = "planes-dialog-who";
    for (const charId of sentIds) {
      who.appendChild(createMeeple(charId, { disabled: true }));
    }
    return who;
  }

  function buildTreasureView(treasure, close) {
    const view = document.createElement("section");
    view.className = "planes-treasure-view";
    const title = document.createElement("h2");
    title.textContent = "Tesouro conquistado";
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "planes-dialog-close";
    closeBtn.textContent = "Voltar ao andar";
    closeBtn.addEventListener("click", close);
    view.append(closeBtn, title, buildTreasureSummary(treasure));
    return view;
  }

  function openSuspiciousDialog(eventId, tier, trigger) {
    const event = getSnapshot().events.find(({ id }) => id === eventId);
    const eventButton = `.planes-go[data-event-go="${eventId}"]`;
    openPlanesDialog({
      trigger,
      fallbackSelector: `${eventButton}, .planes-end[data-action="end-day"]`,
      className: "planes-suspicious-dialog",
      buildContent: (inner, close) => {
        const title = document.createElement("h2");
        title.textContent = event.title;
        const who = buildSentMeeplesRow(event.sent);
        const text = document.createElement("p");
        const skills = document.createElement("strong");
        skills.textContent = event.skills.join(" ou ");
        text.append("Um personagem faz um teste de ", skills, `, CD ${tier.dc}.`);
        const buttons = document.createElement("div");
        buttons.className = "planes-dialog-actions";
        const back = document.createElement("button");
        back.type = "button";
        back.className = "planes-dialog-close";
        back.textContent = "Voltar ao andar";
        back.addEventListener("click", close);

        for (const passed of [true, false]) {
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = passed ? "Passou" : "Falhou";
          if (passed) button.className = "is-primary";
          button.addEventListener("click", () => {
            if (!actions.resolveSuspicious(eventId, passed)) return;
            const result = getSnapshot().events.find(({ id }) => id === eventId);
            const plane = getPlane(getSnapshot().planeId);
            onChanged?.();
            text.textContent = revelationText(plane, result.revealed);
            const next = document.createElement("button");
            next.type = "button";
            next.className = "is-primary";
            const combat = result.kind === "combat";
            const challenge = result.kind === "challenge";
            next.textContent = combat ? "Começar o combate" : challenge ? "Começar o desafio" : "Voltar ao andar";
            next.addEventListener("click", () => {
              close();
              const newTrigger = container.querySelector(eventButton);
              if (combat) openCombatDialog(eventId, newTrigger);
              if (challenge) openChallengeDialog(eventId, tier, newTrigger);
            });
            buttons.replaceChildren(next);
            inner.replaceChildren(title, who, text);
            if (result.treasure) inner.appendChild(buildTreasureSummary(result.treasure));
            inner.appendChild(buttons);
            next.focus();
          });
          buttons.appendChild(button);
        }
        inner.append(back, title, who, text, buttons);
      }
    });
  }

  function openChallengeDialog(eventId, tier, trigger) {
    const initialSnapshot = getSnapshot();
    const initial = initialSnapshot?.events.find((e) => e.id === eventId);
    if (!initial || !initial.challenge?.progress) return;
    const plane = getPlane(initialSnapshot.planeId);

    const dialog = document.createElement("dialog");
    dialog.className = "planes-dialog planes-challenge-dialog";
    if (initialSnapshot.planeId) dialog.dataset.plane = initialSnapshot.planeId;

    const inner = document.createElement("div");
    inner.className = "planes-dialog-in";

    const close = () => {
      if (dialog.open) dialog.close();
    };

    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
    });

    dialog.addEventListener("close", () => {
      dialog.remove();
      if (trigger && trigger.isConnected) {
        trigger.focus();
      } else {
        container.querySelector(`.planes-go[data-event-go="${eventId}"]`)?.focus() ||
          container.querySelector("button:not(:disabled)")?.focus();
      }
    });

    function renderChallengeContent(focusTarget = null) {
      const ev = getSnapshot()?.events.find((e) => e.id === eventId);
      const progress = ev?.challenge?.progress;
      if (!ev || !progress) return;

      const title = document.createElement("h2");
      title.textContent = ev.title;

      const who = buildSentMeeplesRow(ev.sent);

      const desc = document.createElement("p");
      desc.textContent = `${ev.text} CD ${tier?.dc ?? 24} em todos.`;

      const testsWrap = document.createElement("div");
      testsWrap.className = "planes-tests";

      progress.rows.forEach((row, index) => {
        const line = document.createElement("div");
        line.className = "planes-test";

        const skillLabel = document.createElement("span");
        skillLabel.textContent = row.river ? `${row.skill} (${plane.crossing.rowLabel})` : row.skill;

        const yesBtn = document.createElement("button");
        yesBtn.type = "button";
        yesBtn.className = "planes-test-yes";
        yesBtn.dataset.rowIndex = String(index);
        yesBtn.dataset.markKind = "success";
        yesBtn.setAttribute("aria-pressed", String(row.mark === "success"));
        yesBtn.textContent = "Sucesso";
        yesBtn.addEventListener("click", () => {
          const nextMark = row.mark === "success" ? null : "success";
          if (actions.setChallengeMark(eventId, index, nextMark)) {
            onEncounterAdjusted?.();
            renderChallengeContent({ index, kind: "success" });
          }
        });

        const noBtn = document.createElement("button");
        noBtn.type = "button";
        noBtn.className = "planes-test-no";
        noBtn.dataset.rowIndex = String(index);
        noBtn.dataset.markKind = "failure";
        noBtn.setAttribute("aria-pressed", String(row.mark === "failure"));
        noBtn.textContent = "Falha";
        noBtn.addEventListener("click", () => {
          const nextMark = row.mark === "failure" ? null : "failure";
          if (actions.setChallengeMark(eventId, index, nextMark)) {
            onEncounterAdjusted?.();
            renderChallengeContent({ index, kind: "failure" });
          }
        });

        line.append(skillLabel, yesBtn, noBtn);
        testsWrap.appendChild(line);
      });

      const countEl = document.createElement("p");
      countEl.className = "planes-challenge-count";
      const sStrong = document.createElement("strong");
      sStrong.textContent = `${progress.successes} de ${progress.needed}`;
      const fStrong = document.createElement("strong");
      fStrong.textContent = `${progress.failures} de 2`;
      countEl.append(sStrong, document.createTextNode(" sucessos · "), fStrong, document.createTextNode(" falhas"));

      const actionsWrap = document.createElement("div");
      actionsWrap.className = "planes-dialog-actions";

      if (progress.outcome === "won" || progress.outcome === "lost") {
        const finishBtn = document.createElement("button");
        finishBtn.type = "button";
        if (progress.outcome === "won") {
          finishBtn.className = "is-primary";
          finishBtn.textContent = "Desafio vencido: voltar ao andar";
        } else {
          finishBtn.textContent = "O desafio falhou: voltar ao andar";
        }
        finishBtn.addEventListener("click", () => {
          if (actions.finishChallenge(eventId)) {
            close();
            onChanged?.();
          }
        });
        actionsWrap.appendChild(finishBtn);
      }

      inner.replaceChildren(title, who, desc, testsWrap);
      if (progress.bonus) {
        const bonus = document.createElement("p");
        bonus.className = "planes-phen-notice";
        bonus.textContent = "1 sucesso veio do teste inicial.";
        inner.insertBefore(bonus, testsWrap);
      }
      if (ev.river) {
        const warning = document.createElement("p");
        warning.className = "planes-phen-notice";
        warning.textContent = plane.crossing.failureText;
        inner.appendChild(warning);
      }
      inner.append(countEl, actionsWrap);

      if (focusTarget) {
        inner
          .querySelector(`button[data-row-index="${focusTarget.index}"][data-mark-kind="${focusTarget.kind}"]`)
          ?.focus();
      }
    }

    renderChallengeContent();
    dialog.appendChild(inner);
    document.body.appendChild(dialog);
    dialog.showModal();
    dialog.querySelector("button:not(:disabled)")?.focus();
  }

  function captureSheetFocus(sheet) {
    const active = document.activeElement;
    if (!active || !sheet.contains(active)) return null;
    if (active.dataset.unitKey) return `.creature-health-unit[data-unit-key="${active.dataset.unitKey}"]`;
    if (active.dataset.encounterSelect) return `[data-encounter-select="${active.dataset.encounterSelect}"]`;
    if (active.id) return `#${active.id}`;
    if (active.dataset.encounterDamage !== undefined) return "[data-encounter-damage]";
    const label = active.textContent?.trim();
    if (active.tagName === "BUTTON" && label) {
      return { buttonText: label };
    }
    return null;
  }

  function restoreSheetFocus(sheet, target) {
    if (!target) return;
    if (typeof target === "string") {
      sheet.querySelector(target)?.focus({ preventScroll: true });
      return;
    }
    if (target.buttonText) {
      const btn = [...sheet.querySelectorAll("button")].find((b) => b.textContent?.trim() === target.buttonText);
      btn?.focus({ preventScroll: true });
    }
  }

  function buildBossPowersBlock(ev) {
    if (!Array.isArray(ev.bossPowers)) return null;
    const wrap = document.createElement("div");
    wrap.className = "planes-boss-powers";

    if (ev.bossPowers.length === 0) {
      const empty = document.createElement("p");
      empty.className = "planes-boss-powers-title";
      empty.textContent = "Pressão Nula: o chefe luta sem poderes extras.";
      wrap.appendChild(empty);
    } else {
      const title = document.createElement("p");
      title.className = "planes-boss-powers-title";
      title.textContent = `Poderes da pressão ${PRESSURE_LEVELS[ev.bossPressure].name}`;
      const list = document.createElement("ul");
      list.className = "planes-boss-powers-list";
      for (const power of ev.bossPowers) {
        const item = document.createElement("li");
        item.textContent = power;
        list.appendChild(item);
      }
      wrap.append(title, list);
    }

    // Em Nula, antes da luta, não há poder para tirar.
    if (ev.status !== "open" || ev.bossPowers.length > 0) {
      const note = document.createElement("p");
      note.className = "planes-boss-powers-note";
      note.textContent = ev.status === "open"
        ? "Conter o plano tira um poder por degrau."
        : "Vale a pressão do começo da luta.";
      wrap.appendChild(note);
    }
    return wrap;
  }

  function buildNoticesToggle(titles, content, key) {
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "planes-notices-toggle";
    const label = document.createElement("strong");
    const hint = document.createElement("span");
    toggle.append(label, hint);
    const update = () => {
      const open = !collapsedNotices.has(key);
      content.hidden = !open;
      label.textContent = open ? "Avisos da luta" : titles.join(" · ");
      hint.textContent = open ? "toque para recolher" : "toque para ler";
      toggle.setAttribute("aria-expanded", String(open));
    };
    toggle.addEventListener("click", () => {
      if (!collapsedNotices.delete(key)) collapsedNotices.add(key);
      update();
    });
    update();
    return toggle;
  }

  function openCombatDialog(eventId, trigger) {
    const snapshot = getSnapshot();
    const ev = snapshot?.events.find((e) => e.id === eventId);
    if (!ev || !ev.node) return;
    const plane = getPlane(snapshot.planeId);

    const hasGuards = ev.id === "floor-50-boss" && ev.bossPressure === 4;
    const hazard = Boolean(plane.mapHazard) && ev.combatPhenomena.includes(plane.mapHazard);
    const mapKey = `planes:${ev.node.id}${ev.river ? ":rio" : ""}${hazard ? ":perigo" : ""}${hasGuards ? ":guardas" : ""}`;
    tacticalEncounterSession.activate(mapKey);
    tacticalEncounterSession.setParty(ev.sent);

    const dialog = document.createElement("dialog");
    dialog.className = "archipelago-dialog archipelago-encounter-dialog planes-combat-dialog";
    if (snapshot.planeId) dialog.dataset.plane = snapshot.planeId;

    const layout = document.createElement("div");
    layout.className = "archipelago-encounter-layout";

    const close = () => {
      if (dialog.open) dialog.close();
    };

    const header = document.createElement("header");
    header.className = "planes-combat-header";

    const titleWrap = document.createElement("div");
    titleWrap.className = "planes-combat-title-wrap";
    const title = document.createElement("h2");
    title.textContent = ev.title;
    titleWrap.append(title, buildSentMeeplesRow(ev.sent));

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "planes-dialog-close";
    closeBtn.textContent = "Voltar ao andar";
    closeBtn.addEventListener("click", close);

    header.append(titleWrap, closeBtn);

    const body = document.createElement("div");
    body.className = "archipelago-encounter-body";
    if (!ev.node.resolvedEncounter) {
      body.classList.add("is-text-encounter");
    }

    const noticesKey = `${snapshot.seed}:${snapshot.floor}:${snapshot.dayOnFloor}:${eventId}`;
    const noticesContent = document.createElement("div");
    const noticeTitles = [];
    if (ev.combatPhenomena.length > 0 || ev.river || ev.surprised) {
      const notices = document.createElement("div");
      notices.className = "planes-combat-phenomena";
      if (ev.surprised) {
        const notice = document.createElement("p");
        notice.className = "planes-phen-notice";
        notice.textContent = "Os inimigos começam surpreendidos.";
        notices.appendChild(notice);
        noticeTitles.push("Inimigos surpreendidos");
      }
      for (const phenomenon of snapshot.phenomena.filter(({ id }) => ev.combatPhenomena.includes(id))) {
        const notice = document.createElement("div");
        notice.className = "planes-phen-notice";
        const name = document.createElement("strong");
        name.textContent = phenomenon.name;
        const rule = document.createElement("p");
        rule.textContent = phenomenon.combatText;
        notice.append(name, rule);
        notices.appendChild(notice);
        noticeTitles.push(phenomenon.name);
      }
      if (ev.river) {
        const notice = document.createElement("p");
        notice.className = "planes-phen-notice";
        notice.textContent = plane.crossing.combatText;
        notices.appendChild(notice);
        noticeTitles.push(plane.crossing.name);
      }
      noticesContent.appendChild(notices);
    }

    if (ev.kind === "boss") {
      const narration = document.createElement("div");
      narration.className = "archipelago-encounter-briefing planes-boss-narration";
      const p = document.createElement("p");
      p.textContent = ev.text;
      narration.appendChild(p);
      noticesContent.appendChild(narration);
      const powersBlock = buildBossPowersBlock(ev);
      if (powersBlock) {
        noticesContent.appendChild(powersBlock);
        noticeTitles.push(`Poderes da pressão ${PRESSURE_LEVELS[ev.bossPressure].name}`);
      }
    }
    // Avisos de uma linha só não ganham nada recolhidos.
    if (ev.combatPhenomena.length > 0 || Array.isArray(ev.bossPowers)) {
      body.appendChild(buildNoticesToggle(noticeTitles, noticesContent, noticesKey));
    }
    body.appendChild(noticesContent);

    const sheet = document.createElement("section");
    sheet.className = "planes-combat-sheet";

    if (!ev.node.resolvedEncounter) {
      const fallback = document.createElement("p");
      fallback.textContent = "Nenhuma composição elegível para o ND do encontro. Conduza o combate manualmente.";
      sheet.appendChild(fallback);
    } else {
      function showSheet(selectedKey) {
        const bodyScrollTop = body.scrollTop;
        const detailPanel = sheet.querySelector(".encounter-detail-panel");
        const detailScrollTop = detailPanel ? detailPanel.scrollTop : 0;
        const focusTarget = captureSheetFocus(sheet);

        sheet.replaceChildren(
          createEncounterCombatPage(ev.node, selectedKey, (key) => showSheet(key), [], null, {
            onEncounterAdjusted: () => {
              onEncounterAdjusted?.();
              showSheet(selectedKey);
            }
          })
        );

        body.scrollTop = bodyScrollTop;
        const nextDetailPanel = sheet.querySelector(".encounter-detail-panel");
        if (nextDetailPanel) nextDetailPanel.scrollTop = detailScrollTop;
        restoreSheetFocus(sheet, focusTarget);
      }
      showSheet();
    }

    body.appendChild(sheet);

    const footer = document.createElement("footer");
    footer.className = "archipelago-encounter-footer";

    const mapControl = document.createElement("div");
    mapControl.className = "archipelago-map-control";
    if (ev.node.resolvedEncounter) {
      const mapBtn = document.createElement("button");
      mapBtn.type = "button";
      mapBtn.className = "icon-button modal-tactical-map-toggle";
      mapBtn.setAttribute("aria-label", "Abrir mapa tático");
      const mapIcon = document.createElement("img");
      mapIcon.src = assetUrl("/assets/icons/game-icons--treasure-map.svg");
      mapIcon.alt = "";
      mapIcon.setAttribute("aria-hidden", "true");
      const mapSpan = document.createElement("span");
      mapSpan.textContent = "Mapa tático";
      mapBtn.append(mapIcon, mapSpan);
      mapBtn.addEventListener("click", () => {
        tacticalEncounterSession.setParty(ev.sent);
        const map = MAP_BUILDERS[snapshot.planeId]?.(ev, { seed: snapshot.seed, river: ev.river, hazard })
          ?? createNodeTacticalMap(ev.node);
        openTacticalMapFullscreen(map, {
          state: tacticalEncounterSession.openMap(mapKey, map)
        });
      });
      mapControl.appendChild(mapBtn);
    }

    const outcomes = document.createElement("div");
    outcomes.className = "planes-combat-outcomes";

    const loseBtn = document.createElement("button");
    loseBtn.type = "button";
    loseBtn.className = "planes-combat-lose";
    loseBtn.textContent = "Não venceram";
    loseBtn.addEventListener("click", () => {
      if (actions.resolveCombat(eventId, false)) {
        collapsedNotices.delete(noticesKey);
        close();
        onChanged?.();
      }
    });

    const winBtn = document.createElement("button");
    winBtn.type = "button";
    winBtn.className = "planes-combat-win is-primary";
    winBtn.textContent = "Venceram";
    winBtn.addEventListener("click", () => {
      if (ev.kind === "boss") {
        const victory = document.createElement("div");
        victory.className = "planes-boss-victory";
        const vTitle = document.createElement("h2");
        vTitle.textContent = "O plano foi vencido";
        const vText = document.createElement("p");
        vText.textContent = ev.id === "floor-50-boss"
          ? "O grupo venceu o último andar dos Planos Elementais. A expedição termina no salão das portas."
          : "O grupo pode voltar ao salão das portas para seguir adiante.";
        const vActions = document.createElement("div");
        vActions.className = "planes-dialog-actions";
        const backHallBtn = document.createElement("button");
        backHallBtn.type = "button";
        backHallBtn.className = "is-primary";
        backHallBtn.textContent = "Voltar ao salão";
        backHallBtn.addEventListener("click", () => {
          if (actions.resolveCombat(eventId, true)) {
            close();
            onChanged?.();
          }
        });
        vActions.appendChild(backHallBtn);
        victory.append(vTitle, vText, vActions);
        layout.replaceChildren(victory);
        backHallBtn.focus();
        return;
      }

      if (actions.resolveCombat(eventId, true)) {
        if (ev.optional) {
          const { treasure } = getSnapshot().events.find(({ id }) => id === eventId);
          const victory = buildTreasureView(treasure, close);
          victory.classList.add("planes-boss-victory", "planes-treasure-victory");
          layout.replaceChildren(victory);
          victory.querySelector("button").focus();
        } else {
          close();
        }
        onChanged?.();
      }
    });

    outcomes.append(loseBtn, winBtn);
    footer.append(mapControl, outcomes);
    layout.append(header, body, footer);
    dialog.appendChild(layout);

    dialog.addEventListener("close", () => {
      tacticalEncounterSession.setParty(getParty?.());
      dialog.remove();
      if (trigger && trigger.isConnected) {
        trigger.focus();
      } else {
        container.querySelector(`.planes-go[data-event-go="${eventId}"]`)?.focus() ||
          container.querySelector("button:not(:disabled)")?.focus();
      }
    });

    document.body.appendChild(dialog);
    dialog.showModal();
    closeBtn.focus();
  }

  function renderHall(snapshot) {
    onThemeChange?.(null);

    const finished = snapshot.floor > LAST_PLANES_FLOOR;
    const activeDoorId = finished ? null : selectedDoorId;
    const doneSet = new Set(snapshot.donePlanes || []);

    const hall = document.createElement("div");
    hall.className = "planes-hall planes-screen";
    if (activeDoorId) hall.classList.add("has-selection");

    const scene = document.createElement("div");
    scene.className = "planes-hall-scene";

    const imgWrap = document.createElement("div");
    imgWrap.className = "planes-hall-img-wrap";

    const shutImg = document.createElement("img");
    shutImg.className = "planes-hall-shut";
    shutImg.src = assetUrl("/assets/planes/salao-fechado.webp");
    shutImg.alt = "Salão com seis portas fechadas";
    imgWrap.appendChild(shutImg);

    for (const door of PLANE_DOORS) {
      const spent = doneSet.has(door.id);
      const doorImg = document.createElement("img");
      doorImg.className = spent ? "planes-hall-spent" : "planes-hall-open";
      if (activeDoorId === door.id) doorImg.classList.add(spent ? "is-selected" : "is-open");
      doorImg.src = assetUrl(spent ? "/assets/planes/salao-fechado.webp" : "/assets/planes/salao-aberto.webp");
      doorImg.alt = "";
      const mask = buildDoorMask(door.region);
      doorImg.style.maskImage = mask;
      doorImg.style.webkitMaskImage = mask;
      imgWrap.appendChild(doorImg);
    }

    for (const door of PLANE_DOORS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "planes-door";
      btn.dataset.door = door.id;
      btn.setAttribute("aria-label", doneSet.has(door.id) ? `Porta do ${door.name}, já vencido` : `Porta do ${door.name}`);
      btn.setAttribute("aria-pressed", String(activeDoorId === door.id));
      if (finished) btn.disabled = true;
      btn.style.left = pct(door.region[0]);
      btn.style.width = pct(door.region[1] - door.region[0]);
      btn.addEventListener("click", () => {
        if (finished) return;
        selectedDoorId = selectedDoorId === door.id ? null : door.id;
        render();
      });
      imgWrap.appendChild(btn);
    }

    scene.appendChild(imgWrap);

    const floorPanel = document.createElement("div");
    floorPanel.className = "planes-hall-floor";
    floorPanel.setAttribute("aria-live", "polite");

    const selectedDoor = activeDoorId ? PLANE_DOORS.find((d) => d.id === activeDoorId) || null : null;
    floorPanel.style.setProperty("--door-color", selectedDoor ? selectedDoor.color : "#888");

    const tx = document.createElement("div");
    tx.className = "planes-hall-tx";

    const heading = document.createElement("h2");
    const narration = document.createElement("p");
    narration.className = "planes-hall-nar";

    if (selectedDoor) {
      heading.textContent = selectedDoor.name;
      heading.style.color = selectedDoor.color;
      narration.textContent = selectedDoor.sensation;
    } else {
      heading.textContent = "Seis portas, seis símbolos";
      narration.textContent =
        "Sobre cada porta brilha o símbolo de um plano elemental. As seis cores se misturam no chão do salão.";
    }
    tx.append(heading, narration);
    floorPanel.appendChild(tx);

    if (selectedDoor) {
      if (selectedDoor.rule) {
        const ruleEl = document.createElement("div");
        ruleEl.className = "planes-hall-rule";
        const ruleTitle = document.createElement("b");
        ruleTitle.textContent = selectedDoor.rule.title;
        const ruleText = document.createTextNode(selectedDoor.rule.text);
        ruleEl.append(ruleTitle, ruleText);
        floorPanel.appendChild(ruleEl);
      }

      const act = document.createElement("div");
      act.className = "planes-hall-act";

      const goBtn = document.createElement("button");
      goBtn.type = "button";
      goBtn.className = "planes-hall-go";
      const selectedDone = doneSet.has(selectedDoor.id);
      const canEnter = selectedDoor.playable && !finished && !selectedDone;
      if (canEnter) {
        goBtn.textContent = `Atravessar: andar ${snapshot.floor}`;
        goBtn.addEventListener("click", () => {
          if (actions.enterPlane(selectedDoor.id)) {
            selectedDoorId = null;
            selectedCharacterIds = [];
            onChanged?.();
          }
        });
      } else {
        goBtn.textContent = selectedDone ? "Já vencido nesta expedição" : "Em construção";
        goBtn.disabled = true;
      }

      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.textContent = selectedDone ? "Voltar" : "Fechar a porta";
      closeBtn.addEventListener("click", () => {
        selectedDoorId = null;
        render();
      });

      act.append(goBtn, closeBtn);
      floorPanel.appendChild(act);
    } else {
      const ruleEl = document.createElement("div");
      ruleEl.className = "planes-hall-rule";
      if (finished) {
        const doneMsg = document.createTextNode("Os andares 31 a 50 foram vencidos.");
        ruleEl.appendChild(doneMsg);
      } else {
        const rangeTitle = document.createElement("b");
        rangeTitle.textContent = `Andares ${snapshot.floor} a ${snapshot.floor + 4}`;
        const rangeHint = document.createTextNode("Toque numa porta para o grupo se aproximar dela.");
        ruleEl.append(rangeTitle, rangeHint);
        const doneNames = PLANE_DOORS.filter((d) => doneSet.has(d.id)).map((d) => d.name);
        if (doneNames.length > 0) {
          const doneEl = document.createElement("p");
          doneEl.className = "planes-hall-done";
          doneEl.textContent = `Já vencidos: ${doneNames.join(", ")}.`;
          ruleEl.appendChild(doneEl);
        }
      }
      floorPanel.appendChild(ruleEl);

      if (snapshot.floor > PLANES_TIERS[0].floors[1]) {
        const act = document.createElement("div");
        act.className = "planes-hall-act";
        const endBtn = document.createElement("button");
        endBtn.type = "button";
        endBtn.textContent = "Encerrar expedição";
        endBtn.addEventListener("click", () => {
          if (window.confirm("Encerrar a expedição e voltar à tela inicial?")) {
            onFinish?.();
          }
        });
        act.appendChild(endBtn);
        floorPanel.appendChild(act);
      }
    }

    scene.appendChild(floorPanel);
    hall.appendChild(scene);
    container.replaceChildren(hall);
  }

  function appendDoorRule(panel, planeId) {
    const rule = PLANE_DOORS.find((door) => door.id === planeId)?.rule;
    if (!rule) return;
    const box = document.createElement("div");
    box.className = "planes-phen-rule";
    const title = document.createElement("b");
    title.textContent = rule.title;
    box.append(title, document.createTextNode(rule.text));
    panel.appendChild(box);
  }

  function buildPhenomenaPanel(snapshot) {
    const plane = getPlane(snapshot.planeId);
    const day = `${snapshot.seed}:${snapshot.floor}:${snapshot.dayOnFloor}`;
    if (phenomenonDay !== day) {
      phenomenonDay = day;
      openPhenomenonId = null;
    }

    const panel = document.createElement("section");
    panel.className = "planes-box planes-phen";
    panel.setAttribute("aria-labelledby", "planes-phenomena-heading");
    const heading = document.createElement("h2");
    heading.id = "planes-phenomena-heading";
    const multiple = snapshot.phenomena.length > 1;
    heading.textContent = multiple ? "Fenômenos de hoje" : "Fenômeno de hoje";
    panel.appendChild(heading);
    if (snapshot.phenomena.length === 0) {
      const quiet = document.createElement("p");
      quiet.textContent = "Nenhum. O plano está quieto.";
      panel.appendChild(quiet);
      appendDoorRule(panel, snapshot.planeId);
      return panel;
    }

    const hint = document.createElement("span");
    if (multiple) heading.appendChild(hint);
    const list = document.createElement("div");
    list.className = "planes-phen-list";
    const riverTarget = snapshot.events.find(({ id }) => id === snapshot.riverEventId);
    const entries = [];
    for (const phenomenon of snapshot.phenomena) {
      const card = document.createElement("div");
      card.className = "planes-phen-item";
      const label = document.createElement(multiple ? "button" : "div");
      label.className = multiple ? "planes-phen-toggle" : "planes-phen-label";
      const name = document.createElement("strong");
      name.textContent = phenomenon.name;
      const when = document.createElement("span");
      when.textContent = phenomenon.id === plane.crossing.id && riverTarget ? `Em "${riverTarget.title}"` : phenomenon.when;
      label.append(name, when);

      const rule = document.createElement("p");
      rule.textContent = phenomenon.text;
      if (multiple) {
        label.type = "button";
        label.dataset.phenomenonToggle = phenomenon.id;
        rule.id = `planes-phen-rule-${phenomenon.id}`;
        label.setAttribute("aria-controls", rule.id);
        label.addEventListener("click", () => {
          openPhenomenonId = openPhenomenonId === phenomenon.id ? null : phenomenon.id;
          updatePhenomenaPanel();
          label.focus({ preventScroll: true });
        });
      }
      card.append(label, rule);
      list.appendChild(card);
      entries.push({ id: phenomenon.id, card, label, rule });
    }
    panel.appendChild(list);

    function updatePhenomenaPanel() {
      hint.textContent = openPhenomenonId ? `ver os ${entries.length}` : "toque para ler";
      for (const { id, card, label, rule } of entries) {
        const open = id === openPhenomenonId;
        card.hidden = Boolean(openPhenomenonId && !open);
        rule.hidden = !open;
        label.setAttribute("aria-expanded", String(open));
      }
    }

    if (multiple) updatePhenomenaPanel();
    appendDoorRule(panel, snapshot.planeId);
    return panel;
  }

  function renderFloor(snapshot) {
    const plane = getPlane(snapshot.planeId);
    onThemeChange?.(plane.theme);

    const freeIds = new Set(snapshot.characters.filter((c) => c.status === "free").map((c) => c.id));
    selectedCharacterIds = selectedCharacterIds.filter((id) => freeIds.has(id));

    const focusSelector = captureFocusTarget(container);
    const tier = getPlanesTier(snapshot.floor);

    const floorEl = document.createElement("div");
    floorEl.className = "planes-floor planes-screen";
    floorEl.dataset.plane = snapshot.planeId;
    if (selectedCharacterIds.length > 0) {
      floorEl.classList.add("is-ready");
    }

    const land = document.createElement("div");
    land.className = "planes-floor-land";
    land.setAttribute("aria-hidden", "true");
    land.style.backgroundImage = `url(${assetUrl(`/assets/planes/${plane.landscape}`)})`;
    floorEl.appendChild(land);

    const grid = document.createElement("section");
    grid.className = "planes-floor-grid";
    const evCount = snapshot.events.length;
    if (evCount >= 7) grid.classList.add("is-wide");
    grid.style.gridTemplateColumns =
      `repeat(${evCount <= 4 ? 2 : evCount <= 6 ? 3 : 4}, minmax(0, 1fr))`;

    for (const ev of snapshot.events) {
      const card = document.createElement("div");
      card.className = "planes-event";
      if (ev.status === "done") card.classList.add("is-done");
      if (ev.kind === "boss") card.classList.add("is-boss");
      if (ev.optional) card.classList.add("is-optional");

      if (ev.status === "open") {
        const hit = document.createElement("button");
        hit.type = "button";
        hit.className = "planes-event-hit";
        hit.dataset.eventHit = ev.id;
        hit.setAttribute("aria-label", `Enviar para ${ev.title}`);
        hit.addEventListener("click", () => {
          if (selectedCharacterIds.length === 0) return;
          if (actions.send(selectedCharacterIds, ev.id)) {
            selectedCharacterIds = [];
            onChanged?.();
          }
        });
        card.appendChild(hit);
      }

      card.appendChild(createKindBadge(ev));

      const title = document.createElement("h3");
      title.textContent = ev.title;
      card.appendChild(title);

      if (ev.kind === "boss") {
        const bossCreatureId = ev.node?.fixedComposition?.creatures?.[0]?.id;
        const bossCreature = bossCreatureId ? getCreatureById(bossCreatureId) : null;
        const nd = ev.node?.challenge?.total ?? tier?.challenge ?? "";
        const bookMeta = document.createElement("p");
        bookMeta.className = "planes-boss-book";
        const bossBookName = bossCreature ? (bossCreature.adaptedFrom || bossCreature.name) : "";
        bookMeta.textContent = bossBookName ? `${bossBookName} · ND ${nd}` : `ND ${nd}`;
        card.appendChild(bookMeta);

        const desc = document.createElement("p");
        desc.className = "planes-event-desc";
        desc.textContent = ev.text;
        card.appendChild(desc);

        const powersBlock = buildBossPowersBlock(ev);
        if (powersBlock) card.appendChild(powersBlock);
      } else {
        const desc = document.createElement("p");
        desc.className = "planes-event-desc";
        desc.textContent = ev.kind === "suspicious" && ev.revealed ? revelationText(plane, ev.revealed) : ev.text;
        card.appendChild(desc);

        const meta = document.createElement("p");
        meta.className = "planes-event-meta";
        if (ev.kind === "suspicious") {
          if (ev.skills) meta.textContent = `${ev.skills.join(" ou ")}, CD ${tier.dc}`;
        } else if (ev.kind === "challenge") {
          meta.textContent = `${ev.river && ev.status !== "done" ? 4 : 3} sucessos antes de 2 falhas`;
        } else {
          const nd = ev.node?.challenge?.total ?? tier?.challenge ?? "";
          meta.textContent = `ND ${nd}`;
        }
        if (meta.textContent) card.appendChild(meta);
      }
      if (ev.revealed) {
        const origin = document.createElement("p");
        origin.className = "planes-event-origin";
        origin.textContent = `Era: ${ev.revealed.scene}`;
        card.appendChild(origin);
      }

      if (ev.status === "done") {
        const doneEl = document.createElement("p");
        doneEl.className = "planes-event-done";
        doneEl.textContent = "Resolvido";
        card.appendChild(doneEl);
        if (ev.treasure) {
          const view = document.createElement("button");
          view.type = "button";
          view.className = "planes-go";
          view.textContent = "Ver tesouro";
          view.addEventListener("click", () => openPlanesDialog({
            trigger: view,
            buildContent: (inner, close) => inner.appendChild(buildTreasureView(ev.treasure, close))
          }));
          card.appendChild(view);
        }
      } else {
        if (ev.river) {
          const notice = document.createElement("p");
          notice.className = "planes-event-river";
          notice.textContent = plane.crossing.cardText;
          card.appendChild(notice);
        }
        const seats = document.createElement("div");
        seats.className = "planes-seats";
        for (const charId of ev.sent) {
          const name = MEEPLE_SPECS[charId]?.name || charId;
          const seatBtn = createMeeple(charId, {
            disabled: ev.status === "started",
            label: `Trazer ${name} de volta`
          });
          seatBtn.addEventListener("click", () => {
            if (ev.status === "open" && actions.recall(charId)) {
              onChanged?.();
            }
          });
          seats.appendChild(seatBtn);
        }
        card.appendChild(seats);

        if (ev.sent.length > 0) {
          const goBtn = document.createElement("button");
          goBtn.type = "button";
          goBtn.className = "planes-go";
          goBtn.dataset.eventGo = ev.id;
          goBtn.textContent = ev.status === "started" ? "Continuar" : "Começar";
          goBtn.addEventListener("click", () => {
            if (ev.status === "open") {
              if (!actions.startEvent(ev.id)) return;
              onChanged?.();
            }
            if (ev.kind === "challenge") {
              openChallengeDialog(ev.id, tier, goBtn);
            } else if (ev.kind === "suspicious") {
              openSuspiciousDialog(ev.id, tier, goBtn);
            } else {
              openCombatDialog(ev.id, goBtn);
            }
          });
          card.appendChild(goBtn);
        }
      }

      grid.appendChild(card);
    }

    const side = document.createElement("aside");
    side.className = "planes-floor-side";

    const pressBox = document.createElement("div");
    pressBox.className = "planes-box planes-press";

    const pressTitle = document.createElement("h2");
    pressTitle.textContent = "Pressão do plano";
    const pressValue = document.createElement("strong");
    pressValue.textContent = PRESSURE_LEVELS[snapshot.pressure].name;

    const scale = document.createElement("div");
    scale.className = "planes-scale";
    for (let i = 1; i <= 4; i += 1) {
      const bar = document.createElement("i");
      if (i <= snapshot.pressure) bar.classList.add("is-on");
      scale.appendChild(bar);
    }

    const restInfo = document.createElement("p");
    restInfo.textContent = `Hoje à noite: ${PRESSURE_LEVELS[snapshot.pressure].rest}`;
    pressBox.append(pressTitle, pressValue, scale, restInfo);

    const holdBox = document.createElement("div");
    holdBox.className = "planes-box planes-hold";

    const holdHit = document.createElement("button");
    holdHit.type = "button";
    holdHit.className = "planes-event-hit";
    holdHit.dataset.containHit = "true";
    holdHit.setAttribute("aria-label", "Enviar para conter o plano");
    holdHit.addEventListener("click", () => {
      if (selectedCharacterIds.length === 0) return;
      const [first, ...rest] = selectedCharacterIds;
      if (actions.send([first], "contain")) {
        selectedCharacterIds = rest;
        onChanged?.();
      }
    });

    const holdTitle = document.createElement("b");
    holdTitle.textContent = "Conter o plano";

    const holdSmall = document.createElement("small");
    holdSmall.append(
      document.createTextNode(`Um personagem. ${snapshot.containSkill}, CD ${tier?.dc ?? 24}.`),
      document.createElement("br"),
      document.createTextNode("Passar desce a pressão.")
    );

    const holdRow = document.createElement("div");
    holdRow.className = "planes-hold-row";

    const holdSeats = document.createElement("div");
    holdSeats.className = "planes-seats";
    if (snapshot.containSent) {
      const name = MEEPLE_SPECS[snapshot.containSent]?.name || snapshot.containSent;
      const seatBtn = createMeeple(snapshot.containSent, {
        label: `Trazer ${name} de volta`
      });
      seatBtn.addEventListener("click", () => {
        if (actions.recall(snapshot.containSent)) {
          onChanged?.();
        }
      });
      holdSeats.appendChild(seatBtn);
    }
    holdRow.appendChild(holdSeats);

    if (snapshot.containSent) {
      const testBtn = document.createElement("button");
      testBtn.type = "button";
      testBtn.className = "planes-go";
      testBtn.dataset.containGo = "true";
      testBtn.textContent = "Testar";
      testBtn.addEventListener("click", () => openContainDialog(snapshot, tier, testBtn));
      holdRow.appendChild(testBtn);
    }

    holdBox.append(holdHit, holdTitle, holdSmall, holdRow);
    side.append(pressBox, buildPhenomenaPanel(snapshot), holdBox);

    const tray = document.createElement("section");
    tray.className = "planes-box planes-tray";

    const meeplesWrap = document.createElement("div");
    meeplesWrap.className = "planes-meeples";

    for (const char of snapshot.characters) {
      const isSelected = selectedCharacterIds.includes(char.id);
      const btn = createMeeple(char.id, {
        pressed: isSelected,
        disabled: char.status === "exhausted"
      });
      if (isSelected) btn.classList.add("is-selected");
      if (char.status === "sent") btn.classList.add("is-away");
      if (char.status === "exhausted") btn.classList.add("is-tired");

      btn.addEventListener("click", () => {
        if (char.status === "exhausted") return;
        if (char.status === "sent") {
          if (actions.recall(char.id)) {
            onChanged?.();
          }
          return;
        }
        selectedCharacterIds = isSelected
          ? selectedCharacterIds.filter((id) => id !== char.id)
          : [...selectedCharacterIds, char.id];
        render();
      });

      meeplesWrap.appendChild(btn);
    }

    const say = document.createElement("p");
    say.className = "planes-say";
    say.setAttribute("role", "status");
    say.textContent = getTrayStatusText(snapshot, selectedCharacterIds.length);

    tray.append(meeplesWrap, say);

    if (snapshot.canDescend) {
      const downBtn = document.createElement("button");
      downBtn.type = "button";
      downBtn.className = "planes-end planes-end-down";
      downBtn.dataset.action = "descend";
      downBtn.textContent = `Descer ao andar ${snapshot.floor + 1}`;
      downBtn.addEventListener("click", () => openDescendDialog(snapshot, downBtn));
      tray.appendChild(downBtn);
    }

    const endDayBtn = document.createElement("button");
    endDayBtn.type = "button";
    endDayBtn.className = "planes-end";
    endDayBtn.dataset.action = "end-day";
    endDayBtn.textContent = "Encerrar o dia";
    endDayBtn.addEventListener("click", () => openEndDayDialog(snapshot, endDayBtn));
    tray.appendChild(endDayBtn);

    floorEl.append(grid, side, tray);
    container.replaceChildren(floorEl);

    if (focusSelector) {
      const target = container.querySelector(focusSelector);
      if (target && !target.disabled) {
        target.focus();
      } else {
        container.querySelector(".planes-tray button:not(:disabled)")?.focus();
      }
    }
  }

  function render() {
    const snapshot = getSnapshot();
    if (!snapshot) return;
    syncChrome(snapshot);
    if (snapshot.location === "hall") {
      phenomenonDay = null;
      openPhenomenonId = null;
      collapsedNotices.clear();
      renderHall(snapshot);
    } else {
      renderFloor(snapshot);
    }
  }

  return { render };
}
