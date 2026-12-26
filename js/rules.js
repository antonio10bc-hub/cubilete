// Reglas puras: categorías de la cartilla y su puntuación. Sin DOM, se prueban en tests/.

export const DICE = 5;
export const ROLLS_PER_TURN = 3;

const counts = (dice) => {
  const c = [0, 0, 0, 0, 0, 0, 0];
  for (const d of dice) c[d] += 1;
  return c;
};
const sum = (dice) => dice.reduce((a, b) => a + b, 0);
// Valor más alto que aparece al menos n veces (0 si ninguno)
const highestOfAKind = (c, n) => {
  for (let v = 6; v >= 1; v -= 1) if (c[v] >= n) return v;
  return 0;
};

const single = (v) => (dice) => counts(dice)[v] * v;

export const CATEGORIES = [
  { id: 'unos', name: 'Unos', hint: 'Suma de los 1', group: 'num', score: single(1) },
  { id: 'doses', name: 'Doses', hint: 'Suma de los 2', group: 'num', score: single(2) },
  { id: 'treses', name: 'Treses', hint: 'Suma de los 3', group: 'num', score: single(3) },
  { id: 'cuatros', name: 'Cuatros', hint: 'Suma de los 4', group: 'num', score: single(4) },
  { id: 'cincos', name: 'Cincos', hint: 'Suma de los 5', group: 'num', score: single(5) },
  { id: 'seises', name: 'Seises', hint: 'Suma de los 6', group: 'num', score: single(6) },
  {
    id: 'pareja', name: 'Pareja', hint: '2 iguales · suma', group: 'combo',
    score: (d) => highestOfAKind(counts(d), 2) * 2,
  },
  {
    id: 'doble', name: 'Doble pareja', hint: '2+2 iguales · suma', group: 'combo',
    score: (d) => {
      const c = counts(d);
      const pairs = [];
      for (let v = 6; v >= 1; v -= 1) if (c[v] >= 2) pairs.push(v);
      if (pairs.length >= 2) return (pairs[0] + pairs[1]) * 2;
      // Repóker / póker cuentan como doble pareja del mismo número
      if (pairs.length === 1 && c[pairs[0]] >= 4) return pairs[0] * 4;
      return 0;
    },
  },
  {
    id: 'trio', name: 'Trío', hint: '3 iguales · suma', group: 'combo',
    score: (d) => highestOfAKind(counts(d), 3) * 3,
  },
  {
    id: 'escalera', name: 'Escalera', hint: '5 seguidos · 40', group: 'combo',
    score: (d) => {
      const s = [...d].sort((a, b) => a - b).join('');
      return s === '12345' || s === '23456' ? 40 : 0;
    },
  },
  {
    id: 'full', name: 'Full', hint: 'Trío + pareja · 25', group: 'combo',
    score: (d) => {
      const vals = counts(d).filter((n) => n > 0).sort();
      return (vals.join() === '2,3' || vals.join() === '5') ? 25 : 0;
    },
  },
  {
    id: 'poker', name: 'Póker', hint: '4 iguales · 35', group: 'combo',
    score: (d) => (highestOfAKind(counts(d), 4) ? 35 : 0), // más difícil que el full (25): vale más
  },
  {
    id: 'alto', name: 'Dado más alto', hint: 'Valor del mayor', group: 'combo',
    score: (d) => Math.max(...d),
  },
  {
    id: 'repoker', name: 'Repóker', hint: '5 iguales · 50', group: 'combo',
    score: (d) => (highestOfAKind(counts(d), 5) ? 50 : 0),
  },
];

export const CAT_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
export const MAX_ROUNDS = CATEGORIES.length; // una casilla por ronda

// Bonus de la parte de arriba (como en la cartilla clásica)
export const UPPER_TARGET = 63;
export const UPPER_BONUS = 35;
// Con menos rondas que números no se pueden rellenar los seis: no hay bonus
export const hasBonus = (rounds) => rounds >= 6;

export function scoreFor(catId, dice) {
  return CAT_BY_ID[catId].score(dice);
}

export function upperSum(card) {
  return CATEGORIES.filter((c) => c.group === 'num').reduce((a, c) => a + (card[c.id] ?? 0), 0);
}

export function totalScore(card) {
  const all = CATEGORIES.reduce((a, c) => a + (card[c.id] ?? 0), 0);
  return all + (upperSum(card) >= UPPER_TARGET ? UPPER_BONUS : 0);
}

// Clasificación, de más a menos puntos. Con los mismos puntos se comparte el puesto (1º, 1º, 3º)
export function ranking(players) {
  const list = players.map((player) => ({ player, pts: totalScore(player.card) })).sort((a, b) => b.pts - a.pts);
  return list.map((x) => ({ ...x, pos: 1 + list.filter((y) => y.pts > x.pts).length }));
}

export function rollDie(rng = Math.random) {
  return 1 + Math.floor(rng() * 6);
}

export { counts, sum };

// Mejor jugada "vistosa" para destacarla en el tapete: [nombre, máscara de dados] o null
export function bestHand(dice) {
  const c = counts(dice);
  const of = (n) => { for (let v = 6; v >= 1; v -= 1) if (c[v] >= n) return v; return 0; };
  const s = [...dice].sort((a, b) => a - b).join('');
  if (of(5)) return ['¡Repóker!', dice.map(() => true)];
  if (of(4)) { const v = of(4); return ['¡Póker!', dice.map((x) => x === v)]; }
  if (s === '12345' || s === '23456') return ['¡Escalera!', dice.map(() => true)];
  if (c.includes(3) && c.includes(2)) return ['¡Full!', dice.map(() => true)];
  if (of(3)) { const v = of(3); return ['¡Trío!', dice.map((x) => x === v)]; }
  const pairs = [6, 5, 4, 3, 2, 1].filter((v) => c[v] >= 2);
  if (pairs.length >= 2) return ['¡Doble pareja!', dice.map((x) => pairs.slice(0, 2).includes(x))];
  if (pairs.length === 1) return ['¡Pareja!', dice.map((x) => x === pairs[0])];
  return null;
}
