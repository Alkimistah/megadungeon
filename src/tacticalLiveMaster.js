import { createLiveClient, createRoom } from "./tacticalLiveClient.js";
import { getExploredCells, isPackedCells, packCells, unpackCells } from "./tacticalExplored.js";
import { createPublicIds, getLivePieces, isValidPlayerArea, MAX_AREAS, toLiveScene } from "./tacticalLiveScene.js";
import { getCombatSignature } from "./tacticalSavedCombat.js";
import { readLegacyTacticalScene } from "./tacticalScene.js";
import { getPlayerSight } from "./tacticalSight.js";

const STORAGE_KEY = "mega-dungeon-live-room";
// Segurar uma seta do teclado gera dezenas de movimentos por segundo.
const PUBLISH_EVERY = 60;
const ROOM_GONE = new Set([4000, 4003, 4004]);

function readRoom() {
  try {
    const room = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return room?.code && room?.key ? room : null;
  } catch {
    return null;
  }
}

function saveRoom(room) {
  try {
    if (room) localStorage.setItem(STORAGE_KEY, JSON.stringify(room));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Sem armazenamento, a sala vale até a página recarregar.
  }
}

// Identifica o mapa pelo desenho: as telas recriam o objeto do mesmo mapa a cada abertura.
const signatureOf = ({ width, height, terrain, terrainBase, features, markers }) =>
  JSON.stringify([width, height, terrain, terrainBase, features, markers]);

/**
 * Lado do mestre no mapa ao vivo. A sala vale para a noite toda e mostra um mapa por vez, só depois de um
 * toque do mestre: abrir outro mapa para consultar não o revela.
 */
