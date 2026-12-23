import { assetUrl } from "../assetUrl.js";
import { rollSectorTreasure } from "../treasure/sectorTreasure.js";
import { createEncounterCombatPage } from "../encounterCombatPage.js";
import { createMapHealth } from "../encounterCreatureHealthMap.js";
import { tacticalEncounterSession } from "../tacticalEncounterSession.js";
import { openTacticalMapFullscreen } from "../tacticalMapRenderer.js";
import { getPlane } from "./planesRegistry.js";
import { createMeeple } from "../meeples.js";
import { getNightPhenomena, PRESSURE_LEVELS } from "./planesContent.js";
import { createPlanesMissionDialogs } from "./planesMissionDialogs.js";
import { createPlaneTacticalMap } from "./planesTacticalMaps.js";

export function revelationText(plane, { outcome, passed, pressure }) {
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
      renderSummary(summary, rollSectorTreasure(challenge, seed).gains);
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

/** Janelas dos Planos (as das missões ficam em planesMissionDialogs.js): algo suspeito, desafio, combate, conter a pressão, encerrar o dia e descer. */
export function createPlanesDialogs({ container, getSnapshot, actions, getParty, onChanged, onEncounterAdjusted, clearSelection }) {
  // Lutas com os avisos recolhidos, por andar, dia e evento. Não vai para o salvamento.
  const collapsedNotices = new Set();

  function openPlanesDialog({ trigger, fallbackSelector, className = "", locked = false, buildContent }) {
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

    if (locked) {
      // O Chrome fecha no segundo Esc seguido, mesmo com o "cancel" barrado; por isso a tecla também é barrada.
      dialog.addEventListener("cancel", (event) => event.preventDefault());
      dialog.addEventListener("keydown", (event) => {
        if (event.key === "Escape") event.preventDefault();
      });
    } else {
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) close();
      });
    }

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

        for (const phenomenon of getNightPhenomena(snapshot.phenomena)) {
          const title = document.createElement("strong");
          title.textContent = `Depois do descanso: ${phenomenon.name}.`;
          const rule = document.createElement("p");
          rule.textContent = phenomenon.text;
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
            clearSelection();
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
            clearSelection();
            close();
            onChanged?.();
          }
        });

        actionsWrap.appendChild(confirmBtn);
        inner.append(closeBtn, title, msg, actionsWrap);
        const left = snapshot.events.find((ev) => ev.optional && ev.status === "open");
        if (left) {
          const warning = document.createElement("p");
          warning.textContent = left.kind === "mission"
            ? `A missão "${left.title}" fica para trás.`
            : "O tesouro guardado fica para trás.";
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
    let refreshSheet = null;

    if (!ev.node.resolvedEncounter) {
      const fallback = document.createElement("p");
      fallback.textContent = "Nenhuma composição elegível para o ND do encontro. Conduza o combate manualmente.";
      sheet.appendChild(fallback);
    } else {
      function showSheet(selectedKey) {
        refreshSheet = () => {
          onEncounterAdjusted?.();
          showSheet(selectedKey);
        };
        const bodyScrollTop = body.scrollTop;
        const detailPanel = sheet.querySelector(".encounter-detail-panel");
        const detailScrollTop = detailPanel ? detailPanel.scrollTop : 0;
        const focusTarget = captureSheetFocus(sheet);

        sheet.replaceChildren(
          createEncounterCombatPage(ev.node, selectedKey, (key) => showSheet(key), [], null, {
            onEncounterAdjusted: refreshSheet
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
        const map = createPlaneTacticalMap(snapshot.planeId, ev, { seed: snapshot.seed, river: ev.river, hazard });
        openTacticalMapFullscreen(map, {
          state: tacticalEncounterSession.openMap(mapKey, map, createMapHealth(ev.node, () => refreshSheet()))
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

  function openTreasureDialog(treasure, trigger) {
    openPlanesDialog({ trigger, buildContent: (inner, close) => inner.appendChild(buildTreasureView(treasure, close)) });
  }

  return {
    ...createPlanesMissionDialogs({ openPlanesDialog, getSnapshot, actions, onChanged }),
    buildBossPowersBlock,
    forgetNotices: () => collapsedNotices.clear(),
    openChallengeDialog,
    openCombatDialog,
    openContainDialog,
    openDescendDialog,
    openEndDayDialog,
    openSuspiciousDialog,
    openTreasureDialog
  };
}
