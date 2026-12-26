import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreFor, totalScore, CATEGORIES, bestHand, hasBonus, ranking } from '../js/rules.js';
import { chooseCategory, chooseReroll } from '../js/bot.js';

test('combos', () => {
  assert.equal(scoreFor('full', [2, 2, 3, 3, 3]), 25);
  assert.equal(scoreFor('full', [2, 2, 3, 3, 4]), 0);
  assert.equal(scoreFor('escalera', [5, 3, 1, 2, 4]), 40);
  assert.equal(scoreFor('escalera', [2, 3, 4, 5, 6]), 40);
  assert.equal(scoreFor('escalera', [1, 2, 3, 4, 6]), 0);
  assert.equal(scoreFor('repoker', [4, 4, 4, 4, 4]), 50);
  assert.equal(scoreFor('poker', [4, 4, 4, 4, 1]), 35);
  assert.equal(scoreFor('trio', [6, 6, 6, 2, 2]), 18);
  assert.equal(scoreFor('pareja', [6, 6, 5, 5, 1]), 12);
  assert.equal(scoreFor('doble', [6, 6, 5, 5, 1]), 22);
  assert.equal(scoreFor('doble', [6, 1, 5, 5, 1]), 12);
  assert.equal(scoreFor('doble', [6, 1, 5, 2, 1]), 0);
  assert.equal(scoreFor('alto', [2, 5, 1, 3, 4]), 5);
  assert.equal(scoreFor('treses', [3, 3, 1, 3, 6]), 9);
});

test('total con bonus', () => {
  const card = { unos: 3, doses: 6, treses: 9, cuatros: 12, cincos: 15, seises: 18, full: 25 };
  assert.equal(totalScore(card), 63 + 25 + 35);
  assert.equal(CATEGORIES.length, 14);
});

test('bot', () => {
  assert.equal(chooseCategory({}, [2, 2, 3, 3, 3]), 'full');
  assert.deepEqual(chooseReroll({}, [1, 2, 3, 4, 5]), []);
  assert.deepEqual(chooseReroll({ escalera: 40 }, [6, 6, 2, 6, 1]).sort(), [2, 4]);
  // Bot juega partidas enteras sin romperse
  const card = {};
  for (let r = 0; r < 14; r++) {
    const d = Array.from({ length: 5 }, () => 1 + Math.floor(Math.random() * 6));
    const id = chooseCategory(card, d);
    assert.equal(card[id], undefined);
    card[id] = scoreFor(id, d);
  }
  assert.equal(Object.keys(card).length, 14);
});

test('jugada destacada', () => {
  assert.equal(bestHand([3, 3, 3, 3, 3])[0], '¡Repóker!');
  assert.deepEqual(bestHand([2, 6, 2, 2, 2]), ['¡Póker!', [true, false, true, true, true]]);
  assert.equal(bestHand([4, 2, 3, 6, 5])[0], '¡Escalera!');
  assert.equal(bestHand([5, 2, 5, 2, 5])[0], '¡Full!');
  assert.deepEqual(bestHand([1, 4, 4, 6, 4])[1], [false, true, true, false, true]);
  assert.deepEqual(bestHand([1, 1, 2, 3, 6]), ['¡Pareja!', [true, true, false, false, false]]);
  assert.deepEqual(bestHand([2, 2, 5, 5, 6]), ['¡Doble pareja!', [true, true, true, true, false]]);
  assert.equal(bestHand([1, 2, 3, 4, 6]), null);
});

test('las jugadas difíciles valen más', () => {
  const pts = [scoreFor('full', [2, 2, 3, 3, 3]), scoreFor('poker', [1, 1, 1, 1, 2]), scoreFor('escalera', [1, 2, 3, 4, 5]), scoreFor('repoker', [1, 1, 1, 1, 1])];
  assert.deepEqual(pts, [25, 35, 40, 50]);
});

test('empates: comparten puesto', () => {
  const players = [{ card: { unos: 3 } }, { card: { seises: 12 } }, { card: { cuatros: 12 } }];
  assert.deepEqual(ranking(players).map((r) => r.pos), [1, 1, 3]);
});

test('bonus solo cuando se pueden rellenar los seis números', () => {
  assert.equal(hasBonus(5), false);
  assert.equal(hasBonus(6), true);
});

test('el bot guarda dos parejas y no persigue un número ya apuntado', () => {
  assert.deepEqual(chooseReroll({ escalera: 0 }, [5, 5, 2, 2, 6]), [4]);
  const card = { seises: 18, pareja: 12, doble: 0, trio: 0, full: 0, poker: 0, repoker: 0, escalera: 0, alto: 6 };
  assert.deepEqual(chooseReroll(card, [6, 6, 6, 4, 4]), [0, 1, 2]);
});
