import { CATEGORIES, CAT_BY_ID, DICE, MAX_ROUNDS, ROLLS_PER_TURN, UPPER_BONUS, bestHand, hasBonus, ranking, UPPER_TARGET, rollDie, scoreFor, totalScore, upperSum } from './rules.js';
import { chooseCategory, chooseReroll } from './bot.js';
import { createDiceTray } from './dice3d.js';
import { sound } from './audio.js';
import { createHelp } from './ayuda.js';

const SAVE_KEY = 'cubilete:v1';
const MAX_PLAYERS = 8;
const COLORS = ['#e8604c', '#4c8de8', '#5bb35b', '#e8b84c', '#a66be0', '#e86fb0', '#3cb8b0', '#8a6a4e'];
const BOT_NAMES = ['Dadobot', 'Tahúr', 'Máquina', 'Cubi-9', 'Tía Seis', 'Farolero', 'Chispas', 'Robocubo']; // cortos: caben en media fila
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---------- Estado (se guarda en el móvil para sobrevivir a recargas) ----------
let S = load() || { phase: 'lobby', players: [], rounds: 3 };
let busy = false;      // animación o bot en marcha: no se aceptan toques
let botToken = 0;      // invalida un bot en curso si se sale de la partida
let rollToken = 0;     // lo mismo con una tirada a medias

function load() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return null; }
}
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* sin espacio: da igual */ }
}

const current = () => S.players[S.turn];

// ---------- Utilidades de UI ----------
function dieHTML(v, i, extra = '') {
  if (!v) return `<div class="die blank ${extra}" data-i="${i}"></div>`;
  const cells = Array.from({ length: 9 }, (_, k) => (PIPS[v].includes(k) ? '<span class="pip"></span>' : '<span></span>')).join('');
  return `<div class="die ${extra}" data-v="${v}" data-i="${i}">${cells}</div>`;
}
document.querySelectorAll('.brand-dice .die').forEach((el) => { el.outerHTML = dieHTML(+el.dataset.v, 0, 'die-sm'); });

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
}

// ---------- Ajustes (sonido) ----------
for (const [id, isOn, set] of [['opt-music', () => sound.isMusicOn(), (on) => sound.setMusic(on)], ['opt-sfx', () => sound.isSfxOn(), (on) => sound.setSfx(on)]]) {
  $(id).checked = isOn();
  $(id).addEventListener('change', (e) => {
    const on = e.target.checked;
    if (!on) sound.playToggle(false); // antes de apagarlo, para que se oiga
    set(on);
    if (on) sound.playToggle(true);
  });
}
// Con una ventana encima, la música se aparta
function openSettings(open) {
  if ($('settings').hidden === !open) return;
  $('settings').hidden = !open;
  if (open) sound.playModalOpen(); else sound.playModalClose();
  sound.setMusicMuffled(open);
}
document.querySelectorAll('[data-settings]').forEach((b) => b.addEventListener('click', () => openSettings(true)));
$('btn-settings-close').addEventListener('click', () => openSettings(false));
$('settings').addEventListener('click', (e) => { if (e.target.id === 'settings') openSettings(false); });

// ---------- Cómo se juega: capturas reales en img/ayuda; x, y = dónde se toca, en % ----------
const help = createHelp($('info'), [
  { img: 'img/ayuda/tira.webp', t: 'Tira los dados', x: 50, y: 35 },
  { img: 'img/ayuda/relanza.webp', t: 'Repite los que quieras', x: 50, y: 37 },
  { img: 'img/ayuda/apunta.webp', t: 'Apunta tu jugada', x: 72, y: 34 },
  { img: 'img/ayuda/pasa.webp', t: 'Pasa el móvil', x: 50, y: 62 },
  { img: 'img/ayuda/gana.webp', t: '¡Gana quien más sume!' },
], {
  onOpen() { sound.playModalOpen(); sound.setMusicMuffled(true); scheduleCTA(); },
  onClose() { sound.playModalClose(); sound.setMusicMuffled(false); scheduleCTA(); },
  onStep() { sound.playOptionSelect(); },
});
$('btn-info').addEventListener('click', () => help.open());

