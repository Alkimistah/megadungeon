import assert from 'node:assert/strict';
import test from 'node:test';
import { getHuntChallengeLimit, getHuntChallengeWindow } from '../src/missions/huntChallenge.js';

test('a janela da caçada vai de ND -0,5 até +1', () => {
  assert.deepEqual(getHuntChallengeWindow(6), { minimum: 5.5, maximum: 7 });
  assert.deepEqual(getHuntChallengeWindow(0.5), { minimum: 0.25, maximum: 1.5 });
});

test('o limite da caçada arredonda para o quarto mais próximo', () => {
  assert.equal(getHuntChallengeLimit(0.25), 1.25);
  assert.equal(getHuntChallengeLimit(0.5), 1.5);
  assert.equal(getHuntChallengeLimit(2), 3);
  assert.equal(getHuntChallengeLimit(8), 9);
});
