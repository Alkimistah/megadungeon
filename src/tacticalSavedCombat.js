const STORAGE_KEY = "mega-dungeon-combat";

/**
 * Último mapa tático mexido pelo mestre, guardado no aparelho: recarregar o app não desfaz o combate. Fica fora do
 * arquivo de sessão. `getStorage` falha ou devolve nada fora do navegador, e aí o combate vale só em memória.
 */
export function createSavedCombat(getStorage = () => globalThis.localStorage) {
  const read = () => {
    try {
      return JSON.parse(getStorage().getItem(STORAGE_KEY));
    } catch {
      return null;
    }
  };

  return {
    load(key, signature) {
      const saved = read();
      return saved?.key === key && saved.signature === signature ? saved.data : null;
    },

    save(key, signature, data) {
      try {
        getStorage().setItem(STORAGE_KEY, JSON.stringify({ key, signature, data }));
      } catch {
        // Sem armazenamento, o combate vale até a página recarregar.
      }
    },

    clear() {
      try {
        getStorage().removeItem(STORAGE_KEY);
      } catch {
        // Nada foi guardado.
      }
    }
  };
}

/**
 * Desenho do mapa e criaturas: outro mapa ou outro tipo de inimigo no mesmo lugar não herda o combate. Quantidades e
 * lugares iniciais ficam de fora, porque acrescentar uma criatura no meio da luta muda os dois.
 */
export const getCombatSignature = ({ width, height, terrain, features, pieces }) => {
  const groups = [...new Set(pieces.map(({ id }) => id.replace(/[:-]\d+$/, "")))];
  const text = JSON.stringify([width, height, terrain, features, groups]);
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193) >>> 0;
  return `${text.length}:${hash.toString(36)}`;
};