const syncMusic = () => sound.setMusicTrack({ lobby: 'lobby', game: 'game', over: 'final' }[S.phase]);

function showView(name) {
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('view-active', v.id === `view-${name}`));
  document.querySelector('meta[name="theme-color"]').content = name === 'lobby' ? '#4a8f5b' : '#fbf6ea';
  syncMusic();
  keepAwake();
}

// La pantalla no se apaga durante la partida (el sistema suelta el bloqueo al salir de la app)
let awake = null;
async function keepAwake() {
  const want = S.phase === 'game' && !document.hidden;
  try {
    if (want && (!awake || awake.released)) awake = await navigator.wakeLock?.request('screen');
    else if (!want && awake) { const a = awake; awake = null; await a.release(); }
  } catch { /* batería baja o navegador sin bloqueo */ }
}
document.addEventListener('visibilitychange', keepAwake);

// ==================== LOBBY ====================
function renderLobby() {
  scheduleCTA();
  const list = $('player-list');
  list.innerHTML = S.players.length
    ? S.players.map((p, i) => `
      <li class="player-row" style="--c:${p.color}">
        <input data-name="${i}" value="${esc(p.name)}" placeholder="${esc(p.name)}" maxlength="14" spellcheck="false" autocomplete="off" enterkeyhint="done" aria-label="Nombre" ${p.bot ? 'readonly tabindex="-1"' : ''} />
        ${p.bot ? '<span class="tag">Bot</span>' : ''}
        <button class="rm" type="button" data-rm="${i}" aria-label="Quitar a ${esc(p.name)}">✕</button>
      </li>`).join('')
    : '<li class="empty">Añade a los que vais a jugar</li>';
  $('player-count').textContent = S.players.length;
  $('rounds-value').textContent = S.rounds;
  document.querySelectorAll('[data-rounds]').forEach((b) => b.classList.toggle('on', +b.dataset.rounds === S.rounds));
  document.querySelectorAll('[data-step]').forEach((b) => { b.disabled = b.dataset.step < 0 ? S.rounds <= 1 : S.rounds >= MAX_ROUNDS; });
  const full = S.players.length >= MAX_PLAYERS;
  $('btn-add-player').disabled = full;
  $('btn-add-bot').disabled = full;
  $('btn-start').disabled = !S.players.length;
}

// «Jugador N» según cuántos sois, sin repetir; vale hasta que se escribe el nombre
const DEFAULT_NAME = /^Jugador \d+$/;
function freeName() {
  let n = S.players.filter((p) => !p.bot).length + 1;
  while (S.players.some((p) => p.name === `Jugador ${n}`)) n += 1;
  return `Jugador ${n}`;
}

function freeColor() {
  return COLORS.find((c) => !S.players.some((p) => p.color === c)) || COLORS[S.players.length % COLORS.length];
}

function addPlayer(name, bot = false) {
  if (S.players.length >= MAX_PLAYERS) return;
  S.players.push({ id: Math.random().toString(36).slice(2, 9), name, bot, color: freeColor(), card: {} });
  sound.join(bot);
  save();
  renderLobby();
  $('player-list').scrollTop = $('player-list').scrollHeight; // que se vea al que acaba de entrar
}

// Entra ya con el teclado abierto en su nombre; si no se escribe nada, se queda «Jugador N»
$('btn-add-player').addEventListener('click', () => {
  addPlayer(freeName());
  $('player-list').querySelector('li:last-child input')?.focus();
});

$('btn-add-bot').addEventListener('click', () => {
  const taken = new Set(S.players.map((p) => p.name));
  const free = BOT_NAMES.filter((n) => !taken.has(n));
  addPlayer(free.length ? free[Math.floor(Math.random() * free.length)] : `Bot ${S.players.length + 1}`, true);
});

