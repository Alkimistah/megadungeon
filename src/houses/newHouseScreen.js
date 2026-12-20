import { assetUrl } from "../assetUrl.js";
import { DISTRICTS, HOUSE_TYPES, PORTES, ROOMS, STARTS } from "./houseData.js";
import { allowedTypes, createHouse, startCost } from "./houseRules.js";
import { roomMarkup } from "./houseArt.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const START_MAP = new Map(STARTS.map((s) => [s.id, s]));
const PORTE_MAP = new Map(PORTES.map((p) => [p.id, p]));
const TYPE_MAP = new Map(HOUSE_TYPES.map((t) => [t.id, t]));
const ROOM_MAP = new Map(ROOMS.map((r) => [r.id, r]));

const TYPE_DESCRIPTIONS = {
  "centro-de-poder": "+1 PM para cada morador.",
  empreendimento: "Rende tibares de ouro a cada intervalo entre aventuras.",
  esconderijo: "+1 em testes de resistência.",
  fortificacao: "+5 em segurança e +1 na Defesa.",
  movel: "+1,5 m de deslocamento, e a base viaja com o grupo.",
  residencia: "+3 PV e um prato especial por aventura.",
};

const START_SUBTITLES = {
  comum: "Mínima · sem cômodos",
  casarao: "Borda Viva · Modesta · 3 vagas vazias",
};

function formatTs(value) {
  return `T$ ${value.toLocaleString("pt-BR")}`;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v != null) node.setAttribute(k, String(v));
  }
  return node;
}