function createLiveMaster() {
  let room = null;
  let client = null;
  let status = "off"; // off, connecting, online ou offline
  let players = 0;
  let shown = null;
  let publishTimer = 0;
  let lastPublish = 0;
  let done = [];
  const publicIdsByState = new WeakMap();
  const listeners = new Set();
  const pointListeners = new Set();

  const notify = () => listeners.forEach((listener) => listener());

  function isShowing(state, tacticalMap) {
    return Boolean(client && shown && shown.state === state
      && shown.signature === signatureOf(readLegacyTacticalScene(tacticalMap)));
  }

  function publish() {
    clearTimeout(publishTimer);
    publishTimer = 0;
    if (!shown || status !== "online") return;
    const { state, tacticalMap, signature } = shown;
    // O mestre trocou o mapa deste encontro: as peças já são do novo, que ele ainda não mostrou.
    if (signatureOf(state.scene) !== signature) {
      if (done.length) client.send({ type: "scene", scene: shown.lastScene, done });
      done = [];
      return;
    }
    const getSight = () => getPlayerSight(tacticalMap, state.playerSight);
    const cellCount = state.scene.terrain.length;
    const known = isPackedCells(state.explored, cellCount) ? unpackCells(state.explored, cellCount) : [];
    const explored = getExploredCells(state, getSight, known);
    if (explored.size) state.setExplored(packCells(explored, cellCount));
    const scene = toLiveScene(tacticalMap, state.pieces, {
      sight: getSight(),
      explored,
      publicIds: publicIdsByState.get(state),
      areas: state.areas,
      traps: state.traps
    });
    const text = JSON.stringify(scene);
    // A seleção de uma peça também avisa, e não muda nada para os jogadores.
    if (text === shown.lastText && !done.length) return;
    if (!client.send({ type: "scene", scene, done })) return;
    lastPublish = Date.now();
    shown.lastText = text;
    shown.lastScene = scene;
    done = [];
  }

  function schedulePublish() {
    publishTimer ||= setTimeout(publish, Math.max(0, lastPublish + PUBLISH_EVERY - Date.now()));
  }

  function applyMove(state, publicIds, { pieceId, x, y }) {
    const id = publicIds.findPieceId(pieceId);
    if (state.pieces.find((piece) => piece.id === id)?.side === "ally") state.movePiece(id, x, y);
  }

  /** Os jogadores só mexem nas áreas deles. */
  function applyArea(state, publicIds, { areaId, area }) {
    const current = state.areas.find(({ id }) => id === areaId);
    if (current && !current.fromPlayers) return;
    if (!area) {
      state.removeArea(areaId);
      return;
    }
    if (!isValidPlayerArea(area, state.scene)) return;
    if (!current && state.areas.filter(({ fromPlayers }) => fromPlayers).length >= MAX_AREAS) return;
    const ownerId = publicIds.findPieceId(area.ownerId);
    if (area.shape === "emanation" && !state.pieces.some(({ id }) => id === ownerId)) return;
    // O nome que o mestre pôs por cima fica, até o jogador trocar o dele.
    const name = current && current.playerName === area.name ? current.name : area.name;
    state.putArea({ ...area, ownerId, name, playerName: area.name, fromPlayers: true });
  }

  function applyRequest(message, apply) {
    done.push(message.requestId);
    if (shown && signatureOf(shown.state.scene) === shown.signature) {
      apply(shown.state, publicIdsByState.get(shown.state), message);
    }
    // Também quando nada mudou: a resposta desfaz o pedido na tela do jogador.
    publish();
  }

  function receive(message) {
    if (message.type === "joined") {
      if (shown) shown.lastText = null;
      publish();
    } else if (message.type === "presence") {
      players = message.players;
      notify();
    } else if (message.type === "move") applyRequest(message, applyMove);
    else if (message.type === "area") applyRequest(message, applyArea);
    else if (message.type === "point") pointListeners.forEach((listener) => listener(message));
  }

  function detach() {
    shown?.unsubscribe();
    shown = null;
    clearTimeout(publishTimer);
    publishTimer = 0;
  }

  function disconnect() {
    client?.stop();
    client = null;
    status = "off";
    players = 0;
    detach();
  }

  function connect() {
    return new Promise((resolve) => {
      client = createLiveClient({
        ...room,
        onMessage: receive,
        onStatus(next, reason, closeCode) {
          if (next === "closed") {
            if (ROOM_GONE.has(closeCode)) {
              room = null;
              saveRoom(null);
            }
            disconnect();
            resolve({ reason, closeCode });
          } else {
            status = next;
            if (next === "online") resolve({});
          }
          notify();
        }
      });
    });
  }

  const startLimit = () => {
    let timer;
    const promise = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("A API do mapa ao vivo não respondeu.")), 12000);
    });
    return { promise, clear: () => clearTimeout(timer) };
  };

  async function open() {
    room ??= readRoom();
    if (room) {
      const { closeCode } = await connect();
      if (client || closeCode !== 4004) return;
    }
    // Sem sala, ou com a de outra noite já apagada.
    room = await createRoom();
    saveRoom(room);
    await connect();
  }

  return {
    get code() { return room?.code ?? null; },
    get status() { return status; },
    get players() { return players; },
    isShowing,

    /** Abre a sala, retomando a última se ainda existir. Rejeita se a API não responder. */
    async start() {
      if (client) return;
      const limit = startLimit();
      try {
        await Promise.race([open(), limit.promise]);
        if (!client) throw new Error("A sala não abriu.");
      } catch (error) {
        disconnect();
        notify();
        throw error;
      } finally {
        limit.clear();
      }
    },

    show(state, tacticalMap) {
      detach();
      if (!publicIdsByState.has(state)) publicIdsByState.set(state, createPublicIds());
      shown = {
        state,
        tacticalMap,
        signature: signatureOf(readLegacyTacticalScene(tacticalMap)),
        lastText: null,
        lastScene: null,
        unsubscribe: state.subscribe(schedulePublish)
      };
      room = { ...room, shown: getCombatSignature(state.scene) };
      saveRoom(room);
      publish();
      notify();
    },

    canResume(state) {
      return !client && (room ?? readRoom())?.shown === getCombatSignature(state.scene);
    },

    /**
     * O app recarregou com este mapa ao vivo: a sala volta sem novo toque. Só reabre o que os jogadores já viam e
     * nunca cria sala; se a antiga acabou ou não há internet, o botão "Ao vivo" continua como sempre.
     */
    async resume(state, tacticalMap) {
      if (!this.canResume(state)) return false;
      room ??= readRoom();
      const limit = startLimit();
      try {
        await Promise.race([connect(), limit.promise]);
      } catch (error) {
        console.error("A sala do mapa ao vivo não voltou", error);
        disconnect();
        notify();
        return false;
      } finally {
        limit.clear();
      }
      if (!client) return false;
      this.show(state, tacticalMap);
      return true;
    },

    /** Inimigos que os jogadores não veem agora, para o mestre saber. */
    getUnseenIds(state, tacticalMap) {
      if (!isShowing(state, tacticalMap)) return new Set();
      const visible = new Set(getLivePieces(state.scene, state.pieces, getPlayerSight(tacticalMap, state.playerSight)));
      return new Set(state.pieces.filter((piece) => !visible.has(piece)).map(({ id }) => id));
    },

    /** Ponteiro deste mapa, só enquanto os jogadores o veem. */
    getPointerChannel: (state, tacticalMap) => ({
      isOn: () => isShowing(state, tacticalMap),
      send: (point) => Boolean(client?.send({ type: "point", ...point })),
      subscribe(listener) {
        pointListeners.add(listener);
        return () => pointListeners.delete(listener);
      }
    }),

    /** Apaga a sala para todos. Devolve false sem conexão. */
    end: () => Boolean(client?.send({ type: "end" })),

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}

export const liveMaster = createLiveMaster();
