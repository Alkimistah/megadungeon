import { DISTRICTS, FURNITURE, HOUSE_TYPES, PORTES, ROOMS } from "./houseData.js";
import {
  addRoom,
  buildCost,
  furnitureFitsRoom,
  furnitureOptions,
  installFurniture,
  maxGargoyles,
  moveFurniture,
  payUpkeep,
  reformCost,
  reformHouse,
  removeFurniture,
  removeRoom,
  repairRoom,
  residentBenefits,
  roomOptions,
  setGargoyles,
  setOwners,
  setResidents,
  skipUpkeep,
  upgradeCost,
  upgradeHouse,
} from "./houseRules.js";

const DISTRICT_MAP = new Map(DISTRICTS.map((d) => [d.id, d]));
const TYPE_MAP = new Map(HOUSE_TYPES.map((t) => [t.id, t]));
const PORTE_MAP = new Map(PORTES.map((p) => [p.id, p]));
const ROOM_MAP = new Map(ROOMS.map((r) => [r.id, r]));
const FURNITURE_MAP = new Map(FURNITURE.map((f) => [f.id, f]));

function formatTs(value) {
  return `T$ ${value.toLocaleString("pt-BR")}`;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function createId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `h-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function summarizeRoomEffect(roomDef) {
  if (roomDef.note) return roomDef.note;
  if (roomDef.effects.length > 0) {
    return roomDef.effects.map((e) => e.text.replace("{v}", String(e.value ?? ""))).join("; ");
  }
  if (roomDef.security) return `+${roomDef.security} em segurança`;
  return "";
}

function furnitureDescription(furnDef, roomDef) {
  if (furnDef.choosesSkill) {
    return "Melhora em +1 uma perícia do cômodo à escolha.";
  }
  const list = furnDef.byRoom?.[roomDef.id] ?? furnDef.effects ?? [];
  return list.map((e) => e.text.replace("{v}", String(e.value ?? ""))).join("; ");
}

function parseResidentsInput(raw) {
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

function buildActionHeader(titleText, onCancel) {
  const head = el("div", "houses-action-head");
  head.append(el("h4", "", titleText));
  const back = el("button", "houses-header-btn", "Voltar");
  back.type = "button";
  back.addEventListener("click", onCancel);
  head.append(back);
  return head;
}

function buildTestSummary(cost, pageText) {
  const box = el("div", "houses-form-summary");
  const rowCost = el("div", "houses-form-summary-row");
  rowCost.append(el("span", "", "Custo"), el("b", "", `1 ação · ${formatTs(cost.price)}`));
  const rowDc = el("div", "houses-form-summary-row");
  rowDc.append(el("span", "", "Teste de Nobreza"), el("b", "", `CD ${cost.dc}`));
  box.append(
    rowCost,
    rowDc,
    el("small", "", `${pageText} O mestre pode aceitar outra perícia.`),
  );
  return box;
}

function createRunner(msgEl, buttonsToLock) {
  let busy = false;
  return async (fn) => {
    if (busy) return;
    busy = true;
    for (const btn of buttonsToLock) btn.disabled = true;
    try {
      await fn();
    } catch (error) {
      msgEl.textContent = error?.message || "Não foi possível concluir a ação.";
      busy = false;
      for (const btn of buttonsToLock) btn.disabled = false;
    }
  };
}

function renderBuildAction({ house, onDone, onCancel }) {
  const root = el("div", "houses-action-card");
  root.append(buildActionHeader("Construir cômodo", onCancel));

  const cost = buildCost(house);
  const options = roomOptions(house);
  let selectedRoomId = options.find((o) => o.available)?.room.id ?? null;

  const list = el("div", "houses-action-list");
  const optionButtons = [];
  for (const opt of options) {
    const btn = el("button", "houses-action-option");
    btn.type = "button";
    btn.dataset.buildRoom = opt.room.id;
    btn.disabled = !opt.available;
    btn.setAttribute("aria-pressed", String(opt.available && opt.room.id === selectedRoomId));

    const title = el("strong", "", opt.room.name);
    const desc = el("small", "", summarizeRoomEffect(opt.room));
    const metaParts = [`Heróis de Arton p. ${opt.room.page}`];
    if (opt.early) metaParts.push("Regra de Práxis: um porte antes");
    if (!opt.available && opt.reason) metaParts.push(opt.reason);
    const meta = el("small", opt.early ? "is-praxis" : !opt.available ? "is-reason" : "", metaParts.join(" · "));

    btn.append(title, desc, meta);
    if (opt.available) {
      btn.addEventListener("click", () => {
        selectedRoomId = opt.room.id;
        for (const b of optionButtons) {
          b.setAttribute("aria-pressed", String(b.dataset.buildRoom === selectedRoomId));
        }
      });
    }
    optionButtons.push(btn);
    list.append(btn);
  }

  const msg = el("p", "houses-form-msg");
  msg.setAttribute("role", "status");

  const actions = el("div", "houses-form-actions");
  const failBtn = el("button", "houses-btn", "Falhou");
  failBtn.type = "button";
  const passBtn = el("button", "houses-btn is-primary", "Passou");
  passBtn.type = "button";

  if (!selectedRoomId) {
    failBtn.disabled = true;
    passBtn.disabled = true;
    msg.textContent = "Não há vaga livre ou cômodo disponível para construir.";
  }

  const run = createRunner(msg, [failBtn, passBtn]);
  failBtn.addEventListener("click", () => {
    msg.textContent = `Não foi desta vez. O personagem gastou a ação e ${formatTs(cost.price)}.`;
  });
  passBtn.addEventListener("click", () => {
    if (!selectedRoomId) return;
    void run(() => onDone(addRoom(house, selectedRoomId, createId)));
  });

  actions.append(failBtn, passBtn);
  root.append(list, buildTestSummary(cost, "Heróis de Arton p. 246."), msg, actions);
  return root;
}

function renderUpgradeAction({ house, onDone, onCancel }) {
  const root = el("div", "houses-action-card");
  root.append(buildActionHeader("Subir de porte", onCancel));

  const cost = upgradeCost(house);
  if (!cost) {
    root.append(el("p", "", "A base já está no porte máximo."));
    return root;
  }

  const nextPorte = PORTE_MAP.get(cost.porte);
  root.append(
    el("p", "", `Próximo porte: ${nextPorte.name} (${nextPorte.slots} vagas de cômodo).`),
    buildTestSummary(cost, "Heróis de Arton p. 245."),
  );

  const msg = el("p", "houses-form-msg");
  msg.setAttribute("role", "status");

  const actions = el("div", "houses-form-actions");
  const failBtn = el("button", "houses-btn", "Falhou");
  failBtn.type = "button";
  const passBtn = el("button", "houses-btn is-primary", "Passou");
  passBtn.type = "button";

  const run = createRunner(msg, [failBtn, passBtn]);
  failBtn.addEventListener("click", () => {
    msg.textContent = `Não foi desta vez. O personagem gastou a ação e ${formatTs(cost.price)}.`;
  });
  passBtn.addEventListener("click", () => {
    void run(() => onDone(upgradeHouse(house)));
  });

  actions.append(failBtn, passBtn);
  root.append(msg, actions);
  return root;
}

function renderReformAction({ house, onDone, onCancel }) {
  const root = el("div", "houses-action-card");
  root.append(buildActionHeader("Reformar base", onCancel));

  const cost = reformCost(house);
  const wasMobile = house.type === "movel";
  let selectedDistrict = wasMobile ? DISTRICTS[0].id : house.district;

  function validTypesFor(districtId) {
    return HOUSE_TYPES.filter((t) => {
      if (t.id === house.type) return false;
      if (t.id === "movel") return false;
      if (t.id === "centro-de-poder" && districtId !== "arcano") return false;
      return true;
    });
  }

  let validTypes = validTypesFor(selectedDistrict);
  let selectedType = validTypes[0]?.id ?? "";

  const formWrap = el("div", "houses-action-fields");
  const typeSelect = el("select");
  typeSelect.name = "reformType";

  function syncTypeOptions() {
    validTypes = validTypesFor(selectedDistrict);
    if (!validTypes.some((t) => t.id === selectedType)) {
      selectedType = validTypes[0]?.id ?? "";
    }
    typeSelect.replaceChildren();
    for (const t of validTypes) {
      const opt = el("option", "", t.name);
      opt.value = t.id;
      opt.selected = t.id === selectedType;
      typeSelect.append(opt);
    }
  }

  if (wasMobile) {
    const distField = el("label", "houses-field", "Bairro da base");
    const distSelect = el("select");
    distSelect.name = "reformDistrict";
    for (const d of DISTRICTS) {
      const opt = el("option", "", d.name);
      opt.value = d.id;
      opt.selected = d.id === selectedDistrict;
      distSelect.append(opt);
    }
    distSelect.addEventListener("change", (e) => {
      selectedDistrict = e.target.value;
      syncTypeOptions();
    });
    distField.append(distSelect);
    formWrap.append(distField);
  }

  syncTypeOptions();
  typeSelect.addEventListener("change", (e) => {
    selectedType = e.target.value;
  });
  const typeField = el("label", "houses-field", "Novo tipo");
  typeField.append(typeSelect);
  formWrap.append(typeField);

  const msg = el("p", "houses-form-msg");
  msg.setAttribute("role", "status");

  const actions = el("div", "houses-form-actions");
  const failBtn = el("button", "houses-btn", "Falhou");
  failBtn.type = "button";
  const passBtn = el("button", "houses-btn is-primary", "Passou");
  passBtn.type = "button";

  const run = createRunner(msg, [failBtn, passBtn]);
  failBtn.addEventListener("click", () => {
    msg.textContent = `Não foi desta vez. O personagem gastou a ação e ${formatTs(cost.price)}.`;
  });
  passBtn.addEventListener("click", () => {
    void run(() => onDone(reformHouse(house, selectedType, selectedDistrict)));
  });

  actions.append(failBtn, passBtn);
  root.append(formWrap, buildTestSummary(cost, "Heróis de Arton p. 245."), msg, actions);
  return root;
}

function renderFurnitureAction({ house, roomId, onDone, onCancel }) {
  const room = house.rooms.find((r) => r.id === roomId);
  const roomDef = room ? ROOM_MAP.get(room.room) : null;
  const root = el("div", "houses-action-card");
  root.append(buildActionHeader(roomDef ? `Mobília — ${roomDef.name}` : "Mobília", onCancel));

  if (!room || !roomDef) {
    root.append(el("p", "", "Cômodo não encontrado."));
    return root;
  }

  const msg = el("p", "houses-form-msg");
  msg.setAttribute("role", "status");
  const allButtons = [];
  const run = createRunner(msg, allButtons);

  if (room.furniture.length > 0) {
    root.append(el("h5", "houses-action-sub", "Instaladas neste cômodo"));
    for (const item of room.furniture) {
      const furnDef = FURNITURE_MAP.get(item.item);
      if (!furnDef) continue;
      const row = el("div", "houses-furn-item");
      row.append(
        el("strong", "", furnDef.name),
        el("small", "", `${furnitureDescription(furnDef, roomDef)} · Heróis de Arton p. ${furnDef.page}`),
      );
      const btns = el("div", "houses-furn-btns");
      const storeBtn = el("button", "houses-btn", "Guardar");
      storeBtn.type = "button";
      storeBtn.addEventListener("click", () => {
        void run(() => onDone(moveFurniture(house, item.id, null)));
      });
      const removeBtn = el("button", "houses-btn", "Retirar");
      removeBtn.type = "button";
      removeBtn.addEventListener("click", () => {
        void run(() => onDone(removeFurniture(house, item.id)));
      });
      allButtons.push(storeBtn, removeBtn);
      btns.append(storeBtn, removeBtn);

      const moveTargets = house.rooms.filter((r) => {
        if (r.id === room.id) return false;
        const tDef = ROOM_MAP.get(r.room);
        const maxSlots = tDef.furnitureSlots ?? 1;
        return (
          r.furniture.length < maxSlots &&
          furnitureFitsRoom(furnDef, tDef) &&
          !r.furniture.some((f) => f.item === item.item)
        );
      });
      if (moveTargets.length > 0) {
        const moveBtn = el("button", "houses-btn", "Mover");
        moveBtn.type = "button";
        allButtons.push(moveBtn);
        btns.append(moveBtn);

        const moveBox = el("div", "houses-furn-move");
        moveBox.hidden = true;
        const targetSelect = el("select");
        for (const t of moveTargets) {
          const opt = el("option", "", ROOM_MAP.get(t.room).name);
          opt.value = t.id;
          targetSelect.append(opt);
        }
        const confirmMove = el("button", "houses-btn is-primary", "Confirmar envio");
        confirmMove.type = "button";
        confirmMove.addEventListener("click", () => {
          const target = house.rooms.find((r) => r.id === targetSelect.value);
          const tDef = target ? ROOM_MAP.get(target.room) : null;
          const firstSkill = tDef?.effects.find((e) => e.skill)?.key ?? null;
          void run(() => onDone(moveFurniture(house, item.id, targetSelect.value, furnDef.choosesSkill ? firstSkill : null)));
        });
        allButtons.push(confirmMove);
        moveBox.append(targetSelect, confirmMove);
        moveBtn.addEventListener("click", () => {
          moveBox.hidden = !moveBox.hidden;
        });
        row.append(btns, moveBox);
      } else {
        row.append(btns);
      }
      root.append(row);
    }
  }

  const maxSlots = roomDef.furnitureSlots ?? 1;
  if (house.stored.length > 0 && room.furniture.length < maxSlots) {
    const fittingStored = house.stored.filter((item) => {
      const furnDef = FURNITURE_MAP.get(item.item);
      return (
        furnDef &&
        furnitureFitsRoom(furnDef, roomDef) &&
        !room.furniture.some((f) => f.item === item.item)
      );
    });
    if (fittingStored.length > 0) {
      root.append(el("h5", "houses-action-sub", "Mobílias guardadas"));
      for (const item of fittingStored) {
        const furnDef = FURNITURE_MAP.get(item.item);
        const row = el("div", "houses-furn-item");
        row.append(
          el("strong", "", furnDef.name),
          el("small", "", `${furnitureDescription(furnDef, roomDef)} · Heróis de Arton p. ${furnDef.page}`),
        );
        const skills = furnDef.choosesSkill
          ? roomDef.effects.filter((e) => e.skill).map((e) => ({ key: e.key, name: e.skill }))
          : [];
        let skillSelect = null;
        if (skills.length > 1) {
          skillSelect = el("select");
          for (const s of skills) {
            const opt = el("option", "", s.name);
            opt.value = s.key;
            skillSelect.append(opt);
          }
          row.append(skillSelect);
        }
        const useBtn = el("button", "houses-btn is-primary", "Instalar guardada");
        useBtn.type = "button";
        useBtn.addEventListener("click", () => {
          void run(() => onDone(moveFurniture(house, item.id, room.id, skillSelect ? skillSelect.value : null)));
        });
        allButtons.push(useBtn);
        row.append(useBtn);
        root.append(row);
      }
    }
  }

  const available = furnitureOptions(house, room.id);
  root.append(el("h5", "houses-action-sub", "Instalar mobília"));
  if (available.length === 0) {
    root.append(el("p", "", "Este cômodo já está com todas as vagas de mobília ocupadas."));
  } else {
    const list = el("div", "houses-action-list");
    for (const { item, skills } of available) {
      const row = el("div", "houses-furn-item");
      row.append(
        el("strong", "", `${item.name} · ${formatTs(item.price)}`),
        el("small", "", `${furnitureDescription(item, roomDef)} · Heróis de Arton p. ${item.page}`),
      );
      let skillSelect = null;
      if (skills.length > 1) {
        skillSelect = el("select");
        for (const s of skills) {
          const opt = el("option", "", s.name);
          opt.value = s.key;
          skillSelect.append(opt);
        }
        row.append(skillSelect);
      }
      const installBtn = el("button", "houses-btn is-primary", "Instalar");
      installBtn.type = "button";
      installBtn.dataset.installFurniture = item.id;
      installBtn.addEventListener("click", () => {
        void run(() =>
          onDone(
            installFurniture(
              house,
              room.id,
              { item: item.id, skill: skillSelect ? skillSelect.value : null },
              createId,
            ),
          ),
        );
      });
      allButtons.push(installBtn);
      row.append(installBtn);
      list.append(row);
    }
    root.append(list);
  }

  root.append(msg);
  return root;
}

function renderGargoylesAction({ house, onDone, onCancel }) {
  const root = el("div", "houses-action-card");
  root.append(buildActionHeader("Gárgulas animadas", onCancel));

  const max = maxGargoyles(house);
  let count = house.gargoyles;

  root.append(el("p", "", `T$ 10.000 cada · até ${max} neste porte · Heróis de Arton p. 250`));

  const controls = el("div", "houses-suite-controls");
  const minusBtn = el("button", "houses-suite-btn", "−");
  minusBtn.type = "button";
  minusBtn.setAttribute("aria-label", "Menos uma gárgula");
  const countLabel = el("span", "", `${count} de ${max}`);
  const plusBtn = el("button", "houses-suite-btn", "+");
  plusBtn.type = "button";
  plusBtn.setAttribute("aria-label", "Mais uma gárgula");

  function sync() {
    countLabel.textContent = `${count} de ${max}`;
    minusBtn.disabled = count <= 0;
    plusBtn.disabled = count >= max;
  }
  sync();

  minusBtn.addEventListener("click", () => {
    if (count > 0) {
      count -= 1;
      sync();
    }
  });
  plusBtn.addEventListener("click", () => {
    if (count < max) {
      count += 1;
      sync();
    }
  });

  controls.append(minusBtn, countLabel, plusBtn);

  const msg = el("p", "houses-form-msg");
  msg.setAttribute("role", "status");

  const saveBtn = el("button", "houses-btn is-primary", "Confirmar");
  saveBtn.type = "button";
  const run = createRunner(msg, [saveBtn, minusBtn, plusBtn]);
  saveBtn.addEventListener("click", () => {
    void run(() => onDone(setGargoyles(house, count)));
  });

  root.append(controls, msg, saveBtn);
  return root;
}

function renderUpkeepAction({ house, onDone, onCancel }) {
  const root = el("div", "houses-action-card");
  root.append(buildActionHeader("Nova entrada na masmorra", onCancel));

  const porteDef = PORTE_MAP.get(house.porte);
  root.append(el("p", "", `Manutenção da base: ${formatTs(porteDef.upkeep)} · Heróis de Arton p. 245`));

  const msg = el("p", "houses-form-msg");
  msg.setAttribute("role", "status");

  const content = el("div", "houses-action-fields");
  const intact = house.rooms.filter((r) => !r.damaged);

  const actions = el("div", "houses-form-actions");
  const skipBtn = el("button", "houses-btn", "Não paga");
  skipBtn.type = "button";
  const payBtn = el("button", "houses-btn is-primary", "Paga");
  payBtn.type = "button";

  const run = createRunner(msg, [skipBtn, payBtn]);
  payBtn.addEventListener("click", () => {
    void run(() => onDone(payUpkeep(house)));
  });

  skipBtn.addEventListener("click", () => {
    if (intact.length === 0) {
      void run(() => onDone(skipUpkeep(house, null)));
      return;
    }

    let selectedId = intact[0].id;
    content.replaceChildren(el("p", "", "Escolha qual cômodo fica danificado até o reparo:"));
    const list = el("div", "houses-action-list");
    for (const r of intact) {
      const label = el("label", "houses-room-option");
      const radio = el("input");
      radio.type = "radio";
      radio.name = "damagedRoom";
      radio.value = r.id;
      radio.checked = r.id === selectedId;
      radio.addEventListener("change", () => {
        selectedId = r.id;
      });
      label.append(radio, el("span", "", ROOM_MAP.get(r.room).name));
      list.append(label);
    }
    const confirmBtn = el("button", "houses-btn is-primary", "Confirmar");
    confirmBtn.type = "button";
    const runDamage = createRunner(msg, [confirmBtn]);
    confirmBtn.addEventListener("click", () => {
      void runDamage(() => onDone(skipUpkeep(house, selectedId)));
    });
    content.append(list, confirmBtn);
    actions.hidden = true;
  });

  actions.append(skipBtn, payBtn);
  root.append(content, msg, actions);
  return root;
}

function renderRepairAction({ house, roomId, onDone, onCancel }) {
  const room = house.rooms.find((r) => r.id === roomId);
  const roomDef = room ? ROOM_MAP.get(room.room) : null;
  const root = el("div", "houses-action-card");
  root.append(buildActionHeader("Reparar cômodo", onCancel));

  if (!room || !roomDef) {
    root.append(el("p", "", "Cômodo não encontrado."));
    return root;
  }

  root.append(
    el("p", "", `Reparar ${roomDef.name}: 1 ação e T$ 500, sem teste (Heróis de Arton p. 245).`),
  );

  const msg = el("p", "houses-form-msg");
  msg.setAttribute("role", "status");

  const confirmBtn = el("button", "houses-btn is-primary", "Confirmar reparo");
  confirmBtn.type = "button";
  const run = createRunner(msg, [confirmBtn]);
  confirmBtn.addEventListener("click", () => {
    void run(() => onDone(repairRoom(house, room.id)));
  });

  root.append(msg, confirmBtn);
  return root;
}

function renderResidentsAction({ house, onDone, onCancel }) {
  const root = el("div", "houses-action-card");
  root.append(buildActionHeader("Moradores", onCancel));

  const field = el("label", "houses-field", "Moradores, separados por vírgula");
  const input = el("input");
  input.type = "text";
  input.name = "editResidents";
  input.value = house.residents.join(", ");
  input.placeholder = "Lyra, Bram, Tov";
  field.append(input);

  const msg = el("p", "houses-form-msg");
  msg.setAttribute("role", "status");

  const saveBtn = el("button", "houses-btn is-primary", "Salvar");
  saveBtn.type = "button";
  const run = createRunner(msg, [saveBtn]);
  saveBtn.addEventListener("click", () => {
    void run(() => onDone(setResidents(house, parseResidentsInput(input.value))));
  });

  root.append(
    field,
    el("small", "houses-room-src", "Remover um morador também o remove da lista de donos dos cômodos."),
    msg,
    saveBtn,
  );
  return root;
}

function renderOwnersAction({ house, roomId, onDone, onCancel }) {
  const room = house.rooms.find((r) => r.id === roomId);
  const roomDef = room ? ROOM_MAP.get(room.room) : null;
  const root = el("div", "houses-action-card");
  root.append(buildActionHeader(roomDef ? `Donos — ${roomDef.name}` : "Donos", onCancel));

  if (!room || !roomDef) {
    root.append(el("p", "", "Cômodo não encontrado."));
    return root;
  }

  if (house.residents.length === 0) {
    root.append(el("p", "", "Adicione moradores na casa antes de escolher os donos."));
    return root;
  }

  const maxOwners = roomDef.ownerSlots ?? 1;
  const selected = new Set(room.owners);

  root.append(el("small", "houses-room-src", `Até ${maxOwners} dono(s) entre os moradores da casa.`));

  const list = el("div", "houses-action-list");
  for (const resident of house.residents) {
    const label = el("label", "houses-room-option");
    const cb = el("input");
    cb.type = "checkbox";
    cb.checked = selected.has(resident);
    cb.addEventListener("change", () => {
      if (cb.checked) selected.add(resident);
      else selected.delete(resident);
    });
    label.append(cb, el("span", "", resident));
    list.append(label);
  }

  const msg = el("p", "houses-form-msg");
  msg.setAttribute("role", "status");

  const saveBtn = el("button", "houses-btn is-primary", "Salvar");
  saveBtn.type = "button";
  const run = createRunner(msg, [saveBtn]);
  saveBtn.addEventListener("click", () => {
    void run(() => onDone(setOwners(house, room.id, [...selected])));
  });

  root.append(list, msg, saveBtn);
  return root;
}

function renderResidentBenefitsAction({ houses, resident, onCancel }) {
  const root = el("div", "houses-action-card");
  root.append(buildActionHeader(`Benefícios — ${resident}`, onCancel));

  const list = residentBenefits(houses, resident);
  if (list.length === 0) {
    root.append(el("p", "", "Nenhum benefício ativo para este morador."));
    return root;
  }

  const ul = el("ul", "houses-room-benefits");
  const houseNames = new Map(houses.map((h) => [h.id, h.name]));
  for (const b of list) {
    const text = houses.length > 1 && houseNames.has(b.houseId)
      ? `${b.text} (${houseNames.get(b.houseId)})`
      : b.text;
    ul.append(el("li", "", text));
  }
  root.append(ul);
  return root;
}

function renderRemoveRoomAction({ house, roomId, onDone, onCancel }) {
  const room = house.rooms.find((r) => r.id === roomId);
  const roomDef = room ? ROOM_MAP.get(room.room) : null;
  const root = el("div", "houses-action-card");
  root.append(buildActionHeader("Remover cômodo", onCancel));

  if (!room || !roomDef) {
    root.append(el("p", "", "Cômodo não encontrado."));
    return root;
  }

  root.append(el("p", "", `Remover ${roomDef.name}? Mobílias instaladas serão guardadas.`));

  const msg = el("p", "houses-form-msg");
  msg.setAttribute("role", "status");

  const actions = el("div", "houses-form-actions");
  const cancelBtn = el("button", "houses-btn", "Cancelar");
  cancelBtn.type = "button";
  cancelBtn.addEventListener("click", onCancel);

  const confirmBtn = el("button", "houses-btn is-primary", "Confirmar remoção");
  confirmBtn.type = "button";
  const run = createRunner(msg, [confirmBtn, cancelBtn]);
  confirmBtn.addEventListener("click", () => {
    void run(() => onDone(removeRoom(house, room.id)));
  });

  actions.append(cancelBtn, confirmBtn);
  root.append(msg, actions);
  return root;
}

function renderDeleteHouseAction({ house, onDone, onCancel }) {
  const root = el("div", "houses-action-card");
  root.append(buildActionHeader("Excluir casa", onCancel));
  root.append(
    el("p", "", `Excluir a casa "${house.name}"? Você poderá desfazer enquanto esta janela estiver aberta.`),
  );

  const msg = el("p", "houses-form-msg");
  msg.setAttribute("role", "status");

  const actions = el("div", "houses-form-actions");
  const cancelBtn = el("button", "houses-btn", "Cancelar");
  cancelBtn.type = "button";
  cancelBtn.addEventListener("click", onCancel);

  const confirmBtn = el("button", "houses-btn is-primary", "Confirmar exclusão");
  confirmBtn.type = "button";
  const run = createRunner(msg, [confirmBtn, cancelBtn]);
  confirmBtn.addEventListener("click", () => {
    void run(() => onDone(null));
  });

  actions.append(cancelBtn, confirmBtn);
  root.append(msg, actions);
  return root;
}

export function renderAction(kind, { house, roomId = null, houses = [], resident = "", onDone, onCancel }) {
  switch (kind) {
    case "build":
      return renderBuildAction({ house, onDone, onCancel });
    case "upgrade":
      return renderUpgradeAction({ house, onDone, onCancel });
    case "reform":
      return renderReformAction({ house, onDone, onCancel });
    case "furniture":
      return renderFurnitureAction({ house, roomId, onDone, onCancel });
    case "gargoyles":
      return renderGargoylesAction({ house, onDone, onCancel });
    case "upkeep":
      return renderUpkeepAction({ house, onDone, onCancel });
    case "repair":
      return renderRepairAction({ house, roomId, onDone, onCancel });
    case "residents":
      return renderResidentsAction({ house, onDone, onCancel });
    case "owners":
      return renderOwnersAction({ house, roomId, onDone, onCancel });
    case "residentBenefits":
      return renderResidentBenefitsAction({ houses, resident, onCancel });
    case "removeRoom":
      return renderRemoveRoomAction({ house, roomId, onDone, onCancel });
    case "deleteHouse":
      return renderDeleteHouseAction({ house, onDone, onCancel });
    default: {
      const fallback = el("div", "houses-action-card");
      fallback.append(buildActionHeader("Ação", onCancel));
      return fallback;
    }
  }
}
