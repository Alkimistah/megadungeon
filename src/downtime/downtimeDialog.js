import { assetUrl } from "../assetUrl.js";
import { isMasterPassword } from "../praxis/masterPassword.js";
import { RUMOR_SUBJECTS, subjectName } from "../praxis/praxisRumors.js";
import { createRandomSeed, createRng } from "../random.js";
import { rollBatch } from "../treasure/treasureBatch.js";
import { CRAFT_ITEMS } from "./craftCatalog.js";
import { drawSubjectRumor, entryText, rollQuestConsequences, treasureRequest } from "./downtimeQuest.js";
import {
  ATTRIBUTES,
  T20_SKILLS,
  craftOutcome,
  craftPlan,
  formatMoney,
  questDc,
  rollThirdSkill,
  summarizeTraining,
  summarizeWork,
  sustenanceTotal,
  sustenanceWeek,
  trainingBenefits,
  trainingCost,
  trainingDc,
} from "./downtimeRules.js";
import { createElement as el } from "../dom.js";
import { formatTs } from "../format.js";

const wired = new WeakSet();

function buildHeader() {
  const header = el("div", "node-dialog-header");
  const titles = el("div");
  titles.append(el("p", "node-dialog-type", "Ferramenta rápida"));
  const title = el("h2", "", "Tempo entre aventuras");
  title.id = "downtimeDialogTitle";
  titles.append(title);
  const close = el("button", "icon-button");
  close.type = "button";
  close.setAttribute("aria-label", "Fechar");
  close.dataset.downtimeClose = "";
  const icon = document.createElement("img");
  icon.src = assetUrl("/assets/icons/close-modal.svg");
  icon.alt = "";
  close.append(icon);
  header.append(titles, close);
  return header;
}

function createInitialState() {
  const defaultItemIndex = CRAFT_ITEMS.findIndex((it) => it.kind === "common");
  const defaultItem = CRAFT_ITEMS[defaultItemIndex] ?? CRAFT_ITEMS[0];
  return {
    step: "start",
    level: 6,
    action: "busca",
    train: { attr: "Força", desc: "", paid: false, ok: null },
    work: {
      mode: "fabricar",
      skill: "Ofício (armeiro)",
      weeks: 4,
      results: ["", "", "", ""],
      kind: "common",
      itemIndex: defaultItemIndex >= 0 ? defaultItemIndex : -1,
      custom: { name: "", price: "" },
      complex: defaultItem ? defaultItem.complex : false,
      double: false,
      improvements: 1,
      existing: false,
      existingImprovements: 0,
      passed: null,
    },
    quest: {
      goal: "other",
      subject: RUMOR_SUBJECTS[0].id,
      desc: "",
      p1: "Investigação",
      p2: "Diplomacia",
      bold: false,
      third: null,
      ok: null,
      rolls: null,
      treasureTotals: new Map(),
    },
  };
}

const GOAL_NOTES = {
  information: "Com 2 sucessos, uma pista sobre o assunto. Com 3, uma revelação e mais uma recompensa sorteada.",
  other: "Com 2 sucessos, o personagem consegue o que queria. Com 3, ganha mais uma recompensa sorteada (LB p. 279).",
  none: "O personagem se aventura sem rumo, e todas as recompensas são sorteadas (LB p. 279).",
};

function remainingWeeksText(weeks) {
  const left = 4 - weeks;
  return left === 1 ? "Resta 1 semana" : `Restam ${left} semanas`;
}

function remainingWeeksHint(weeks) {
  const pronoun = 4 - weeks === 1 ? "usá-la" : "usá-las";
  return `${remainingWeeksText(weeks)}: volte ao início para ${pronoun} em outro trabalho.`;
}

function buildSeg(name, options, value, onSelect) {
  const wrap = el("div", "downtime-seg");
  wrap.dataset.seg = name;
  for (const [val, label, sub] of options) {
    const btn = el("button");
    btn.type = "button";
    btn.dataset.v = String(val);
    btn.setAttribute("aria-pressed", String(String(val) === String(value)));
    btn.append(el("span", "", label));
    if (sub) btn.append(el("small", "", sub));
    btn.addEventListener("click", () => onSelect(val));
    wrap.append(btn);
  }
  return wrap;
}

function buildField(labelText, inputEl) {
  const label = el("label", "downtime-field");
  label.append(el("span", "", labelText), inputEl);
  return label;
}

function buildCheck(labelText, subText, checked, onChange) {
  const label = el("label", "downtime-check");
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = checked;
  input.addEventListener("change", () => onChange(input.checked));
  const textWrap = el("span", "", labelText);
  if (subText) textWrap.append(el("small", "", subText));
  label.append(input, textWrap);
  return label;
}

function currentCraftBase(work) {
  if (work.itemIndex === -1) {
    const rawPrice = Number(work.custom.price);
    return {
      name: work.custom.name.trim() || "Item",
      price: Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : 0,
      valid: Number.isFinite(rawPrice) && rawPrice > 0,
    };
  }
  const item = CRAFT_ITEMS[work.itemIndex];
  return { name: item.name, price: item.price, valid: true };
}

