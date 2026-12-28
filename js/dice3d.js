// Tapete con 5 dados 3D (CSS) que ruedan con física sencilla y se lanzan con toque o tirachinas.
// No conoce las reglas: la app decide qué se puede hacer a través de los callbacks.

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
// Giro (X, Y) que deja cada cara mirando hacia arriba (hacia la pantalla)
const ROT = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] };
const TILT = 20; // el tapete se mira algo desde delante: bajo la cara de arriba asoma la contigua, con sus puntos
// Hacia dónde mira cada cara en el cubo sin girar (z, hacia la pantalla; y, hacia abajo)
const NORMAL = { 1: [0, 0, 1], 6: [0, 0, -1], 3: [1, 0, 0], 4: [-1, 0, 0], 2: [0, -1, 0], 5: [0, 1, 0] };
const GAP = 9;
const MAX_PULL = 120; // arrastre máximo que cuenta para la fuerza
const TAP = 12;       // menos de esto es un toque, no un arrastre
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const face = (v) => `<div class="face f${v}" data-v="${v}">${Array.from({ length: 9 }, (_, k) => (PIPS[v].includes(k) ? '<span class="pip"></span>' : '<span></span>')).join('')}</div>`;
const cubeHTML = () => `<div class="d3-shadow"></div><div class="cube">${[1, 2, 3, 4, 5, 6].map((f) => `<div class="core c${f}"></div>`).join('')}${[1, 2, 3, 4, 5, 6].map(face).join('')}</div>`;
const near = (cur, target) => target + 360 * Math.round((cur - target) / 360);