$('player-list').addEventListener('click', (e) => {
  const rm = e.target.closest('[data-rm]');
  if (!rm) return;
  S.players.splice(+rm.dataset.rm, 1);
  sound.leave();
  save();
  renderLobby();
});
const rowPlayer = (e) => S.players[e.target.dataset.name];
$('player-list').addEventListener('input', (e) => {
  const p = rowPlayer(e);
  if (!p) return;
  p.name = e.target.value.trim() || e.target.placeholder;
  save();
});
$('player-list').addEventListener('focusin', (e) => {
  const p = rowPlayer(e);
  if (p && DEFAULT_NAME.test(p.name)) e.target.value = '';
});
$('player-list').addEventListener('focusout', (e) => {
  const p = rowPlayer(e);
  if (p) e.target.value = p.name;
});
$('player-list').addEventListener('keydown', (e) => { if (e.key === 'Enter' && rowPlayer(e)) e.target.blur(); });

function setRounds(n) {
  S.rounds = Math.max(1, Math.min(MAX_ROUNDS, n));
  sound.rounds(S.rounds);
  save();
  renderLobby();
}
document.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => setRounds(S.rounds + +b.dataset.step)));
$('rounds-chips').addEventListener('click', (e) => {
  const b = e.target.closest('[data-rounds]');
  if (b) setRounds(+b.dataset.rounds);
});

$('btn-start').addEventListener('click', () => {
  if (S.players.length) startGame();
});

// ==================== PARTIDA ====================
function startGame() {
  sound.start();
  S.players.forEach((p) => { p.card = {}; });
  Object.assign(S, { phase: 'game', round: 1, turn: 0 });
  resetTurn();
  save();
  showView('game');
  beginTurn();
}

function resetTurn() {
  Object.assign(S, { dice: Array(DICE).fill(0), rollsUsed: 0, reroll: [], picked: null, pending: null });
}

// Cada turno empieza con "pasa el móvil", salvo los bots y si solo juega una persona
function beginTurn() {
  dice.place(S.dice);
  renderGame();
  const p = current();
  if (p.bot) { $('handoff').hidden = true; playBot(); return; }
  const humans = S.players.filter((x) => !x.bot).length;
  if (humans === 1) { $('handoff').hidden = true; if (S.players.length > 1) sound.myTurn(); return; }
  $('handoff-name').textContent = p.name;
  $('handoff-name').style.color = p.color;
  $('handoff-sub').textContent = `Ronda ${S.round} de ${S.rounds} · llevas ${totalScore(p.card)} puntos`;
  $('handoff').hidden = false;
  sound.pass();
}

$('btn-handoff').addEventListener('click', () => {
  sound.playConfirm();
  $('handoff').hidden = true;
});

function renderGame() {
  scheduleCTA();
  const p = current();
  $('round-now').textContent = S.round;
  $('round-total').textContent = S.rounds;
  renderRotor();

  dice.setSelected(S.reroll);
  dice.setHint(p.bot || busy || S.rollsUsed >= ROLLS_PER_TURN ? '' : 'Lanzar dados');
  $('tray').classList.toggle('locked', busy || p.bot || S.rollsUsed === 0 || S.rollsUsed >= ROLLS_PER_TURN);
  $('roll-pips').innerHTML = Array.from({ length: ROLLS_PER_TURN }, (_, k) => `<i class="${k < S.rollsUsed ? 'used' : ''}"></i>`).join('');
  const left = ROLLS_PER_TURN - S.rollsUsed;
  $('tray-hint').textContent = p.bot ? 'El bot está pensando…'
    : S.rollsUsed === 0 ? 'Toca el tapete o arrastra para apuntar'
      : S.picked ? 'Pulsa Apuntar para pasar el turno'
        : left === 0 ? 'Elige casilla en la cartilla'
          : S.reroll.length ? `Toca o arrastra el tapete para relanzar · quedan ${left}`
            : `Toca dados para relanzar o elige casilla · quedan ${left}`;

  renderSheet(p);
  renderActions(p);
}

