import { createActionButton, createElement } from "./dom.js";
import { createStandaloneTacticalState } from "./tacticalEncounterSession.js";
import { createLiveClient } from "./tacticalLiveClient.js";
import { readLiveScene } from "./tacticalLiveScene.js";
import { openTacticalMapFullscreen } from "./tacticalMapRenderer.js";
import { readTacticalTheme } from "./tacticalThemes.js";

const CONFIRM_LIMIT = 4000;
const NOTE_TIME = 5000;

/**
 * Estado do mapa na tela do jogador. O movimento aparece na hora e fica à espera do mestre: ele confirma com
 * uma cena nova, ou a peça volta ao lugar.
 */
export function createLivePlayerState({ scene, unseenCells, areas, mist }, { send, onReturn, confirmLimit = CONFIRM_LIMIT }) {
  const board = {
    width: scene.width, height: scene.height, terrain: scene.terrain, terrainBase: scene.terrainBase,
    features: scene.features, markers: scene.markers, pieces: scene.pieces, climate: scene.climate
  };
  const base = createStandaloneTacticalState(board);
  const pending = new Map();
  let confirmed = scene.pieces;
  let hiddenCells = unseenCells;
  let sharedAreas = areas;
  let hasMist = mist;
  let terrainKey = "";
  let requestCount = 0;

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

  const canMove = (piece) => piece.kind === "party";
  const state = Object.create(base, {
    canMove: { value: canMove },
    fixedPieces: { value: true },
    unseenCells: { get: () => hiddenCells },
    mist: { get: () => hasMist },
    /** Áreas fixadas pelo mestre. As do próprio jogador continuam em `areas`, só neste aparelho. */
    sharedAreas: { get: () => sharedAreas },
    movePiece: {
      value(id, x, y) {
        const before = base.pieces.find((piece) => piece.id === id);
        if (!before || !canMove(before)) return;
        base.movePiece(id, x, y);
        const after = base.pieces.find((piece) => piece.id === id);
        if (after.x === before.x && after.y === before.y) return;
        settle(id);
        const requestId = `m-${Date.now().toString(36)}-${++requestCount}`;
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
      value({ scene: next, unseenCells: nextUnseen, areas: nextAreas, mist: nextMist }, done) {
        for (const [pieceId, { requestId }] of pending) if (done.includes(requestId)) settle(pieceId);
        const key = terrainKeyOf(next);
        if (key !== terrainKey) {
          terrainKey = key;
          Object.assign(board, { terrain: next.terrain, terrainBase: next.terrainBase, features: next.features, markers: next.markers });
        }
        hiddenCells = nextUnseen;
        sharedAreas = nextAreas;
        hasMist = nextMist;
        confirmed = next.pieces;
        for (const pieceId of pending.keys()) if (!confirmed.some(({ id }) => id === pieceId)) settle(pieceId);
        sync();
      }
    },
    reject: {
      value(requestId, reason) {
        for (const [pieceId, move] of pending) if (move.requestId === requestId) giveBack(pieceId, reason);
      }
    },
    dispose: { value: () => [...pending.keys()].forEach(settle) }
  });
  terrainKey = terrainKeyOf(scene);
  sync();
  return { state, board };
}

const mapKeyOf = ({ width, height, theme, ground, flow, climate, info }) =>
  JSON.stringify([width, height, theme, ground, flow, climate, info]);

function openMessage(text, onClose) {
  const dialog = createElement("dialog", "tactical-share-dialog");
  const panel = createElement("div", "tactical-share-panel");
  const message = createElement("p", "tactical-share-meta", text);
  message.setAttribute("role", "status");
  const footer = createElement("div", "tactical-share-footer");
  footer.appendChild(createActionButton("Fechar", "extended-action is-compact", () => dialog.close()));
  panel.append(createElement("h2", null, "Mapa ao vivo"), message, footer);
  dialog.appendChild(panel);
  dialog.addEventListener("close", () => {
    dialog.remove();
    onClose();
  });
  document.body.appendChild(dialog);
  dialog.showModal();
  return { set: (next) => { message.textContent = next; }, close: () => dialog.close() };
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
    if (window.location.hash.startsWith("#aovivo=")) {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
    }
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
    }, { state, mode: "players", statusNode, onClose: () => { if (current?.view === view) leave(); } });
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
      current?.state.reject(message.requestId, message.reason === "no-gm"
        ? "O mestre está sem conexão: a peça voltou."
        : "Esse movimento não vale: a peça voltou.");
    } else if (message.type === "presence") {
      gmPresent = message.gm;
      updateStatus();
    }
  }

  let client = null;
  waiting = openMessage("Entrando na sala…", () => { if (waiting) leave(); });
  client = createLiveClient({
    code,
    onMessage: receive,
    onStatus(next, reason) {
      status = next;
      if (next === "closed") {
        leave();
        openMessage(reason, () => {});
      } else updateStatus();
    }
  });
  leaveCurrent = leave;
}
