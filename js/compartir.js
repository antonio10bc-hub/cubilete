// IMAGEN del resultado para mandarla al grupo: el tapete con sus dados arriba y, en la hoja de cuaderno, el podio y lo más sonado de la partida.
import { CATEGORIES, totalScore } from './rules.js';
import { lienzoDe } from './cabeza.js';

const W = 1080, H = 1350, INK = '#3d2b1f', DARK = '#2a1c12', RED = '#c2512f', TOP = 236;
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

// Lo más sonado, sacado de las cartillas
export function premios(players) {
  const L = [];
  const best = players.flatMap((p) => CATEGORIES.map((c) => ({ p, c, v: p.card[c.id] || 0 }))).reduce((a, b) => (b.v > (a?.v || 0) ? b : a), null);
  if (best) L.push({ t: 'Mejor jugada', name: best.p.name, s: `${best.c.name}, ${best.v}` });
  const ceros = players.map((p) => ({ p, n: Object.values(p.card).filter((v) => v === 0).length })).reduce((a, b) => (b.n > (a?.n || 0) ? b : a), null);
  if (ceros) L.push({ t: 'Más tachones', name: ceros.p.name, s: ceros.n });
  return L;
}

export async function podiumImage({ ranked, players, url }) { // ranked: de ranking(), en orden
  const cv = document.createElement('canvas'), g = cv.getContext('2d');
  cv.width = W; cv.height = H;
  const L = ranked.map(({ player, pos }) => ({ p: player, pos, pts: totalScore(player.card) })), prizes = premios(players);
  const first = L.filter((x) => x.pos === 1), title = players.length === 1 ? `¡${L[0].pts} puntos!` : first.length > 1 ? '¡Empate!' : `¡Gana ${first[0].p.name}!`;
  await Promise.all(['700 80px Fredoka', '800 30px Nunito', '400 40px "Gochi Hand"'].map((f) => document.fonts?.load(f).catch(() => {})));
  g.textAlign = 'center'; g.lineJoin = 'round'; g.imageSmoothingQuality = 'high';
  const FR = [700, 'Fredoka'], NU = [800, 'Nunito'], GO = [400, '"Gochi Hand"'];
  const fit = (t, [w, f], size, max = 1e4) => { do g.font = `${w} ${size}px ${f}`; while (g.measureText(t).width > max && (size -= 2) > 14); return g.measureText(t).width; };
  const text = (t, x, y, font, size, fill, max) => { fit(t, font, size, max); g.fillStyle = fill; g.fillText(t, x, y); };
  const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const tilt = (x, y, a, f) => { g.save(); g.translate(x, y); g.rotate(a); f(); g.restore(); };
  const logo = (t, y, size, fill, lw) => { fit(t, FR, size, W - 90); g.strokeStyle = '#4a2d18'; g.lineWidth = lw; for (const d of [9, 0]) g.strokeText(t, W / 2, y + d); g.fillStyle = fill; g.fillText(t, W / 2, y); };
  const dado = (x, y, a, s, v) => tilt(x, y, a, () => {
    box(-s / 2 + 7, -s / 2 + 10, s, s, 'rgba(20,60,44,.4)'); box(-s / 2, -s / 2, s, s, '#ecd6ab'); box(-s / 2 + 5, -s / 2 + 5, s - 10, s - 10, '#fffaf0');
    for (const k of PIPS[v]) { const q = s * (v === 1 ? 0.24 : 0.17); box(((k % 3) - 1) * s * 0.27 - q / 2, (Math.floor(k / 3) - 1) * s * 0.27 - q / 2, q, q, v === 1 ? '#e8503f' : '#3d2a26'); }
  });
  // tapete a cuadros
  box(0, 0, W, TOP, '#4fb287');
  for (let y = 0; y < TOP; y += 60) for (let x = 0; x < W; x += 60) if ((x + y) / 60 % 2) box(x, y, 60, 60, 'rgba(255,255,255,.09)');
  dado(110, 74, -0.25, 92, 5); dado(236, 52, 0.18, 74, 1); dado(970, 74, 0.24, 92, 6); dado(844, 52, -0.16, 74, 3);
  logo('Cubilete', 78, 62, '#fff', 16); logo(title, 188, 92, '#ffcf6e', 22);
  // hoja de cuaderno y cartulina con celo
  box(0, TOP, W, H - TOP, '#fbf6ea'); for (let y = TOP + 50; y < H; y += 50) box(0, y, W, 2, 'rgba(120,160,200,.26)');
  const py = H - 74 - Math.ceil(prizes.length / 2) * 118, cy = TOP + 44, ch = py - 30 - cy, cx = 46, cw = W - 92;
  box(cx + 14, cy + 18, cw, ch, '#dcc6a0'); box(cx + 7, cy + 9, cw, ch, '#ece0c8'); box(cx, cy, cw, ch, '#fffdf7'); tilt(cx + 130, cy, -0.08, () => box(-95, -22, 190, 44, 'rgba(255,226,140,.85)'));
  const P = L.slice(0, 3), order = P.length === 3 ? [P[1], P[0], P[2]] : P, gap = 20, bw = 294, lid = 84, base = cy + ch - 28, x0 = (W - order.length * bw - (order.length - 1) * gap) / 2, room = base - cy - 262;
  order.forEach(({ p, pos, pts }, i) => {
    const h = Math.max(250, room * [1, 0.76, 0.58][pos - 1]), x = x0 + i * (bw + gap), y = base - h, m = x + bw / 2;
    box(x, y, bw, h, DARK); box(x + 6, y + 6, bw - 12, h - 12, p.color); g.save(); g.beginPath(); g.rect(x + 6, y + 6, bw - 12, h - 12); g.clip();
    for (let a = y + lid + 48; a < base; a += 48) box(x, a, bw, 5, 'rgba(255,255,255,.16)'); for (let a = x + 54; a < x + bw; a += 48) box(a, y, 5, h, 'rgba(255,255,255,.13)');
    box(x, y, bw, lid, ['#ffc93c', '#d3dce4', '#dd9458'][pos - 1]); box(x, y + 6, bw, 11, 'rgba(255,255,255,.55)'); box(x, y + lid, bw, 6, DARK); box(x + bw - 26, y, 26, h, 'rgba(50,25,10,.18)'); g.restore();
    text(pos, m, y + 64, FR, 54, DARK); g.lineWidth = 12; g.strokeStyle = 'rgba(255,255,255,.75)'; fit(pts, FR, 104); g.strokeText(pts, m, y + lid + 108); text(pts, m, y + lid + 108, FR, 104, DARK); text('puntos', m, y + lid + 146, NU, 30, DARK);
    tilt(m, y - 52, i % 2 ? -0.03 : 0.03, () => { const w = fit(p.name, FR, 50, bw - 44) + 40; box(-w / 2 + 5, -30, w, 72, 'rgba(90,60,30,.35)'); box(-w / 2, -36, w, 72, '#fff6c9'); box(-w / 2, 26, w, 10, p.color); g.fillStyle = DARK; g.fillText(p.name, 0, 14); });
    const cara = lienzoDe(p), an = pos === 1 ? 156 : 130;
    if (cara) g.drawImage(cara, m - an / 2, y - 88 - an, an, an);
  });
  prizes.forEach((a, i) => {
    const x = cx + (prizes.length % 2 && i === prizes.length - 1 ? 250 : (i % 2) * 500), y = py + Math.floor(i / 2) * 118 + 14;
    box(x + 4, y + 6, 488, 94, 'rgba(90,60,30,.35)'); box(x, y, 488, 94, '#fff6c9'); tilt(x + 244, y, -0.05, () => box(-46, -11, 92, 22, 'rgba(170,215,240,.9)'));
    text(a.t, x + 244, y + 48, GO, 42, RED, 450); text(`${a.name} · ${a.s}`, x + 244, y + 79, NU, 28, INK, 450);
  });
  text(url, W / 2, H - 24, FR, 32, INK);
  return new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('sin imagen'))), 'image/png'));
}

// 'shared' | 'saved' | 'cancel'. La imagen llega ya hecha: los móviles solo dejan compartir justo después del toque
export async function shareImage(blob, text, url) {
  const file = new File([blob], 'cubilete-podio.png', { type: 'image/png' }), data = { files: [file], text: `${text} ${url}` };
  if (navigator.canShare?.(data)) { try { await navigator.share(data); return 'shared'; } catch (e) { if (e?.name === 'AbortError') return 'cancel'; } }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = file.name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'saved';
}