// Carrusel de turnos: anterior · actual · siguiente. Rota al pasar turno.
let lastRotorKey = '';
function renderRotor() {
  const n = S.players.length;
  const first = S.round === 1 && S.turn === 0;
  const slot = (i, cls) => {
    if (i == null) return `<div class="rs ${cls} empty-slot"></div>`;
    const x = S.players[i];
    const lbl = cls === 'prev' ? 'Ha jugado' : cls === 'next' ? 'Siguiente' : 'Turno de';
    return `<div class="rs ${cls}" style="--pc:${x.color}"><span class="rl"><span>${lbl}</span><b>${totalScore(x.card)} pts</b></span><span class="rn ${x.name.length > 8 ? 'long' : ''}">${esc(x.name)}${cls === 'cur' && x.bot ? '<span class="tag">bot</span>' : ''}</span></div>`;
  };
  const prev = n > 1 && !first ? (S.turn - 1 + n) % n : null;
  const next = n > 1 ? (S.turn + 1) % n : null;
  const rotor = $('rotor');
  const html = slot(prev, 'prev') + slot(S.turn, 'cur') + slot(next, 'next');
  rotor.classList.toggle('solo', n === 1);
  if (html === rotor.dataset.html) return; // no re-crear nodos: reiniciaría la animación
  rotor.dataset.html = html;
  rotor.innerHTML = html;
  const key = `${S.round}-${S.turn}`;
  if (lastRotorKey && key !== lastRotorKey) {
    rotor.classList.remove('spin');
    void rotor.offsetWidth;
    rotor.classList.add('spin');
  }
  lastRotorKey = key;
}

function renderSheet(p) {
  const hasDice = S.rollsUsed > 0;
  const cell = (c) => {
    const used = p.card[c.id] != null;
    const pts = used ? p.card[c.id] : hasDice ? scoreFor(c.id, S.dice) : '';
    const cls = used ? `used ${p.card[c.id] === 0 ? 'scratched' : ''}` : hasDice ? (pts > 0 ? 'can' : 'zero') : '';
    const picked = S.picked === c.id ? 'picked' : '';
    const dis = used || !hasDice || busy || p.bot ? 'disabled' : '';
    return `<button class="cell ${cls} ${picked}" data-cat="${c.id}" ${dis}><span class="nm">${c.name}<small>${c.hint}</small></span><span class="pt">${pts}</span></button>`;
  };
  const up = upperSum(p.card);
  const half = Math.ceil(CATEGORIES.length / 2); // dos columnas iguales
  $('sheet').innerHTML = `
    <div class="sheet-col">${CATEGORIES.slice(0, half).map(cell).join('')}</div>
    <div class="sheet-col">${CATEGORIES.slice(half).map(cell).join('')}</div>
    <div class="sheet-foot">${hasBonus(S.rounds) ? `<span>Números ${up}/${UPPER_TARGET} → +${UPPER_BONUS}${up >= UPPER_TARGET ? ' ✓' : ''}</span>` : '<span></span>'}<span>Total <b>${totalScore(p.card)}</b></span></div>`;
}

function renderActions(p) {
  const rollBtn = $('btn-roll');
  const nextBtn = $('btn-next');
  const lock = busy || p.bot;
  rollBtn.textContent = S.rollsUsed === 0 ? 'Tirar' : `Relanzar ${S.reroll.length}`;
  rollBtn.disabled = lock || S.rollsUsed >= ROLLS_PER_TURN || (S.rollsUsed > 0 && !S.reroll.length);
  nextBtn.disabled = lock || !S.picked;
  if (S.picked) nextBtn.textContent = `Apuntar ${scoreFor(S.picked, S.dice)} ▸`;
  // Cada botón solo se ve cuando sirve; el hueco se mantiene para que nada salte
  rollBtn.hidden = rollBtn.disabled;
  nextBtn.hidden = nextBtn.disabled;
}

