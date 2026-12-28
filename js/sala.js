// Reglas de la sala en red, sin DOM ni red. Las aplica el anfitrión; quien tira las adelanta en su móvil para no esperar.
import { CAT_BY_ID, DICE, MAX_ROUNDS, ROLLS_PER_TURN, ranking, rollDie, scoreFor, totalScore } from './rules.js';
import { chooseCategory, chooseReroll } from './bot.js';
import { ponAspecto, sanoAspecto } from './aspecto.js';

export const MIN = 2;
export const MAX = 20;
export const COLORS = ['#e8604c', '#4c8de8', '#5bb35b', '#e8b84c', '#a66be0', '#e86fb0', '#3cb8b0', '#8a6a4e',
  '#8fae1b', '#5a63d6', '#e8792b', '#2e8b57', '#c4457a', '#2f9fd0', '#a8324a', '#7d8590', '#b8860b', '#6b4bb0', '#d2691e', '#4a4550'];
export const TINTES = ['Rojo', 'Azul', 'Verde', 'Amarillo', 'Morado', 'Rosa', 'Turquesa', 'Marrón', 'Lima', 'Añil', 'Naranja', 'Esmeralda',
  'Frambuesa', 'Celeste', 'Granate', 'Gris', 'Mostaza', 'Violeta', 'Teja', 'Pizarra']; // cómo se llama cada color
export const CARAS = 4; // caritas de caras.js
const BOT_NAMES = ['Dadobot', 'Tahúr', 'Máquina', 'Cubi-9', 'Tía Seis', 'Farolero', 'Chispas', 'Robocubo',
  'Doña Pinta', 'Comodín', 'Trilero', 'Don Póker', 'Carambola', 'Chiripa', 'Azar', 'Fortuna', 'Cubilón', 'Escalera', 'Parejas', 'Repóker']; // cortos: caben en media fila

