import { CATEGORIES, CAT_BY_ID, DICE, MAX_ROUNDS, ROLLS_PER_TURN, UPPER_BONUS, bestHand, hasBonus, ranking, UPPER_TARGET, rollDie, scoreFor, totalScore, upperSum } from './rules.js';
import { chooseCategory, chooseReroll } from './bot.js';
import { createDiceTray } from './dice3d.js';
import { sound } from './audio.js';
import { createHelp } from './ayuda.js';
import * as Room from './room.js';
import { MAX as MAX_PLAYERS, MIN as MIN_ONLINE, COLORS, TINTES, cleanCode, cleanName, freeBotName, freeColor, rollAction, seated, viste } from './sala.js';
import { cab, marca, rico } from './cabeza.js';
import { cara, DICE as CARITAS } from './caras.js';
import { createEditor } from './editor.js';
import { createMano } from './mano.js';
import { podiumImage, shareImage } from './compartir.js';
import { V } from './version.js';

const SAVE_KEY = 'cubilete:v1';
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---------- Estado (se guarda en el móvil para sobrevivir a recargas) ----------
// S es la partida que se ve: la de este móvil (local) o, en una sala, la copia de la sala tal como va en pantalla (S.net)
const local = load() || { phase: 'lobby', players: [], rounds: 3 };
let S = local;
let view = 'home';
let late = false;      // ha llegado algo de la sala con los dados aún rodando
let busy = false;      // animación o bot en marcha: no se aceptan toques
let botToken = 0;      // invalida un bot en curso si se sale de la partida
let rollToken = 0;     // lo mismo con una tirada a medias

function load() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return null; }
}
function save() {
  if (S.net) return; // la sala la guarda room.js
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* sin espacio: da igual */ }
}

const current = () => S.players[S.turn];
// Turno que no se maneja desde aquí: bots y, en una sala, los demás
const locked = () => (S.net ? current().id !== Room.S.id || S.auto : current().bot);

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
  t.innerHTML = rico(msg);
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
  if (open) { renderSettings(); $('settings').querySelector('.settings-in').scrollTop = 0; }
  if (open) sound.playModalOpen(); else sound.playModalClose();
  sound.setMusicMuffled(open);
}
document.querySelectorAll('[data-settings]').forEach((b) => b.addEventListener('click', () => openSettings(true)));
$('btn-settings-close').addEventListener('click', () => openSettings(false));
$('settings').addEventListener('click', (e) => { if (e.target.id === 'settings') openSettings(false); });

// ---------- Cómo se juega: capturas reales en img/ayuda; x, y = dónde se toca, en % ----------
const help = createHelp($('info'), () => [
  ...(view === 'home' || S.net ? [{ img: 'img/ayuda/sala.webp', t: 'Crea sala e invita', x: 28, y: 58 }] : []),
  { img: 'img/ayuda/tira.webp', t: 'Tira los dados', x: 50, y: 34 },
  { img: 'img/ayuda/relanza.webp', t: 'Repite los que quieras', x: 50, y: 37 },
  { img: 'img/ayuda/apunta.webp', t: 'Apunta tu jugada', x: 72, y: 50 },
  ...(view !== 'home' && !S.net ? [{ img: 'img/ayuda/pasa.webp', t: 'Pasa el móvil', x: 50, y: 77 }] : []),
  { img: 'img/ayuda/gana.webp', t: '¡Gana quien más sume!' },
], {
  onOpen() { sound.playModalOpen(); sound.setMusicMuffled(true); scheduleCTA(); },
  onClose() { sound.playModalClose(); sound.setMusicMuffled(false); scheduleCTA(); },
  onStep() { sound.playOptionSelect(); },
});
document.querySelectorAll('[data-info]').forEach((b) => b.addEventListener('click', () => help.open()));

const syncMusic = () => sound.setMusicTrack(view !== 'game' ? 'lobby' : { lobby: 'lobby', game: 'game', over: 'final' }[S.phase]);

function showView(name) {
  view = name;
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('view-active', v.id === `view-${name}`));
  document.querySelector('meta[name="theme-color"]').content = name === 'game' ? '#fbf6ea' : '#4a8f5b';
  syncMusic();
  keepAwake();
}

// ---------- Móviles justos: sin los efectos que obligan a repintar (css, .lite). Se nota tirando los dados y se recuerda una semana ----------
const LITE = 'cubilete.lite';
let slowRolls = 0;
function goLite() {
  document.documentElement.classList.add('lite');
  try { localStorage.setItem(LITE, Date.now()); } catch { /* da igual */ }
}
try { if (/[?&]lite=1/.test(location.search) || Date.now() - localStorage.getItem(LITE) < 6048e5) document.documentElement.classList.add('lite'); } catch { /* da igual */ }

// La pantalla no se apaga durante la partida (el sistema suelta el bloqueo al salir de la app)
let awake = null;
async function keepAwake() {
  const want = (S.net || (view === 'game' && S.phase === 'game')) && !document.hidden; // también en la sala: si se apaga el anfitrión, se corta
  try {
    if (want && (!awake || awake.released)) awake = await navigator.wakeLock?.request('screen');
    else if (!want && awake) { const a = awake; awake = null; await a.release(); }
  } catch { /* batería baja o navegador sin bloqueo */ }
}
document.addEventListener('visibilitychange', keepAwake);