// vec: lanzamiento con tirachinas {x, y, vx, vy}; null = lanzamiento normal
async function roll(vec = null) {
  const p = current();
  if (busy || S.rollsUsed >= ROLLS_PER_TURN) return;
  const idx = S.rollsUsed === 0 ? [...Array(DICE).keys()] : [...S.reroll].sort((a, b) => a - b);
  if (!idx.length) return;
  busy = true;
  S.picked = null;
  sound.roll();
  renderGame();
  const values = idx.map(() => rollDie());
  const after = S.dice.map((v, i) => (idx.includes(i) ? values[idx.indexOf(i)] : v));
  // El resultado se guarda ya: recargar con los dados rodando no da otra tirada
  S.pending = after;
  save();
  const token = ++rollToken;
  await dice.launch(idx, values, vec, after);
  if (token !== rollToken) return; // se ha salido de la partida
  applyPending();
  busy = false;
  save();
  renderGame();
  const hand = bestHand(S.dice);
  if (hand) { dice.highlight(...hand); sound.hand(hand[0]); }
  if (!p.bot && S.rollsUsed >= ROLLS_PER_TURN) toast('Última tirada: elige casilla');
}

function applyPending() {
  if (!S.pending) return;
  Object.assign(S, { dice: S.pending, rollsUsed: S.rollsUsed + 1, reroll: [], pending: null });
}

$('btn-roll').addEventListener('click', () => roll());

// Tapete: toque = lanzar (o marcar un dado para relanzar); mantener y arrastrar = tirachinas
const canTouch = () => S.phase === 'game' && !busy && !current().bot && $('handoff').hidden && S.rollsUsed < ROLLS_PER_TURN;
const dice = createDiceTray($('tray'), {
  canTap: canTouch,
  canAim: () => canTouch() && (S.rollsUsed === 0 || S.reroll.length > 0),
  onDieTap: (i) => {
    if (S.rollsUsed === 0) { roll(); return; }
    S.reroll = S.reroll.includes(i) ? S.reroll.filter((x) => x !== i) : [...S.reroll, i];
    sound.dieTap(S.reroll.includes(i));
    dice.clearHighlight();
    save();
    renderGame();
  },
  onLaunch: (vec) => {
    if (S.rollsUsed === 0 || S.reroll.length) roll(vec);
    else { sound.playError(); toast('Toca los dados que quieras relanzar'); }
  },
  onBump: (kind, force, pan) => sound.bump(kind, force, pan),
  onSettle: () => sound.settle(),
});

$('sheet').addEventListener('click', (e) => {
  const c = e.target.closest('[data-cat]');
  if (!c || c.disabled) return;
  S.picked = S.picked === c.dataset.cat ? null : c.dataset.cat;
  if (S.picked) sound.playOptionSelect(); else sound.playToggle(false);
  save();
  renderGame();
});

$('btn-next').addEventListener('click', () => commit());

function commit() {
  const p = current();
  if (!S.picked || p.card[S.picked] != null) return;
  const pts = scoreFor(S.picked, S.dice);
  p.card[S.picked] = pts;
  sound.write(pts);
  toast(`${p.name}: ${CAT_BY_ID[S.picked].name} ${pts ? `+${pts}` : 'tachado'}`);
  S.turn += 1;
  if (S.turn >= S.players.length) { S.turn = 0; S.round += 1; }
  resetTurn();
  if (S.round > S.rounds) { S.phase = 'over'; save(); showFinal(); return; }
  save();
  beginTurn();
}