export const freeColor = (players) => COLORS.find((c) => !players.some((p) => p.color === c)) || COLORS[players.length % COLORS.length];
export function freeBotName(players) {
  const free = BOT_NAMES.filter((n) => !players.some((p) => p.name === n));
  return free.length ? free[Math.floor(Math.random() * free.length)] : `Bot ${players.length + 1}`;
}
export const cleanName = (s) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14) || 'Jugador';
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin las que se confunden al dictarlo
export const newCode = () => Array.from({ length: 5 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
export const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

// rolled y vec: qué dados se han lanzado y cómo, para que todos vean la misma tirada. auto: juega el bot por quien no está
const blankTurn = () => ({ dice: Array(DICE).fill(0), rollsUsed: 0, reroll: [], picked: null, rolled: [], vec: null, auto: false });
// n sube con cada tirada o apunte: una jugada solo vale para el n en que se hizo (así repetir un mensaje no la repite)
export const newRoom = () => ({ phase: 'lobby', rounds: 3, players: [], game: 0, round: 1, turn: 0, n: 0, log: null, term: 1, rev: 0, ...blankTurn() });
export const current = (room) => room.players[room.turn];
export const seated = (room) => room.players.filter((p) => p.on || p.bot);

// El aspecto de alguien: el color solo si está libre; lo que no valga se ignora
export function viste(room, p, a) {
  if (!a || typeof a !== 'object') return;
  if (COLORS.includes(a.color) && !room.players.some((q) => q !== p && q.color === a.color)) p.color = a.color;
  ponAspecto(p, a);
}
export function join(room, id, name, bot = false, look = null) {
  const old = room.players.find((p) => p.id === id);
  if (old) { old.on = true; old.name = cleanName(name); if (room.phase === 'lobby') viste(room, old, look); return old; }
  if (room.players.length >= MAX) return null;
  const p = { id, name: cleanName(name), color: freeColor(room.players), bot, on: true, wins: 0, card: {} };
  room.players.push(p);
  viste(room, p, look);
  return p;
}
export const addBot = (room) => join(room, `bot-${Math.random().toString(36).slice(2, 8)}`, freeBotName(room.players), true);

export function setRounds(room, n) {
  if (room.phase !== 'lobby' || !Number.isInteger(n) || n < 1 || n > MAX_ROUNDS) return false;
  room.rounds = n;
  return true;
}

export function start(room) {
  const L = seated(room);
  if (room.phase === 'game' || L.length < MIN) return false;
  room.players = L;
  L.forEach((p) => { p.card = {}; });
  Object.assign(room, blankTurn(), { phase: 'game', game: room.game + 1, round: 1, turn: 0, n: room.n + 1, log: null });
  return true;
}
export function finish(room) {
  if (room.phase !== 'game') return false;
  const best = Math.max(0, ...room.players.map((p) => totalScore(p.card)));
  if (best > 0) ranking(room.players).filter((r) => r.pos === 1).forEach((r) => { r.player.wins += 1; });
  room.phase = 'over';
  return true;
}
export function toLobby(room) { room.phase = 'lobby'; }

function endRoundIfNeeded(room) {
  if (room.turn < room.players.length) return;
  room.turn = 0;
  room.round += 1;
  if (room.round > room.rounds) { room.round = room.rounds; finish(room); }
}

export function leave(room, id) {
  const i = room.players.findIndex((p) => p.id === id);
  if (i < 0) return false;
  room.players.splice(i, 1);
  if (room.phase !== 'game') return true;
  if (room.players.length < MIN) { room.turn = 0; finish(room); return true; }
  if (i < room.turn) room.turn -= 1;
  else if (i === room.turn) { Object.assign(room, blankTurn()); room.n += 1; endRoundIfNeeded(room); }
  return true;
}

const isIdx = (L) => Array.isArray(L) && L.length <= DICE && new Set(L).size === L.length && L.every((i) => Number.isInteger(i) && i >= 0 && i < DICE);
const isDie = (v) => Number.isInteger(v) && v >= 1 && v <= 6;
const isCat = (c) => typeof c === 'string' && Object.hasOwn(CAT_BY_ID, c);
const okVec = (v) => v === null || (!!v && ['x', 'y', 'vx', 'vy'].every((k) => Number.isFinite(v[k]) && Math.abs(v[k]) < 100));

// Jugada de id. false si no vale: lo que llega de otro móvil no es de fiar
export function action(room, id, a) {
  const p = current(room);
  if (room.phase !== 'game' || !p || p.id !== id || !a || a.n !== room.n) return false;
  if (a.t === 'sel') { // lo que va marcando, para que lo vean los demás
    if (!isIdx(a.reroll) || (a.picked !== null && (!isCat(a.picked) || p.card[a.picked] != null)) || !room.rollsUsed) return false;
    room.reroll = [...a.reroll];
    room.picked = a.picked;
    return true;
  }
  if (a.t === 'roll') {
    if (room.rollsUsed >= ROLLS_PER_TURN || !isIdx(a.idx) || !a.idx.length || (!room.rollsUsed && a.idx.length !== DICE)) return false;
    if (!Array.isArray(a.values) || a.values.length !== a.idx.length || !a.values.every(isDie) || !okVec(a.vec ?? null)) return false;
    const dice = [...room.dice];
    a.idx.forEach((i, k) => { dice[i] = a.values[k]; });
    Object.assign(room, { dice, rollsUsed: room.rollsUsed + 1, reroll: [], picked: null, rolled: [...a.idx], vec: a.vec ?? null, n: room.n + 1 });
    return true;
  }
  if (a.t === 'commit') {
    if (!room.rollsUsed || !isCat(a.cat) || p.card[a.cat] != null) return false;
    const pts = scoreFor(a.cat, room.dice);
    p.card[a.cat] = pts;
    room.n += 1;
    room.log = { n: room.n, id, cat: a.cat, pts };
    Object.assign(room, blankTurn());
    room.turn += 1;
    endRoundIfNeeded(room);
    return true;
  }
  return false;
}

export function rollAction(room, idx, vec = null) {
  return { t: 'roll', idx, values: idx.map(() => rollDie()), vec };
}
// Siguiente paso del bot (o de quien no está): { a, wait }, con la espera en ms hasta el paso siguiente
const ROLL_MS = 3300; // lo que tardan los dados en pararse y ordenarse
export function botStep(room) {
  const { card } = current(room);
  if (!room.rollsUsed) return { a: rollAction(room, [...Array(DICE).keys()]), wait: ROLL_MS };
  if (room.picked) return { a: { t: 'commit', cat: room.picked }, wait: 1200 };
  if (room.rollsUsed < ROLLS_PER_TURN) {
    if (room.reroll.length) return { a: rollAction(room, [...room.reroll].sort((a, b) => a - b)), wait: ROLL_MS };
    const re = chooseReroll(card, room.dice);
    if (re.length) return { a: { t: 'sel', reroll: re, picked: null }, wait: 700 };
  }
  return { a: { t: 'sel', reroll: [], picked: chooseCategory(card, room.dice) }, wait: 1000 };
}

// Llega el estado del anfitrión (r) y en este móvil (mine) puede haber jugadas que aún no conoce: se conservan hasta que las confirme
const TURN = ['round', 'turn', 'n', 'log', 'phase', 'dice', 'rollsUsed', 'reroll', 'picked', 'rolled', 'vec', 'auto'];
export function merge(mine, r, id, waiting) {
  if (!mine || mine.phase === 'lobby' || r.phase !== 'game' || r.game !== mine.game || r.auto) return r;
  if (waiting && r.n < mine.n) {
    const cur = current(mine)?.id;
    const turn = r.players.findIndex((p) => p.id === cur);
    const own = mine.players.find((p) => p.id === id);
    if (turn < 0 || !own) return r;
    return { ...r, ...Object.fromEntries(TURN.map((k) => [k, mine[k]])), turn, players: r.players.map((p) => (p.id === id ? { ...p, card: own.card } : p)) };
  }
  // Lo que acabo de marcar es más reciente que lo que me cuentan
  if (r.n === mine.n && current(r)?.id === id) return { ...r, reroll: mine.reroll, picked: mine.picked };
  return r;
}

export const okCara = (room, id, e) => room?.phase === 'game' && Number.isInteger(e) && e >= 0 && e < CARAS && room.players.some((p) => p.id === id);

// Lo que llega por la red es de fuera: solo se acepta una sala con pinta de sala
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const okCard = (c) => !!c && typeof c === 'object' && Object.entries(c).every(([k, v]) => isCat(k) && int(v, 0, 60));
const okId = (s) => typeof s === 'string' && /^[\w-]{1,24}$/.test(s);
export function sane(r) {
  return !!r && typeof r === 'object' && ['lobby', 'game', 'over'].includes(r.phase) && int(r.rounds, 1, MAX_ROUNDS) && int(r.round, 1, MAX_ROUNDS)
    && [r.game, r.n, r.term, r.rev].every((v) => int(v, 0, 1e9))
    && Array.isArray(r.players) && r.players.length <= MAX
    && r.players.every((p) => p && okId(p.id) && typeof p.name === 'string' && p.name.length <= 14 && COLORS.includes(p.color) && sanoAspecto(p) && int(p.wins, 0, 1e6) && okCard(p.card))
    && (r.phase === 'lobby' || int(r.turn, 0, r.players.length - 1))
    && Array.isArray(r.dice) && r.dice.length === DICE && r.dice.every((v) => v === 0 || isDie(v)) && int(r.rollsUsed, 0, ROLLS_PER_TURN)
    && isIdx(r.reroll) && isIdx(r.rolled) && (r.picked === null || isCat(r.picked)) && okVec(r.vec)
    && (r.log === null || (!!r.log && int(r.log.n, 0, 1e9) && okId(r.log.id) && isCat(r.log.cat) && int(r.log.pts, 0, 60)));
}
