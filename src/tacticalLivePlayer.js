import { createActionButton, createElement } from "./dom.js";
import { anchorArea } from "./tacticalAreas.js";
import { createStandaloneTacticalState } from "./tacticalEncounterSession.js";
import { createLiveClient } from "./tacticalLiveClient.js";
import { readLiveScene, toPlayerArea } from "./tacticalLiveScene.js";
import { openTacticalMapFullscreen } from "./tacticalMapRenderer.js";
import { readShownTraps } from "./tacticalTraps.js";
import { readTacticalTheme } from "./tacticalThemes.js";

const CONFIRM_LIMIT = 4000;
const NOTE_TIME = 5000;

/**
 * Estado do mapa na tela do jogador. O movimento e a área fixada aparecem na hora e ficam à espera do mestre: ele
 * confirma com uma cena nova, ou a tela volta ao que era.
 */
export function createLivePlayerState({ scene, unseenCells, exploredCells, areas, playerAreas, mist }, { send, onReturn, confirmLimit = CONFIRM_LIMIT }) {
  const board = {
    width: scene.width, height: scene.height, terrain: scene.terrain, terrainBase: scene.terrainBase,
    features: scene.features, markers: scene.markers, pieces: scene.pieces, climate: scene.climate
  };
  const base = createStandaloneTacticalState(board);
  const pending = new Map();
  const pendingAreas = new Map(); // por id da área; `area: null` é remoção
  let confirmedAreas = playerAreas;
  let confirmed = scene.pieces;
  let hiddenCells = unseenCells;
  let dimCells = exploredCells;
  let sharedAreas = areas;
  let hasMist = mist;
  let shownTraps = readShownTraps(scene.traps, scene.width);
  let terrainKey = "";
  let requestCount = 0;
  const nextRequestId = () => `m-${Date.now().toString(36)}-${++requestCount}`;

  const terrainKeyOf = (next) => JSON.stringify([next.terrain, next.terrainBase, next.features, next.markers]);

  function sync() {
    base.syncPieces(confirmed.map((piece) => {
      const move = pending.get(piece.id);
      return move ? { ...piece, x: move.x, y: move.y } : piece;
    }));
  }

  function settle(pieceId) {
    clearTimeout(pending.get(pieceId)?.timer);
    pending.delete(pieceId);
  }

  function giveBack(pieceId, reason) {
    settle(pieceId);
    // Solta a seleção para o caminho desfeito não entrar na conta do deslocamento.
    if (base.selectedId === pieceId) base.selectPiece(null);
    sync();
    onReturn(reason);
  }

  function settleArea(areaId) {
    clearTimeout(pendingAreas.get(areaId)?.timer);
    pendingAreas.delete(areaId);
  }

  function giveBackArea(areaId, reason) {
    settleArea(areaId);
    sync();
    onReturn(reason);
  }

  function getAreas() {
    const known = new Set(confirmedAreas.map(({ id }) => id));
    const changed = confirmedAreas.map((area) => (pendingAreas.has(area.id) ? pendingAreas.get(area.id).area : area));
    const added = [...pendingAreas].filter(([id]) => !known.has(id)).map(([, { area }]) => area);
    return [...changed, ...added].filter(Boolean);
  }

  function requestArea(areaId, area) {
    settleArea(areaId);
    const requestId = nextRequestId();
    if (!send({ type: "area", areaId, area, requestId })) {
      giveBackArea(areaId, "Sem conexão: a área não mudou.");
      return;
    }
    const timer = setTimeout(() => giveBackArea(areaId, "O mestre não respondeu: a área não mudou."), confirmLimit);
    pendingAreas.set(areaId, { area, requestId, timer });
    sync();
  }

  function changeArea(id, changes) {
    const area = getAreas().find((item) => item.id === id);
    if (area) requestArea(id, { ...area, ...changes });
  }

  // O grupo e os aliados que o mestre adiciona.
  const canMove = (piece) => piece.side === "ally";
  const state = Object.create(base, {
    canMove: { value: canMove },
    fixedPieces: { value: true },
    unseenCells: { get: () => hiddenCells },
    /** Terreno já visto, que continua apagado no escuro. */
    exploredCells: { get: () => dimCells },
    mist: { get: () => hasMist },
    traps: { get: () => shownTraps },
    /** As dos jogadores, em que qualquer um deles mexe. */
    areas: { get: getAreas },
    saveArea: {
      value(area) {
        const id = area.id || `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        const anchored = anchorArea({ ...area, id }, base.pieces);
        requestArea(id, toPlayerArea(anchored, { name: (area.name ?? "").trim().slice(0, 40), ownerId: area.ownerId }));
      }
    },
    renameArea: { value: (id, name) => changeArea(id, { name: (name ?? "").trim().slice(0, 40) }) },
    recolorArea: { value: (id, color) => changeArea(id, { color }) },
    removeArea: { value: (id) => requestArea(id, null) },
    /** Áreas fixadas pelo mestre, só para ver. */
    sharedAreas: { get: () => sharedAreas },
    movePiece: {
      value(id, x, y) {
        const before = base.pieces.find((piece) => piece.id === id);
        if (!before || !canMove(before)) return;
        base.movePiece(id, x, y);
        const after = base.pieces.find((piece) => piece.id === id);
        if (after.x === before.x && after.y === before.y) return;
        settle(id);
        const requestId = nextRequestId();
        if (!send({ type: "move", pieceId: id, x: after.x, y: after.y, requestId })) {
          giveBack(id, "Sem conexão: a peça voltou.");
          return;
        }
        const timer = setTimeout(() => giveBack(id, "O mestre não respondeu: a peça voltou."), confirmLimit);
        pending.set(id, { x: after.x, y: after.y, requestId, timer });
      }
    },
    /** Cena nova do mesmo mapa. O tabuleiro é o mesmo objeto, então as ferramentas abertas continuam valendo. */
    receive: {
      value({ scene: next, unseenCells: nextUnseen, exploredCells: nextExplored, areas: nextAreas, playerAreas: nextPlayerAreas, mist: nextMist }, done) {
        for (const [pieceId, { requestId }] of pending) if (done.includes(requestId)) settle(pieceId);
        for (const [areaId, { requestId }] of pendingAreas) if (done.includes(requestId)) settleArea(areaId);
        confirmedAreas = nextPlayerAreas;
        const key = terrainKeyOf(next);
        if (key !== terrainKey) {
          terrainKey = key;
          Object.assign(board, { terrain: next.terrain, terrainBase: next.terrainBase, features: next.features, markers: next.markers });
        }
        hiddenCells = nextUnseen;
        dimCells = nextExplored;
        sharedAreas = nextAreas;
        hasMist = nextMist;
        shownTraps = readShownTraps(next.traps, next.width);
        confirmed = next.pieces;
        for (const pieceId of pending.keys()) if (!confirmed.some(({ id }) => id === pieceId)) settle(pieceId);
        sync();
      }
    },
    reject: {
      value(requestId, reason, areaReason = reason) {
        for (const [areaId, request] of pendingAreas) if (request.requestId === requestId) giveBackArea(areaId, areaReason);
        for (const [pieceId, move] of pending) if (move.requestId === requestId) giveBack(pieceId, reason);
      }
    },
    dispose: {
      value() {
        [...pending.keys()].forEach(settle);
        [...pendingAreas.keys()].forEach(settleArea);
      }
    }
  });
  terrainKey = terrainKeyOf(scene);
  sync();
  return { state, board };
}

const mapKeyOf = ({ width, height, theme, ground, flow, climate, info }) =>
  JSON.stringify([width, height, theme, ground, flow, climate, info]);

/** `actions` põe outros botões ao lado do que fecha. */
function openMessage(text, onClose, { title = "Mapa ao vivo", closeLabel = "Fechar", actions = [] } = {}) {
  const dialog = createElement("dialog", "tactical-share-dialog");
  const panel = createElement("div", "tactical-share-panel");
  const message = createElement("p", "tactical-share-meta", text);
  message.setAttribute("role", "status");
  const footer = createElement("div", "tactical-share-footer");
  footer.append(createActionButton(closeLabel, "extended-action is-compact", () => dialog.close()),
    ...actions.map(([label, onClick]) => createActionButton(label, "extended-action is-compact is-primary", () => {
      dialog.close();
      onClick();
    })));
  panel.append(createElement("h2", null, title), message, footer);
  dialog.appendChild(panel);
  dialog.addEventListener("close", () => {
    dialog.remove();
    onClose();
  });
  document.body.appendChild(dialog);
  dialog.showModal();
  return { set: (next) => { message.textContent = next; }, close: () => dialog.close() };
}

// Fora da sala, o endereço deixa de apontar para ela.
function clearLiveHash() {
  if (window.location.hash.startsWith("#aovivo=")) {
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
  }
}

let leaveCurrent = null;

/** Tela dos jogadores ao vivo: entra na sala, espera o primeiro mapa e acompanha o mestre. */
export function openLivePlayer(code) {
  leaveCurrent?.();
  let current = null; // { key, state, board, view }
  let waiting = null;
  let left = false;
  let gmPresent = true;
  let status = "connecting";
  let note = "";
  let noteTimer = 0;
  const pointListeners = new Set();
  const pointer = {
    isOn: () => true,
    send: (point) => client.send({ type: "point", ...point }),
    subscribe(listener) {
      pointListeners.add(listener);
      return () => pointListeners.delete(listener);
    }
  };
  const statusNode = createElement("span", "tactical-live-status");
  statusNode.setAttribute("role", "status");

  function leave() {
    if (left) return;
    left = true;
    leaveCurrent = null;
    client?.stop();
    clearTimeout(noteTimer);
    waiting?.close();
    closeMap();
  }

  // O jogador fechou o mapa, talvez sem querer: voltar não pede o link nem o código de novo.
  function leaveByChoice() {
    leave();
    openMessage("Você saiu do mapa, mas a sala continua aberta.", clearLiveHash, {
      title: "Você saiu do mapa",
      closeLabel: "Ir para a tela inicial",
      actions: [["Voltar ao mapa", () => openLivePlayer(code)]]
    });
  }

  function closeMap() {
    if (!current) return;
    const { state, view } = current;
    current = null;
    state.dispose();
    view.close();
  }

  function updateStatus() {
    const online = status === "online";
    const text = note || (!online ? "Sem conexão…" : gmPresent ? "Ao vivo" : "Mestre sem conexão");
    if (statusNode.textContent !== text) statusNode.textContent = text;
    statusNode.classList.toggle("is-live", online && gmPresent && !note);
    waiting?.set(online ? "Você está na sala. Esperando o mestre mostrar um mapa." : "Entrando na sala…");
  }

  function showNote(text) {
    note = text;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => {
      note = "";
      updateStatus();
    }, NOTE_TIME);
    updateStatus();
  }

  function showScene(data, done) {
    const received = readLiveScene(data);
    if (!received) {
      showNote("Atualize a página para ver este mapa.");
      waiting?.set("Este mapa precisa de uma versão mais nova do app. Atualize a página.");
      return;
    }
    const { scene } = received;
    const key = mapKeyOf(scene);
    if (current?.key === key) {
      current.state.receive(received, done);
      return;
    }
    const previous = current;
    const { state, board } = createLivePlayerState(received, { send: (message) => client.send(message), onReturn: showNote });
    const view = openTacticalMapFullscreen({
      ...readTacticalTheme(scene), scene: board, width: scene.width, height: scene.height, terrain: scene.info, climate: scene.climate
    }, { state, mode: "players", statusNode, pointer, onClose: () => { if (current?.view === view) leaveByChoice(); } });
    current = { key, state, board, view };
    previous?.state.dispose();
    previous?.view.close();
    if (waiting) {
      const dialog = waiting;
      waiting = null;
      dialog.close();
    }
  }

  function receive(message) {
    if (message.type === "scene") showScene(message.scene, message.done);
    else if (message.type === "rejected") {
      const [reason, areaReason] = message.reason === "no-gm"
        ? ["O mestre está sem conexão: a peça voltou.", "O mestre está sem conexão: a área não mudou."]
        : ["Esse movimento não vale: a peça voltou.", "Esta área não pôde ser fixada."];
      current?.state.reject(message.requestId, reason, areaReason);
    } else if (message.type === "point") pointListeners.forEach((listener) => listener(message));
    else if (message.type === "presence") {
      gmPresent = message.gm;
      updateStatus();
    }
  }

  let client = null;
  waiting = openMessage("Entrando na sala…", () => {
    if (!waiting) return;
    leave();
    clearLiveHash();
  });
  client = createLiveClient({
    code,
    onMessage: receive,
    onStatus(next, reason) {
      status = next;
      if (next === "closed") {
        leave();
        clearLiveHash();
        openMessage(reason, () => {});
      } else updateStatus();
    }
  });
  leaveCurrent = leave;
}
