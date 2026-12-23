// Musica de Cubilete: sobremesa con cafe. Guitarra, piano electrico, vibrafono, contrabajo y escobillas.
// Cada pista es una vuelta completa que se repite sin costura.
import { track } from './arranger.mjs';

const EIGHTHS = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5];

export const TRACKS = {
  // Lobby: swing suave mientras os apuntais
  lobby: () => track({ bpm: 108, swing: 0.62, seed: 5, chords: ['Bbmaj7', 'Gm7', 'Cm7', 'F7', 'Dm7', 'G7', 'Cm7', 'F7sus4', 'Ebmaj7', 'Ebm6', 'Dm7', 'G7', 'Cm7', 'F7', 'Bb6', 'Cm7 F7'] }, (a) => {
    const { S } = a;
    a.bassline([[0, 'r', 0.9], [1, '5', 0.85], [2, '8', 0.85], [3, 'a', 0.85]], { gain: 0.72, v: 0.72 });
    a.comp(S.guitar, [0, 1, 2, 3], { center: 60, len: 0.2, v: 0.42, gain: 0.4, pan: -0.32, send: 0.12, roll: 0.006 });
    a.melody(S.vibes, 0, ['D5 .5 F5 .5 r .5 A5 .5 r .5 G5 .5 F5 1', 'D5 1.5 Bb4 .5 r 2', 'Eb5 .5 G5 .5 r .5 Bb5 .5 r .5 A5 .5 G5 1', 'F5 1.5 C5 .5 r 2', 'F5 .5 A5 .5 r .5 C6 .5 r .5 A5 .5 F5 1', 'B4 .5 D5 .5 F5 1 r 2', 'Eb5 .5 D5 .5 C5 .5 G5 .5 r .5 Eb5 .5 C5 1', 'Bb4 1 C5 1 r 2'], { v: 0.72, gain: 0.66, pan: 0.12 });
    a.melody(S.whistle, 8, ['G5 1.5 F5 .5 D5 2', 'Gb5 1.5 Eb5 .5 C5 2', 'F5 1 D5 .5 A4 .5 C5 2', 'B4 1 D5 1 F5 2', 'Eb5 1.5 D5 .5 C5 1 G4 1', 'A4 1 C5 1 Eb5 1 C5 1', 'D5 3 r 1', 'r 4'], { v: 0.46, gain: 0.46, pan: 0.05 });
    a.melody(S.vibes, 14, ['r 2 F5 .5 G5 .5 Bb5 1', 'G5 .5 Eb5 .5 C5 1 A4 .5 C5 .5 r 1'], { v: 0.6, gain: 0.5, pan: 0.2 });
    a.groove(S.brush, [[1, 0.5], [3, 0.55]], { gain: 0.55, pan: 0.1 });
    a.groove(S.hat, [[0, 0.35], [1, 0.45], [1.5, 0.3], [2, 0.35], [3, 0.45], [3.5, 0.3]], { gain: 0.5, pan: 0.3 });
    a.groove(S.kick, [[0, 0.4], [2, 0.34]], { gain: 0.5 });
  }),

  // Partida: bossa tranquila, para tirar dados y charlar
  game: () => track({ bpm: 92, swing: 0.52, seed: 17, reverb: 1.05, chords: ['Dmaj7', 'Bm7', 'Em7', 'A7sus4', 'Dmaj7', 'F#m7', 'Gmaj7', 'Gm6', 'F#m7', 'B7', 'Em7', 'A7', 'Gmaj7', 'F#m7 B7', 'Em7 A7', 'D6', 'Gmaj7', 'A7', 'F#m7', 'Bm7', 'Em7', 'A7', 'D6', 'Em7 A7'] }, (a) => {
    const { S } = a;
    a.bassline([[0, 'r', 1.4], [1.5, '5', 0.45], [2, '5', 1.4], [3.5, 'r', 0.45]], { gain: 0.74, v: 0.74, low: 31 });
    a.comp(S.guitar, [0, 1.5, 2.5], { center: 61, len: 0.75, v: 0.5, gain: 0.44, pan: -0.28, send: 0.2, roll: 0.012 });
    a.comp(S.epiano, [0], { center: 64, len: 3, v: 0.32, gain: 0.26, pan: 0.28, from: 8, to: 24 });
    a.melody(S.vibes, 0, ['F#5 1.5 E5 .5 D5 1 A4 1', 'B4 2 r 2', 'G5 1.5 F#5 .5 E5 1 B4 1', 'D5 1.5 E5 .5 r 2', 'F#5 1.5 A5 .5 C#6 2', 'A5 1.5 E5 .5 C#5 2', 'B4 .5 D5 .5 F#5 1 r 2', 'E5 1 D5 .5 Bb4 .5 r 2'], { v: 0.64, gain: 0.6, pan: 0.1 });
    a.melody(S.marimba, 8, ['A4 .5 C#5 .5 E5 .5 r .5 r 2', 'r 2 D#5 .5 F#5 .5 A5 1', 'G5 .5 E5 .5 B4 .5 r .5 r 2', 'r 2 C#5 .5 E5 .5 G5 1', 'F#5 .5 D5 .5 B4 .5 r .5 r 2', 'r 4', 'r 1 G4 .5 B4 .5 C#5 .5 E5 .5 r 1', 'D5 1 r 3'], { v: 0.66, gain: 0.66, pan: 0.18 });
    a.melody(S.whistle, 16, ['B5 1.5 A5 .5 F#5 2', 'G5 1.5 E5 .5 C#5 2', 'A5 1.5 F#5 .5 E5 1 C#5 1', 'D5 3 r 1', 'E5 1 G5 1 B5 1 G5 1', 'E5 1.5 C#5 .5 A4 2', 'B4 1 D5 1 F#5 2', 'r 4'], { v: 0.42, gain: 0.42, pan: 0 });
    a.groove(S.shaker, EIGHTHS.map((b) => [b, b % 1 ? 0.3 : 0.46]), { gain: 0.46, pan: 0.36 });
    a.groove(S.rim, [[0, 0.42], [1.5, 0.46], [3, 0.46]], { gain: 0.42, pan: 0.16, every: 2, send: 0.2 });
    a.groove(S.rim, [[1, 0.44], [2.5, 0.44]], { gain: 0.42, pan: 0.16, every: 2, on: 1, send: 0.2 });
    a.groove(S.kick, [[0, 0.42], [1.5, 0.26], [2, 0.38]], { gain: 0.5 });
  }),

  // Final: misma banda, celebrando
  final: () => track({ bpm: 116, swing: 0.6, seed: 29, chords: ['Dmaj7', 'Bm7', 'Gmaj7', 'A7', 'Dmaj7', 'F#m7', 'Em7 A7', 'D6'] }, (a) => {
    const { S } = a;
    a.bassline([[0, 'r', 0.9], [1, '5', 0.8], [2, '8', 0.9], [3, 'a', 0.8]], { gain: 0.76 });
    a.comp(S.uke, [0.5, 1.5, 2.5, 3.5], { center: 66, len: 0.3, v: 0.58, gain: 0.48, pan: -0.3 });
    const tune = ['A5 .5 F#5 .5 A5 .5 D6 .5 r .5 C#6 .5 A5 1', 'B5 .5 A5 .5 F#5 .5 D5 .5 r 2', 'G5 .5 F#5 .5 G5 .5 B5 .5 r .5 D6 .5 B5 1', 'C#6 1 A5 .5 E5 .5 r 2', 'A5 .5 F#5 .5 A5 .5 D6 .5 r .5 C#6 .5 A5 1', 'C#6 .5 B5 .5 A5 .5 E5 .5 r 2', 'G5 .5 B5 .5 D6 1 C#6 .5 B5 .5 A5 1', 'D6 1 r 3'];
    a.melody(S.vibes, 0, tune, { v: 0.75, gain: 0.62, pan: 0.12 });
    a.melody(S.marimba, 0, tune, { v: 0.7, gain: 0.5, pan: 0.2, up: -12 });
    a.melody(S.glock, 7, ['r 1 A5 .5 D6 .5 F#6 1 r 1'], { v: 0.5, gain: 0.5, pan: 0.35 });
    a.groove(S.kick, [[0, 0.55], [2, 0.5]], { gain: 0.56 });
    a.groove(S.clap, [[1, 0.45], [3, 0.5]], { gain: 0.32, send: 0.3 });
    a.groove(S.shaker, EIGHTHS.map((b) => [b, b % 1 ? 0.5 : 0.3]), { gain: 0.48, pan: 0.36 });
  }),
};