async function playBot() {
  const token = ++botToken;
  const alive = () => token === botToken && S.phase === 'game';
  await wait(700);
  if (!alive()) return;
  if (S.rollsUsed === 0) await roll(); // si se recargó a mitad de su turno, sigue con los dados que tenía
  while (alive() && S.rollsUsed < ROLLS_PER_TURN) {
    await wait(750);
    const re = chooseReroll(current().card, S.dice);
    if (!re.length || !alive()) break;
    S.reroll = re;
    renderGame();
    await wait(650);
    if (!alive()) return;
    await roll();
  }
  await wait(600);
  if (!alive()) return;
  S.picked = chooseCategory(current().card, S.dice);
  renderGame();
  await wait(1000);
  if (alive()) commit();
}

// Doble toque para salir (confirm() no funciona en todos los navegadores embebidos)
let quitArmed = 0;
$('btn-quit').addEventListener('click', () => {
  const btn = $('btn-quit');
  if (Date.now() - quitArmed > 2500) {
    quitArmed = Date.now();
    btn.textContent = '¿Seguro? Toca otra vez';
    setTimeout(() => { btn.textContent = '✕ Salir'; }, 2500);
    return;
  }
  quitArmed = 0;
  sound.playBack();
  btn.textContent = '✕ Salir';
  botToken += 1;
  rollToken += 1;
  busy = false;
  resetTurn();
  dice.place(S.dice);
  S.phase = 'lobby';
  save();
  $('handoff').hidden = true;
  showView('lobby');
  renderLobby();
});

// ==================== TABLA Y FINAL ====================
function tableHTML() {
  const head = `<tr><th></th>${S.players.map((p) => `<th style="color:${p.color}">${esc(p.name)}</th>`).join('')}</tr>`;
  const rows = CATEGORIES.map((c) => `<tr><td>${c.name}</td>${S.players.map((p) => {
    const v = p.card[c.id];
    return `<td class="${v === 0 ? 'x' : ''}">${v == null ? '·' : v === 0 ? '✕' : v}</td>`;
  }).join('')}</tr>`).join('');
  const bonus = hasBonus(S.rounds) ? `<tr><td>Bonus +${UPPER_BONUS}</td>${S.players.map((p) => `<td>${upperSum(p.card) >= UPPER_TARGET ? UPPER_BONUS : '·'}</td>`).join('')}</tr>` : '';
  const tot = `<tr class="tot"><td>Total</td>${S.players.map((p) => `<td>${totalScore(p.card)}</td>`).join('')}</tr>`;
  return head + rows + bonus + tot;
}

function openTable(final) {
  scheduleCTA();
  $('table-title').textContent = final ? 'Fin de la partida' : 'Puntuaciones';
  $('score-table').innerHTML = tableHTML();
  if (final) {
    const ranked = ranking(S.players);
    const winners = ranked.filter((r) => r.pos === 1);
    if (S.players.length > 1) $('table-title').textContent = winners.length > 1 ? 'Empate' : `Gana ${winners[0].player.name}`;
    $('podium').innerHTML = ranked.map(({ player: p, pos }) => `
      <div class="pl ${pos === 1 ? 'first' : ''}"><span class="pos">${pos}º</span><span class="dot" style="background:${p.color}"></span><span class="nm">${esc(p.name)}</span><span class="pts">${totalScore(p.card)}</span></div>`).join('');
    $('table-actions').innerHTML = `
      <button class="btn btn-gold btn-big" data-act="again">Revancha</button>
      <button class="btn btn-warm" data-act="lobby">Volver al lobby</button>`;
  } else {
    $('podium').innerHTML = '';
    $('table-actions').innerHTML = '<button class="btn btn-warm" data-act="close">Cerrar</button>';
  }
  $('table-overlay').hidden = false;
  if (final) sound.victory(); else sound.playModalOpen();
  $('table-body').scrollTop = 0;
}

function showFinal() {
  syncMusic();
  keepAwake();
  renderGame();
  openTable(true);
}