// ==================== LOBBY ====================
const CROWN = '<svg viewBox="0 0 24 18" aria-hidden="true"><path d="M2 16V4l6 5 4-8 4 8 6-5v12z" fill="#ffcf6e" stroke="#3d2b1f" stroke-width="2" stroke-linejoin="round"/></svg>';
const wins = (n) => (n > 0 ? `<i class="wins" aria-label="${n} ${n === 1 ? 'victoria' : 'victorias'}">${CROWN}${n}</i>` : '');

// Hasta que se abre una vez, un aviso dice que el personaje se puede cambiar
const PJ_SEEN = 'cubilete.personaje';
let pjSeen = false;
try { pjSeen = !!localStorage.getItem(PJ_SEEN); } catch { /* da igual */ }

function playerRow(p, i) {
  const mine = S.net && p.id === Room.S.id;
  const edit = S.net ? mine : !p.bot;
  const tag = p.bot ? 'Bot' : S.net && p.id === Room.S.hostId ? 'Anfitrión' : S.net && !p.on ? 'Sin red' : '';
  const canRemove = !S.net || (Room.S.host && !mine);
  const tip = edit && !pjSeen && i === S.players.findIndex((q) => (S.net ? q.id === Room.S.id : !q.bot));
  return `
      <li class="player-row ${mine ? 'mine' : ''} ${tip ? 'nuevo' : ''} ${S.net && !p.on && !p.bot ? 'off' : ''}" style="--c:${p.color}">
        ${edit ? `<button class="cara-b" type="button" data-pj="${i}" aria-label="${mine ? 'Cambiar tu personaje' : `Cambiar el personaje de ${esc(p.name)}`}">${cab(p)}</button>` : cab(p)}
        <input data-name="${i}" value="${esc(p.name)}" placeholder="${esc(p.name)}" maxlength="14" spellcheck="false" autocomplete="off" enterkeyhint="done" aria-label="${mine ? 'Tu nombre' : 'Nombre'}" ${edit ? '' : 'readonly tabindex="-1"'} />
        ${S.net ? wins(p.wins) : ''}${tag ? `<span class="tag">${tag}</span>` : ''}
        ${canRemove ? `<button class="rm" type="button" data-rm="${i}" aria-label="Quitar a ${esc(p.name)}">✕</button>` : ''}${tip ? '<b class="pista" aria-hidden="true">¡Toca y cámbiate!</b>' : ''}
      </li>`;
}

let shownCount = 0;
function renderLobby() {
  scheduleCTA();
  const { net } = S;
  const canSet = !net || Room.S.host;
  const list = $('player-list');
  // Mientras escribes tu nombre la lista no se rehace (se cerraría el teclado): se pone al día al terminar
  if (!(net && list.contains(document.activeElement) && document.activeElement.matches('input'))) {
    list.innerHTML = S.players.length ? S.players.map(playerRow).join('') : `<li class="empty">${S.waiting || 'Añade a los que vais a jugar'}</li>`;
    if (net && S.players.length > shownCount) list.scrollTop = list.scrollHeight; // que se vea al que acaba de entrar
    shownCount = S.players.length;
  }
  editor.pinta();
  $('player-count').textContent = S.players.length;
  $('rounds-value').textContent = S.rounds;
  document.querySelectorAll('[data-rounds]').forEach((b) => { b.classList.toggle('on', +b.dataset.rounds === S.rounds); b.disabled = !canSet; });
  document.querySelectorAll('[data-step]').forEach((b) => { b.disabled = !canSet || (b.dataset.step < 0 ? S.rounds <= 1 : S.rounds >= MAX_ROUNDS); });
  const full = S.players.length >= MAX_PLAYERS;
  $('btn-home').hidden = !!net;
  $('btn-code').hidden = !net;
  $('room-code').textContent = Room.S.code;
  $('btn-add-player').hidden = !!net;
  $('btn-invite').hidden = !net;
  $('btn-invite').disabled = !!S.waiting;
  $('btn-add-player').disabled = full;
  $('btn-add-bot').hidden = !canSet;
  $('btn-add-bot').disabled = full;
  const few = net && seated(S).length < MIN_ONLINE;
  $('btn-start').disabled = net ? !canSet || few : !S.players.length;
  $('btn-start').textContent = S.waiting ? 'Un momento…' : net && !canSet ? 'Espera al anfitrión' : few ? 'Falta otro jugador' : '¡A jugar!';
  if (!net) $('net-status').textContent = '';
}

// «Jugador N» según cuántos sois, sin repetir; vale hasta que se escribe el nombre
const DEFAULT_NAME = /^Jugador \d+$/;
function freeName() {
  let n = S.players.filter((p) => !p.bot).length + 1;
  while (S.players.some((p) => p.name === `Jugador ${n}`)) n += 1;
  return `Jugador ${n}`;
}

