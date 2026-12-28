// SALA EN RED: quién es anfitrión, quién está y qué se manda. Mismo reparto que en Pique: el anfitrión tiene la sala y difunde
// STATE; los demás le mandan lo que hacen. Si calla, el siguiente conectado sigue con la última copia (term sube).
import { RoomNetwork, loadMqtt } from './network.js';
import * as R from './sala.js';
import { V } from './version.js';

const Q = new URLSearchParams(location.search);
const rid = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 36).toString(36)).join('');
function store(k, v) {
  try {
    if (v === undefined) return JSON.parse(sessionStorage.getItem(k));
    if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, JSON.stringify(v));
  } catch { /* sin almacenamiento: no se podrá volver tras recargar */ }
  return null;
}
const KEY = `cubilete.${Q.get('name') || ''}`;
const me = store(`${KEY}.me`) || { id: `p${rid(11)}`, s: rid(24) };
store(`${KEY}.me`, me);

// Tu personaje se recuerda para otras salas
const LOOK = `${KEY}.look`;
const readLook = () => { try { return JSON.parse(localStorage.getItem(LOOK)) || {}; } catch { return {}; } };

const GONE = 9000;      // sin noticias de un jugador: se le da por desconectado
const HOST_GONE = 7000; // sin noticias del anfitrión: otro coge el relevo
export const IDLE = 75000; // sin tocar nada en su turno: juega el bot por esa persona
const RESEND = 1200, GIVE_UP = 8000;

const net = new RoomNetwork();
const keys = new Map(), seen = new Map();
export const S = { id: me.id, room: null, code: '', host: false, ok: false, net: false, name: '', hostId: null, movedAt: 0, look: readLook() };
let cb = {}, heard = 0, joinAt = 0, tries = 0, beat = 0, made = 0, dirty = false, told = 0;
let sent = [];                 // jugadas mías que el anfitrión aún no ha confirmado
let botAt = 0, botN = -1, awayAt = 0; // ritmo del bot (solo anfitrión)

export function init(callbacks) {
  cb = callbacks;
  setInterval(loop, 100);
}
export const preload = () => loadMqtt().catch(() => {});
export const mine = () => S.room?.players.find((p) => p.id === S.id);
export const myTurn = () => S.room?.phase === 'game' && R.current(S.room)?.id === S.id && !S.room.auto;

const save = () => store(`${KEY}.ses`, { code: S.code, name: S.name, host: S.host, room: S.host ? S.room : null });
function show() {
  const k = `${S.room.game}-${S.room.n}-${S.room.reroll}-${S.room.picked}`;
  if (k !== show.k) { show.k = k; S.movedAt = performance.now(); }
  cb.state?.(S.room);
}
function push() {
  dirty = false;
  told = beat = performance.now();
  S.room.rev += 1;
  net.broadcast({ type: 'STATE', v: V, room: S.room });
  save();
  show();
}
function open() {
  net.connect({
    roomCode: S.code, clientId: S.id, secret: me.s, isHost: S.host, onMessage,
    onStatus: (st) => {
      S.net = st === 'connected';
      if (S.net) { if (S.host) push(); else ask(); }
      cb.net?.(st);
    },
  });
}
function ask() {
  joinAt = performance.now();
  net.sendToHost({ type: 'JOIN', v: V, name: S.name, look: S.look });
}

export function create(name) {
  Object.assign(S, { name: R.cleanName(name), code: R.newCode(), host: true, ok: true, hostId: S.id, room: R.newRoom() });
  keys.clear(); seen.clear(); sent = [];
  made = performance.now();
  R.join(S.room, S.id, S.name, false, S.look);
  open();
  push();
}
// back: copia de la sala, si el anfitrión era yo y he recargado
export function enter(name, code, back = null) {
  Object.assign(S, { name: R.cleanName(name), code, host: false, ok: false, hostId: null, room: back });
  heard = performance.now(); tries = 0; sent = [];
  open();
  save();
}
export const savedCode = () => store(`${KEY}.ses`)?.code || '';
export function resume() {
  const s = store(`${KEY}.ses`);
  if (!s || !/^[A-Z0-9]{5}$/.test(s.code)) return null;
  enter(s.name, s.code, s.host && R.sane(s.room) ? s.room : null);
  return s;
}
export function quit() {
  net.disconnect();
  store(`${KEY}.ses`, null);
  sent = [];
  Object.assign(S, { room: null, host: false, ok: false, net: false, code: '', hostId: null });
}

