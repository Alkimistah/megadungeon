import { assetUrl } from "../assetUrl.js";
import { getCreatureById } from "../creatureCatalog/index.js";
import { getPlane } from "./planesRegistry.js";
import { createMeeple, MEEPLE_SPECS } from "../meeples.js";
import { getPlanesTier, LAST_PLANES_FLOOR, PLANE_DOORS, PRESSURE_LEVELS } from "./planesContent.js";
import { createPlanesDialogs, revelationText } from "./planesDialogs.js";
import { missionPayText, missionTestText } from "./planesMissionDialogs.js";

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

  if (kind === "mission") {
    icon.src = assetUrl("/assets/icons/game-icons--tied-scroll.svg");
    // O pergaminho é preto, como o dado, e precisa da mesma inversão.
    icon.classList.add("planes-kind-icon-dice");
    label.textContent = "Missão · opcional";
  } else if (optional || (kind === "suspicious" && revealed?.outcome === "treasure")) {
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
  const dialogs = createPlanesDialogs({
    container,
    getSnapshot,
    actions,
    getParty,
    onChanged,
    onEncounterAdjusted,
    clearSelection: () => {
      selectedCharacterIds = [];
    }
  });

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
      const mission = actions.getMissions().find(({ planeId }) => planeId === selectedDoor.id);
      if (mission?.status === "open") {
        const missionLine = document.createElement("p");
        missionLine.className = "planes-hall-mission";
        missionLine.textContent = `Missão aceita aqui: ${mission.title}`;
        tx.appendChild(missionLine);
      }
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
        // Cada plano vencido ocupa cinco andares: o primeiro deles é a entrada da expedição.
        const entryFloor = snapshot.floor - 5 * doneSet.size;
        const doneMsg = document.createTextNode(`Os andares ${entryFloor} a ${LAST_PLANES_FLOOR} foram vencidos.`);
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

      if (doneSet.size > 0) {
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
    if (actions.getMissionBoard().offers.length > 0 && !document.querySelector(".planes-board-dialog")) dialogs.openBoardDialog();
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
          // Na missão cabe um só; os outros continuam selecionados.
          const going = ev.kind === "mission" ? selectedCharacterIds.slice(0, 1) : selectedCharacterIds;
          if (actions.send(going, ev.id)) {
            selectedCharacterIds = selectedCharacterIds.filter((id) => !going.includes(id));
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

        const powersBlock = dialogs.buildBossPowersBlock(ev);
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
        } else if (ev.kind === "mission") {
          meta.textContent = `${missionTestText(ev.mission)} · ${missionPayText(ev.mission)}`;
        } else if (ev.kind === "challenge") {
          meta.textContent = `${ev.river && ev.status !== "done" ? 4 : 3} sucessos antes de 2 falhas`;
        } else {
          const nd = ev.node?.challenge?.total ?? tier?.challenge ?? "";
          meta.textContent = `ND ${nd}`;
        }
        if (meta.textContent) card.appendChild(meta);
      }
      if (ev.mission?.risky && ev.status !== "done") {
        const risk = document.createElement("p");
        risk.className = "planes-event-origin";
        risk.textContent = "Arriscada: falhar sobe a pressão.";
        card.appendChild(risk);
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
        doneEl.textContent = ev.kind === "mission" ? "Cumprida" : "Resolvido";
        card.appendChild(doneEl);
        if (ev.treasure) {
          const view = document.createElement("button");
          view.type = "button";
          view.className = "planes-go";
          view.textContent = "Ver tesouro";
          view.addEventListener("click", () => dialogs.openTreasureDialog(ev.treasure, view));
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
              dialogs.openChallengeDialog(ev.id, tier, goBtn);
            } else if (ev.kind === "mission") {
              dialogs.openMissionDialog(ev.id, goBtn);
            } else if (ev.kind === "suspicious") {
              dialogs.openSuspiciousDialog(ev.id, tier, goBtn);
            } else {
              dialogs.openCombatDialog(ev.id, goBtn);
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
      testBtn.addEventListener("click", () => dialogs.openContainDialog(snapshot, tier, testBtn));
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
      downBtn.addEventListener("click", () => dialogs.openDescendDialog(snapshot, downBtn));
      tray.appendChild(downBtn);
    }

    const endDayBtn = document.createElement("button");
    endDayBtn.type = "button";
    endDayBtn.className = "planes-end";
    endDayBtn.dataset.action = "end-day";
    endDayBtn.textContent = "Encerrar o dia";
    endDayBtn.addEventListener("click", () => dialogs.openEndDayDialog(snapshot, endDayBtn));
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
      dialogs.forgetNotices();
      renderHall(snapshot);
    } else {
      renderFloor(snapshot);
    }
  }

  return { openMissions: () => dialogs.openMissionList(document.activeElement), render };
}
