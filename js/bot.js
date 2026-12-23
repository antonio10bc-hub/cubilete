// Bot sencillo: decide qué dados relanzar y qué casilla apuntarse.
import { CATEGORIES, counts, scoreFor } from './rules.js';

// Valor "real" de una casilla para el bot: los combos fijos valen más que su número
// porque cuesta sacarlos; tachar una casilla barata (unos) duele menos que una cara.
const WEIGHT = { alto: 0.5, unos: 0.6, doses: 0.7, treses: 0.8, pareja: 0.6, doble: 0.8 };

export function chooseCategory(card, dice) {
  let best = null;
  for (const c of CATEGORIES) {
    if (card[c.id] != null) continue;
    const pts = scoreFor(c.id, dice);
    // Si no puntúa, mejor sacrificar lo que menos se espera conseguir
    const value = pts > 0 ? pts * (WEIGHT[c.id] ?? 1) : -sacrificeCost(c.id);
    if (!best || value > best.value) best = { id: c.id, value };
  }
  return best.id;
}

const SACRIFICE = { alto: 4, unos: 1, repoker: 2, doses: 3, poker: 6, escalera: 8, treses: 8, full: 9 };
const sacrificeCost = (id) => SACRIFICE[id] ?? 12;

// Devuelve los índices de los dados a relanzar ([] = plantarse)
export function chooseReroll(card, dice) {
  const free = (id) => card[id] == null;
  const c = counts(dice);
  const sorted = [...dice].sort((a, b) => a - b).join('');
  if ((free('escalera') && (sorted === '12345' || sorted === '23456'))) return [];
  if (free('repoker') && c.some((n) => n === 5)) return [];
  if (free('full') && c.includes(3) && c.includes(2)) return [];

  // Escalera: si hay 4 distintos seguidos y la casilla libre, ir a por ella
  if (free('escalera')) {
    for (const run of [[1, 2, 3, 4], [2, 3, 4, 5], [3, 4, 5, 6]]) {
      if (run.every((v) => c[v] > 0)) {
        const keep = new Set();
        const idx = [];
        dice.forEach((d, i) => {
          if (run.includes(d) && !keep.has(d)) keep.add(d);
          else idx.push(i);
        });
        return idx;
      }
    }
  }

  // Dos parejas (o un trío y algo más): guardarlas si aún sirven para full o doble pareja
  const groups = [6, 5, 4, 3, 2, 1].filter((v) => c[v] >= 2);
  if (groups.length === 2 && (free('full') || free('doble')) && Math.max(...c) < 4) {
    return dice.map((d, i) => (groups.includes(d) ? -1 : i)).filter((i) => i >= 0);
  }

  // Si no, ir a por un valor: el más repetido, pero solo si queda alguna casilla donde contarlo
  const NUMS = ['', 'unos', 'doses', 'treses', 'cuatros', 'cincos', 'seises'];
  const ofAKind = ['trio', 'poker', 'repoker', 'pareja', 'doble', 'full'].some(free);
  const worth = (v) => c[v] * 10 + v * 0.5 + (free(NUMS[v]) ? 6 + v * 0.5 : ofAKind && c[v] > 1 ? 0 : -12);
  let target = 6;
  for (let v = 5; v >= 1; v -= 1) if (worth(v) > worth(target)) target = v;
  if (!free(NUMS[target]) && !ofAKind) {
    // Solo quedan escalera o dado más alto
    if (free('escalera')) {
      const seen = new Set();
      return dice.map((d, i) => (d === 1 || seen.has(d) ? i : (seen.add(d), -1))).filter((i) => i >= 0);
    }
    return c[6] ? [] : dice.map((_, i) => i);
  }
  return dice.map((d, i) => (d === target ? -1 : i)).filter((i) => i >= 0);
}
