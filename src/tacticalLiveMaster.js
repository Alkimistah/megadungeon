import { createLiveClient, createRoom } from "./tacticalLiveClient.js";
import { createPublicIds, getLivePieces, toLiveScene } from "./tacticalLiveScene.js";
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
    const scene = toLiveScene(tacticalMap, state.pieces, {
      sight: getPlayerSight(tacticalMap, state.playerSight),
      publicIds: publicIdsByState.get(state),
      areas: state.areas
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

  function applyMove({ pieceId, x, y, requestId }) {
    done.push(requestId);
    if (shown) {
      const { state, signature } = shown;
      const id = publicIdsByState.get(state).findPieceId(pieceId);
      const piece = state.pieces.find((item) => item.id === id);
      if (piece?.kind === "party" && signatureOf(state.scene) === signature) state.movePiece(id, x, y);
    }
    // Também quando nada mudou: a resposta devolve a peça ao lugar certo na tela do jogador.
    publish();
  }

  function receive(message) {
    if (message.type === "joined") {
      if (shown) shown.lastText = null;
      publish();
    } else if (message.type === "presence") {
      players = message.players;
      notify();
    } else if (message.type === "move") applyMove(message);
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
      let timer;
      const limit = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("A API do mapa ao vivo não respondeu.")), 12000);
      });
      try {
        await Promise.race([open(), limit]);
        if (!client) throw new Error("A sala não abriu.");
      } catch (error) {
        disconnect();
        notify();
        throw error;
      } finally {
        clearTimeout(timer);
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
      publish();
      notify();
    },

    /** Inimigos que os jogadores não veem agora, para o mestre saber. */
    getUnseenIds(state, tacticalMap) {
      if (!isShowing(state, tacticalMap)) return new Set();
      const visible = new Set(getLivePieces(state.scene, state.pieces, getPlayerSight(tacticalMap, state.playerSight)));
      return new Set(state.pieces.filter((piece) => !visible.has(piece)).map(({ id }) => id));
    },

    /** Apaga a sala para todos. Devolve false sem conexão. */
    end: () => Boolean(client?.send({ type: "end" })),

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}

export const liveMaster = createLiveMaster();