export function createDiceTray(tray, { canTap, canAim, onDieTap, onLaunch, onBump, onSettle, onPace }) {
  const label = document.createElement('div');
  label.className = 'd3-label';
  const hint = document.createElement('div');
  hint.className = 'd3-hint';
  tray.append(hint, label);

  const bodies = Array.from({ length: 5 }, (_, i) => {
    const el = document.createElement('div');
    el.className = 'd3';
    el.dataset.i = i;
    el.innerHTML = cubeHTML();
    tray.append(el);
    return { el, cube: el.querySelector('.cube'), faces: [...el.querySelectorAll('.face')], x: 0, y: 0, a: 0, rx: 0, ry: 0, vx: 0, vy: 0, va: 0, v: 1, moving: false };
  });

  const size = () => parseFloat(getComputedStyle(tray).getPropertyValue('--ds')) || 56;
  const slots = () => {
    const s = size(), W = tray.clientWidth, H = tray.clientHeight;
    const x0 = (W - (5 * s + 4 * GAP)) / 2;
    return bodies.map((_, i) => ({ x: x0 + i * (s + GAP), y: (H - s) / 2 + 11 })); // algo bajos: arriba va «Lanzar dados»
  };
  const draw = (b) => {
    b.el.style.transform = `translate(${b.x}px,${b.y}px) rotate(${b.a}deg)`;
    b.cube.style.transform = `rotateX(${TILT}deg) rotateX(${b.rx}deg) rotateY(${b.ry}deg)`;
    // Las caras que no miran a la pantalla quedan en sombra
    const X = (b.rx * Math.PI) / 180, Y = (b.ry * Math.PI) / 180;
    b.faces.forEach((f, i) => {
      const [x, y, z] = NORMAL[i + 1], up = y * Math.sin(X) + (z * Math.cos(Y) - x * Math.sin(Y)) * Math.cos(X);
      f.classList.toggle('lado', up < 0.6);
    });
  };
  const faceUp = (b, v) => { b.v = v; b.rx = near(b.rx, ROT[v][0]); b.ry = near(b.ry, ROT[v][1]); };

  // Coloca los dados en fila con sus caras, sin animar (inicio, recarga, giro de pantalla)
  function place(values) {
    const visible = values.every((v) => v > 0);
    if (!visible) clearHighlight();
    tray.classList.toggle('empty', !visible);
    const d = slots();
    bodies.forEach((b, i) => {
      b.el.getAnimations().forEach((a) => a.cancel());
      b.cube.classList.remove('snap');
      b.x = d[i].x; b.y = d[i].y; b.a = 0;
      if (visible) faceUp(b, values[i]);
      draw(b);
    });
  }

  let raf = 0;
  let launchId = 0; // al cancelar o lanzar otra vez, lo pendiente del lanzamiento anterior ya no se aplica
  function cancel() {
    launchId += 1;
    cancelAnimationFrame(raf);
    raf = 0;
  }

  // Lanza los dados de idx con sus valores finales. vec = {x, y, vx, vy} del tirachinas, o null (lanzamiento normal)
  function launch(idx, values, vec) {
    cancel();
    const id = launchId;
    clearHighlight();
    tray.classList.remove('empty');
    const s = size(), R = s / 2, W = tray.clientWidth, H = tray.clientHeight, degPx = 180 / (Math.PI * R);
    const moving = idx.map((i) => bodies[i]);
    const still = bodies.filter((_, i) => !idx.includes(i));
    const from = vec || { x: W * 0.18, y: H - R, vx: 10 + Math.random() * 6, vy: -(6 + Math.random() * 5) };
    moving.forEach((b, k) => {
      b.el.getAnimations().forEach((a) => a.cancel());
      b.cube.classList.remove('snap');
      b.v = values[k];
      b.x = Math.min(W - s, Math.max(0, from.x - R + (k - 2) * 7));
      b.y = Math.min(H - s, Math.max(0, from.y - R + (((k * 3) % 5) - 2) * 6));
      const j = () => 0.8 + Math.random() * 0.4;
      b.vx = from.vx * j() + (Math.random() - 0.5) * 2;
      b.vy = from.vy * j() + (Math.random() - 0.5) * 2;
      b.va = (Math.random() - 0.5) * 20;
    });

    if (reduced()) {
      place(bodies.map((b) => b.v));
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      let last = performance.now(), quiet = 0, frames = 0;
      const began = last; // quiet: tiempo parados, en pasos de 1/60 s
      const all = [...moving, ...still];
      // Golpe de un dado: contra qué, con qué fuerza y a qué lado (-1 izquierda, 1 derecha)
      const bump = (kind, force, b) => onBump?.(kind, force, ((b.x + R) / W) * 2 - 1);
      const step = (now) => {
        const dt = Math.min(32, now - last) / 16.67;
        last = now;
        frames += 1;
        let busy = 0;
        for (const b of moving) {
          b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
          b.rx -= b.vy * dt * degPx; b.ry += b.vx * dt * degPx; // rueda según se desplaza
          const speed = Math.hypot(b.vx, b.vy);
          let hit = false;
          if (b.x < 0) { b.x = 0; b.vx = -b.vx * 0.6; hit = true; }
          if (b.x > W - s) { b.x = W - s; b.vx = -b.vx * 0.6; hit = true; }
          if (b.y < 0) { b.y = 0; b.vy = -b.vy * 0.6; hit = true; }
          if (b.y > H - s) { b.y = H - s; b.vy = -b.vy * 0.6; hit = true; }
          if (hit && speed > 3) bump('wall', speed, b);
          // Rozamiento según el tiempo: igual a 60, 90 o 120 Hz
          const f = Math.pow(0.955, dt);
          b.vx *= f; b.vy *= f; b.va *= Math.pow(0.93, dt);
          if (Math.hypot(b.vx, b.vy) > 0.15) busy += 1;
        }
        // Choques: los guardados no se mueven, solo estorban
        for (let i = 0; i < all.length; i += 1) {
          for (let k = i + 1; k < all.length; k += 1) {
            const a = all[i], c = all[k];
            const am = moving.includes(a), cm = moving.includes(c);
            if (!am && !cm) continue;
            const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy) || 1;
            if (d >= 2 * R) continue;
            const nx = dx / d, ny = dy / d, over = 2 * R - d;
            const wa = am && cm ? 0.5 : am ? 1 : 0, wc = am && cm ? 0.5 : cm ? 1 : 0;
            a.x -= nx * over * wa; a.y -= ny * over * wa; c.x += nx * over * wc; c.y += ny * over * wc;
            const rel = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
            if (rel >= 0) continue;
            if (rel < -1.5) bump('click', -rel, a);
            if (am && cm) {
              const imp = -rel * 0.85;
              a.vx -= nx * imp; a.vy -= ny * imp; c.vx += nx * imp; c.vy += ny * imp;
              a.va += imp * 3; c.va -= imp * 3;
            } else {
              // Rebote contra un dado quieto: se refleja la velocidad del que se mueve
              const m = am ? a : c, sgn = am ? 1 : -1, vn = (m.vx * nx + m.vy * ny) * sgn;
              if (vn > 0) { m.vx -= sgn * 1.6 * vn * nx; m.vy -= sgn * 1.6 * vn * ny; m.va += vn * 3; }
            }
          }
        }
        moving.forEach(draw);
        quiet = busy ? 0 : quiet + dt;
        if (quiet < 6) { raf = requestAnimationFrame(step); return; }
        onPace?.((now - began) / frames); // ms por fotograma
        // Asentar en su cara y volver a la fila
        moving.forEach((b) => { faceUp(b, b.v); b.cube.classList.add('snap'); draw(b); });
        const dest = slots();
        setTimeout(() => {
          if (id !== launchId) return;
          onSettle?.();
          const anims = bodies.map((b, i) => {
            const fromT = b.el.style.transform;
            b.x = dest[i].x; b.y = dest[i].y; b.a = 0;
            const to = `translate(${b.x}px,${b.y}px) rotate(0deg)`;
            if (fromT === to) return Promise.resolve();
            return b.el.animate([{ transform: fromT }, { transform: to }], { duration: 380, delay: i * 35, easing: 'cubic-bezier(.3,1.3,.5,1)', fill: 'forwards' })
              .finished.then(() => { draw(b); b.el.getAnimations().forEach((x) => x.cancel()); });
          });
          Promise.all(anims).then(resolve);
        }, 380);
      };
      raf = requestAnimationFrame(step);
    });
  }

  function setSelected(idx) {
    bodies.forEach((b, i) => b.el.classList.toggle('sel', idx.includes(i)));
  }

  // Jugada destacada: brillo y salto en los dados que la forman, el resto se apaga
  let hlTimer;
  function highlight(name, mask) {
    clearTimeout(hlTimer);
    hlTimer = setTimeout(clearHighlight, 2400); // se apaga solo para dejar elegir dados tranquilo
    label.textContent = name;
    label.classList.add('on');
    bodies.forEach((b, i) => {
      if (!mask[i]) { b.el.classList.add('dim'); return; }
      b.el.classList.add('hl');
      if (reduced()) return;
      const rot = b.cube.style.transform;
      b.cube.animate([{ transform: `translateY(0) ${rot}` }, { transform: `translateY(-16px) ${rot}` }, { transform: `translateY(0) ${rot}` }, { transform: `translateY(-5px) ${rot}` }, { transform: `translateY(0) ${rot}` }],
        { duration: 900, delay: i * 70, easing: 'ease-out' });
    });
  }
  function clearHighlight() {
    label.classList.remove('on');
    bodies.forEach((b) => b.el.classList.remove('hl', 'dim'));
  }

  function setHint(text) { hint.textContent = text; }

  // ---------- Entrada: toque o tirachinas ----------
  let start = null, arrow = null;
  const pos = (e) => { const r = tray.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const dropArrow = () => { arrow?.remove(); arrow = null; };
  tray.addEventListener('pointerdown', (e) => {
    if (!canTap()) return;
    start = { ...pos(e), die: e.target.closest('.d3')?.dataset.i };
    tray.setPointerCapture(e.pointerId);
  });
  tray.addEventListener('pointermove', (e) => {
    if (!start || !canAim()) return;
    const p = pos(e), dx = p.x - start.x, dy = p.y - start.y, len = Math.min(MAX_PULL, Math.hypot(dx, dy));
    if (len < TAP) { dropArrow(); return; }
    if (!arrow) { arrow = document.createElement('div'); arrow.className = 'd3-arrow'; tray.append(arrow); }
    // Flecha corta, gruesa y redondeada hacia el lado contrario del arrastre
    const L = 34 + len * 0.42, H = 34, m = H / 2;
    arrow.style.left = `${start.x}px`;
    arrow.style.top = `${start.y}px`;
    arrow.style.width = `${L}px`;
    arrow.style.transform = `rotate(${Math.atan2(-dy, -dx)}rad)`;
    arrow.innerHTML = `<svg width="${L}" height="${H}"><path d="M8 ${m} H${L - 16}" stroke="#ffcf6e" stroke-width="13" stroke-linecap="round" opacity=".85"/><path d="M${L - 20} 5 L${L - 4} ${m} L${L - 20} ${H - 5} Z" fill="#ffcf6e" stroke="#ffcf6e" stroke-width="8" stroke-linejoin="round"/></svg>`;
  });
  const end = (e) => {
    if (!start) return;
    const st = start;
    start = null;
    dropArrow();
    if (e.type === 'pointercancel') return;
    const p = pos(e), dx = p.x - st.x, dy = p.y - st.y, len = Math.hypot(dx, dy);
    if (len < TAP) {
      if (st.die != null) onDieTap(+st.die);
      else onLaunch(null);
      return;
    }
    if (!canAim()) return;
    const k = (Math.min(MAX_PULL, len) / len) * 0.17;
    onLaunch({ x: st.x, y: st.y, vx: -dx * k, vy: -dy * k });
  };
  tray.addEventListener('pointerup', end);
  tray.addEventListener('pointercancel', end);

  // Si cambia el ancho (girar el móvil), recolocar la fila
  let lastVals = null;
  new ResizeObserver(() => { if (lastVals && !raf) place(lastVals); }).observe(tray);
  const placeAndRemember = (values) => { cancel(); lastVals = values; place(values); };
  const launchAndRemember = (idx, values, vec, all) => {
    lastVals = null;
    return launch(idx, values, vec).then(() => { raf = 0; lastVals = all; });
  };

  return { place: placeAndRemember, launch: launchAndRemember, setSelected, highlight, clearHighlight, setHint };
}
