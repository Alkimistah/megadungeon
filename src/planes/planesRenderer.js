import { assetUrl } from "../assetUrl.js";
import { firePlane } from "./firePlane.js";
import { PLANE_DOORS } from "./planesContent.js";

function pct(x) {
  return `${(x / 15.36).toFixed(2)}%`;
}

function buildDoorMask(region) {
  const [start, end] = region;
  const left = start < 5 ? "#000 0" : `#0000 ${pct(start)},#000 ${pct(start + 12)}`;
  const right = end > 1530 ? "#000 100%" : `#000 ${pct(end - 12)},#0000 ${pct(end)}`;
  return `linear-gradient(90deg,${left},${right})`;
}

export function createPlanesRenderer({
  container,
  getSnapshot,
  actions,
  getRangeTitleElements,
  getPartySize,
  onChanged,
  onThemeChange,
  onFinish
}) {
  let selectedDoorId = null;

  function syncChrome(snapshot) {
    const els = getRangeTitleElements?.();
    if (!els) return;
    if (snapshot.location === "hall") {
      if (els.titleElement) els.titleElement.textContent = "Planos Elementais · Salão das portas";
      if (els.headerProgress) els.headerProgress.hidden = true;
      if (els.dayCounters) els.dayCounters.hidden = false;
      if (els.floorDayTracker) els.floorDayTracker.hidden = true;
      if (els.expeditionDayValue) els.expeditionDayValue.textContent = String(snapshot.expeditionDays);
    } else {
      if (els.titleElement) els.titleElement.textContent = `Plano do Fogo · Andar ${snapshot.floor}`;
      if (els.headerProgress) els.headerProgress.hidden = true;
      if (els.dayCounters) els.dayCounters.hidden = false;
      if (els.floorDayTracker) els.floorDayTracker.hidden = false;
      if (els.floorDayValue) els.floorDayValue.textContent = String(snapshot.dayOnFloor);
      if (els.expeditionDayValue) els.expeditionDayValue.textContent = String(snapshot.expeditionDays);
    }
  }

  function renderHall(snapshot) {
    onThemeChange?.(null);

    const hall = document.createElement("div");
    hall.className = "planes-hall planes-screen";
    if (selectedDoorId) hall.classList.add("has-selection");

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
      const openImg = document.createElement("img");
      openImg.className = "planes-hall-open";
      if (selectedDoorId === door.id) openImg.classList.add("is-open");
      openImg.src = assetUrl("/assets/planes/salao-aberto.webp");
      openImg.alt = "";
      const mask = buildDoorMask(door.region);
      openImg.style.maskImage = mask;
      openImg.style.webkitMaskImage = mask;
      imgWrap.appendChild(openImg);
    }

    for (const door of PLANE_DOORS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "planes-door";
      btn.dataset.door = door.id;
      btn.setAttribute("aria-label", `Porta do ${door.name}`);
      btn.setAttribute("aria-pressed", String(selectedDoorId === door.id));
      btn.style.left = pct(door.region[0]);
      btn.style.width = pct(door.region[1] - door.region[0]);
      btn.addEventListener("click", () => {
        selectedDoorId = selectedDoorId === door.id ? null : door.id;
        render();
      });
      imgWrap.appendChild(btn);
    }

    scene.appendChild(imgWrap);

    const floorPanel = document.createElement("div");
    floorPanel.className = "planes-hall-floor";
    floorPanel.setAttribute("aria-live", "polite");

    const selectedDoor = PLANE_DOORS.find((d) => d.id === selectedDoorId) || null;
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
      narration.textContent = "Sobre cada porta brilha o símbolo de um plano elemental. As seis cores se misturam no chão do salão.";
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
      const canEnter = selectedDoor.playable && snapshot.floor < 41;
      if (canEnter) {
        goBtn.textContent = `Atravessar: andar ${snapshot.floor}`;
        goBtn.addEventListener("click", () => {
          if (actions.enterPlane(selectedDoor.id)) {
            selectedDoorId = null;
            onChanged?.();
          }
        });
      } else {
        goBtn.textContent = "Em construção";
        goBtn.disabled = true;
      }

      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.textContent = "Fechar a porta";
      closeBtn.addEventListener("click", () => {
        selectedDoorId = null;
        render();
      });

      act.append(goBtn, closeBtn);
      floorPanel.appendChild(act);
    } else {
      const ruleEl = document.createElement("div");
      ruleEl.className = "planes-hall-rule";
      if (snapshot.floor >= 41) {
        const constructionMsg = document.createTextNode("Os andares 41 a 50 ainda estão em construção.");
        ruleEl.appendChild(constructionMsg);
      } else {
        const rangeTitle = document.createElement("b");
        rangeTitle.textContent = `Andares ${snapshot.floor} a ${snapshot.floor + 4}`;
        const rangeHint = document.createTextNode("Toque numa porta para o grupo se aproximar dela.");
        ruleEl.append(rangeTitle, rangeHint);
      }
      floorPanel.appendChild(ruleEl);

      if (snapshot.floor >= 36) {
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

  function renderFloorPlaceholder(snapshot) {
    onThemeChange?.(firePlane.theme);

    const wrap = document.createElement("div");
    wrap.className = "planes-floor-placeholder planes-screen";

    const heading = document.createElement("h2");
    heading.textContent = `Plano do Fogo · Andar ${snapshot.floor}`;
    wrap.appendChild(heading);

    const list = document.createElement("ul");
    for (const ev of snapshot.events) {
      const item = document.createElement("li");
      const title = document.createElement("strong");
      title.textContent = ev.title;
      const desc = document.createElement("div");
      desc.textContent = ev.text;
      item.append(title, desc);
      list.appendChild(item);
    }
    wrap.appendChild(list);
    container.replaceChildren(wrap);
  }

  function render() {
    const snapshot = getSnapshot();
    if (!snapshot) return;
    if (getPartySize && snapshot.partySize !== getPartySize()) {
      // Sincronização passiva se necessário na Tarefa 3
    }
    syncChrome(snapshot);
    if (snapshot.location === "hall") {
      renderHall(snapshot);
    } else {
      renderFloorPlaceholder(snapshot);
    }
  }

  return { render };
}
