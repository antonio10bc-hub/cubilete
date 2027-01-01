// PORTADA: la tirada. El tapete a cuadros en olas lentas; entran cinco dados rodando, sale una jugada y se van.
import { cubos, hex, mez, giro, por, azar } from './cubos.js';
const { sin, floor, abs, PI, max, min, ceil } = Math, OJO = [0, 19, 9], S = 0.5, FILA = 4.5, CICLO = 7;
const V1 = hex(0x49a97f), V2 = hex(0x5cbf94), SOMBRA = hex(0x37876a), CREMA = hex(0xfffaf0);
const JUGADAS = [[6, 6, 6, 6, 6], [1, 2, 3, 4, 5], [5, 5, 5, 2, 2], [4, 4, 4, 4, 1]];
const CARA = { 6: [0, 0, 0, 1], 1: giro(1, 0, 0, PI), 3: giro(0, 0, 1, PI / 2), 4: giro(0, 0, 1, -PI / 2), 5: giro(1, 0, 0, -PI / 2), 2: giro(1, 0, 0, PI / 2) }; // giro que deja esa cara arriba
const quieto = matchMedia('(prefers-reduced-motion: reduce)');
const suave = (k) => { k = max(0, min(1, k)); return k * k * (3 - 2 * k); }, paso = (h) => floor(h / 0.1 + 0.5) * 0.1;
const ola = (x, z, t) => sin(z * 0.42 - t * 0.8 + x * 0.12 + sin(x * 0.1 + t * 0.13) * 1.1) * 0.6 + sin(x * 0.3 + z * 0.22 + t * 0.6) * 0.3;
const relieve = (c, h) => h > 0 ? mez(c, [1, 1, 1], min(0.5, h * 0.3)) : mez(c, [0, 0, 0.08], min(0.4, -h * 0.3)); // la cresta, más clara; el valle, más oscuro

export function createPortada(casa) {
  const cv = document.createElement('canvas'); cv.className = 'home-fondo'; cv.setAttribute('aria-hidden', 'true');
  let C; try { C = cubos(cv, 9000); } catch { return; } // sin gráfica se queda el tapete de la hoja de estilo
  casa.prepend(cv);
  const sitio = casa.querySelector('.home-dados'), hoja = casa.querySelector('.home-page');
  let t = 0, antes = 0, mide = 0, w = 0, h = 0, filas = [], medio = 6, hay = true, par = 0;
  // los dados ruedan por el hueco que deja la cabecera debajo de la frase
  function encaja() {
    w = innerWidth; h = innerHeight; const y0 = casa.scrollTop, q = sitio.getBoundingClientRect(), borde = hoja.getBoundingClientRect().top + y0, e = max(0.8, min(1.5, w / 390)) * max(1, w / 1600) * (q.height && q.height < 80 ? 0.9 : 1);
    hay = q.height > 0; const y = hay ? q.top + y0 + q.height / 2 : borde - 80 * e;
    C.vista(OJO, 34.8 * e, w / 2, y - 153 * e); medio = C.suelo(w, y)[0];
    const pie = w < 520 ? min(h, borde + 20) : h, z0 = floor((C.suelo(0, 0)[1] - 2) / S) * S, z1 = C.suelo(0, pie)[1] + 1; filas = []; // en el móvil, debajo del cuaderno no hace falta pintar
    for (let z = z0; z < z1; z += S) filas.push([z, ceil((C.ancho(z, -1) + 0.5) / S) * S]);
  }
  function dados() {
    const n = floor(t / CICLO), k = t % CICLO, lado = n % 2 ? 1 : -1, lejos = max(13, medio + 6);
    for (let i = 0; i < 5; i++) {
      const a = (k - i * 0.1) / 1.7, e = 1 - (1 - min(1, max(0, a))) ** 3, s = suave((k - 5.9 - i * 0.07) / 0.7);
      const x = (i - 2) * 1.75 + lado * (1 - e) * lejos - lado * s * (lejos + 2), z = FILA + (azar(i, n) - 0.5) * 0.5 + (1 - e) * (azar(i, n + 9) - 0.5) * 3, bote = a < 1 ? abs(sin(a * PI * 3)) * (1 - a) * 2 : 0;
      const q = por(giro(0, 1, 0, (azar(i, n + 3) - 0.5) * 0.5), por(giro(0, 0, 1, lado * ((1 - e) * 9 + s * 5)), por(giro(1, 0, 0, (1 - e) * 5), CARA[JUGADAS[n % 4][i]])));
      C.pon(x + 0.3, 0.1, z + 0.3, 1.3, 0.08, 1.3, SOMBRA); C.pon(x, 0.76 + bote, z, 1.3, 1.3, 1.3, CREMA, q, 1);
    }
  }
  function pinta(ahora) {
    requestAnimationFrame(pinta); const dt = min(0.05, (ahora - antes) / 1000);
    if (!casa.classList.contains('view-active') || document.documentElement.classList.contains('lite') && ++par % 2) return;
    antes = ahora; if ((mide -= dt) <= 0 || w !== innerWidth || h !== innerHeight) { mide = 0.4; encaja(); }
    t = quieto.matches ? 3 : t + dt; C.limpia();
    for (const [z, a] of filas) for (let x = -a; x < a; x += S) {
      const o = paso(ola(x + S / 2, z, t) * 0.42), plano = 1 - 0.75 * suave((z - 1.5) / 1.5); // por donde ruedan los dados, casi liso
      C.pon(x + S / 2, o * plano - 1, z, S, 2, S, relieve((floor((x + 60) / 1.5) + floor((z + 60) / 1.5)) % 2 ? V1 : V2, o));
    }
    if (hay) dados(); C.dibuja(V1);
  }
  requestAnimationFrame(pinta);
}