function addPlayer(name, bot = false) {
  if (S.players.length >= MAX_PLAYERS) return;
  S.players.push({ id: Math.random().toString(36).slice(2, 9), name, bot, color: freeColor(S.players), card: {} });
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
  if (S.net) { sound.join(true); Room.host.bot(); } else addPlayer(freeBotName(S.players), true);
});

// ---------- Tu personaje: el de quien se toque (en una sala, solo el tuyo) ----------
let pjId = '';
const pjPlayer = () => S.players.find((p) => p.id === pjId);
const editor = createEditor($('pj'), {
  COLORS, nombres: TINTES, mine: pjPlayer, room: () => S,
  look: (a) => {
    if (S.net) { Room.look(a); return; }
    viste(S, pjPlayer(), a);
    save();
    renderLobby();
  },
  name: (v) => {
    if (S.net) { rememberName(v); Room.rename(v); return; }
    pjPlayer().name = cleanName(v);
    save();
    renderLobby();
  },
  snd: (k) => { if (k === 'abre') sound.playModalOpen(); else if (k === 'cierra') sound.playModalClose(); else sound.playOptionSelect(); },
  onClose: () => { scheduleCTA(); setTimeout(updateIfStale, 400); },
});
function openEditor(id) {
  if (view !== 'lobby') return;
  pjId = id;
  pjSeen = true;
  try { localStorage.setItem(PJ_SEEN, 1); } catch { /* da igual */ }
  renderLobby();
  editor.abre();
}

let blurAt = -1e4;
$('player-list').addEventListener('click', (e) => {
  const pj = e.target.closest('[data-pj]');
  if (pj) { // si se estaba escribiendo un nombre, primero se guarda
    const { id } = S.players[pj.dataset.pj];
    setTimeout(() => openEditor(id), performance.now() - blurAt < 200 ? 200 : 0);
    return;
  }
  const rm = e.target.closest('[data-rm]');
  if (!rm) return;
  if (S.net) { sound.leave(); Room.host.kick(S.players[rm.dataset.rm]?.id); return; }
  S.players.splice(+rm.dataset.rm, 1);
  sound.leave();
  save();
  renderLobby();
});
const rowPlayer = (e) => S.players[e.target.dataset.name];
$('player-list').addEventListener('input', (e) => {
  const p = rowPlayer(e);
  if (!p || S.net) return; // en la sala, el nombre se manda al terminar de escribir
  p.name = e.target.value.trim() || e.target.placeholder;
  save();
});
$('player-list').addEventListener('focusin', (e) => {
  const p = rowPlayer(e);
  if (S.net) { if (p?.id === Room.S.id) e.target.select(); return; }
  if (p && DEFAULT_NAME.test(p.name)) e.target.value = '';
});
$('player-list').addEventListener('focusout', (e) => {
  if (e.target.matches('input')) blurAt = performance.now();
  const p = rowPlayer(e);
  if (S.net) {
    const name = e.target.value.trim();
    // la espera deja llegar el toque a lo que se haya pulsado antes de rehacer la lista
    setTimeout(() => {
      if (!S.net || view !== 'lobby') return;
      if (name && cleanName(name) !== Room.mine()?.name) { rememberName(name); Room.rename(name); } else renderLobby();
      updateIfStale();
    }, 150);
    return;
  }
  if (p) e.target.value = p.name;
});
$('player-list').addEventListener('keydown', (e) => { if (e.key === 'Enter' && rowPlayer(e)) e.target.blur(); });

function setRounds(n) {
  const rounds = Math.max(1, Math.min(MAX_ROUNDS, n));
  sound.rounds(rounds);
  if (S.net) { Room.host.rounds(rounds); return; }
  S.rounds = rounds;
  save();
  renderLobby();
}
document.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => setRounds(S.rounds + +b.dataset.step)));
$('rounds-chips').addEventListener('click', (e) => {
  const b = e.target.closest('[data-rounds]');
  if (b) setRounds(+b.dataset.rounds);
});

