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

  // Si no, quedarse con el valor más repetido (desempate: el más alto)
  let target = 6;
  for (let v = 6; v >= 1; v -= 1) if (c[v] > c[target]) target = v;
  return dice.map((d, i) => (d === target ? -1 : i)).filter((i) => i >= 0);
}
