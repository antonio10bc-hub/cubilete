import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/sala.js';

const room = (n = 2, rounds = 3) => {
  const r = R.newRoom();
  for (let i = 0; i < n; i += 1) R.join(r, `p${i}`, `J${i}`);
  R.setRounds(r, rounds);
  return r;
};
const roll = (r, idx = [0, 1, 2, 3, 4], values = idx.map(() => 3)) => R.action(r, R.current(r).id, { t: 'roll', idx, values, vec: null, n: r.n });
const commit = (r, cat) => R.action(r, R.current(r).id, { t: 'commit', cat, n: r.n });

test('sala: entrar, volver, límite y mínimo', () => {
  const r = room(1);
  assert.equal(R.start(r), false);
  while (R.addBot(r));
  assert.equal(r.players.length, R.MAX);
  assert.equal(new Set(r.players.map((p) => p.color)).size, R.MAX);
  assert.equal(R.join(r, 'otro', 'x'), null);
  assert.equal(R.join(r, 'p0', 'Ana').name, 'Ana');
  assert.equal(R.start(r), true);
  assert.ok(R.sane(JSON.parse(JSON.stringify(r))));
});

test('jugadas: turno, orden y mensajes repetidos', () => {
  const r = room();
  R.start(r);
  assert.equal(R.action(r, 'p1', { t: 'roll', idx: [0, 1, 2, 3, 4], values: [1, 1, 1, 1, 1], n: r.n }), false);
  assert.equal(roll(r, [0, 1]), false); // la primera es con todos
  assert.equal(roll(r, undefined, [7, 1, 1, 1, 1]), false);
  const n = r.n;
  assert.equal(roll(r), true);
  assert.equal(R.action(r, 'p0', { t: 'roll', idx: [0, 1, 2, 3, 4], values: [1, 1, 1, 1, 1], n }), false); // repetido
  assert.equal(R.action(r, 'p0', { t: 'sel', reroll: [1], picked: null, n: r.n }), true);
  assert.equal(roll(r, [1], [5]), true);
  assert.deepEqual(r.dice, [3, 5, 3, 3, 3]);
  assert.equal(roll(r, [1], [3]), true);
  assert.equal(roll(r, [1], [3]), false); // ya van tres
  assert.equal(commit(r, '__proto__'), false);
  assert.equal(commit(r, 'repoker'), true);
  assert.equal(r.players[0].card.repoker, 50);
  assert.equal(R.current(r).id, 'p1');
});

test('irse a mitad no atasca el turno', () => {
  const r = room(3, 1);
  R.start(r);
  roll(r); commit(r, 'trio');
  roll(r);
  R.leave(r, 'p1');
  assert.equal(R.current(r).id, 'p2');
  assert.equal(r.rollsUsed, 0);
  R.leave(r, 'p0');
  assert.equal(r.phase, 'over');
  const q = room(3, 1);
  R.start(q);
  roll(q); commit(q, 'trio');
  R.leave(q, 'p0'); // ya había jugado
  assert.equal(R.current(q).id, 'p1');
  assert.ok(R.sane(q));
});

test('bots: partida entera y revancha', () => {
  const r = R.newRoom();
  for (let i = 0; i < 4; i += 1) R.addBot(r);
  R.setRounds(r, 14);
  R.start(r);
  for (let k = 0; r.phase === 'game'; k += 1) {
    assert.ok(k < 2000);
    assert.ok(R.action(r, R.current(r).id, { ...R.botStep(r).a, n: r.n }));
    assert.ok(R.sane(r));
  }
  assert.ok(r.players.every((p) => Object.keys(p.card).length === 14));
  assert.ok(r.players.some((p) => p.wins === 1));
  assert.ok(R.start(r));
  assert.deepEqual(r.players[0].card, {});
});

test('merge: conserva lo que el anfitrión aún no conoce', () => {
  const h = room();
  R.start(h);
  const mine = structuredClone(h);
  roll(mine);
  R.leave(h, 'nadie');
  R.join(h, 'p9', 'Nueva');
  let m = R.merge(mine, structuredClone(h), 'p0', true);
  assert.equal(m.rollsUsed, 1);
  assert.equal(m.players.length, 3);
  assert.equal(R.merge(mine, structuredClone(h), 'p0', false).rollsUsed, 0); // sin nada pendiente, manda el anfitrión
  roll(h); // confirmada
  R.action(mine, 'p0', { t: 'sel', reroll: [2], picked: null, n: mine.n });
  m = R.merge(mine, structuredClone(h), 'p0', false);
  assert.deepEqual(m.reroll, [2]);
});

test('salas raras de la red, fuera', () => {
  const r = room();
  R.start(r);
  for (const bad of [null, { ...r, dice: [9, 1, 1, 1, 1] }, { ...r, turn: 5 }, { ...r, rounds: 99 }, { ...r, players: [{ ...r.players[0], color: 'red;x' }] }, { ...r, players: [{ ...r.players[0], card: { unos: '<b>' } }] }]) assert.equal(R.sane(bad), false);
});

test('el personaje se guarda en la sala, y nadie roba un color ni cuela valores raros', () => {
  const r = R.newRoom();
  R.join(r, 'a', 'Ana', false, { color: R.COLORS[3], pi: 2, pe: 1, so: 5 });
  R.join(r, 'b', 'Bea', false, { color: R.COLORS[3], pi: 99, so: 'x' });
  const [a, b] = r.players;
  assert.deepEqual([a.color, a.pi, a.pe, a.so], [R.COLORS[3], 2, 1, 5]);
  assert.notEqual(b.color, a.color);
  assert.equal(b.pi, undefined);
  assert.ok(R.sane(JSON.parse(JSON.stringify(r))));
  R.start(r);
  R.join(r, 'a', 'Ana', false, { so: 9 }); // en plena partida no cambia
  assert.equal(a.so, 5);
  a.pi = 77;
  assert.equal(R.sane(r), false);
  assert.equal(R.TINTES.length, R.COLORS.length);
});

test('caritas: solo en partida, de alguien de la sala y de las que hay', () => {
  const r = room();
  assert.equal(R.okCara(r, 'p0', 1), false);
  R.start(r);
  assert.equal(R.okCara(r, 'p0', 1), true);
  for (const [id, e] of [['x', 1], ['p0', 4], ['p0', -1], ['p0', '1'], ['p0', 0.5]]) assert.equal(R.okCara(r, id, e), false);
});

test('sw.js guarda todos los archivos del juego', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const at = (f) => new URL(`../${f}`, import.meta.url), sw = readFileSync(at('sw.js'), 'utf8');
  for (const f of readdirSync(at('js/'))) assert.ok(sw.includes(`'js/${f}'`), `falta js/${f} en FILES`);
});
