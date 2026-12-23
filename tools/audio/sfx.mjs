// Efectos de Cubilete: dados de resina, cubilete de cuero, tapete y lapiz.
import { block, clap, epiano, glock, kick, marimba, mix, modal, noiseHit, rnd, triangle, vibes } from './synth.mjs';
import { NOTES, UI, notes, slide, whoosh } from './ui-kit.mjs';

// Dado contra dado: clic de resina. Contra el borde: mas madera. Sobre el tapete: apagado
const click = (f) => mix([modal(f, [[1, 1, 0.03], [1.83, 0.7, 0.022], [3.1, 0.4, 0.013]], 0.045), 0.75], [noiseHit(0.007, 0.005, [['bp', 4600, 0.8]]), 0.45]);
const wood = (f) => mix([modal(f, [[1, 1, 0.075], [2.4, 0.4, 0.035], [4.3, 0.15, 0.016]], 0.09), 0.8], [noiseHit(0.01, 0.007, [['bp', 2600, 0.8]]), 0.4], [modal(170, [[1, 1, 0.08]], 0.09), 0.4]);
const felt = (f) => mix([modal(f, [[1, 1, 0.06], [1.6, 0.4, 0.035]], 0.08, { glide: 0.4 }), 0.9], [noiseHit(0.03, 0.022, [['bp', 900, 0.6]]), 0.5]);
// Trazos de lapiz: raspa mas al empezar cada uno
const pencil = (strokes) => mix(...strokes.map(([at, dur, f]) => [whoosh(dur, f, f * 1.35, { q: 0.8, peak: 0.35 }), 1, at]));
const shake = (n, len) => mix(...Array.from({ length: n }, (_, i) => [click(1500 + rnd() * 1300), 0.35 + rnd() * 0.5, (i / n) * len + rnd() * 0.018]), ...Array.from({ length: 4 }, (_, i) => [felt(260 + rnd() * 60), 0.6, (i / 4) * len]));
const hand = (list, gap, extra = []) => mix([notes(marimba, list, gap, 0.9), 0.75], [notes(glock, list.map(up), gap, 0.5), 0.35], ...extra);
const up = (n) => n.replace(/\d/, (d) => +d + 1);
const chordHit = (list, at) => list.map((n) => [vibes(n, 0.7, 0.75), 0.5, at]);