$('btn-table').addEventListener('click', () => openTable(false));
$('table-actions').addEventListener('click', (e) => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (!act) return;
  $('table-overlay').hidden = true;
  if (act === 'close') sound.playModalClose();
  if (act === 'lobby') sound.playBack();
  if (act === 'again') startGame();
  if (act === 'lobby') { S.phase = 'lobby'; save(); showView('lobby'); renderLobby(); }
});
$('table-overlay').addEventListener('click', (e) => {
  if (e.target.id === 'table-overlay' && S.phase === 'game') { $('table-overlay').hidden = true; sound.playModalClose(); }
});

// ==================== LLAMADAS A LA ACCIÓN ====================
// Si el jugador se queda quieto, se resalta lo siguiente que tiene que hacer.
const CTA_DELAY = 1800;
let ctaTimer;
function clearCTA() {
  document.querySelectorAll('.cta, .cta-soft').forEach((e) => e.classList.remove('cta', 'cta-soft'));
  $('tray').classList.remove('cta-throw', 'cta-dice');
}
function scheduleCTA() {
  clearCTA();
  clearTimeout(ctaTimer);
  ctaTimer = setTimeout(() => ctaTargets().forEach(([el, cls = 'cta']) => el?.classList.add(cls)), CTA_DELAY);
}
function ctaTargets() {
  if (!$('settings').hidden || !$('info').hidden) return [];
  if (!$('table-overlay').hidden) return S.phase === 'over' ? [[document.querySelector('[data-act="again"]')]] : [];
  if (!$('handoff').hidden) return [[$('btn-handoff')]];
  if (S.phase === 'lobby') return S.players.length ? [[$('btn-start')]] : [[$('btn-add-player')], [$('btn-add-bot')]];
  if (S.phase !== 'game' || busy || current().bot) return [];
  if (S.picked) return [[$('btn-next')]];
  if (S.rollsUsed === 0) return [[$('tray'), 'cta-throw']];
  if (S.reroll.length) return [[$('tray'), 'cta-throw'], [$('btn-roll')]];
  // Casilla que más puntúa ahora mismo
  const cells = [...document.querySelectorAll('#sheet .cell:not([disabled])')];
  const best = cells.reduce((b, c) => (+c.querySelector('.pt').textContent > +(b?.querySelector('.pt').textContent ?? -1) ? c : b), null);
  if (S.rollsUsed < ROLLS_PER_TURN) return [[$('tray'), 'cta-dice'], [$('sheet')], [best]];
  return [[$('sheet')], ...cells.map((c) => [c, c === best ? 'cta' : 'cta-soft'])];
}
document.addEventListener('pointerdown', scheduleCTA, true);
document.addEventListener('input', scheduleCTA, true);

// ==================== ARRANQUE ====================
renderLobby();
syncMusic();
if (S.phase === 'game') { applyPending(); save(); } // recargó con los dados rodando
if (S.phase === 'game') {
  showView('game');
  if (current().bot) beginTurn(); else if (S.rollsUsed === 0) beginTurn(); else { dice.place(S.dice); renderGame(); }
} else if (S.phase === 'over') {
  showView('game');
  showFinal();
}

// Volver a Sobremesa sale de la app: hace falta un segundo toque para confirmarlo
document.querySelectorAll('.home-link').forEach((link) => {
  const label = link.querySelector('span');
  const text = label.textContent;
  let timer;
  const disarm = () => { delete link.dataset.armed; label.textContent = text; };
  link.addEventListener('click', (e) => {
    clearTimeout(timer);
    if (link.dataset.armed) { timer = setTimeout(disarm, 300); return; }
    e.preventDefault();
    e.stopPropagation();
    link.dataset.armed = '1';
    label.textContent = '¿Salir? Toca otra vez';
    timer = setTimeout(disarm, 3500);
  });
});

// Juego sin conexión (sw.js)
if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