function createId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `h-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function buildStartSvg(startDef) {
  const svg = svgEl("svg", { viewBox: "0 0 200 150", "aria-hidden": "true" });
  if (startDef.id === "comum") {
    svg.append(
      svgEl("rect", { x: 0, y: 0, width: 200, height: 150, fill: "#171a22" }),
      svgEl("rect", { x: 0, y: 136, width: 200, height: 14, fill: "#2a2a24" }),
      svgEl("rect", { x: 48, y: 72, width: 104, height: 66, fill: "#6c6359" }),
      svgEl("rect", { x: 56, y: 80, width: 88, height: 58, fill: "#5a4532" }),
      svgEl("path", { d: "M34 74L100 24L166 74Z", fill: "#5c2e22" }),
      svgEl("rect", { x: 86, y: 96, width: 28, height: 42, fill: "#5b4126" }),
      svgEl("circle", { cx: 108, cy: 118, r: 2, fill: "#8b8f96" }),
    );
    return svg;
  }

  if (startDef.id === "casarao") {
    svg.append(
      svgEl("rect", { x: 0, y: 0, width: 200, height: 150, fill: "#171a22" }),
      svgEl("rect", { x: 0, y: 136, width: 200, height: 14, fill: "#2a2a24" }),
      svgEl("rect", { x: 16, y: 60, width: 168, height: 78, fill: "#6c6359" }),
      svgEl("path", { d: "M4 62L36 18H98L112 34L128 18H164L196 62Z", fill: "#4a2a22" }),
      svgEl("path", { d: "M96 18L112 36L104 50L120 62H132L124 44L130 18Z", fill: "#171a22" }),
    );
    for (const x of [24, 78, 132]) {
      svg.append(
        svgEl("rect", { x, y: 70, width: 44, height: 60, fill: "#2b2119" }),
        svgEl("path", { d: `M${x} 74l44 46v8l-44 -46Z`, fill: "#5b4126" }),
      );
    }
    return svg;
  }

  const roomDef = ROOM_MAP.get(startDef.room);
  const markup = roomMarkup(startDef.room, { outdoor: Boolean(roomDef?.outdoor) });
  const parsed = new DOMParser().parseFromString(`<svg xmlns="${SVG_NS}">${markup}</svg>`, "image/svg+xml");
  for (const child of Array.from(parsed.documentElement.childNodes)) {
    svg.appendChild(document.importNode(child, true));
  }
  return svg;
}

function parseResidentsInput(raw) {
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

function summarizeRoomEffect(roomDef) {
  if (roomDef.note) return roomDef.note;
  if (roomDef.effects.length > 0) {
    return roomDef.effects.map((e) => e.text.replace("{v}", String(e.value ?? ""))).join("; ");
  }
  if (roomDef.security) return `+${roomDef.security} em segurança`;
  return "";
}

export function renderNewHouse({ onCreate, onCancel = null, onClose = null } = {}) {
  const root = el("div", "houses-new-screen");
  const state = {
    step: "form", // "form" | "picker"
    start: "social",
    name: "",
    district: "guilda",
    porte: "modesta",
    type: "residencia",
    residents: "",
    failMessage: "",
    suiteCount: 0,
    checkedRooms: new Set(),
    submitting: false,
  };

  function effectiveDistrict() {
    const startDef = START_MAP.get(state.start);
    return startDef?.district ?? (state.type === "movel" ? null : state.district);
  }

  function syncAllowedType() {
    const startDef = START_MAP.get(state.start);
    const allowed = allowedTypes(state.start, state.district);
    if (!allowed.includes(state.type)) {
      state.type = startDef?.match && allowed.includes(startDef.match) ? startDef.match : allowed[0];
    }
  }

  function buildHeader(titleText, backLabel, backHandler) {
    const header = el("header", "houses-header");
    const title = el("h1", "", titleText);
    title.id = "housesDialogTitle";
    header.append(title, el("span", "houses-spacer"));
    if (backHandler) {
      const backBtn = el("button", "houses-header-btn", backLabel);
      backBtn.type = "button";
      backBtn.addEventListener("click", backHandler);
      header.append(backBtn);
    }
    if (onClose) {
      const closeBtn = el("button", "icon-button");
      closeBtn.type = "button";
      closeBtn.setAttribute("aria-label", "Fechar");
      closeBtn.dataset.housesClose = "";
      const icon = document.createElement("img");
      icon.src = assetUrl("/assets/icons/close-modal.svg");
      icon.alt = "";
      closeBtn.append(icon);
      closeBtn.addEventListener("click", onClose);
      header.append(closeBtn);
    }
    return header;
  }

  async function submitHouse(rooms = []) {
    if (state.submitting) return;
    state.submitting = true;
    render();
    try {
      const house = createHouse(
        {
          start: state.start,
          name: state.name.trim() || "Casa do Grupo",
          district: effectiveDistrict(),
          type: state.type,
          residents: parseResidentsInput(state.residents),
          porte: state.start === "recebida" ? state.porte : undefined,
          rooms,
        },
        createId,
      );
      await onCreate(house);
    } catch (error) {
      state.failMessage = error?.message || "Não foi possível criar a casa.";
      state.submitting = false;
      render();
    }
  }

  function renderStartCard(startId, wide) {
    const startDef = START_MAP.get(startId);
    const btn = el("button", `houses-card${wide ? " is-wide" : ""}`);
    btn.type = "button";
    btn.dataset.startId = startId;
    btn.setAttribute("aria-pressed", String(state.start === startId));

    btn.append(buildStartSvg(startDef));
    const body = wide ? el("div", "houses-card-body") : btn;
    const subtitle = startDef.room ? ROOM_MAP.get(startDef.room)?.name ?? "" : START_SUBTITLES[startId];
    const priceRow = el("span", "houses-card-pr");
    priceRow.append(el("span", "", formatTs(startDef.price)), el("span", "", `CD ${startDef.dc}`));

    body.append(
      el("strong", "", startDef.name),
      el("span", "houses-card-sub", subtitle),
      el("span", "houses-card-why", startDef.pitch),
      priceRow,
    );

    if (wide) btn.append(body);

    btn.addEventListener("click", () => {
      state.start = startId;
      state.failMessage = "";
      const def = START_MAP.get(startId);
      if (def?.match) state.type = def.match;
      syncAllowedType();
      render();
    });

    return btn;
  }

  function renderFormView() {
    root.replaceChildren();
    root.append(buildHeader("Nova casa em Práxis", "Voltar às casas", onCancel));

    const main = el("div", "houses-new-main");
    const options = el("section", "houses-new-options");

    const zeroTitle = el("h3");
    zeroTitle.append(el("b", "", "Começar do zero"));
    const zeroGrid = el("div", "houses-g2");
    zeroGrid.append(renderStartCard("comum", true), renderStartCard("casarao", true));

    const districtTitle = el("h3");
    districtTitle.append(el("b", "", "Casa do bairro"), " · Modesta, com um cômodo pronto e duas vagas livres");
    const districtGrid = el("div", "houses-g4");
    for (const id of ["guilda", "comercial", "social", "arcano"]) {
      districtGrid.append(renderStartCard(id, false));
    }

    const recBtn = el(
      "button",
      "houses-rec-btn",
      "O grupo ganhou, comprou ou tomou uma base pronta? Cadastrar sem teste",
    );
    recBtn.type = "button";
    recBtn.dataset.startId = "recebida";
    recBtn.setAttribute("aria-pressed", String(state.start === "recebida"));
    recBtn.addEventListener("click", () => {
      state.start = "recebida";
      state.failMessage = "";
      syncAllowedType();
      render();
    });

    options.append(zeroTitle, zeroGrid, districtTitle, districtGrid, recBtn);

    const form = el("aside", "houses-new-form");
    const startDef = START_MAP.get(state.start);
    const isReceived = state.start === "recebida";
    const isFreeDistrict = state.start === "comum" || isReceived;
    syncAllowedType();

    form.append(el("h3", "", startDef.name));

    const nameField = el("label", "houses-field", "Nome da casa");
    const nameInput = el("input");
    nameInput.type = "text";
    nameInput.name = "houseName";
    nameInput.maxLength = 40;
    nameInput.placeholder = "Casa do Grupo";
    nameInput.value = state.name;
    nameInput.addEventListener("input", (e) => {
      state.name = e.target.value;
    });
    nameField.append(nameInput);
    form.append(nameField);

    if (isFreeDistrict && state.type !== "movel") {
      const distField = el("label", "houses-field", "Bairro");
      const distSelect = el("select");
      distSelect.name = "houseDistrict";
      for (const d of DISTRICTS) {
        const opt = el("option", "", d.name);
        opt.value = d.id;
        opt.selected = d.id === state.district;
        distSelect.append(opt);
      }
      distSelect.addEventListener("change", (e) => {
        state.district = e.target.value;
        syncAllowedType();
        render();
      });
      distField.append(distSelect);
      form.append(distField);
    }

    if (isReceived) {
      const porteField = el("label", "houses-field", "Porte");
      const porteSelect = el("select");
      porteSelect.name = "housePorte";
      for (const p of PORTES) {
        const opt = el("option", "", p.name);
        opt.value = p.id;
        opt.selected = p.id === state.porte;
        porteSelect.append(opt);
      }
      porteSelect.addEventListener("change", (e) => {
        state.porte = e.target.value;
        state.suiteCount = 0;
        state.checkedRooms.clear();
        render();
      });
      porteField.append(porteSelect);
      form.append(porteField);
    }

    const typeField = el("label", "houses-field", "Tipo da base");
    const typeSelect = el("select");
    typeSelect.name = "houseType";
    const allowed = allowedTypes(state.start, isFreeDistrict ? state.district : null);
    for (const typeId of allowed) {
      const typeDef = TYPE_MAP.get(typeId);
      const label = typeDef.id === startDef.match ? `${typeDef.name} (combina, CD −2)` : typeDef.name;
      const opt = el("option", "", label);
      opt.value = typeDef.id;
      opt.selected = typeDef.id === state.type;
      typeSelect.append(opt);
    }
    typeSelect.addEventListener("change", (e) => {
      state.type = e.target.value;
      render();
    });
    typeField.append(typeSelect);
    form.append(typeField);

    const typeBen = el("p", "houses-ben");
    const activeTypeDef = TYPE_MAP.get(state.type);
    typeBen.append(el("b", "", `${activeTypeDef.name}: `), TYPE_DESCRIPTIONS[state.type] ?? "");
    form.append(typeBen);

    const whoField = el("label", "houses-field", "Moradores, separados por vírgula");
    const whoInput = el("input");
    whoInput.type = "text";
    whoInput.name = "houseResidents";
    whoInput.placeholder = "Lyra, Bram, Tov";
    whoInput.value = state.residents;
    whoInput.addEventListener("input", (e) => {
      state.residents = e.target.value;
    });
    whoField.append(whoInput);
    form.append(whoField);

    const summary = el("div", "houses-form-summary");
    if (isReceived) {
      summary.append(
        document.createTextNode("Sem custo e sem teste. Os cômodos que já existirem são marcados em seguida."),
        el("small", "", "Comprar uma base pronta custa o triplo da tabela (Heróis de Arton p. 244)."),
      );
    } else {
      const cost = startCost(state.start, state.type);
      const porteDef = PORTE_MAP.get(startDef.porte);
      const rowCost = el("div", "houses-form-summary-row");
      rowCost.append(el("span", "", "Custo"), el("b", "", `1 ação · ${formatTs(cost.price)}`));
      const rowDc = el("div", "houses-form-summary-row");
      rowDc.append(el("span", "", "Teste de Nobreza"), el("b", "", `CD ${cost.dc}`));
      const rowUpkeep = el("div", "houses-form-summary-row");
      rowUpkeep.append(el("span", "", "Manutenção"), el("b", "", `${formatTs(porteDef.upkeep)} por entrada`));
      const sourceText =
        state.start === "comum"
          ? "Heróis de Arton p. 244. O mestre pode aceitar outra perícia."
          : "Regra de Práxis. Preço e CD não são do livro. O mestre pode aceitar outra perícia.";
      summary.append(rowCost, rowDc, rowUpkeep, el("small", "", sourceText));
    }
    form.append(summary);

    const msg = el("p", "houses-form-msg", state.failMessage);
    msg.setAttribute("role", "status");
    form.append(msg);

    if (isReceived) {
      const actions = el("div", "houses-form-actions is-one");
      const okBtn = el("button", "houses-btn is-primary", "Cadastrar base");
      okBtn.type = "button";
      okBtn.disabled = state.submitting;
      okBtn.addEventListener("click", () => {
        const porteDef = PORTE_MAP.get(state.porte);
        if (porteDef.slots === 0) {
          void submitHouse([]);
          return;
        }
        state.step = "picker";
        state.failMessage = "";
        render();
      });
      actions.append(okBtn);
      form.append(actions);
    } else {
      const actions = el("div", "houses-form-actions");
      const failBtn = el("button", "houses-btn", "Falhou");
      failBtn.type = "button";
      failBtn.disabled = state.submitting;
      failBtn.addEventListener("click", () => {
        state.failMessage =
          "Não foi desta vez. O personagem gastou a ação e T$ 1.000, e pode tentar de novo no próximo intervalo.";
        msg.textContent = state.failMessage;
      });

      const passBtn = el("button", "houses-btn is-primary", "Passou");
      passBtn.type = "button";
      passBtn.disabled = state.submitting;
      passBtn.addEventListener("click", () => {
        void submitHouse([]);
      });
      actions.append(failBtn, passBtn);
      form.append(actions);
    }

    main.append(options, form);
    root.append(main);
  }

  function renderPickerView() {
    // A lista é refeita a cada toque: guarda a rolagem e o foco para o jogador não voltar ao topo.
    const scrollTop = root.querySelector(".houses-room-picker")?.scrollTop ?? 0;
    const focusKey = root.contains(document.activeElement) ? document.activeElement.dataset.pickerKey : undefined;
    root.replaceChildren();
    const porteDef = PORTE_MAP.get(state.porte);
    const maxSlots = porteDef.slots;
    const totalUsed = state.checkedRooms.size + state.suiteCount;

    root.append(
      buildHeader("Cômodos da base recebida", "Voltar", () => {
        state.step = "form";
        render();
      }),
    );

    const wrap = el("div", "houses-picker-wrap");
    const bar = el("div", "houses-picker-bar");
    const counter = el("strong", "houses-picker-counter", `${totalUsed} de ${maxSlots} vagas usadas`);
    bar.append(counter, el("span", "houses-card-sub", `Porte ${porteDef.name}`));

    const list = el("div", "houses-room-picker");
    for (const roomDef of ROOMS) {
      if (roomDef.repeatable) {
        const row = el("div", "houses-room-option");
        const body = el("div", "houses-room-option-body");
        body.append(
          el("strong", "", roomDef.name),
          el("small", "", summarizeRoomEffect(roomDef)),
          el("small", "", `Heróis de Arton p. ${roomDef.page}`),
        );
        const controls = el("div", "houses-suite-controls");
        const minusBtn = el("button", "houses-suite-btn", "−");
        minusBtn.type = "button";
        minusBtn.dataset.pickerKey = `${roomDef.id}-menos`;
        minusBtn.setAttribute("aria-label", "Menos uma Suíte");
        minusBtn.disabled = state.suiteCount <= 0;
        minusBtn.addEventListener("click", () => {
          if (state.suiteCount > 0) {
            state.suiteCount -= 1;
            renderPickerView();
          }
        });
        const countLabel = el("span", "", String(state.suiteCount));
        const plusBtn = el("button", "houses-suite-btn", "+");
        plusBtn.type = "button";
        plusBtn.dataset.pickerKey = `${roomDef.id}-mais`;
        plusBtn.setAttribute("aria-label", "Mais uma Suíte");
        plusBtn.disabled = totalUsed >= maxSlots;
        plusBtn.addEventListener("click", () => {
          if (state.checkedRooms.size + state.suiteCount < maxSlots) {
            state.suiteCount += 1;
            renderPickerView();
          }
        });
        controls.append(minusBtn, countLabel, plusBtn);
        row.append(body, controls);
        list.append(row);
        continue;
      }

      const label = el("label", "houses-room-option");
      const checkbox = el("input");
      checkbox.type = "checkbox";
      checkbox.dataset.pickerKey = roomDef.id;
      checkbox.checked = state.checkedRooms.has(roomDef.id);
      checkbox.disabled = !checkbox.checked && totalUsed >= maxSlots;
      checkbox.addEventListener("change", () => {
        if (checkbox.checked) {
          if (state.checkedRooms.size + state.suiteCount < maxSlots) {
            state.checkedRooms.add(roomDef.id);
          }
        } else {
          state.checkedRooms.delete(roomDef.id);
        }
        renderPickerView();
      });

      const body = el("div", "houses-room-option-body");
      body.append(
        el("strong", "", roomDef.name),
        el("small", "", summarizeRoomEffect(roomDef)),
        el("small", "", `Heróis de Arton p. ${roomDef.page}`),
      );
      label.append(checkbox, body);
      list.append(label);
    }

    const msg = el("p", "houses-form-msg", state.failMessage);
    msg.setAttribute("role", "status");

    const footer = el("div", "houses-picker-footer");
    const finishBtn = el("button", "houses-btn is-primary", "Concluir");
    finishBtn.type = "button";
    finishBtn.disabled = state.submitting;
    finishBtn.addEventListener("click", () => {
      const rooms = [
        ...state.checkedRooms,
        ...Array.from({ length: state.suiteCount }, () => "suite"),
      ];
      void submitHouse(rooms);
    });
    footer.append(finishBtn);

    wrap.append(bar, list, msg, footer);
    root.append(wrap);
    list.scrollTop = scrollTop;
    if (focusKey) {
      const target = [...list.querySelectorAll("[data-picker-key]")].find((node) => node.dataset.pickerKey === focusKey);
      target?.focus({ preventScroll: true });
    }
  }

  function render() {
    if (state.step === "picker") renderPickerView();
    else renderFormView();
  }

  render();
  return root;
}