// ---------- Lo que hace este jugador ----------
export function play(a) { // tirar o apuntar: se ve aquí al momento y se confirma con el anfitrión
  const m = { ...a, n: S.room.n };
  if (!myTurn() || !R.action(S.room, S.id, m)) return false;
  if (S.host) push();
  else {
    sent.push({ a: m, at: performance.now(), first: performance.now() });
    net.sendToHost({ type: 'ACT', a: m });
    show();
  }
  return true;
}
export function select(reroll, picked) {
  const a = { t: 'sel', reroll, picked, n: S.room?.n };
  if (!myTurn() || !R.action(S.room, S.id, a)) return;
  S.movedAt = performance.now();
  if (S.host) dirty = true; else net.sendToHost({ type: 'ACT', a });
}
export function rename(name) {
  const p = mine();
  if (!p) return;
  S.name = p.name = R.cleanName(name);
  if (S.host) { push(); return; }
  ask(); // otro JOIN: el anfitrión cambia el nombre a quien ya está dentro
  save();
  show();
}
export function look(a) { // igual, pero con tu personaje
  const p = mine();
  if (!p || S.room.phase !== 'lobby') return;
  Object.assign(S.look, a);
  try { localStorage.setItem(LOOK, JSON.stringify(S.look)); } catch { /* se queda para esta sala */ }
  R.viste(S.room, p, a);
  if (S.host) { push(); return; }
  ask();
  show();
}
// Caritas: pasan por el anfitrión, una por segundo como mucho
const faced = new Map();
export function face(e) {
  if (!R.okCara(S.room, S.id, e)) return;
  if (S.host) net.broadcast({ type: 'CARA', id: S.id, e }); else net.sendToHost({ type: 'CARA', e });
  cb.face?.(S.id, e);
}
const asHost = (f) => (...x) => { if (S.host && S.room && f(...x) !== false) push(); };
export const host = {
  start: asHost(() => R.start(S.room)),
  finish: asHost(() => R.finish(S.room)),
  lobby: asHost(() => R.toLobby(S.room)),
  bot: asHost(() => !!R.addBot(S.room)),
  kick: asHost((id) => id !== S.id && R.leave(S.room, id)),
  rounds: asHost((n) => R.setRounds(S.room, n)),
};

// ---------- Mensajes ----------
function serve(m) { // solo anfitrión
  const r = S.room;
  if (m.type === 'JOIN') {
    if (m.v !== V) cb.old?.();
    if (!R.join(r, m.from, m.name, false, m.look)) { net.sendToClient(m.from, { type: 'FULL' }); return; }
    push();
  } else if (m.type === 'ACT') {
    if (r.auto || !R.action(r, m.from, m.a)) return;
    if (m.a.t === 'sel') { dirty = true; S.movedAt = performance.now(); } else push();
  } else if (m.type === 'CARA') {
    const now = performance.now();
    if (!R.okCara(r, m.from, m.e) || now - (faced.get(m.from) || -1e4) < 700) return;
    faced.set(m.from, now);
    net.broadcast({ type: 'CARA', id: m.from, e: m.e });
    cb.face?.(m.from, m.e);
  } else if (m.type === 'LEAVE') { R.leave(r, m.from); push(); }
}

function onState(m, now) {
  if (m.v !== V) cb.old?.();
  const r = m.room;
  if (!R.sane(r)) return;
  if (S.host) { // dos anfitriones: manda el relevo más reciente
    if (now - made < 8000 && S.room.players.length === 1 && S.room.term === 1) { S.code = R.newCode(); made = now; open(); push(); return; } // código ya cogido
    if (r.term < S.room.term || (r.term === S.room.term && m.from > S.id)) { push(); return; }
    S.host = false;
    net.setHostRole(false);
    ask();
  } else if (S.hostId && m.from !== S.hostId && (r.term < S.room.term || !S.room.players.some((p) => p.id === m.from))) return;
  if (S.room && m.from === S.hostId && r.term === S.room.term && r.rev < S.room.rev) return; // llega por dos servidores: descarta lo viejo
  heard = now;
  S.hostId = m.from;
  const inside = r.players.some((p) => p.id === S.id);
  if (S.ok && !inside && S.room?.players.some((p) => p.id === S.id)) { quit(); cb.out?.('Te han sacado de la sala'); return; }
  sent = sent.filter((x) => x.a.n >= r.n && now - x.first < GIVE_UP);
  if (r.auto) sent = [];
  S.room = S.ok ? R.merge(S.room, r, S.id, sent.length > 0) : r;
  if (inside) S.ok = true;
  save();
  if (S.ok) show();
}