$('btn-start').addEventListener('click', () => {
  if (S.net) Room.host.start(); else if (S.players.length) startGame();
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
  $('handoff-cara').innerHTML = cab(p);
  $('handoff-name').textContent = p.name;
  $('handoff-name').style.color = p.color;
  $('handoff-sub').textContent = `Ronda ${S.round} de ${S.rounds} · llevas ${totalScore(p.card)} puntos`;
  $('handoff').hidden = false;
  sound.pass();
}

$('btn-handoff').addEventListener('click', () => {
  sound.playConfirm();
  $('handoff').hidden = true;
  guide();
});

function renderGame() {
  scheduleCTA();
  const p = current();
  $('round-now').textContent = S.round;
  $('round-total').textContent = S.rounds;
  renderRotor();

  dice.setSelected(S.reroll);
  const lock = locked();
  dice.setHint(lock || busy || S.rollsUsed >= ROLLS_PER_TURN ? '' : 'Lanzar dados');
  $('tray').classList.toggle('locked', busy || lock || S.rollsUsed === 0 || S.rollsUsed >= ROLLS_PER_TURN);
  $('roll-pips').innerHTML = Array.from({ length: ROLLS_PER_TURN }, (_, k) => `<i class="${k < S.rollsUsed ? 'used' : ''}"></i>`).join('');
  const left = ROLLS_PER_TURN - S.rollsUsed;
  $('tray-hint').textContent = p.bot ? 'El bot está pensando…'
    : lock ? (S.auto ? 'Sin respuesta: el bot juega este turno' : `Juega ${p.name}`)
    : S.rollsUsed === 0 ? 'Toca el tapete o arrastra para apuntar'
      : S.picked ? 'Pulsa Apuntar para pasar el turno'
        : left === 0 ? 'Elige casilla en la cartilla'
          : S.reroll.length ? `Toca o arrastra el tapete para relanzar · quedan ${left}`
            : `Toca dados para relanzar o elige casilla · quedan ${left}`;

  renderSheet(p);
  renderActions(p);
  $('caras').hidden = !S.net || !lock || S.phase !== 'game';
  guide();
}

// Carrusel de turnos: anterior · actual · siguiente. Rota al pasar turno.
let lastRotorKey = '';
function renderRotor() {
  const n = S.players.length;
  const first = S.round === 1 && S.turn === 0;
  const slot = (i, cls) => {
    if (i == null) return `<div class="rs ${cls} empty-slot"></div>`;
    const x = S.players[i];
    const lbl = cls === 'prev' ? 'Ha jugado' : cls === 'next' ? 'Siguiente' : S.net && x.id === Room.S.id ? 'Tu turno' : 'Turno de';
    return `<div class="rs ${cls}" style="--pc:${x.color}"><span class="rl"><span>${lbl}</span><b>${totalScore(x.card)} pts</b></span><span class="rn ${x.name.length > 8 ? 'long' : ''}">${cab(x)}<i>${esc(x.name)}</i>${cls === 'cur' && x.bot ? '<span class="tag">bot</span>' : ''}</span></div>`;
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
    const dis = used || !hasDice || busy || locked() ? 'disabled' : '';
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
  const lock = busy || locked();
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
  if (S.net) {
    if (locked()) return;
    learnRoll();
    const tray = $('tray');
    Room.play({ ...rollAction(S, idx), vec: vec && { ...vec, x: vec.x / tray.clientWidth, y: vec.y / tray.clientHeight } });
    return; // la sala la devuelve por syncRoom, igual que a los demás
  }
  if (!locked()) learnRoll();
  const values = idx.map(() => rollDie());
  await animateRoll(idx, values, vec);
}

// Los dados ruedan hasta sus valores, aquí o en cualquier móvil de la sala
async function animateRoll(idx, values, vec) {
  busy = true;
  S.picked = null;
  sound.roll();
  renderGame();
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
  if (late) { late = false; syncRoom(Room.S.room); if (busy || S.phase !== 'game') return; }
  if (!locked() && S.rollsUsed >= ROLLS_PER_TURN) toast('Última tirada: elige casilla');
}

function applyPending() {
  if (!S.pending) return;
  Object.assign(S, { dice: S.pending, rollsUsed: S.rollsUsed + 1, reroll: [], pending: null });
}

$('btn-roll').addEventListener('click', () => roll());

// Tapete: toque = lanzar (o marcar un dado para relanzar); mantener y arrastrar = tirachinas
const canTouch = () => S.phase === 'game' && !busy && !locked() && $('handoff').hidden && S.rollsUsed < ROLLS_PER_TURN;
const dice = createDiceTray($('tray'), {
  canTap: canTouch,
  canAim: () => canTouch() && (S.rollsUsed === 0 || S.reroll.length > 0),
  onDieTap: (i) => {
    if (S.rollsUsed === 0) { roll(); return; }
    S.reroll = S.reroll.includes(i) ? S.reroll.filter((x) => x !== i) : [...S.reroll, i];
    if (S.net) Room.select(S.reroll, S.picked);
    mano.hecho('marca');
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
  onPace: (ms) => { if (!document.hidden && ms > 30 && ++slowRolls === 2) goLite(); },
});

$('sheet').addEventListener('click', (e) => {
  const c = e.target.closest('[data-cat]');
  if (!c || c.disabled) return;
  S.picked = S.picked === c.dataset.cat ? null : c.dataset.cat;
  if (S.net) Room.select(S.reroll, S.picked);
  mano.hecho('casilla');
  if (S.picked) sound.playOptionSelect(); else sound.playToggle(false);
  save();
  renderGame();
});

$('btn-next').addEventListener('click', () => commit());

function commit() {
  const p = current();
  if (!S.picked || p.card[S.picked] != null) return;
  if (S.net) { if (!busy && !locked()) Room.play({ t: 'commit', cat: S.picked }); return; }
  const pts = scoreFor(S.picked, S.dice);
  p.card[S.picked] = pts;
  sound.write(pts);
  toast(`${marca(p)}: ${CAT_BY_ID[S.picked].name} ${pts ? `+${pts}` : 'tachado'}`);
  S.turn += 1;
  if (S.turn >= S.players.length) { S.turn = 0; S.round += 1; }
  resetTurn();
  if (S.round > S.rounds) { S.phase = 'over'; save(); showFinal(); return; }
  save();
  beginTurn();
}

// La mano que enseña el gesto, la primera vez que te toca cada cosa. Después ya avisan las llamadas a la acción
const mano = createMano({ clave: 'cubilete.gestos', espera: { tira: 0, marca: 0, relanza: 0, casilla: 0 } });
$('view-game').append(mano.e);
const learnRoll = () => mano.hecho(S.rollsUsed ? 'relanza' : 'tira');
let adviceKey = '', advice = null;
function whatNext() {
  if (view !== 'game' || S.phase !== 'game' || S.picked || busy || locked() || !['handoff', 'table-overlay', 'settings', 'info'].every((id) => $(id).hidden)) return null;
  const at = (id, el, top) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { k: 'toca', id, x: r.left + r.width / 2, y: top ? r.top + top : r.top + r.height / 2, fijo: true };
  };
  if (!S.rollsUsed) { const r = $('tray').getBoundingClientRect(); return { k: 'toca', id: 'tira', x: r.left + r.width * 0.84, y: r.top + r.height * 0.3, fijo: true }; } // a un lado, sin tapar el cartel
  if (S.reroll.length) return at('relanza', $('tray'), 18);
  const key = `${S.game}-${S.round}-${S.turn}-${S.dice}-${S.rollsUsed}`, { card } = current();
  if (key !== adviceKey) { adviceKey = key; advice = S.rollsUsed < ROLLS_PER_TURN ? chooseReroll(card, S.dice)[0] ?? null : null; }
  return advice === null ? at('casilla', document.querySelector(`#sheet [data-cat="${chooseCategory(card, S.dice)}"]`)) : at('marca', document.querySelector(`#tray .d3[data-i="${advice}"]`));
}
let guiding = false, guideAt = 0;
function guide() { // solo gasta fotogramas mientras hay mano que enseñar
  if (guiding) return;
  guiding = true;
  guideAt = performance.now();
  requestAnimationFrame(guideStep);
}
function guideStep(now) {
  const wants = mano.frame(whatNext(), Math.min(0.05, Math.max(0, now - guideAt) / 1000));
  guideAt = now;
  // sigue hasta que se borra del todo: si para antes, se queda a medio desvanecer
  if (wants || mano.e.style.opacity !== '0') requestAnimationFrame(guideStep); else guiding = false;
}
addEventListener('pointerdown', () => mano.toca(true), true);
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { mano.toca(false); if (view === 'game') setTimeout(guide, 60); }, true);

// Caritas mientras juegan los demás, solo en una sala
$('caras').innerHTML = CARITAS.map((t, i) => `<button type="button" data-cara="${i}" aria-label="${t}">${cara(i)}</button>`).join('');
let faceAt = -1e4;
$('caras').addEventListener('click', (e) => {
  const b = e.target.closest('[data-cara]');
  if (!b || performance.now() - faceAt < 1000) return;
  faceAt = performance.now();
  $('caras').classList.add('espera');
  setTimeout(() => $('caras').classList.remove('espera'), 1000);
  sound.playOptionSelect();
  Room.face(+b.dataset.cara);
});
function showFace(id, e) {
  const p = S.players.find((q) => q.id === id), box = $('caras-fx');
  if (!p || view !== 'game' || document.hidden) return;
  for (const o of box.querySelectorAll(`[data-de="${id}"]`)) o.remove(); // una por persona
  while (box.children.length > 4) box.firstChild.remove();
  const d = document.createElement('div');
  d.dataset.de = id;
  d.style.setProperty('--c', p.color);
  d.innerHTML = `${cab(p)}${cara(e)}`;
  box.append(d);
  setTimeout(() => d.remove(), 2200);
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
  if (S.net) { leaveRoom(); return; }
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
  const head = `<tr><th></th>${S.players.map((p) => `<th class="${S.net && p.id === Room.S.id ? 'yo' : ''}" style="color:${p.color}">${cab(p)}${esc(p.name)}</th>`).join('')}</tr>`;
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
      <div class="pl ${pos === 1 ? 'first' : ''} ${S.net && p.id === Room.S.id ? 'yo' : ''}"><span class="pos">${pos}º</span><i class="dot" style="background:${p.color}">${cab(p)}</i><span class="nm">${esc(p.name)}</span><span class="pts">${totalScore(p.card)}</span></div>`).join('');
    $('table-actions').innerHTML = S.net ? finalActions() : `
      <button class="btn btn-gold btn-big" data-act="again">Revancha</button>
      <div class="lobby-acts">${SHARE}<button class="btn btn-warm" data-act="lobby">Volver al lobby</button></div>`;
  } else {
    $('podium').innerHTML = '';
    $('table-actions').innerHTML = '<button class="btn btn-warm" data-act="close">Cerrar</button>';
  }
  $('table-overlay').hidden = false;
  if (final) sound.victory(); else sound.playModalOpen();
  $('table-body').scrollTop = 0;
}

// La imagen se prepara en cuanto sale el final: los móviles solo dejan compartir justo después del toque
const SHARE = '<button class="btn btn-olive" data-act="share">Compartir</button>';
let card = null; // promesa con la imagen
function prepareCard() {
  const players = structuredClone(S.players), mine = card = new Promise((ok) => { setTimeout(ok, 700); }).then(() => (mine === card ? podiumImage({ ranked: ranking(players), players, url: location.host }) : null));
  mine.catch(() => {});
}
async function share() {
  try {
    const r = await shareImage(await card, 'Así ha quedado la partida de Cubilete. ¿Quién se apunta?', location.origin + location.pathname);
    if (r === 'saved') toast('Imagen guardada');
  } catch { toast('No se ha podido hacer la imagen'); }
}

function finalActions() {
  const few = seated(S).length < MIN_ONLINE;
  return (Room.S.host
    ? `<button class="btn btn-gold btn-big" data-act="again" ${few ? 'disabled' : ''}>${few ? 'Falta otro jugador' : 'Revancha'}</button>
      <div class="lobby-acts">${SHARE}<button class="btn btn-warm" data-act="lobby">A la sala</button>`
    : '<p class="muted wait-host">Espera a que siga el anfitrión</p><div class="lobby-acts">' + SHARE) + '<button class="btn btn-warm" data-act="leave">Salir</button></div>';
}

function showFinal() {
  syncMusic();
  keepAwake();
  renderGame();
  prepareCard();
  openTable(true);
}

$('btn-table').addEventListener('click', () => openTable(false));
$('table-actions').addEventListener('click', (e) => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (!act) return;
  if (act === 'share') { sound.playOptionSelect(); share(); return; }
  if (S.net && act !== 'close') {
    if (act === 'again') Room.host.start();
    if (act === 'lobby') { sound.playBack(); Room.host.lobby(); }
    if (act === 'leave') { sound.playBack(); leaveRoom(); }
    return;
  }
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
  if (!$('settings').hidden || !$('info').hidden || editor.abierto) return [];
  if (!$('table-overlay').hidden) return S.phase === 'over' ? [[document.querySelector('[data-act="again"]:not(:disabled)')]] : [];
  if (!$('handoff').hidden) return [[$('btn-handoff')]];
  if (view === 'home') return [];
  if (S.net && S.phase === 'lobby') return $('btn-start').disabled ? (S.waiting ? [] : S.players.length < MIN_ONLINE ? [[$('btn-invite')]] : []) : [[$('btn-start')]];
  if (S.phase === 'lobby') return S.players.length ? [[$('btn-start')]] : [[$('btn-add-player')], [$('btn-add-bot')]];
  if (S.phase !== 'game' || busy || locked()) return [];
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

// ==================== SALA EN RED ====================
// syncRoom enseña el estado de la sala: el mío (al momento) y el que manda el anfitrión, por el mismo camino.
const turnKey = (r) => `${r.game}-${r.round}-${r.players[r.turn]?.id}`;

function syncRoom(r) {
  if (!r) return;
  if (busy && S.net && r.phase !== 'lobby' && r.game === S.game) { late = true; return; } // primero que paren los dados
  if (busy) stopTurn();
  const prev = S;
  const live = prev.net && !prev.waiting; // si se acaba de entrar, se pone todo sin animar
  S = { ...structuredClone(r), net: true, pending: null };
  renderSettings();
  if (r.phase !== 'lobby') editor.cierra();
  if (r.phase === 'lobby') {
    stopTurn();
    $('table-overlay').hidden = true;
    if (view !== 'lobby') showView('lobby');
    if (live && r.players.length > prev.players.length && prev.phase === 'lobby' && !Room.S.host) sound.join(false);
    renderLobby();
    updateIfStale();
    return;
  }
  if (live && r.log && r.log.n !== prev.log?.n) {
    const who = r.players.find((p) => p.id === r.log.id);
    sound.write(r.log.pts);
    if (who && r.phase === 'game') toast(`${marca(who)}: ${CAT_BY_ID[r.log.cat].name} ${r.log.pts ? `+${r.log.pts}` : 'tachado'}`);
  }
  const newGame = !live || prev.phase === 'lobby' || prev.game !== r.game;
  if (view !== 'game' || newGame) {
    if (document.activeElement?.matches('input')) document.activeElement.blur();
    if (r.phase === 'game') {
      $('table-overlay').hidden = true;
      help.close();
      openSettings(false);
      if (live) sound.start();
    }
    lastRotorKey = '';
    showView('game');
  }
  $('handoff').hidden = true;
  if (r.phase === 'over') {
    if (live && prev.phase === 'over' && !$('table-overlay').hidden) { $('table-actions').innerHTML = finalActions(); return; } // cambia quién está, no el resultado
    stopTurn();
    dice.place(S.dice);
    showFinal();
    return;
  }
  const same = live && prev.phase === 'game' && turnKey(prev) === turnKey(r);
  const had = same ? prev.rollsUsed : 0;
  if (!same && live && !locked()) { sound.myTurn(); sound.buzz([60, 40, 60]); }
  if (live && r.rollsUsed === had + 1 && !document.hidden) {
    // Tirada nueva: se parte de los dados de antes y se ven rodar hasta los de ahora
    Object.assign(S, { dice: same ? prev.dice : Array(DICE).fill(0), rollsUsed: had, reroll: had ? r.rolled : [] });
    if (!same) dice.place(S.dice);
    const tray = $('tray');
    animateRoll(r.rolled, r.rolled.map((i) => r.dice[i]), r.vec && { ...r.vec, x: r.vec.x * tray.clientWidth, y: r.vec.y * tray.clientHeight });
    return;
  }
  if (!same || r.rollsUsed !== had) dice.place(S.dice);
  renderGame();
}

// Corta la tirada o el bot que hubiera en marcha
function stopTurn() {
  botToken += 1;
  rollToken += 1;
  busy = false;
  late = false;
}

// Aviso de los últimos segundos antes de que el bot juegue por ti
setInterval(() => {
  if (!S.net || S.phase !== 'game' || busy || locked()) return;
  const left = Math.ceil((Room.IDLE - (performance.now() - Room.S.movedAt)) / 1000);
  if (left <= 20) $('tray-hint').textContent = `¿Sigues ahí? El bot juega en ${Math.max(0, left)} s`;
}, 500);

function goHome() {
  editor.cierra(false);
  stopTurn();
  S = local;
  for (const id of ['handoff', 'table-overlay']) $(id).hidden = true;
  openSettings(false);
  dice.place(Array(DICE).fill(0));
  showView('home');
  scheduleCTA();
  updateIfStale();
}
function leaveRoom() { Room.quit(); goHome(); }

function waitRoom(text) {
  S = { net: true, waiting: text, phase: 'lobby', players: [], rounds: 3 };
  shownCount = 0;
  showView('lobby');
  renderLobby();
}

Room.init({
  state: syncRoom,
  note: toast,
  out: (why) => { goHome(); toast(why); },
  face: showFace,
  slow: () => toast('Nadie contesta. ¿Está bien el código?'),
  net: (st) => { $('net-status').textContent = !S.net || st === 'connected' ? '' : st === 'error' ? 'Sin conexión. Reintentando…' : 'Conectando…'; },
  old: () => checkVersion(true),
});

// ---------- Portada ----------
function rememberName(n) {
  $('home-name').value = cleanName(n);
  try { localStorage.setItem('cubilete.name', cleanName(n)); } catch { /* da igual */ }
}
const myName = () => {
  const n = $('home-name').value.trim();
  if (n) rememberName(n);
  return cleanName(n);
};
let invite = ''; // con un enlace de sala, el botón grande es entrar
function setInvite(code) {
  invite = code;
  $('view-home').classList.toggle('invited', !!code);
  $('home-name-label').textContent = code ? `Te invitan a la sala ${code}. Escribe tu nombre` : 'Escribe tu nombre';
  $('btn-create').textContent = code ? 'Entrar en la sala' : 'Crear sala';
  $('btn-own').hidden = !code;
}
function joinRoom(code) {
  if (code.length !== 5) { sound.playError(); toast('El código tiene 5 letras o números'); return; }
  document.activeElement?.blur();
  sound.playConfirm();
  Room.enter(myName(), code);
  waitRoom('Buscando la sala…');
}
$('btn-create').addEventListener('click', () => {
  if (invite) { joinRoom(invite); return; }
  sound.playConfirm();
  Room.create(myName());
});
$('btn-own').addEventListener('click', () => { $('join-code').value = ''; setInvite(''); });
$('join-form').addEventListener('submit', (e) => { e.preventDefault(); joinRoom(cleanCode($('join-code').value)); });
$('join-code').addEventListener('input', (e) => { e.target.value = cleanCode(e.target.value); });
$('home-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
$('btn-local').addEventListener('click', () => { sound.playConfirm(); openLocal(); });
$('btn-home').addEventListener('click', () => { sound.playBack(); goHome(); });

// Un solo móvil: sigue donde se dejó
function openLocal() {
  S = local;
  if (S.phase === 'game') { applyPending(); save(); } // recargó con los dados rodando
  if (S.phase === 'lobby') { showView('lobby'); renderLobby(); return; }
  lastRotorKey = '';
  showView('game');
  if (S.phase === 'over') { showFinal(); return; }
  if (current().bot || S.rollsUsed === 0) beginTurn(); else { dice.place(S.dice); renderGame(); }
}

// ---------- Invitar ----------
function roomLink() {
  const u = new URL(location.pathname, location.origin);
  u.searchParams.set('sala', Room.S.code);
  return u.href;
}
async function copyLink() {
  try { await navigator.clipboard.writeText(roomLink()); toast('Enlace copiado'); } catch { toast(`Código: ${Room.S.code}`); }
}
async function shareRoom() {
  if (!Room.S.code) return;
  if (!navigator.share) { copyLink(); return; }
  try { await navigator.share({ title: 'Cubilete', text: `¡Ven a jugar a Cubilete! Sala ${Room.S.code}`, url: roomLink() }); } catch (e) { if (e?.name !== 'AbortError') copyLink(); }
}
$('btn-invite').addEventListener('click', shareRoom);
$('btn-code').addEventListener('click', shareRoom);
$('btn-copy').addEventListener('click', copyLink);

let qrFor = '', qrAsked = false;
function renderQr() {
  if (qrFor === Room.S.code) return;
  if (!window.qrcode) {
    if (qrAsked) return;
    qrAsked = true;
    const s = document.createElement('script');
    s.src = 'vendor/qrcode-2.0.4.js';
    s.onload = renderQr;
    s.onerror = () => { qrAsked = false; s.remove(); };
    document.head.append(s);
    return;
  }
  if (!Room.S.code) return;
  const q = window.qrcode(0, 'M');
  q.addData(roomLink());
  q.make();
  $('set-qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
  qrFor = Room.S.code;
}

// ---------- Ajustes dentro de una sala: jugadores, invitar, terminar y salir ----------
let setKey = '';
function renderSettings() {
  if ($('settings').hidden) return;
  const inGame = !!S.net && view === 'game';
  $('btn-leave').hidden = !S.net;
  $('set-room').hidden = !inGame;
  if (!inGame) return;
  $('btn-end').hidden = !Room.S.host || S.phase !== 'game';
  $('set-code').textContent = Room.S.code;
  renderQr();
  const html = S.players.map((p) => {
    const mine = p.id === Room.S.id;
    const state = p.id === Room.S.hostId ? 'Anfitrión' : p.bot ? 'Bot' : p.on ? 'Jugando' : 'Sin red';
    return `<li class="${mine ? 'yo' : ''} ${p.on || p.bot ? '' : 'off'}" style="--c:${p.color}">${cab(p)}<span><b>${esc(p.name)}${mine ? ' (tú)' : ''}</b><small>${state}</small></span>${wins(p.wins)}${Room.S.host && !mine ? `<button class="btn btn-warm" type="button" data-out="${esc(p.id)}" aria-label="Sacar a ${esc(p.name)}">Sacar</button>` : ''}</li>`;
  }).join('');
  if (html !== setKey) $('set-players').innerHTML = setKey = html;
}
// Lo que no tiene vuelta atrás pide un segundo toque
function sure(btn, text, run) {
  if (btn.dataset.sure) { delete btn.dataset.sure; btn.textContent = btn.dataset.text; run(); return; }
  btn.dataset.sure = '1';
  btn.dataset.text = btn.textContent;
  btn.textContent = text;
  setTimeout(() => { if (btn.dataset.sure) { delete btn.dataset.sure; btn.textContent = btn.dataset.text; } }, 3000);
}
$('set-players').addEventListener('click', (e) => {
  const b = e.target.closest('[data-out]');
  if (b) sure(b, '¿Seguro?', () => { sound.leave(); Room.host.kick(b.dataset.out); });
});
$('btn-end').addEventListener('click', (e) => sure(e.currentTarget, '¿Seguro? Toca otra vez', () => { openSettings(false); Room.host.finish(); }));
$('btn-leave').addEventListener('click', (e) => sure(e.currentTarget, '¿Seguro? Toca otra vez', () => { sound.playBack(); leaveRoom(); }));

// ---------- Versión: si hay otra publicada, se recarga sola en la portada o en la sala, nunca en plena partida ----------
let stale = '', checking = false, checkedAt = -1e5;
async function checkVersion(odd = false) {
  if (stale || checking || performance.now() - checkedAt < 8000) return;
  checking = true;
  checkedAt = performance.now();
  try {
    const n = /'(\w+)'/.exec(await (await fetch('js/version.js', { cache: 'no-store' })).text())?.[1];
    if (n && n !== V && sessionStorage.getItem('cubilete.upd') !== n) { stale = n; updateIfStale(); } else if (odd && !Room.S.host && !Room.S.ok) toast('La sala usa otra versión: que recarguen');
  } catch { /* sin red */ }
  checking = false;
}
function updateIfStale() {
  if (!stale || view === 'game' || editor.abierto || document.activeElement?.matches('input')) return;
  sessionStorage.setItem('cubilete.upd', stale);
  stale = '';
  location.reload();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); });

// ==================== ARRANQUE ====================
const query = new URLSearchParams(location.search);
try { $('home-name').value = query.get('name') || localStorage.getItem('cubilete.name') || ''; } catch { /* da igual */ }
const invited = cleanCode(query.get('sala'));
// Un enlace a otra sala manda sobre la sala en la que se estaba
const last = Room.savedCode();
if (last && (invited.length !== 5 || invited === last) && Room.resume()) waitRoom('Volviendo a la sala…');
else if (invited.length === 5) { setInvite(invited); showView('home'); } else if (local.phase !== 'lobby') openLocal();
else showView('home');
setTimeout(Room.preload, 1500); // la librería de red, cuando ya se ve la portada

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
