import { createRng } from "../random.js";
import { rollBatch } from "./treasureBatch.js";

/** Tesouro escondido de um setor ou andar: rola de novo até sair algum ganho. */
export function rollSectorTreasure(challenge, seed) {
  const rng = createRng(seed);
  const rows = [{ challengeRating: challenge, quantity: 1, mode: "padrão", columns: "both" }];
  let gains;
  do {
    const [{ treasures: [treasure] }] = rollBatch(rows, rng);
    gains = treasure.states.flatMap(state => state.gains);
  } while (!gains.length);
  return { challenge, gains };
}
