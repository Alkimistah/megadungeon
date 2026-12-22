import { createActionButton, createElement } from "../dom.js";
import { formatTs } from "../format.js";
import { createMeeple } from "../meeples.js";
import { PLANE_DOORS, PRESSURE_LEVELS } from "./planesContent.js";

const RISK_TEXT = "Arriscada: falhar sobe a pressão em 1.";
const STATUS_LABELS = { open: "Em aberto", done: "Cumprida", missed: "Ficou para trás" };

/** Perícias e CD do teste único da missão. */
export function missionTestText({ skills, dc }) {
  return `${skills.join(" ou ")}, CD ${dc.join(" a ")}`;
}

export function missionPayText({ payout }) {
  // Espaço fixo para o valor não quebrar depois do "T$".
  return payout.map((value) => formatTs(value).replace(" ", "\u00a0")).join(" a ");
}

/** "Andar 33", ou "3º andar do plano" enquanto a porta não foi atravessada. */
function missionPlaceText({ floor, step }) {
  return floor ? `andar ${floor}` : `${step}º andar do plano`;
}

function getDoor(planeId) {
  return PLANE_DOORS.find(({ id }) => id === planeId);
}

function createLine(label, text) {
  const line = createElement("p");
  line.append(createElement("strong", null, `${label}: `), document.createTextNode(text));
  return line;
}

/** Janelas das missões: o quadro do começo da expedição, a missão do andar e a lista do rodapé. */
export function createPlanesMissionDialogs({ openPlanesDialog, getSnapshot, actions, onChanged }) {
  // O quadro só fecha com a escolha feita, como nas outras faixas.
  function openBoardDialog() {
    const { offers, limit } = actions.getMissionBoard();
    const chosen = new Set();

    openPlanesDialog({
      locked: true,
      className: "planes-board-dialog",
      buildContent: (inner, close) => {
        const count = createElement("p", "planes-board-count");
        count.setAttribute("aria-live", "polite");
        const confirm = createActionButton("", "is-primary", () => {
          if (!actions.acceptMissions([...chosen])) return;
          close();
          onChanged?.();
        });
        const cards = new Map();

        function update() {
          for (const [planeId, card] of cards) {
            const isChosen = chosen.has(planeId);
            card.setAttribute("aria-pressed", String(isChosen));
            card.disabled = !isChosen && chosen.size >= limit;
          }
          count.textContent = `${chosen.size} de ${limit}`;
          confirm.textContent = chosen.size === 0
            ? "Seguir sem missões"
            : `Aceitar ${chosen.size} ${chosen.size === 1 ? "missão" : "missões"}`;
        }

        const board = createElement("div", "planes-board");
        for (const offer of offers) {
          const card = createActionButton("", "planes-board-card", () => {
            if (!chosen.delete(offer.planeId)) chosen.add(offer.planeId);
            update();
          });
          card.dataset.missionPlane = offer.planeId;
          card.style.setProperty("--door-color", getDoor(offer.planeId).color);
          card.append(
            createElement("span", "planes-board-plane", getDoor(offer.planeId).name),
            createElement("span", "planes-board-kind", `${offer.categoryLabel} · ${missionPlaceText(offer)}`),
            createElement("b", null, offer.title),
            createElement("span", null, offer.text),
            createElement("span", "planes-board-test", missionTestText(offer)),
            createElement("strong", null, missionPayText(offer))
          );
          if (offer.risky) card.appendChild(createElement("span", "planes-board-risk", RISK_TEXT));
          cards.set(offer.planeId, card);
          board.appendChild(card);
        }

        const footer = createElement("div", "planes-dialog-actions");
        footer.append(count, confirm);
        inner.append(
          createElement("h2", null, "Missões do Salão de Registro"),
          createElement("p", null, `Aceite até ${limit}. Cada pedido só pode ser cumprido se o grupo atravessar a porta do plano dele, e ocupa um personagem por um dia. A CD e o prêmio crescem com o andar.`),
          board,
          footer
        );
        update();
      }
    });
  }

  function openMissionDialog(eventId, trigger) {
    const event = getSnapshot().events.find(({ id }) => id === eventId);
    const { mission } = event;
    openPlanesDialog({
      trigger,
      fallbackSelector: `.planes-go[data-event-go="${eventId}"], .planes-end[data-action="end-day"]`,
      buildContent: (inner, close) => {
        const title = createElement("h2", null, event.title);
        const who = createElement("div", "planes-dialog-who");
        for (const id of event.sent) who.appendChild(createMeeple(id, { disabled: true }));
        const buttons = createElement("div", "planes-dialog-actions");
        const showResult = (...lines) => {
          buttons.replaceChildren(createActionButton("Voltar ao andar", "is-primary", close));
          inner.replaceChildren(title, who, ...lines, buttons);
          buttons.firstChild.focus();
        };

        buttons.append(
          createActionButton("Cumprida", "is-primary", () => {
            if (!actions.resolveMission(eventId, true)) return;
            onChanged?.();
            showResult(
              createElement("p", null, `Missão cumprida: ${missionPayText(mission)} na volta ao Salão de Registro.`),
              createLine("Prova", mission.proof)
            );
          }),
          createActionButton("Não cumprida", null, () => {
            const before = getSnapshot().pressure;
            if (!actions.resolveMission(eventId, false)) return;
            const after = getSnapshot().pressure;
            onChanged?.();
            const lines = [createElement("p", null, "O pedido continua no andar e pode ser tentado de novo.")];
            if (mission.risky) {
              lines.unshift(createElement("p", null, after === before
                ? `O plano reage. A pressão continua ${PRESSURE_LEVELS[after].name}.`
                : `O plano reage. A pressão sobe para ${PRESSURE_LEVELS[after].name}.`));
            }
            showResult(...lines);
          })
        );

        inner.append(
          createActionButton("Voltar ao andar", "planes-dialog-close", close),
          title,
          who,
          createElement("p", null, event.text),
          createLine("Teste", `${missionTestText(mission)}. Basta um sucesso.`),
          createLine("Prova", mission.proof),
          createLine("Prêmio", missionPayText(mission))
        );
        if (mission.risky) {
          inner.appendChild(createElement("p", "planes-phen-notice", RISK_TEXT));
        }
        inner.appendChild(buttons);
      }
    });
  }

  function openMissionList(trigger) {
    const missions = actions.getMissions();
    const done = missions.filter(({ status }) => status === "done");
    openPlanesDialog({
      trigger,
      className: "planes-missions-dialog",
      buildContent: (inner, close) => {
        inner.append(createActionButton("Fechar", "planes-dialog-close", close), createElement("h2", null, "Missões da expedição"));
        if (missions.length === 0) {
          inner.appendChild(createElement("p", null, "O grupo seguiu sem missões."));
          return;
        }
        const list = createElement("ul", "planes-missions-list");
        for (const mission of missions) {
          const item = createElement("li", `is-${mission.status}`);
          const text = createElement("div");
          text.append(
            createElement("b", null, mission.title),
            createElement("span", null, `${getDoor(mission.planeId).name}, ${missionPlaceText(mission)}`),
            createElement("span", null, mission.proof)
          );
          const status = createElement("div", "planes-missions-status");
          status.append(createElement("strong", null, STATUS_LABELS[mission.status]), createElement("span", null, missionPayText(mission)));
          item.append(text, status);
          list.appendChild(item);
        }
        const total = done.reduce((sum, { payout }) => sum + payout[0], 0);
        inner.append(list, createLine("A receber no Salão de Registro", formatTs(total)));
      }
    });
  }

  return { openBoardDialog, openMissionDialog, openMissionList };
}