function computeCraftDetails(work) {
  const base = currentCraftBase(work);
  if (!base.valid) {
    return { base, valid: false, plan: null, label: base.name };
  }
  const plan = craftPlan({
    price: base.price,
    kind: work.kind,
    complex: work.complex,
    weeks: work.weeks,
    double: work.double,
    improvements: work.improvements,
    existingImprovements: work.existing ? work.existingImprovements : undefined,
  });
  let label;
  if (work.kind === "superior") {
    label = work.existing
      ? `${base.name}: ${work.existingImprovements} → ${work.improvements} melhoria${work.improvements > 1 ? "s" : ""}`
      : `${base.name} superior (${work.improvements} melhoria${work.improvements > 1 ? "s" : ""}) · mês inteiro`;
  } else {
    const kindLabel = work.kind === "consumable" ? "consumível" : "item comum";
    label = `${base.name} · ${kindLabel} · ${work.weeks} semana${work.weeks > 1 ? "s" : ""}`;
  }
  return { base, valid: true, plan, label };
}

export function openDowntimeDialog(dialog) {
  if (!wired.has(dialog)) {
    wired.add(dialog);
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog || event.target.closest("[data-downtime-close]")) {
        dialog.close();
      }
    });
  }

  const S = createInitialState();
  let masterUnlocked = false; // vale até fechar a janela
  const shell = el("div", "node-dialog downtime-dialog");
  const scroll = el("div", "downtime-scroll");
  const container = el("div", "downtime-container");
  const strip = el("div", "downtime-strip");
  const body = el("div", "downtime-body");

  container.append(strip, body);
  scroll.append(container);
  shell.append(buildHeader(), scroll);
  dialog.replaceChildren(shell);

  function go(step) {
    S.step = step;
    render();
    scroll.scrollTo({ top: 0 });
  }

  function restart() {
    S.train.ok = null;
    S.work.passed = null;
    S.work.results = ["", "", "", ""];
    S.quest.third = null;
    S.quest.ok = null;
    S.quest.rolls = null;
    S.quest.treasureTotals = new Map();
    go("start");
  }

  function renderStrip() {
    const chips = [[`Nível ${S.level}`, false]];
    if (S.step !== "start") {
      if (S.action === "treino") {
        chips.push(["Treinamento", false]);
        if (S.train.paid) chips.push([`Pago: ${formatTs(trainingCost(S.level))}`, false]);
        chips.push([`3 testes de ${S.train.attr} · CD ${trainingDc(S.level)}`, true]);
      } else if (S.action === "trabalho") {
        const w = S.work;
        if (w.mode === "dinheiro") {
          chips.push(["Trabalho · Ganhar dinheiro", false]);
          chips.push([`${w.weeks} semana${w.weeks > 1 ? "s" : ""}`, false]);
          chips.push([`${w.weeks} teste${w.weeks > 1 ? "s" : ""} de ${w.skill || "Ofício"} · CD 15`, true]);
          if (w.weeks < 4) chips.push([remainingWeeksText(w.weeks), false]);
        } else {
          const info = computeCraftDetails(w);
          chips.push(["Trabalho · Fabricar", false]);
          chips.push([info.label, false]);
          if (info.valid) {
            const penalty = w.double && w.kind === "consumable" ? " (−5 no teste)" : "";
            chips.push([
              `${info.plan.tests} teste${info.plan.tests > 1 ? "s" : ""} de Ofício · CD ${info.plan.dc}${penalty}`,
              true,
            ]);
          }
          if (w.kind !== "superior" && w.weeks < 4) chips.push([remainingWeeksText(w.weeks), false]);
        }
      } else if (S.action === "busca") {
        const q = S.quest;
        chips.push([q.bold ? "Busca ousada" : "Busca", false]);
        if (q.goal === "information") chips.push([`Assunto: ${subjectName(q.subject)}`, false]);
        const thirdText = q.third ? `${q.third.roll} ${q.third.skill}` : "3ª a rolar";
        chips.push([`${q.p1} + ${q.p2} + ${thirdText}`, true]);
        chips.push([`CD ${questDc(S.level, q.bold)} · 3 testes`, true]);
      }
    }
    strip.replaceChildren(
      ...chips.map(([text, isKey]) => el("span", `downtime-chip${isKey ? " is-key" : ""}`, text)),
    );
  }

  function makeBtn(label, className, onClick, disabled = false) {
    const btn = el("button", `downtime-btn${className ? ` ${className}` : ""}`, label);
    btn.type = "button";
    btn.disabled = disabled;
    btn.addEventListener("click", onClick);
    return btn;
  }

  function buildSummaryBlock(getText) {
    const box = el("div", "downtime-summary");
    box.append(el("strong", "", "Resumo para narrar"));
    const span = el("span", "", getText());
    span.id = "downtimeSummaryText";
    box.append(span);
    return { box, span };
  }

  function buildEndActions(prevStep, getText, summaryBox) {
    const actions = el("div", "downtime-actions");
    const copyBtn = makeBtn("Copiar resumo", "", async () => {
      const text = getText();
      try {
        if (!navigator.clipboard?.writeText) throw new Error("Clipboard indisponível");
        await navigator.clipboard.writeText(text);
        copyBtn.textContent = "Resumo copiado";
      } catch {
        let fallback = summaryBox.querySelector(".downtime-copy-fallback");
        if (!fallback) {
          fallback = el("textarea", "downtime-copy-fallback");
          fallback.rows = 3;
          fallback.readOnly = true;
          summaryBox.append(fallback);
        }
        fallback.value = text;
        fallback.focus();
        fallback.select();
      }
    });
    actions.append(
      makeBtn("Voltar", "", () => go(prevStep)),
      copyBtn,
      makeBtn("Voltar ao início", "is-primary", restart),
    );
    return actions;
  }

  function renderStart() {
    body.append(
      el("h3", "downtime-step-title", "Quem vai agir neste mês?"),
      el("p", "downtime-step-sub", 'Um personagem por vez. Ao terminar, "Voltar ao início" mantém estas opções.'),
    );
    const select = document.createElement("select");
    select.id = "downtimeLevel";
    for (let i = 1; i <= 20; i += 1) {
      const opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = String(i);
      if (i === S.level) opt.selected = true;
      select.append(opt);
    }
    select.addEventListener("change", () => {
      S.level = Number(select.value);
      renderStrip();
    });
    body.append(buildField("Nível do personagem", select));
    body.append(el("span", "downtime-label", "Ação do mês"));
    body.append(
      buildSeg(
        "act",
        [
          ["trabalho", "Trabalho"],
          ["treino", "Treinamento"],
          ["busca", "Busca"],
        ],
        S.action,
        (val) => {
          S.action = val;
          render();
        },
      ),
    );
    const actions = el("div", "downtime-actions");
    actions.append(
      makeBtn("Continuar", "is-primary", () => {
        if (S.action === "treino") go("t1");
        else if (S.action === "trabalho") go("w1");
        else go("b1");
      }),
    );
    body.append(actions);
  }

  function renderTrain1() {
    if (S.level === 20) {
      body.append(el("div", "downtime-warn", "No 20º nível não há próximo nível: o treinamento não se aplica."));
      const actions = el("div", "downtime-actions");
      actions.append(makeBtn("Voltar", "", () => go("start")));
      body.append(actions);
      return;
    }
    body.append(
      el("h3", "downtime-step-title", "Treinamento · 1/2"),
      el("p", "downtime-step-sub", "O jogador descreve como treina e escolhe um atributo ligado a isso (LB p. 277)."),
    );
    const descInput = document.createElement("input");
    descInput.type = "text";
    descInput.value = S.train.desc;
    descInput.placeholder = "Ex.: exercícios com Ramira na Arena de Simulação";
    descInput.addEventListener("input", () => {
      S.train.desc = descInput.value;
    });
    body.append(buildField("Como treina (opcional, entra no resumo)", descInput));

    const attrSelect = document.createElement("select");
    for (const attr of ATTRIBUTES) {
      const opt = document.createElement("option");
      opt.value = attr;
      opt.textContent = attr;
      if (attr === S.train.attr) opt.selected = true;
      attrSelect.append(opt);
    }
    attrSelect.addEventListener("change", () => {
      S.train.attr = attrSelect.value;
      renderStrip();
    });
    body.append(buildField("Atributo", attrSelect));

    body.append(
      buildCheck(
        "Treino pago (mestre, livro ou instrutor)",
        `${formatTs(trainingCost(S.level))} (T$ 100 × nível), pagos antes dos testes. LB p. 278.`,
        S.train.paid,
        (checked) => {
          S.train.paid = checked;
          renderStrip();
        },
      ),
    );

    const actions = el("div", "downtime-actions");
    actions.append(makeBtn("Voltar", "", () => go("start")), makeBtn("Continuar", "is-primary", () => go("t2")));
    body.append(actions);
  }

  function renderTrain2() {
    body.append(
      el("h3", "downtime-step-title", "Treinamento · 2/2"),
      el("p", "downtime-step-sub", "O jogador rola os 3 testes da faixa acima. Quantos passaram?"),
      buildSeg(
        "ok",
        [
          [0, "0"],
          [1, "1"],
          [2, "2"],
          [3, "3"],
        ],
        S.train.ok,
        (val) => {
          S.train.ok = Number(val);
          render();
        },
      ),
    );
    const actions = el("div", "downtime-actions");
    actions.append(
      makeBtn("Voltar", "", () => go("t1")),
      makeBtn("Ver resultado", "is-primary", () => go("tr"), S.train.ok === null),
    );
    body.append(actions);
  }

  function renderTrainResult() {
    const ok = S.train.ok >= 2;
    const card = el("div", `downtime-result${ok ? " is-good" : ""}`);
    const plural = S.train.ok === 1 ? "" : "s";
    card.append(
      el(
        "h3",
        "",
        `${S.train.ok} sucesso${plural}: ${ok ? "recebe 1 benefício do próximo nível" : "nada acontece, só o tempo perdido"}`,
      ),
    );
    if (ok) {
      const info = trainingBenefits(S.level);
      const list = el("ul");
      for (const item of info.benefits) list.append(el("li", "", item));
      list.append(el("li", "", `Ou: ${info.alternative.toLowerCase()}`));
      card.append(
        list,
        el(
          "p",
          "downtime-sug",
          "Cada benefício só pode ser escolhido uma vez. Ao subir de nível, os benefícios de treinamento somem. O jogador anota na ficha.",
        ),
      );
    }
    body.append(card);
    const summaryText = summarizeTraining({
      level: S.level,
      attr: S.train.attr,
      desc: S.train.desc.trim(),
      paid: S.train.paid,
      successes: S.train.ok,
    });
    const { box } = buildSummaryBlock(() => summaryText);
    body.append(box, buildEndActions("t2", () => summaryText, box));
  }

  function renderWork1() {
    const w = S.work;
    body.append(el("h3", "downtime-step-title", "Trabalho · 1/2"));
    body.append(
      buildSeg(
        "wm",
        [
          ["dinheiro", "Ganhar dinheiro"],
          ["fabricar", "Fabricar"],
        ],
        w.mode,
        (val) => {
          w.mode = val;
          w.passed = null;
          render();
        },
      ),
    );

    if (w.mode === "dinheiro") {
      const skillInput = document.createElement("input");
      skillInput.type = "text";
      skillInput.value = w.skill;
      skillInput.addEventListener("input", () => {
        w.skill = skillInput.value;
        renderStrip();
      });
      body.append(buildField("Perícia (Ofício ou outra aceita pelo mestre)", skillInput));
      body.append(el("span", "downtime-label", "Semanas de trabalho"));
      body.append(
        buildSeg(
          "ww",
          [
            [1, "1"],
            [2, "2"],
            [3, "3"],
            [4, "4"],
          ],
          w.weeks,
          (val) => {
            w.weeks = Number(val);
            w.passed = null;
            render();
          },
        ),
      );
      const calc = el("div", "downtime-calc");
      calc.append("Sustento (LB p. 122): cada semana rende ", el("strong", "", "T$ 1 + T$ 1 por ponto acima de 15"), ". Falha: T$ 0.");
      body.append(calc);
      const actions = el("div", "downtime-actions");
      actions.append(makeBtn("Voltar", "", () => go("start")), makeBtn("Continuar", "is-primary", () => go("w2")));
      body.append(actions);
      return;
    }

    body.append(el("span", "downtime-label", "O que vai fabricar"));
    body.append(
      buildSeg(
        "wk",
        [
          ["consumable", "Consumível", "7 por semana"],
          ["common", "Item comum", "1 por semana"],
          ["superior", "Superior", "1 por mês"],
        ],
        w.kind,
        (val) => {
          w.kind = val;
          w.passed = null;
          if (val !== "superior") w.existing = false;
          const want = val === "consumable" ? "consumable" : "common";
          if (w.itemIndex !== -1 && CRAFT_ITEMS[w.itemIndex]?.kind !== want) {
            const nextIdx = CRAFT_ITEMS.findIndex((it) => it.kind === want);
            w.itemIndex = nextIdx;
            if (nextIdx >= 0) w.complex = CRAFT_ITEMS[nextIdx].complex;
          }
          render();
        },
      ),
    );

    const wantKind = w.kind === "consumable" ? "consumable" : "common";
    const itemSelect = document.createElement("select");
    CRAFT_ITEMS.forEach((it, idx) => {
      if (it.kind !== wantKind) return;
      const opt = document.createElement("option");
      opt.value = String(idx);
      opt.textContent = `${it.name} (${formatTs(it.price)})`;
      if (idx === w.itemIndex) opt.selected = true;
      itemSelect.append(opt);
    });
    const otherOpt = document.createElement("option");
    otherOpt.value = "-1";
    otherOpt.textContent = "Outro (digitar nome e preço)";
    if (w.itemIndex === -1) otherOpt.selected = true;
    itemSelect.append(otherOpt);
    itemSelect.addEventListener("change", () => {
      w.itemIndex = Number(itemSelect.value);
      const chosen = CRAFT_ITEMS[w.itemIndex];
      if (chosen) w.complex = chosen.complex;
      render();
    });
    body.append(buildField("Item", itemSelect));

    const calc = el("div", "downtime-calc");
    const continueBtn = makeBtn("Continuar", "is-primary", () => go("w2"));

    const updateCraftPreview = () => {
      const info = computeCraftDetails(w);
      calc.replaceChildren();
      if (info.valid) {
        const { plan } = info;
        calc.append(
          "CD ",
          el("strong", "", String(plan.dc)),
          ` · ${plan.tests} teste${plan.tests > 1 ? "s" : ""} (${w.kind === "superior" ? "um para o mês" : "um por semana"})`,
          document.createElement("br"),
        );
        if (w.kind === "superior") {
          calc.append("Preço do item: ", el("strong", "", formatTs(plan.itemPrice)), " · ");
        }
        const diffNote = w.existing && w.kind === "superior" ? " da diferença" : " do preço";
        calc.append(
          `Matéria-prima ${w.kind === "superior" ? "" : "por unidade "}(1/3${diffNote}): `,
          el("strong", "", formatMoney(plan.unitMaterialTc)),
        );
        if (w.kind !== "superior") {
          const totalUnits = plan.perTest * plan.tests;
          calc.append(
            document.createElement("br"),
            "Se todas as semanas passarem: ",
            el("strong", "", `${totalUnits} unidade${totalUnits > 1 ? "s" : ""}`),
            ", material total ",
            el("strong", "", formatMoney(plan.blockMaterialTc)),
          );
        }
      } else {
        calc.textContent = "Informe um preço válido maior que zero para calcular CD e matéria-prima.";
      }
      continueBtn.disabled = !info.valid;
      renderStrip();
    };

    if (w.itemIndex === -1) {
      const row = el("div", "downtime-row2");
      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.value = w.custom.name;
      nameInput.addEventListener("input", () => {
        w.custom.name = nameInput.value;
        renderStrip();
      });
      const priceInput = document.createElement("input");
      priceInput.type = "number";
      priceInput.min = "0.1";
      priceInput.step = "any";
      priceInput.value = w.custom.price;
      priceInput.addEventListener("input", () => {
        w.custom.price = priceInput.value;
        updateCraftPreview();
      });
      row.append(buildField("Nome", nameInput), buildField("Preço (T$)", priceInput));
      body.append(row);
    }

    body.append(el("span", "downtime-label", "Complexidade (LB p. 122)"));
    body.append(
      buildSeg(
        "wc",
        [
          ["false", "Simples · CD 15"],
          ["true", "Complexo · CD 20"],
        ],
        String(w.complex),
        (val) => {
          w.complex = val === "true";
          render();
        },
      ),
    );

    if (w.kind === "superior") {
      body.append(
        buildCheck(
          "Melhorar um item que o personagem já tem",
          "Paga 1/3 da diferença; CD do novo número de melhorias (LB p. 167).",
          w.existing,
          (checked) => {
            w.existing = checked;
            w.passed = null;
            if (w.existing && w.improvements <= w.existingImprovements) {
              w.improvements = w.existingImprovements + 1;
            }
            render();
          },
        ),
      );
      const row = el("div", "downtime-row2");
      if (w.existing) {
        const hadSelect = document.createElement("select");
        for (const n of [0, 1, 2, 3]) {
          const opt = document.createElement("option");
          opt.value = String(n);
          opt.textContent = String(n);
          if (n === w.existingImprovements) opt.selected = true;
          hadSelect.append(opt);
        }
        hadSelect.addEventListener("change", () => {
          w.existingImprovements = Number(hadSelect.value);
          if (w.improvements <= w.existingImprovements) w.improvements = w.existingImprovements + 1;
          render();
        });
        row.append(buildField("Melhorias que já tem", hadSelect));
      }
      const melhSelect = document.createElement("select");
      for (const n of [1, 2, 3, 4]) {
        if (w.existing && n <= w.existingImprovements) continue;
        const opt = document.createElement("option");
        opt.value = String(n);
        opt.textContent = String(n);
        if (n === w.improvements) opt.selected = true;
        melhSelect.append(opt);
      }
      melhSelect.addEventListener("change", () => {
        w.improvements = Number(melhSelect.value);
        render();
      });
      row.append(buildField(w.existing ? "Passará a ter" : "Melhorias", melhSelect));
      body.append(row);
      if (w.existing) {
        body.append(el("div", "downtime-warn", "Se o teste falhar por 5 ou mais, o item se estraga (LB p. 167)."));
      }
    } else {
      body.append(el("span", "downtime-label", "Semanas fabricando (mínimo 1)"));
      body.append(
        buildSeg(
          "ww",
          [
            [1, "1"],
            [2, "2"],
            [3, "3"],
            [4, "4"],
          ],
          w.weeks,
          (val) => {
            w.weeks = Number(val);
            w.passed = null;
            render();
          },
        ),
      );
    }

    if (w.kind === "consumable") {
      body.append(
        buildCheck(
          "Fazer 2 por vez",
          "−5 no teste; 14 unidades por semana que passar.",
          w.double,
          (checked) => {
            w.double = checked;
            render();
          },
        ),
      );
    }

    updateCraftPreview();
    body.append(calc);
    body.append(el("p", "downtime-note", "Itens mágicos ficam fora desta ferramenta: a regra fica com o mestre."));

    const actions = el("div", "downtime-actions");
    actions.append(makeBtn("Voltar", "", () => go("start")), continueBtn);
    body.append(actions);
  }

  function renderWork2() {
    const w = S.work;
    if (w.mode === "dinheiro") {
      body.append(
        el("h3", "downtime-step-title", "Trabalho · 2/2"),
        el("p", "downtime-step-sub", "Resultado de cada teste semanal (o número final rolado pelo jogador)."),
      );
      const grid = el("div", "downtime-row2 downtime-weeks");
      const seeBtn = makeBtn("Ver resultado", "is-primary", () => go("wr"));
      const updateSeeBtn = () => {
        const filled = w.results.slice(0, w.weeks).every((v) => String(v).trim() !== "" && Number.isFinite(Number(v)));
        seeBtn.disabled = !filled;
      };
      for (let i = 0; i < w.weeks; i += 1) {
        const input = document.createElement("input");
        input.type = "number";
        input.dataset.week = String(i);
        input.value = w.results[i];
        input.addEventListener("input", () => {
          w.results[i] = input.value;
          updateSeeBtn();
        });
        grid.append(buildField(`Semana ${i + 1}`, input));
      }
      updateSeeBtn();
      body.append(grid);
      const actions = el("div", "downtime-actions");
      actions.append(makeBtn("Voltar", "", () => go("w1")), seeBtn);
      body.append(actions);
      return;
    }

    const info = computeCraftDetails(w);
    const { plan } = info;
    body.append(
      el("h3", "downtime-step-title", "Trabalho · 2/2"),
      el(
        "p",
        "downtime-step-sub",
        plan.tests > 1 ? `Quantos dos ${plan.tests} testes semanais passaram?` : "O teste do mês passou?",
      ),
    );
    const options =
      plan.tests > 1
        ? Array.from({ length: plan.tests + 1 }, (_, i) => [i, String(i)])
        : [
            [0, "Falhou"],
            ...(w.existing ? [[-1, "Falhou por 5 ou mais"]] : []),
            [1, "Passou"],
          ];
    body.append(
      buildSeg("wp", options, w.passed, (val) => {
        w.passed = Number(val);
        render();
      }),
    );
    const actions = el("div", "downtime-actions");
    actions.append(
      makeBtn("Voltar", "", () => go("w1")),
      makeBtn("Ver resultado", "is-primary", () => go("wr"), w.passed === null),
    );
    body.append(actions);
  }

  function renderWorkResult() {
    const w = S.work;
    if (w.mode === "dinheiro") {
      const vals = w.results.slice(0, w.weeks).map(Number);
      const { total } = sustenanceTotal(vals);
      const card = el("div", "downtime-result is-good");
      card.append(el("h3", "", `Total: ${formatTs(total)}`));
      const list = el("ul");
      vals.forEach((v, i) => {
        list.append(el("li", "", `Semana ${i + 1}: resultado ${v} → ${formatTs(sustenanceWeek(v))}`));
      });
      card.append(list);
      body.append(card);
      if (w.weeks < 4) {
        body.append(
          el("p", "downtime-sug", remainingWeeksHint(w.weeks)),
        );
      }
      const summaryText = summarizeWork({ mode: "sustenance", weeks: w.weeks, skill: w.skill.trim(), total });
      const { box } = buildSummaryBlock(() => summaryText);
      body.append(box, buildEndActions("w2", () => summaryText, box));
      return;
    }

    const info = computeCraftDetails(w);
    const { base, plan } = info;
    const outcome = craftOutcome(plan, {
      passed: w.kind === "superior" ? w.passed === 1 : w.passed,
      existing: w.existing,
      failedBy5: w.passed === -1,
    });
    const summaryText = summarizeWork({
      mode: "craft",
      itemName: base.name,
      kind: w.kind,
      weeks: w.weeks,
      plan,
      outcome,
      existing: w.existing,
      improvements: w.improvements,
      existingImprovements: w.existingImprovements,
    });
    const isGood = outcome.made > 0;
    const card = el("div", `downtime-result ${isGood ? "is-good" : "is-bad"}`);
    const headline = summaryText.replace(/^Fabricou \([^)]+\), CD \d+: /, "");
    card.append(el("h3", "", headline));
    body.append(card);
    if (w.kind !== "superior" && w.weeks < 4) {
      body.append(
        el("p", "downtime-sug", remainingWeeksHint(w.weeks)),
      );
    }
    const { box } = buildSummaryBlock(() => summaryText);
    body.append(box, buildEndActions("w2", () => summaryText, box));
  }

  function buildSubjectSelect(q) {
    const select = document.createElement("select");
    select.id = "downtimeSubject";
    for (const [kind, label] of [["trama", "Tramas"], ["npc", "NPCs"]]) {
      const group = document.createElement("optgroup");
      group.label = label;
      for (const subject of RUMOR_SUBJECTS.filter((it) => it.kind === kind)) {
        const opt = document.createElement("option");
        opt.value = subject.id;
        opt.textContent = subject.name;
        if (subject.id === q.subject) opt.selected = true;
        group.append(opt);
      }
      select.append(group);
    }
    select.addEventListener("change", () => {
      q.subject = select.value;
      renderStrip();
    });
    return select;
  }

  function renderQuest1() {
    const q = S.quest;
    body.append(
      el("h3", "downtime-step-title", "Busca · 1/3"),
      el("p", "downtime-step-sub", "O jogador descreve o plano em linhas gerais (LB p. 278)."),
    );
    body.append(
      el("span", "downtime-label", "O que o personagem procura"),
      buildSeg(
        "goal",
        [
          ["information", "Informação", "sobre Práxis"],
          ["other", "Outra coisa", "item, favor, resposta"],
          ["none", "Sem objetivo", "tudo sorteado"],
        ],
        q.goal,
        (val) => {
          q.goal = val;
          render();
        },
      ),
    );
    if (q.goal === "information") body.append(buildField("Assunto", buildSubjectSelect(q)));
    body.append(el("p", "downtime-note", GOAL_NOTES[q.goal]));

    const descInput = document.createElement("input");
    descInput.type = "text";
    descInput.value = q.desc;
    descInput.placeholder = "Ex.: pagar bebidas na taverna e ouvir as conversas";
    descInput.addEventListener("input", () => {
      q.desc = descInput.value;
    });
    body.append(buildField("Como busca (opcional, entra no resumo)", descInput));

    const makeSkillSelect = (value, onChange) => {
      const sel = document.createElement("select");
      for (const s of T20_SKILLS) {
        const opt = document.createElement("option");
        opt.value = s;
        opt.textContent = s;
        if (s === value) opt.selected = true;
        sel.append(opt);
      }
      sel.addEventListener("change", () => onChange(sel.value));
      return sel;
    };

    const row = el("div", "downtime-row2");
    row.append(
      buildField(
        "1ª perícia (do jogador)",
        makeSkillSelect(q.p1, (val) => {
          q.p1 = val;
          renderStrip();
        }),
      ),
      buildField(
        "2ª perícia (do mestre)",
        makeSkillSelect(q.p2, (val) => {
          q.p2 = val;
          renderStrip();
        }),
      ),
    );
    body.append(row);

    body.append(
      buildCheck(
        "Busca ousada",
        "+5 na CD de todos os testes; com 2 ou 3 sucessos, 1 recompensa a mais.",
        q.bold,
        (checked) => {
          q.bold = checked;
          renderStrip();
        },
      ),
    );

    const actions = el("div", "downtime-actions");
    actions.append(makeBtn("Voltar", "", () => go("start")), makeBtn("Continuar", "is-primary", () => go("b2")));
    body.append(actions);
  }

  function renderQuest2() {
    const q = S.quest;
    body.append(
      el("h3", "downtime-step-title", "Busca · 2/3"),
      el("p", "downtime-step-sub", "A 3ª perícia é aleatória: 2d12 na Tabela 6-6."),
    );
    if (q.third) {
      body.append(el("div", "downtime-big-roll", `${q.third.roll} · ${q.third.skill}`));
    }
    const actions = el("div", "downtime-actions");
    actions.append(
      makeBtn("Voltar", "", () => go("b1")),
      makeBtn(q.third ? "Rolar de novo" : "Rolar 3ª perícia", q.third ? "" : "is-primary", () => {
        q.third = rollThirdSkill(createRng(createRandomSeed()));
        render();
      }),
      makeBtn("Continuar", "is-primary", () => go("b3"), !q.third),
    );
    body.append(actions);
  }

  function renderQuest3() {
    const q = S.quest;
    body.append(
      el("h3", "downtime-step-title", "Busca · 3/3"),
      el("p", "downtime-step-sub", "O jogador rola os 3 testes da faixa acima. Quantos passaram?"),
      buildSeg(
        "ok",
        [
          [0, "0"],
          [1, "1"],
          [2, "2"],
          [3, "3"],
        ],
        q.ok,
        (val) => {
          q.ok = Number(val);
          render();
        },
      ),
    );
    const actions = el("div", "downtime-actions");
    actions.append(
      makeBtn("Voltar", "", () => go("b2")),
      makeBtn(
        "Ver resultado",
        "is-primary",
        () => {
          q.rolls = rollQuestConsequences(
            { level: S.level, successes: q.ok, bold: q.bold, goal: q.goal, subject: q.subject },
            createRng(createRandomSeed()),
          );
          q.treasureTotals = new Map();
          go("br");
        },
        q.ok === null,
      ),
    );
    body.append(actions);
  }

  /** Nota do mestre, recolhida. O texto só entra na tela depois da senha. */
  function buildMasterNote(entry) {
    const secret = el("details", "downtime-secret");
    const content = el("div");
    const showNote = () => {
      const note = el("p");
      note.append(el("strong", "", `${entry.truth}. `), entry.note);
      content.replaceChildren(note);
    };
    const askPassword = () => {
      const form = el("form", "downtime-password");
      const input = document.createElement("input");
      input.type = "password";
      input.autocomplete = "off";
      const submit = el("button", "downtime-btn is-primary", "Abrir");
      submit.type = "submit";
      const error = el("span", "downtime-password-error");
      error.setAttribute("role", "alert");
      form.append(buildField("Senha do mestre", input), submit, error);
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        try {
          if (await isMasterPassword(input.value)) {
            masterUnlocked = true;
            showNote();
            return;
          }
          error.textContent = "Senha errada.";
        } catch (cause) {
          console.error("Falha ao conferir a senha do mestre", cause);
          error.textContent = "Não foi possível conferir a senha. Abra o app pelo endereço https.";
        }
        input.select();
      });
      content.replaceChildren(form);
      input.focus();
    };
    secret.append(el("summary", "", "Só para o mestre"), content);
    secret.addEventListener("toggle", () => {
      if (!secret.open) content.replaceChildren();
      else if (masterUnlocked) showNote();
      else askPassword();
    });
    return secret;
  }

  /** Fala para ler na mesa e, recolhida, a nota do mestre, que não entra no resumo. */
  function buildRumorCard(entry, onRedraw) {
    const quote = el("p", "downtime-rumor");
    quote.append(el("strong", "", `${entry.teller}: `), `"${entry.text}"`);
    const parts = [quote, buildMasterNote(entry)];
    if (entry.alternatives > 0) parts.push(makeBtn("Outro rumor", "is-small", onRedraw));
    parts.push(el("span", "downtime-sug", "Ou outra informação à escolha do jogador, com aprovação do mestre."));
    return parts;
  }

  function buildQuestSummaryText() {
    const q = S.quest;
    const third = q.third;
    const thirdText = typeof third === "string" ? third : `${third.roll} ${third.skill}`;
    const dc = questDc(S.level, q.bold);
    const desc = q.desc.trim();
    const descPart = desc ? ` (${desc})` : "";
    const plural = q.ok === 1 ? "" : "s";
    const shorts =
      q.rolls
        .map((entry, idx) => {
          if (entry.type === "treasure" && q.treasureTotals.has(idx)) {
            return `${entry.title} (${q.treasureTotals.get(idx)}).`;
          }
          return entryText(entry).short;
        })
        .join(" ") || "Nada acontece.";
    return `${q.bold ? "Busca ousada" : "Busca"}${descPart} — ${q.p1}, ${q.p2}, ${thirdText}; CD ${dc}: ${q.ok} sucesso${plural}. ${shorts}`;
  }

  function renderQuestResult() {
    const q = S.quest;
    const headCard = el("div", `downtime-result ${q.ok === 0 ? "is-bad" : "is-good"}`);
    const headText =
      q.ok === 0
        ? "1 castigo"
        : q.ok === 1
          ? "nada: não consegue, mas não sofre penalidade"
          : `${q.rolls.length} recompensa${q.rolls.length > 1 ? "s" : ""}${q.bold ? " (inclui +1 da busca ousada)" : ""}`;
    headCard.append(el("h3", "", `${q.ok} sucesso${q.ok === 1 ? "" : "s"}: ${headText}`));
    body.append(headCard);

    const { box: summaryBox, span: summarySpan } = buildSummaryBlock(buildQuestSummaryText);

    q.rolls.forEach((entry, idx) => {
      const info = entryText(entry);
      const card = el(
        "div",
        `downtime-result downtime-result-card${entry.side === "punishment" ? " is-bad" : ""}`,
      );
      const cardHead = el("div", "downtime-result-card-head");
      cardHead.append(el("span", "downtime-die", entry.die ? `d6 = ${entry.die}` : "Pedido"), el("strong", "", info.title));
      card.append(cardHead);

      if (entry.type === "treasure") {
        const treasureBox = el("div", "downtime-treasure-box");
        const hint = el("span", "downtime-sug", 'Role depois em "Rolar tesouros", ou:');
        const rollBtn = makeBtn("Rolar aqui", "is-small", async () => {
          rollBtn.disabled = true;
          try {
            const [{ renderSummary }, { summarizeGains }] = await Promise.all([
              import("../treasure/treasureDialog.js"),
              import("../treasure/treasureSummary.js"),
            ]);
            const batch = rollBatch([treasureRequest(entry.level, entry.columns)], createRng(createRandomSeed()));
            const gains = batch.flatMap((g) => g.treasures.flatMap((t) => t.states.flatMap((s) => s.gains)));
            const containerBox = el("div", "downtime-treasure-summary");
            renderSummary(containerBox, gains);
            const summary = summarizeGains(gains);
            const parts = [];
            if (summary.grandTotal > 0) parts.push(formatTs(summary.grandTotal));
            if (summary.items.length > 0) {
              parts.push(summary.items.map((it) => (it.quantity > 1 ? `${it.quantity}× ${it.name}` : it.name)).join(", "));
            }
            q.treasureTotals.set(idx, parts.length > 0 ? parts.join("; ") : "nenhum");
            treasureBox.replaceChildren(containerBox);
            summarySpan.textContent = buildQuestSummaryText();
          } catch (error) {
            console.error("Falha ao rolar tesouro no tempo entre aventuras", error);
            rollBtn.disabled = false;
            hint.textContent = "Não foi possível carregar o rolador de tesouros.";
          }
        });
        treasureBox.append(hint, rollBtn);
        card.append(treasureBox);
      } else if (entry.type === "rumor") {
        card.append(...buildRumorCard(entry, () => {
          q.rolls[idx] = drawSubjectRumor({ ...entry, current: entry.text }, createRng(createRandomSeed()));
          render();
        }));
      } else if (entry.type === "curse") {
        const p = el("p", "", "Um efeito de Rogar Maldição na próxima aventura, à escolha do mestre:");
        p.style.margin = "0";
        const list = el("ul");
        for (const eff of entry.effects) {
          const li = el("li");
          li.append(el("strong", "", `${eff.name}: `), eff.text);
          list.append(li);
        }
        card.append(p, list);
      } else {
        const textNode = el("div", "", info.body);
        card.append(textNode);
      }

      body.append(card);
    });

    body.append(summaryBox, buildEndActions("b3", buildQuestSummaryText, summaryBox));
  }

  function render() {
    renderStrip();
    body.replaceChildren();
    if (S.step === "start") renderStart();
    else if (S.step === "t1") renderTrain1();
    else if (S.step === "t2") renderTrain2();
    else if (S.step === "tr") renderTrainResult();
    else if (S.step === "w1") renderWork1();
    else if (S.step === "w2") renderWork2();
    else if (S.step === "wr") renderWorkResult();
    else if (S.step === "b1") renderQuest1();
    else if (S.step === "b2") renderQuest2();
    else if (S.step === "b3") renderQuest3();
    else if (S.step === "br") renderQuestResult();
  }

  render();
  if (!dialog.open) dialog.showModal();
}