export const SFX = {
  ...UI,
  ...NOTES,
  // Dados
  throw1: [() => mix([shake(9, 0.3), 1], [whoosh(0.2, 500, 2400), 0.5, 0.24]), -18],
  throw2: [() => mix([shake(8, 0.27), 1], [whoosh(0.2, 550, 2600), 0.5, 0.21]), -18],
  wall1: [() => wood(720), -19], wall2: [() => wood(840), -19], wall3: [() => wood(640), -19],
  click1: [() => click(1900), -21], click2: [() => click(2250), -21], click3: [() => click(1650), -21],
  settle: [() => mix(...[0, 0.05, 0.1, 0.15, 0.2].map((t, i) => [felt(300 + i * 18), 0.8, t], ), ...[0, 0.05, 0.1, 0.15, 0.2].map((t) => [click(1800 + rnd() * 500), 0.22, t])), -21],
  keep: [() => mix([click(1700), 0.8], [slide(460, 760, 0.07), 0.45]), -20],
  unkeep: [() => mix([felt(280), 0.8], [click(1500), 0.4], [slide(640, 400, 0.07), 0.35]), -20],
  // Jugadas, de menos a mas
  trio: [() => hand(['A4', 'D5', 'F#5'], 0.075), -18],
  full: [() => hand(['A4', 'D5', 'F#5', 'A5'], 0.075, [[clap(0.5), 0.35, 0.225]]), -17],
  escalera: [() => hand(['D5', 'E5', 'F#5', 'A5', 'B5', 'D6'], 0.06, [[triangle(0.5), 0.5, 0.3]]), -17],
  poker: [() => mix([hand(['D5', 'F#5', 'A5', 'D6'], 0.08), 0.9], ...chordHit(['D5', 'F#5', 'A5'], 0.36), [clap(0.6), 0.45, 0.36], [clap(0.6), 0.4, 0.52], [kick(0.9), 0.6, 0.36]), -16],
  repoker: [() => mix([hand(['A4', 'D5', 'F#5', 'A5', 'D6'], 0.08), 0.9], ...chordHit(['D5', 'F#5', 'A5', 'D6'], 0.44), [notes(glock, ['D6', 'F#6', 'A6', 'D7', 'A6', 'D7'], 0.075, 0.6), 0.5, 0.46], ...[0.44, 0.6, 0.69, 0.78, 0.94].map((t) => [clap(0.55 + rnd() * 0.15), 0.42, t]), [kick(1), 0.7, 0.44], [kick(0.9), 0.6, 0.78], [triangle(0.6), 0.6, 0.44]), -14],
  // Cartilla
  write: [() => mix([pencil([[0, 0.07, 2300], [0.09, 0.06, 2700], [0.17, 0.1, 2400]]), 0.7], [notes(marimba, ['D5', 'A5'], 0.08, 0.8), 0.6, 0.14]), -18],
  writebig: [() => mix([pencil([[0, 0.07, 2300], [0.09, 0.06, 2700], [0.17, 0.1, 2400]]), 0.6], [notes(marimba, ['D5', 'F#5', 'A5', 'D6'], 0.065, 0.9), 0.7, 0.12], [glock('A6', 0.5, 0.6), 0.5, 0.33]), -17],
  scratch: [() => mix([pencil([[0, 0.13, 1900], [0.16, 0.15, 2100]]), 0.9], [notes(marimba, ['F4', 'D4'], 0.12, 0.6), 0.6, 0.18]), -18],
  // Mesa
  join: [() => mix([click(1800), 0.5], [notes(marimba, ['D5', 'F#5', 'A5'], 0.06, 0.8), 0.8, 0.02]), -18],
  joinbot: [() => mix([click(2100), 0.5], [notes(vibes, ['A5', 'E5', 'B5'], 0.07, 0.7), 0.8, 0.02]), -19],
  leave: [() => mix([click(1500), 0.4], [notes(marimba, ['F#5', 'D5'], 0.08, 0.6), 0.8, 0.02]), -20],
  start: [() => mix([shake(10, 0.34), 0.6], [kick(0.9), 0.6, 0.38], [notes(marimba, ['D5', 'F#5', 'A5', 'D6'], 0.07, 0.9), 0.8, 0.38], [glock('F#6', 0.6, 0.6), 0.5, 0.66]), -15],
  pass: [() => mix([whoosh(0.24, 500, 2200), 0.4], [notes(vibes, ['A4', 'D5', 'F#5'], 0.09, 0.7), 0.8, 0.1]), -19],
  turn: [() => mix([block(760, 0.7), 0.5], [notes(marimba, ['A4', 'D5'], 0.09, 0.8), 0.8]), -19],
  victory: [() => mix([kick(1), 0.7], [notes(marimba, ['A4', 'D5', 'F#5', 'A5'], 0.1, 0.9), 0.8], ...['D5', 'F#5', 'A5', 'D6'].map((n) => [marimba(n, 1, 0.9), 0.5, 0.5]), ...['D4', 'A4', 'F#5'].map((n) => [epiano(n, 1, 0.6), 0.5, 0.5]), [notes(glock, ['D6', 'F#6', 'A6', 'D7'], 0.07, 0.6), 0.5, 0.52], [kick(1), 0.8, 0.5], ...[0.5, 0.76, 0.89, 1.02].map((t) => [clap(0.6), 0.4, t]), [triangle(0.6), 0.5, 0.5]), -14],
};
