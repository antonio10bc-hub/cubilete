// Qué suena en cada momento. El motor está en audio-player.js; la música y los efectos se componen
// y generan con tools/audio (node tools/audio/render.mjs).
import { AudioPlayer } from './audio-player.js';

const HAND_SFX = { '¡Pareja!': 'keep', '¡Doble pareja!': 'keep', '¡Trío!': 'trio', '¡Full!': 'full', '¡Escalera!': 'escalera', '¡Póker!': 'poker', '¡Repóker!': 'repoker' };
const pick = (name, n) => `${name}${1 + Math.floor(Math.random() * n)}`;

class Sound extends AudioPlayer {
  constructor() {
    super({ base: 'audio/', keys: { sfx: 'cubilete:sfx', music: 'cubilete:music' } });
    // Quien ya había apagado el sonido en la versión anterior sigue en silencio
    try {
      const old = localStorage.getItem('cubilete:opts');
      if (old && JSON.parse(old).sfx === false) { this.setSfx(false); this.setMusic(false); }
      localStorage.removeItem('cubilete:opts');
    } catch { /* por defecto, encendido */ }
  }

  buzz(ms) {
    if (!this.sfxOn) return;
    try { navigator.vibrate?.(ms); } catch { /* sin vibración */ }
  }

  roll() { this._fx(pick('throw', 2), { jitter: 0.05 }); this.buzz(25); }

  // Golpe de un dado con el borde o con otro: más fuerte cuanto más rápido va, y suena por su lado
  bump(kind, speed, pan) {
    const force = Math.min(1, speed / 14);
    if (force < 0.12) return;
    this._fx(pick(kind, 3), { vol: 0.25 + 0.75 * force, pan: pan * 0.5, jitter: 0.08 });
    if (kind === 'wall' && force > 0.3) this.buzz(6);
  }

  settle() { this._fx('settle', { jitter: 0.03 }); }
  dieTap(on) { this._fx(on ? 'keep' : 'unkeep', { jitter: 0.03 }); }

  hand(name) {
    const fx = HAND_SFX[name];
    if (!fx) return;
    if (!['trio', 'keep'].includes(fx)) this.duckMusic(fx === 'repoker' ? 1700 : 1000, 0.45);
    this._fx(fx);
    this.buzz([20, 40, 20]);
  }

  write(points) { this._fx(points === 0 ? 'scratch' : points >= 25 ? 'writebig' : 'write'); }
  join(bot) { this._fx(bot ? 'joinbot' : 'join'); }
  leave() { this._fx('leave'); }
  // Más rondas, nota más aguda
  rounds(n) { this.playClick(); this._note('marimba', 67 + [0, 2, 4, 7, 9][(n - 1) % 5] + 12 * Math.floor((n - 1) / 5), { vol: 0.6 }); }
  start() { this.duckMusic(1100, 0.4); this._fx('start'); }
  pass() { this._fx('pass'); }
  myTurn() { this._fx('turn'); }
  victory() { this.duckMusic(1900, 0.2); this._fx('victory'); }
}

export const sound = new Sound();