function onMessage(m) {
  if (!m || typeof m !== 'object' || m.from === S.id || typeof m.from !== 'string' || !/^p[a-z0-9]{11}$/.test(m.from)) return;
  const now = performance.now();
  if (m.type === 'STATE') { onState(m, now); return; }
  if (S.host) {
    const known = keys.get(m.from), p = S.room.players.find((q) => q.id === m.from);
    if (m.type === 'DROPPED') { if (p) seen.set(m.from, now - GONE + 4000); return; } // aviso del servidor: si sigue vivo, su latido lo desmiente
    if (known ? known !== m.s : typeof m.s !== 'string' || m.s.length < 16) return;
    keys.set(m.from, m.s);
    seen.set(m.from, now);
    if (p && !p.on) { p.on = true; push(); }
    if (p || m.type === 'JOIN') serve(m);
  } else if (m.type === 'FULL' && (m.from === S.hostId || !S.ok)) { quit(); cb.out?.('La sala está llena'); } else if (m.from === S.hostId) {
    if (m.type === 'BEAT') heard = now;
    else if (m.type === 'CARA') { if (m.id !== S.id && R.okCara(S.room, m.id, m.e)) cb.face?.(m.id, m.e); }
    else if (m.type === 'HOST_CLOSED' && S.room) { R.leave(S.room, m.from); heard = now - HOST_GONE + 1000; }
  }
}

// ---------- Reloj ----------
function driveTurn(r, now) { // bots, gente sin red y gente despistada
  const p = R.current(r);
  if (!p) return false;
  if (!p.bot && !r.auto) {
    const away = !p.on;
    if (!away) awayAt = 0; else if (!awayAt) awayAt = now;
    if (!(away && now - awayAt > 4000) && now - S.movedAt < IDLE) return false;
    r.auto = true;
    awayAt = 0;
    botN = r.n; botAt = now + 600;
    return true;
  }
  if (botN !== r.n) { botN = r.n; botAt = Math.max(botAt, now + 1100); return false; }
  if (now < botAt) return false;
  const { a, wait } = R.botStep(r);
  if (!R.action(r, p.id, { ...a, n: r.n })) return false;
  botN = r.n;
  botAt = now + wait;
  return true;
}

function loop() {
  if (!S.code) return;
  const now = performance.now(), r = S.room;
  if (S.host) {
    let ch = false;
    for (const p of r.players) {
      if (p.bot || p.id === S.id || !p.on) continue;
      if (!seen.has(p.id)) seen.set(p.id, now);
      if (now - seen.get(p.id) > GONE) { p.on = false; ch = true; }
    }
    if (r.phase === 'game' && driveTurn(r, now)) ch = true;
    if (ch || (dirty && now - told > 180)) push();
    else if (now - beat > 2000) { beat = now; net.broadcast({ type: 'BEAT' }); }
    return;
  }
  if (S.net && !S.ok && now - joinAt > 1800) {
    ask();
    tries += 1;
    if (tries % 4 === 0) net.switchBroker();
    if (tries === 4) cb.slow?.();
  } else if (S.ok && now - beat > 3000) { beat = now; net.sendToHost({ type: 'HERE' }); }
  for (const x of sent) if (now - x.at > RESEND) { x.at = now; net.sendToHost({ type: 'ACT', a: x.a }); }
  const limit = S.ok ? HOST_GONE : 4500;
  if (!r || now - heard <= limit) return;
  // El anfitrión no contesta: relevo por orden
  const i = r.players.filter((p) => p.on && !p.bot && p.id !== S.hostId).findIndex((p) => p.id === S.id);
  if (i < 0 || now - heard <= limit + i * 2500) return;
  const old = r.players.find((p) => p.id === S.hostId);
  if (old && old.id !== S.id) old.on = false;
  r.term += 1;
  S.host = S.ok = true;
  S.hostId = S.id;
  S.movedAt = now;
  keys.clear(); seen.clear(); sent = [];
  net.setHostRole(true);
  push();
  cb.note?.('Ahora llevas tú la sala');
}
