import { sfx } from './music.js';
// Efecte vizuale pentru lupta cu vrăji (18 Dec): particule în sloturi ("gata de tras"), atacul fiecărui element
// (foc, apă/tsunami, frunze, aer, pietre, lumină, întuneric) după costul cărții, și lovitura monstrului (slash + inimă spartă).
// Totul se desenează pe un canvas deasupra ferestrei (position: fixed, pointer-events: none): nu schimbă nicio mărime sau poziție.
const COLORS = {
  fire: ['#ffdf6b', '#ff9a2e', '#e5532b', '#b8281a'],
  water: ['#d8f1ff', '#7cc4ff', '#2f7fd6', '#1c4fa3'],
  grass: ['#d9f58a', '#8fd05a', '#3f9a3a', '#256b2a'],
  air: ['#ffffff', '#dff2f7', '#a9cfdb', '#8fb7c9'],
  rock: ['#d6bf9c', '#a98a62', '#8a6d4d', '#5e4730'],
  light: ['#ffffff', '#fff3a8', '#f5d34a', '#e8b81c'],
  dark: ['#e6c3ff', '#c27de6', '#a45cc4', '#5a2a78'],
};
const GLOW = new Set(['fire', 'water', 'light', 'dark', 'air']);
let cv = null, cx = null, parts = [], raf = 0, charging = false, lastT = 0, bolts = [];
const rnd = (a, b) => a + Math.random() * (b - a);
const pickC = (el) => { const c = COLORS[el]; return c[Math.floor(Math.random() * c.length)]; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// 24 Dec, co-op online: tot ce desenează efectele stă în afara oglinzii trimise invitaților (net-skip);
// invitatul rulează aceleași efecte în copia lui (stratul lui e în afara <body>, ca oglinda să nu-l șteargă).
const fxRoot = () => globalThis.__CD_FXROOT || document.body;
const addFx = (n) => { n.classList.add('net-skip'); fxRoot().appendChild(n); return n; };
function ensure() {
  if (!cv) {
    cv = document.createElement('canvas');
    cv.id = 'fx-canvas';
    cv.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:9999';
    addFx(cv);
    cx = cv.getContext('2d');
  }
  if (cv.width !== innerWidth || cv.height !== innerHeight) { cv.width = innerWidth; cv.height = innerHeight; }
}
function loop(t) {
  raf = 0;
  ensure();
  const dt = Math.max(0, Math.min(0.05, (t - lastT) / 1000 || 0.016)); lastT = t;
  if (charging && !document.querySelector('#modal-box .sf-play')) charging = false;
  if (charging && !document.getElementById('modal').classList.contains('hidden') && !document.querySelector('#modal-box .sf-play.casting')) emitCharge(dt);
  cx.clearRect(0, 0, cv.width, cv.height);
  parts = parts.filter((p) => (p.t += dt) < p.life);
  for (const p of parts) {
    p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += (p.vr || 0) * dt;
    const k = p.t / p.life;
    let a = (p.fade === 'in' ? Math.min(1, k * 4) : 1) * (1 - k * k);
    // Particulele care trec peste o carte sunt mai transparente (cartea rămâne lizibilă).
    if (p.al) a *= p.al;
    if (p.rects && p.rects.some((r) => p.x > r.left && p.x < r.right && p.y > r.top && p.y < r.bottom)) a *= 0.32;
    cx.globalAlpha = Math.max(0, a);
    cx.globalCompositeOperation = GLOW.has(p.el) ? 'lighter' : 'source-over';
    cx.fillStyle = cx.strokeStyle = p.c;
    const s = p.size * (p.shrink ? 1 - k * 0.7 : 1);
    if (p.shape === 'glowdot') {
      const R = p.size * (1.7 + 0.5 * Math.sin(p.t * 4 + p.rot)), g = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R * 2.2);
      g.addColorStop(0, '#fff'); g.addColorStop(0.25, p.c); g.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(p.x, p.y, R * 2.2, 0, 6.3); cx.fill();
    } else if (p.shape === 'bubble') {
      cx.lineWidth = 1.2; cx.beginPath(); cx.arc(p.x, p.y, s, 0, 6.3); cx.stroke();
      cx.globalAlpha *= 0.5; cx.beginPath(); cx.arc(p.x - s * 0.35, p.y - s * 0.35, Math.max(0.6, s * 0.25), 0, 6.3); cx.fill();
    } else if (p.shape === 'star') {
      const r = s * (0.6 + 0.4 * Math.sin(p.t * 14 + p.rot));
      cx.lineWidth = 1.3; cx.beginPath(); cx.moveTo(p.x - r * 2, p.y); cx.lineTo(p.x + r * 2, p.y); cx.moveTo(p.x, p.y - r * 2); cx.lineTo(p.x, p.y + r * 2); cx.stroke();
      cx.beginPath(); cx.arc(p.x, p.y, r * 0.6, 0, 6.3); cx.fill();
    } else if (p.shape === 'ring') {
      cx.lineWidth = Math.max(1, 5 * (1 - k)); cx.beginPath(); cx.arc(p.x, p.y, p.size * (0.3 + k * 4.5), 0, 6.3); cx.stroke();
    } else if (p.shape === 'flash') {
      const R = p.size * (0.6 + k * 0.8), g = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R); g.addColorStop(0, p.c); g.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(p.x, p.y, R, 0, 6.3); cx.fill();
    } else if (p.shape === 'streak') {
      cx.lineWidth = Math.max(1, s * 0.45); cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05); cx.stroke();
    } else if (p.shape === 'leaf') {
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.beginPath(); cx.ellipse(0, 0, s * 1.5, s * 0.7, 0, 0, 6.3); cx.fill(); cx.restore();
    } else if (p.shape === 'rock') {
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillRect(-s / 2, -s / 2, s, s * 0.8); cx.restore();
    } else if (GLOW.has(p.el) && s > 3) {
      const g = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, s * 1.8); g.addColorStop(0, p.c); g.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(p.x, p.y, s * 1.8, 0, 6.3); cx.fill();
    } else { cx.beginPath(); cx.arc(p.x, p.y, s, 0, 6.3); cx.fill(); }
  }
  // Gheare de monstru: urme curbe, groase la început și ascuțite la capăt, care se trag rapid peste ecran și apoi se sting.
  bolts = bolts.filter((b) => (b.t += dt) < b.life);
  for (const b of bolts) {
    const k = b.t / b.life, grow = Math.min(1, k * 5), a = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
    const N = 28, up = [], dn = [];
    for (let i = 0; i <= N * grow; i++) {
      const u = i / N, x = (1 - u) * (1 - u) * b.x1 + 2 * u * (1 - u) * b.cx + u * u * b.x2, y = (1 - u) * (1 - u) * b.y1 + 2 * u * (1 - u) * b.cy + u * u * b.y2;
      const tx = 2 * (1 - u) * (b.cx - b.x1) + 2 * u * (b.x2 - b.cx), ty = 2 * (1 - u) * (b.cy - b.y1) + 2 * u * (b.y2 - b.cy), L = Math.hypot(tx, ty) || 1;
      const hw = b.w * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.04)), 0.6) * (1 - u * 0.55) * 0.5;
      up.push([x - (ty / L) * hw, y + (tx / L) * hw]); dn.push([x + (ty / L) * hw, y - (tx / L) * hw]);
    }
    if (up.length < 2) continue;
    const path = () => { cx.beginPath(); up.forEach(([x, y], i) => (i ? cx.lineTo(x, y) : cx.moveTo(x, y))); for (let i = dn.length - 1; i >= 0; i--) cx.lineTo(dn[i][0], dn[i][1]); cx.closePath(); };
    cx.globalAlpha = a; cx.globalCompositeOperation = 'source-over';
    cx.shadowColor = '#ff2010'; cx.shadowBlur = 22; cx.fillStyle = '#c4160c'; path(); cx.fill();           // urma roșie, cu strălucire
    cx.shadowBlur = 0; cx.globalCompositeOperation = 'lighter'; cx.fillStyle = 'rgba(255,200,170,.8)';      // miez luminos subțire
    cx.save(); cx.translate(-b.w * 0.05, -b.w * 0.05); cx.scale(1, 1); path(); cx.restore(); cx.globalAlpha = a * 0.5; cx.fill();
    cx.globalAlpha = a;
  }
  cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
  if (parts.length || bolts.length || charging) raf = requestAnimationFrame(loop); else cx.clearRect(0, 0, cv.width, cv.height);
}
const kick = () => { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(loop); } };
const add = (o) => parts.push({ t: 0, life: 0.6, size: 4, vx: 0, vy: 0, g: 0, rot: 0, vr: 0, shape: 'dot', al: 0.62, ...o }); // al: atacurile sunt translucide, nu stridente

// ---------- Particule în sloturile cărților jucate (strălucesc ca și cum sunt gata de tras) ----------
// Nivelul cărții = numărul pozei (0-10): 1 = 0-3, 2 = 4-5, 3 = 6-9, 4 = 10. Totul discret, ca să nu fure atenția de la joc:
// 1: doar o strălucire ușoară (CSS). 2: puncte mici + licurici mai mari, rar. 3: + o dâră de energie ca de cerneală care înconjoară
// cartea încet. 4: + canalizare: energie care curge spre carte din toate părțile, și a doua dâră.
const heads = new WeakMap();
function perim(r, d) {
  const w = r.width, h = r.height, per = 2 * (w + h);
  d = ((d % per) + per) % per;
  if (d < w) return [r.left + d, r.top, 0, -1];
  if ((d -= w) < h) return [r.right, r.top + d, 1, 0];
  if ((d -= h) < w) return [r.right - d, r.bottom, 0, 1];
  d -= w; return [r.left, r.bottom - d, -1, 0];
}
function emitCharge(dt) {
  const els = [...document.querySelectorAll('#modal-box .sf-play .scard[data-p]')];
  const rects = els.map((e) => e.getBoundingClientRect());
  const addC = (o) => parts.push({ t: 0, life: 1, size: 2, vx: 0, vy: 0, g: 0, rot: 0, vr: 0, shape: 'dot', rects, al: 0.7, ...o });
  const tick = (rate) => { const w = rate * dt; return Math.floor(w) + (Math.random() < w % 1 ? 1 : 0); };
  els.forEach((e, idx) => {
    const r = rects[idx], key = COLORS[e.dataset.el] ? e.dataset.el : 'fire', tier = +e.dataset.tier || 1;
    if (tier < 2) return;
    const per = 2 * (r.width + r.height);
    const onEdge = () => { const [x, y, nx, ny] = perim(r, Math.random() * per); return { x, y, nx, ny }; };
    // Puncte mici, rare (tier 2+).
    for (let i = tick(5); i > 0; i--) {
      const q = onEdge();
      addC({ el: key, c: pickC(key), x: q.x, y: q.y, vx: q.nx * rnd(2, 10), vy: q.ny * rnd(2, 10) - rnd(6, 18), size: rnd(0.8, 1.7), life: rnd(1.6, 2.8), fade: 'in', shrink: true });
    }
    // Licurici: puncte mai mari, cu strălucire care pulsează, plutesc încet.
    for (let i = tick(1.2); i > 0; i--) {
      const q = onEdge();
      addC({ el: key, c: COLORS[key][1], x: q.x + q.nx * rnd(2, 14), y: q.y + q.ny * rnd(2, 14), vx: rnd(-8, 8), vy: rnd(-14, -3), size: rnd(2.6, 4.2), life: rnd(2.2, 3.4), fade: 'in', shape: 'glowdot', rot: rnd(0, 6), al: 0.8 });
    }
    // Dâra de energie (tier 3+; tier 4 are două): un cap care înconjoară cartea încet și lasă o urmă subțire.
    if (tier >= 3) {
      let h = heads.get(e);
      if (!h) { h = { d: Math.random() * per }; heads.set(e, h); }
      h.d += dt * per / 5.5;
      const heads_n = tier >= 4 ? 2 : 1;
      for (let k = 0; k < heads_n; k++) {
        const [x, y, nx, ny] = perim(r, h.d + (k * per) / 2), wob = Math.sin(h.d * 0.05 + k) * 4;
        for (let i = tick(48); i > 0; i--) addC({ el: key, c: pickC(key), x: x + nx * (3 + wob) + rnd(-1, 1), y: y + ny * (3 + wob) + rnd(-1, 1), vx: nx * rnd(1, 7), vy: ny * rnd(1, 7) - 2, size: rnd(1, 2), life: rnd(0.9, 1.5), shrink: true, al: 0.55 });
      }
    }
    // Canalizare (tier 4): particule care curg spre carte din toate părțile, ca energia strânsă în ea.
    if (tier >= 4) {
      const cxm = r.left + r.width / 2, cym = r.top + r.height / 2, R = Math.max(r.width, r.height) * 0.85;
      for (let i = tick(14); i > 0; i--) {
        const a = rnd(0, 6.283), x = cxm + Math.cos(a) * (R + rnd(0, 26)), y = cym + Math.sin(a) * (R + rnd(0, 26)), life = rnd(1.1, 1.7);
        addC({ el: key, c: pickC(key), x, y, vx: (cxm - x) / life * 0.8, vy: (cym - y) / life * 0.8, size: rnd(1, 2.2), life, fade: 'in', shrink: true, al: 0.5 });
      }
    }
  });
}
export function startCharge() { charging = true; kick(); }
export function stopCharge() { charging = false; }

// ---------- Atacul unei cărți: proiectil cu urmă spre monstru + impact cu undă de șoc, după element și cost (0-5) ----------
function impact(el, x, y, lvl, mul = 1) { // mul < 1: nivelul 1 (cărțile 0-3) are un efect mai mic
  const n = Math.round((11 + lvl * 8) * mul), big = (14 + lvl * 5) * mul;
  add({ el, c: pickC(el), x, y, shape: 'flash', size: (44 + lvl * 16) * mul, life: 0.6, al: 0.4 });
  if (mul >= 1) add({ el, c: COLORS[el][0], x, y, shape: 'ring', size: big, life: 0.9, al: 0.45 });
  if (lvl >= 2) add({ el, c: COLORS[el][1], x, y, shape: 'ring', size: big * 0.7, life: 0.75 });
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.283), sp = rnd(70, 200 + lvl * 55) * (0.5 + mul * 0.5);
    const o = { el, c: pickC(el), x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(0.5, 1.2 + lvl * 0.1), size: (rnd(1.5, 4) * (Math.random() < 0.3 ? 2.2 : 1) + lvl * 0.8) * (0.55 + mul * 0.45), shrink: true, rot: rnd(0, 6), vr: rnd(-7, 7) };
    if (el === 'fire') add({ ...o, vy: o.vy - 120, g: -60, size: o.size * 1.2 });
    else if (el === 'water') add({ ...o, vy: o.vy - 140, g: 520 });
    else if (el === 'grass') add({ ...o, shape: 'leaf', g: 120 });
    else if (el === 'air') add({ ...o, shape: 'streak', vx: o.vx * 2.4, vy: o.vy * 2.4, life: 0.3 });
    else if (el === 'rock') add({ ...o, shape: 'rock', vy: o.vy - 160, g: 700 });
    else if (el === 'light') add({ ...o, shape: i % 3 === 0 ? 'streak' : 'dot', vx: o.vx * 1.6, vy: o.vy * 1.6 });
    else add({ ...o, vx: -o.vx * 0.9, vy: -o.vy * 0.9, life: 0.28 }), add({ ...o, life: 0.6 }); // întuneric: implozie apoi explozie
  }
}
function trail(el, x, y, vx, vy, lvl) {
  const base = { el, c: pickC(el), x: x + rnd(-4, 4), y: y + rnd(-4, 4), life: rnd(0.4, 0.85), size: rnd(1.5, 3 + lvl * 1.2) * (Math.random() < 0.25 ? 1.8 : 1), shrink: true, vx: -vx * 0.12 + rnd(-35, 35), vy: -vy * 0.12 + rnd(-35, 35) };
  if (el === 'fire') add({ ...base, vy: base.vy - 50, size: base.size * 1.5 });
  else if (el === 'water') add({ ...base, g: 260 });
  else if (el === 'grass') add({ ...base, shape: 'leaf', vr: rnd(-9, 9) });
  else if (el === 'air') add({ ...base, shape: 'streak', vx: vx * 0.4, vy: vy * 0.4, size: 3 + lvl });
  else if (el === 'rock') add({ ...base, shape: 'rock', g: 380 });
  else add({ ...base, life: rnd(0.3, 0.6) });
}
// Proiectilul: capul zboară de la carte spre monstru (accelerând), lasă urmă; la sosire se rezolvă.
function projectile(el, from, to, lvl, ms) {
  return new Promise((res) => {
    const t0 = performance.now();
    const spin = Math.random() * 6.28;
    const sc = rnd(0.7, 1.45);                       // unele proiectile mai mici, altele mai mari
    const arc = (Math.random() < 0.5 ? -1 : 1) * rnd(30, 90);
    const dx0 = to.x - from.x, dy0 = to.y - from.y, dl = Math.hypot(dx0, dy0) || 1;
    const id = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms), e = k * k * (3 - 2 * k) * 0.6 + k * k * 0.4;
      const bend = Math.sin(Math.PI * e) * arc;
      const x = from.x + dx0 * e - (dy0 / dl) * bend, y = from.y + dy0 * e + (dx0 / dl) * bend;
      const vx = (to.x - from.x) / ms * 1000, vy = (to.y - from.y) / ms * 1000;
      const head = (5 + lvl * 2) * sc;
      add({ el, c: COLORS[el][0], x, y, shape: 'flash', size: head * 2.2, life: 0.09, al: 0.5 });          // miezul strălucitor
      add({ el, c: COLORS[el][2], x, y, size: head, life: 0.12, shape: el === 'air' ? 'streak' : 'dot', vx: vx * 0.3, vy: vy * 0.3 });
      for (let j = 0; j < 1 + Math.ceil(lvl / 2); j++) trail(el, x, y, vx, vy, lvl);
      if (el === 'dark' || el === 'grass') { // spirală în jurul capului
        const a = spin + k * 30, r = head * 1.8;
        add({ el, c: pickC(el), x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, size: 2.5 + lvl * 0.5, life: 0.25, shape: el === 'grass' ? 'leaf' : 'dot', rot: a, vr: 6 });
      }
      kick();
      if (k >= 1) { clearInterval(id); res(); }
    }, 16);
  });
}
// Lumina: un fascicul vertical din cer peste monstru (ca Holy Bolt).
function beam(to, lvl, spd = 1) {
  return new Promise((res) => {
    let i = 0;
    const id = setInterval(() => {
      for (let j = 0; j < 14 + lvl * 4; j++) {
        const y = rnd(0, to.y);
        add({ el: 'light', c: pickC('light'), x: to.x + rnd(-10 - lvl * 3, 10 + lvl * 3), y, vx: rnd(-14, 14), vy: rnd(100, 300), size: rnd(2, 4 + lvl), life: rnd(0.2, 0.4), shrink: true });
      }
      add({ el: 'light', c: '#ffffff', x: to.x, y: to.y * 0.5, shape: 'flash', size: 40 + lvl * 8, life: 0.12 });
      kick();
      if (++i > Math.round(14 * spd)) { clearInterval(id); res(); }
    }, 16);
  });
}
// Tsunami: cost mare la apă = un val lat care mătură monstrul de la stânga la dreapta.
function wave(rect, lvl) {
  const n = 40 + lvl * 8;
  for (let i = 0; i < n; i++) add({ el: 'water', c: pickC('water'), x: rect.left - rnd(60, 260), y: rect.top + rnd(0.05, 1) * rect.height, vx: rnd(560, 980), vy: rnd(-90, 40), g: 80, life: rnd(0.55, 0.95), size: rnd(4, 9 + lvl), shrink: true });
}
function shake(box, lvl) {
  if (!box) return;
  box.style.setProperty('--shk', `${2 + lvl * 2}px`);
  box.classList.remove('shaking'); void box.offsetWidth; box.classList.add('shaking');
  setTimeout(() => box.classList.remove('shaking'), 380);
}
function hit(monEl) {
  if (!monEl) return;
  monEl.classList.remove('struck'); void monEl.offsetWidth; monEl.classList.add('struck');
  setTimeout(() => monEl.classList.remove('struck'), 420);
}
// ---------- Lovituri „wow" (20 Dec, previzualizare): impact mare pe element, pentru cărțile de nivel 3 (6-9) și 4 (10) ----------
// Variante Fire: A = explozie, B = pilon de foc din pământ, C = meteor. Nivel 3 = aceeași idee, mai mică, fără flash pe ecran.
export function flyFx(el, fromRect, monEl, lvl) {
  ensure();
  const mr = monEl.getBoundingClientRect();
  return projectile(el, { x: fromRect.left + fromRect.width / 2, y: fromRect.top }, { x: mr.left + mr.width / 2, y: mr.top + mr.height * 0.5 }, lvl, (700 + lvl * 60) * SPD);
}
function screenFlash(color, ms = 380, op = 0.45) {
  const d = document.createElement('div');
  d.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:9997;background:radial-gradient(ellipse at center, ${color} 0%, transparent 75%);opacity:${op};transition:opacity ${ms}ms ease-out`;
  addFx(d);
  requestAnimationFrame(() => requestAnimationFrame(() => { d.style.opacity = '0'; }));
  setTimeout(() => d.remove(), ms + 60);
}
function burn(monEl, ms = 900) {
  monEl.classList.remove('burning'); void monEl.offsetWidth; monEl.classList.add('burning');
  setTimeout(() => monEl.classList.remove('burning'), ms);
}
const smokeP = (x, y, size) => add({ el: 'smoke', c: Math.random() < 0.5 ? '#3a2a22' : '#55453a', x, y, shape: 'flash', size, life: rnd(0.9, 1.5), vx: rnd(-25, 25), vy: rnd(-60, -25), al: 0.35 });
function fireBurst(x, y, k) {           // k = 1 la nivel 4, ~0.55 la nivel 3
  add({ el: 'fire', c: '#ffffff', x, y, shape: 'flash', size: 150 * k + 60, life: 0.35, al: 0.8 });
  add({ el: 'fire', c: '#ff9a2e', x, y, shape: 'flash', size: 230 * k + 60, life: 0.7, al: 0.6 });
  add({ el: 'fire', c: '#ffdf6b', x, y, shape: 'ring', size: 30 + 30 * k, life: 0.7, al: 0.8 });
  add({ el: 'fire', c: '#e5532b', x, y, shape: 'ring', size: 20 + 20 * k, life: 1.0, al: 0.6 });
  for (let i = 0; i < 140 * k; i++) {
    const a = rnd(0, 6.283), sp = rnd(120, 520 * k + 120);
    add({ el: 'fire', c: pickC('fire'), x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8 - 80, g: -90, life: rnd(0.5, 1.2), size: rnd(5, 13) * (Math.random() < 0.25 ? 1.8 : 1), shrink: true, al: 0.85 });
  }
  for (let i = 0; i < 50 * k; i++) add({ el: 'fire', c: Math.random() < 0.5 ? '#ffdf6b' : '#ff9a2e', x: x + rnd(-40, 40), y: y + rnd(-30, 30), vx: rnd(-120, 120), vy: rnd(-260, -60), g: 40, life: rnd(1.2, 2.2), size: rnd(1.2, 2.4), al: 0.9 });
  setTimeout(() => { for (let i = 0; i < 12 * k; i++) smokeP(x + rnd(-70, 70) * k, y + rnd(-60, 20), rnd(40, 80) * k); kick(); }, 250);
}

// Impactele mari ale celorlalte elemente (nivel 3 = k 0.55, nivel 4 = k 1). La nivel 4 se așteaptă doar ~0,5 s, restul efectului continuă singur.
async function wowOther(el, monEl, r, x, y, lvl, k, box) {
  const big = lvl >= 4, C = COLORS[el];
  const rain = (n, f) => { for (let i = 0; i < n; i++) f(i); kick(); };
  const loop = (ms, every, f) => { const t0 = performance.now(); const id = setInterval(() => { f((performance.now() - t0) / ms); kick(); if (performance.now() - t0 > ms) clearInterval(id); }, every); };
  hit(monEl); shake(box, big ? 6 : 3);
  if (el === 'water') {
    screenFlash('rgba(80,160,255,.9)', 500, big ? 0.45 : 0.25);
    for (let w = 0; w < (big ? 3 : 2); w++) setTimeout(() => { for (let i = 0; i < 90 * k + 20; i++) add({ el, c: pickC(el), x: r.left - rnd(60, 380), y: r.top + rnd(0, 1) * r.height, vx: rnd(700, 1250), vy: rnd(-160, 60), g: 160, life: rnd(0.6, 1.0), size: rnd(6, 15), shrink: true, al: 0.8 }); kick(); }, w * 160);
    setTimeout(() => { add({ el, c: '#ffffff', x, y, shape: 'flash', size: 220 * k + 60, life: 0.4, al: 0.6 }); add({ el, c: C[1], x, y, shape: 'ring', size: 40 + 30 * k, life: 0.9, al: 0.8 });
      rain(110 * k + 20, () => add({ el, c: pickC(el), x: x + rnd(-60, 60), y: y + rnd(-20, 40), vx: rnd(-280, 280), vy: -rnd(350, 900), g: 1000, life: rnd(0.7, 1.3), size: rnd(4, 11), shrink: true, al: 0.85 })); }, 280);
    loop(1000, 40, () => add({ el, c: C[0], x: x + rnd(-0.5, 0.5) * r.width, y: y + rnd(-0.4, 0.4) * r.height, shape: 'bubble', size: rnd(3, 8), vy: -rnd(40, 120), life: 1, al: 0.8 }));
    await wait(big ? 500 : 800);
  } else if (el === 'grass') {
    screenFlash('rgba(120,220,90,.85)', 500, big ? 0.35 : 0.2);
    const n = big ? 9 : 5;
    for (let v = 0; v < n; v++) { const a0 = (v / n) * 6.283 + rnd(-0.2, 0.2); setTimeout(() => {
      const sx = x + Math.cos(a0) * 330, sy = y + Math.sin(a0) * 280, t0 = performance.now();
      const id = setInterval(() => { const kk = Math.min(1, (performance.now() - t0) / 280), px = sx + (x - sx) * kk + Math.sin(kk * 9 + v) * 22, py = sy + (y - sy) * kk + Math.cos(kk * 9 + v) * 22;
        add({ el, c: Math.random() < 0.5 ? C[1] : C[2], x: px, y: py, size: rnd(5, 9), life: 0.8, al: 0.9, shrink: true }); add({ el, c: C[0], x: px + rnd(-8, 8), y: py + rnd(-8, 8), shape: 'leaf', size: rnd(3, 6), rot: rnd(0, 6), vr: rnd(-6, 6), life: 0.9, al: 0.9 }); kick(); if (kk >= 1) clearInterval(id); }, 16); }, v * 30); }
    setTimeout(() => { add({ el, c: '#f2ffc8', x, y, shape: 'flash', size: 200 * k + 60, life: 0.4, al: 0.6 }); add({ el, c: C[0], x, y, shape: 'ring', size: 40 + 25 * k, life: 0.8, al: 0.8 });
      rain(100 * k + 20, () => { const a = rnd(0, 6.283), sp = rnd(120, 600 * k + 150); add({ el, c: pickC(el), x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, g: 260, shape: 'leaf', size: rnd(4, 9), rot: rnd(0, 6), vr: rnd(-9, 9), life: rnd(0.9, 1.7), al: 0.9 }); }); }, 300);
    await wait(big ? 550 : 850);
  } else if (el === 'air') {
    screenFlash('rgba(235,250,255,.9)', 400, big ? 0.4 : 0.2);
    loop(big ? 900 : 650, 16, (kk) => { for (let i = 0; i < 12 * k + 4; i++) { const a = rnd(0, 6.283) + kk * 14, d = rnd(30, 230) * (0.4 + kk * 0.8);
      add({ el, c: pickC(el), x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.55 - kk * 100, vx: -Math.sin(a) * 520, vy: Math.cos(a) * 260, shape: 'streak', size: rnd(3, 7), life: 0.35, al: 0.85 }); } });
    [0, 130, 280].slice(0, big ? 3 : 2).forEach((d, i) => setTimeout(() => { add({ el, c: '#ffffff', x, y, shape: 'ring', size: 40 + i * 25, life: 0.9, al: 0.9 }); add({ el, c: C[2], x, y, shape: 'flash', size: 260 * k + 60, life: 0.4, al: 0.4 }); kick(); }, d));
    rain(70 * k + 20, () => add({ el, c: pickC(el), x: r.left - rnd(0, 300), y: r.top + rnd(0, 1) * r.height, vx: rnd(900, 1500), vy: rnd(-60, 60), shape: 'streak', size: rnd(3, 6), life: 0.5, al: 0.8 }));
    await wait(big ? 500 : 800);
  } else if (el === 'rock') {
    const n = big ? 5 : 2;
    for (let b = 0; b < n; b++) setTimeout(() => {
      const bx = x + (b - (n - 1) / 2) * r.width * 0.22 + rnd(-10, 10), t0 = performance.now(), sy = r.top - 330, ty = y + rnd(-30, 50), sz = rnd(16, 26) * (0.7 + k * 0.5);
      const id = setInterval(() => { const kk = Math.min(1, (performance.now() - t0) / 230), py = sy + (ty - sy) * kk * kk;
        add({ el, c: pickC(el), x: bx, y: py, shape: 'rock', size: sz, rot: kk * 6 + b, life: 0.1, al: 1 }); add({ el, c: C[0], x: bx + rnd(-6, 6), y: py - 10, size: 3, life: 0.3, shrink: true, al: 0.5 }); kick();
        if (kk >= 1) { clearInterval(id);
          add({ el, c: C[1], x: bx, y: ty, shape: 'flash', size: 130, life: 0.5, al: 0.5 }); add({ el, c: C[0], x: bx, y: ty, shape: 'ring', size: 22, life: 0.6, al: 0.7 });
          rain(26 * k + 8, () => add({ el, c: pickC(el), x: bx, y: ty, vx: rnd(-380, 380), vy: -rnd(200, 700), g: 1300, shape: 'rock', size: rnd(3, 9), rot: rnd(0, 6), vr: rnd(-12, 12), life: rnd(0.7, 1.3), al: 1 }));
          for (let i = 0; i < 5; i++) add({ el: 'smoke', c: '#9a8366', x: bx + rnd(-30, 30), y: ty + rnd(-10, 30), shape: 'flash', size: rnd(50, 90), life: rnd(0.9, 1.5), vx: rnd(-60, 60), vy: rnd(-40, -10), al: 0.3 });
          if (big) screenFlash('rgba(200,170,120,.6)', 260, 0.15); shake(box, big ? 5 : 3); } }, 16); }, b * (big ? 70 : 120));
    await wait(big ? 520 : 750);
  } else if (el === 'light') {
    screenFlash('rgba(255,250,210,1)', big ? 650 : 400, big ? 0.7 : 0.35);
    loop(big ? 800 : 600, 16, (kk) => { for (let i = 0; i < 22 * k + 6; i++) add({ el, c: pickC(el), x: x + rnd(-1, 1) * (30 + 50 * k), y: rnd(0, y), vx: rnd(-12, 12), vy: rnd(500, 1100), shape: 'streak', size: rnd(3, 8), life: 0.3, al: 0.9 }); add({ el, c: '#ffffff', x, y: y * 0.5, shape: 'flash', size: 120 + 80 * k, life: 0.12, al: 0.6 }); });
    setTimeout(() => { add({ el, c: '#ffffff', x, y, shape: 'flash', size: 300 * k + 80, life: 0.5, al: 0.9 }); add({ el, c: C[2], x, y, shape: 'ring', size: 40 + 30 * k, life: 1.0, al: 0.9 });
      for (let i = 0; i < 14 * (big ? 2 : 1); i++) { const a = (i / (14 * (big ? 2 : 1))) * 6.283; for (let d = 0; d < 8; d++) add({ el, c: C[1], x: x + Math.cos(a) * d * 28, y: y + Math.sin(a) * d * 28, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, size: 4 - d * 0.3, life: 0.6, al: 0.8, shrink: true }); }
      rain(70 * k + 10, () => add({ el, c: pickC(el), x: x + rnd(-40, 40), y: y + rnd(-40, 40), vx: rnd(-90, 90), vy: -rnd(60, 340), life: rnd(1, 2), size: rnd(1.5, 3), al: 0.9 })); }, 300);
    await wait(big ? 550 : 800);
  } else { // dark: implozie (gaură neagră), apoi explozie
    const t0 = performance.now(), dur = big ? 260 : 220;
    await new Promise((res) => { const id = setInterval(() => { const kk = (performance.now() - t0) / dur;
      for (let i = 0; i < 16 * k + 6; i++) { const a = rnd(0, 6.283), d = rnd(120, 360), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.85; add({ el, c: pickC(el), x: px, y: py, vx: (x - px) / 0.22, vy: (y - py) / 0.22, life: 0.22, size: rnd(3, 8), shrink: true, al: 0.9 }); }
      add({ el, c: '#1a0630', x, y, shape: 'flash', size: 60 + kk * 110 * k + 40, life: 0.12, al: 0.9, el2: 1 }); kick(); if (kk >= 1) { clearInterval(id); res(); } }, 16); });
    screenFlash('rgba(120,40,170,.95)', 600, big ? 0.55 : 0.3);
    add({ el, c: '#ffffff', x, y, shape: 'flash', size: 120 * k + 40, life: 0.25, al: 0.7 }); add({ el, c: C[1], x, y, shape: 'ring', size: 30 + 30 * k, life: 0.9, al: 0.9 }); if (big) add({ el, c: C[2], x, y, shape: 'ring', size: 70, life: 1.2, al: 0.8 });
    rain(120 * k + 20, () => { const a = rnd(0, 6.283), sp = rnd(160, 650 * k + 160); add({ el, c: pickC(el), x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(0.6, 1.4), size: rnd(3, 9), shrink: true, al: 0.9 }); });
    for (let i = 0; i < 8 * k + 2; i++) smokeP(x + rnd(-80, 80), y + rnd(-80, 80), rnd(60, 110));
    await wait(big ? 500 : 800);
  }
}
export async function wowImpact(el, variant, monEl, lvl, box) {
  ensure();
  const r = monEl.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, k = lvl >= 4 ? 1 : 0.55;
  if (el !== 'fire') { await wowOther(el, monEl, r, x, y, lvl, k, box); return; }
  if (variant === 'A' && lvl >= 4) {
    // Nivel 4 (cartea 10): energia e trasă în monstru, apoi explozie uriașă în 3 unde, coloane de foc în jur, flash pe tot ecranul, foc care mai arde după.
    const t0 = performance.now();
    await new Promise((res) => {
      const id = setInterval(() => {
        const kk = (performance.now() - t0) / 240;
        for (let i = 0; i < 14; i++) { const a = rnd(0, 6.283), d = rnd(180, 420), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.8;
          add({ el: 'fire', c: pickC('fire'), x: px, y: py, vx: (x - px) / 0.24, vy: (y - py) / 0.24, life: 0.24, size: rnd(3, 8), shrink: true, al: 0.9 }); }
        add({ el: 'fire', c: '#ffdf6b', x, y, shape: 'flash', size: 40 + kk * 120, life: 0.12, al: 0.7 });
        kick(); if (kk >= 1) { clearInterval(id); res(); }
      }, 16);
    });
    screenFlash('rgba(255,255,240,1)', 260, 0.8);
    setTimeout(() => screenFlash('rgba(255,120,30,.95)', 900, 0.5), 120);
    fireBurst(x, y, 1.5); hit(monEl); burn(monEl, 1800); shake(box, 7);
    [0, 140, 300].forEach((d, i) => setTimeout(() => { add({ el: 'fire', c: i ? '#ff9a2e' : '#ffffff', x, y, shape: 'ring', size: 60 + i * 40, life: 1.1, al: 0.85 }); add({ el: 'fire', c: '#e5532b', x, y, shape: 'flash', size: 340 + i * 80, life: 0.8, al: 0.45 }); kick(); }, d));
    for (let c = 0; c < 7; c++) setTimeout(() => {
      const cxp = x + rnd(-1.5, 1.5) * r.width * 0.45, base = r.bottom + 10;
      for (let i = 0; i < 40; i++) add({ el: 'fire', c: pickC('fire'), x: cxp + rnd(-14, 14), y: base - rnd(0, 20), vx: rnd(-30, 30), vy: -rnd(500, 1000), g: 400, life: rnd(0.5, 1.0), size: rnd(6, 14), shrink: true, al: 0.85 });
      kick(); }, 150 + c * 70);
    for (let i = 0; i < 60; i++) add({ el: 'rock', c: Math.random() < 0.5 ? '#4a1e10' : '#ff7a2a', x, y, vx: rnd(-560, 560), vy: rnd(-760, -240), g: 1100, life: rnd(0.8, 1.5), size: rnd(4, 10), shape: 'rock', rot: rnd(0, 6), vr: rnd(-12, 12), al: 0.95 });
    const t1 = performance.now();
    const id2 = setInterval(() => { for (let i = 0; i < 10; i++) add({ el: 'fire', c: pickC('fire'), x: x + rnd(-0.5, 0.5) * r.width, y: r.bottom - rnd(0, 60), vx: rnd(-25, 25), vy: rnd(-260, -100), life: rnd(0.5, 1.0), size: rnd(5, 11), shrink: true, al: 0.75 }); if (Math.random() < 0.3) smokeP(x + rnd(-0.4, 0.4) * r.width, r.top + rnd(0, r.height), rnd(50, 90)); kick(); if (performance.now() - t1 > 1400) clearInterval(id2); }, 30);
    await wait(450); // restul (foc, fum) arde mai departe singur, fără să țină următoarea carte
  } else if (variant === 'A') {
    fireBurst(x, y, k); hit(monEl); burn(monEl, 900 * k + 300);
    shake(box, 2); kick();
    await wait(900);
  } else if (variant === 'B') {
    const t0 = performance.now(), dur = 520 + 380 * k;
    add({ el: 'fire', c: '#ffffff', x, y: r.bottom - 10, shape: 'flash', size: 120 * k + 40, life: 0.4, al: 0.7 });
    burn(monEl, dur + 400); hit(monEl); shake(box, lvl >= 4 ? 3 : 1);
    if (lvl >= 4) screenFlash('rgba(255,110,30,.85)', 600, 0.35);
    await new Promise((res) => {
      const id = setInterval(() => {
        const kk = (performance.now() - t0) / dur, w = r.width * (0.35 + 0.35 * k);
        for (let i = 0; i < 26 * k + 6; i++) {
          const ox = rnd(-0.5, 0.5) * w * (1 - Math.abs(Math.sin(kk * 3)) * 0.2);
          add({ el: 'fire', c: pickC('fire'), x: x + ox, y: r.bottom + rnd(-10, 10), vx: -ox * 0.6, vy: -rnd(500, 820 + 250 * k), g: 200, life: rnd(0.45, 0.85), size: rnd(7, 15) * (1 - Math.abs(ox) / w), shrink: true, al: 0.8 });
        }
        if (Math.random() < 0.5) add({ el: 'fire', c: '#ffdf6b', x: x + rnd(-w / 2, w / 2), y: r.bottom, vx: rnd(-60, 60), vy: rnd(-900, -600), life: 0.5, size: 2, shape: 'streak' });
        kick();
        if (kk >= 1) { clearInterval(id); res(); }
      }, 16);
    });
    fireBurst(x, r.top + 30, k * 0.6);
    await wait(700);
  } else {
    const sx = x + 560, sy = y - 620, ms = 420, t0 = performance.now(), head = 18 + 14 * k;
    await new Promise((res) => {
      const id = setInterval(() => {
        const kk = Math.min(1, (performance.now() - t0) / ms), e = kk * kk;
        const px = sx + (x - sx) * e, py = sy + (y - sy) * e;
        add({ el: 'fire', c: '#ffffff', x: px, y: py, shape: 'flash', size: head * 2.4, life: 0.08, al: 0.8 });
        add({ el: 'fire', c: '#ff9a2e', x: px, y: py, shape: 'flash', size: head * 3.6, life: 0.14, al: 0.6 });
        for (let i = 0; i < 10; i++) add({ el: 'fire', c: pickC('fire'), x: px + rnd(-head, head) * 0.6, y: py + rnd(-head, head) * 0.6, vx: rnd(60, 220), vy: rnd(-260, -80), g: -40, life: rnd(0.35, 0.8), size: rnd(5, 12), shrink: true, al: 0.85 });
        smokeP(px + rnd(-8, 8), py + rnd(-8, 8), head * 1.6);
        kick();
        if (kk >= 1) { clearInterval(id); res(); }
      }, 16);
    });
    fireBurst(x, y, k); hit(monEl); burn(monEl, 1200);
    for (let i = 0; i < 26 * k; i++) add({ el: 'rock', c: Math.random() < 0.5 ? '#5e2a18' : '#ff7a2a', x, y, vx: rnd(-420, 420), vy: rnd(-620, -200), g: 1100, life: rnd(0.7, 1.2), size: rnd(4, 9), shape: 'rock', rot: rnd(0, 6), vr: rnd(-12, 12), al: 0.95 });
    if (lvl >= 4) screenFlash('rgba(255,230,180,.95)', 360, 0.6);
    shake(box, lvl >= 4 ? 5 : 3);
    const t1 = performance.now();
    const id2 = setInterval(() => { for (let i = 0; i < 6 * k + 2; i++) add({ el: 'fire', c: pickC('fire'), x: x + rnd(-0.4, 0.4) * r.width, y: r.bottom - rnd(0, 40), vy: rnd(-200, -90), vx: rnd(-20, 20), life: rnd(0.4, 0.8), size: rnd(3, 6), shrink: true, al: 0.7 }); kick(); if (performance.now() - t1 > 900) clearInterval(id2); }, 30);
    await wait(1000);
  }
}

// Text care apare lângă monstru când elementul e slab/tare: „Critical!" galben (×2) sau „Resistance" roșu (×½). Overlay fix, nu mută nimic.
export function tagFx(monEl, text, color) {
  if (!monEl) return;
  const r = monEl.getBoundingClientRect();
  const d = document.createElement('div');
  d.textContent = text;
  d.style.cssText = `position:fixed;left:${r.left + r.width / 2 - 130}px;top:${r.top + 34}px;width:260px;height:44px;line-height:44px;text-align:center;pointer-events:none;z-index:10000;font:900 34px Nunito,Georgia,sans-serif;letter-spacing:1px;color:${color};text-shadow:0 0 14px ${color},0 0 3px #000,0 3px 0 #000,2px 0 0 #000,-2px 0 0 #000;opacity:0;transform:translateY(14px) scale(.6);transition:transform .18s cubic-bezier(.2,1.6,.4,1),opacity .15s ease-out`;
  addFx(d);
  requestAnimationFrame(() => requestAnimationFrame(() => { d.style.opacity = '1'; d.style.transform = 'translateY(0) scale(1)'; }));
  setTimeout(() => { d.style.transition = 'transform .7s ease-in, opacity .7s ease-in'; d.style.opacity = '0'; d.style.transform = 'translateY(-34px) scale(1)'; }, 850);
  setTimeout(() => d.remove(), 1650);
}
// cards: [{ el, cost, rect, mult }] în ordinea jucată. Se rezolvă după ultima lovitură.
// SPD: 19 Dec, efectele de atac sunt cu 40% mai rapide (durata x0,6).
const SPD = 0.6;
// onHit(k) se cheamă când lovește cartea k; onBonus() după ultima carte (bonusul de dmg).
export async function attackFx(cards, monEl, onHit = null, onBonus = null) {
  ensure();
  const mr = monEl.getBoundingClientRect();
  const to = { x: mr.left + mr.width / 2, y: mr.top + mr.height * 0.5 };
  const box = document.querySelector('#modal-box .sfight');
  const playEl = document.querySelector('#modal-box .sf-play');
  if (playEl) playEl.classList.add('casting');
  await wait(350 * SPD);
  for (const [k, c] of cards.entries()) {
    const lvl = Math.min(5, Math.max(0, c.cost));
    const from = { x: c.rect.left + c.rect.width / 2, y: c.rect.top };
    const tier = lvl <= 1 ? 1 : lvl === 2 ? 2 : lvl <= 4 ? 3 : 4; // nivel 1: cărțile 0-3, 2: 4-5, 3: 6-9, 4: 10 (mana 0-1 / 2 / 3-4 / 5)
    if (c.el === 'light') await beam(to, lvl, SPD);
        else await projectile(c.el, from, to, tier === 1 ? 0 : lvl, (700 + lvl * 60) * (tier >= 4 ? 0.7 : 1) * SPD);
    if (c.mult === 2) tagFx(monEl, 'Critical!', '#ffd84a'); else if (c.mult === 0.5) tagFx(monEl, 'Resistance', '#ff4a3a');
    sfx(c.el + tier); // 22 Dec: sunetul vrăjii, pe nivel (1-4), în momentul impactului
    if (tier >= 3) {
      if (onHit) onHit(k);
      await wowImpact(c.el, 'A', monEl, tier, box);
      await wait(120 * SPD);
      continue;
    }
    if (c.el === 'water' && lvl >= 4) wave(mr, 3);
    impact(c.el, to.x, to.y, tier === 1 ? 0 : lvl, tier === 1 ? 0.5 : 1);
    hit(monEl);
    if (onHit) onHit(k);
    if (lvl >= 5) shake(box, 3); else if (lvl >= 3) shake(box, 1);
    kick();
    await wait((520 + lvl * 50) * SPD);
  }
  if (onBonus) { onBonus(); hit(monEl); await wait(300); }
  if (playEl) playEl.classList.remove('casting');
  await wait(180 * SPD);
}

// ---------- Monstrul câștigă: personajul apare mare pe ecran, slash uriaș peste el, inima tăiată în două ----------
export async function loseFx(img, color, shield) {
  ensure();
  const w = innerWidth, h = innerHeight;
  const dim = document.createElement('div');
  dim.className = 'fx-dim';
  dim.innerHTML = `<div class="fx-hero${shield ? ' shield' : ''}" style="--pc:${color}"><img src="${img}" alt=""></div>
    <div class="fx-heart${shield ? ' shield' + (shield.to <= 0 ? ' broke' : '') : ''}">${shield
      ? `<span class="h l">🛡️</span><span class="h r">🛡️</span><i class="cut"></i><i class="sx">${shield.from}x</i><b>Blocked!</b>`
      : '<span class="h l">❤️</span><span class="h r">❤️</span><i class="cut"></i><b>-1</b>'}</div>`;
  addFx(dim);
  const hero = dim.querySelector('.fx-hero').getBoundingClientRect();
  // 24 Dec: la o viață pierdută se aude un singur sunet, tăietura pe inimă (fără gheare înainte).
  setTimeout(() => sfx(shield ? 'shield' : 'heart'), 730); // tăietura de pe inimă începe la 700 ms, sunetul la 0,03 s după ea
  await wait(600); // personajul apare
  {
    // 3 gheare paralele, curbate, toate odată, de sus-dreapta spre jos-stânga, peste tot personajul.
    const cx0 = hero.left + hero.width / 2, cy0 = hero.top + hero.height / 2;
    [-1, 0, 1].forEach((o) => {
      const ox = o * 80, oy = o * 18;
      bolts.push({ t: 0, life: 1.0, x1: cx0 + 200 + ox, y1: cy0 - 260 + oy, cx: cx0 + 50 + ox + 60, cy: cy0 + oy - 30, x2: cx0 - 200 + ox, y2: cy0 + 260 + oy, w: 38 - Math.abs(o) * 6 });
    });
    kick();
    dim.classList.add('slashed');
  }
  // 22 Dec: cu scut, tăietura lovește scutul (nu inima) și în timpul ei 3x devine 2x (dreapta jos pe scut).
  if (shield) setTimeout(() => { const sx = dim.querySelector('.sx'); if (sx) { sx.textContent = `${Math.max(0, shield.to)}x`; sx.classList.add('tick'); } }, 150);
  shake(document.querySelector('#modal-box .sfight'), shield ? 2 : 3);
  await wait(1500);
  dim.classList.add('out');
  await wait(300);
  dim.remove();
}

// ---------- Victorie: monstrul se stinge în particule de culoarea elementului lui (imaginea rămâne în loc și dispare lin) ----------
export async function dissolveFx(monEl, el) {
  if (!monEl) return;
  ensure();
  const r = monEl.getBoundingClientRect(), key = COLORS[el] ? el : 'fire';
  monEl.style.transition = 'opacity 1.4s ease-in, filter 1.4s ease-in';
  monEl.style.opacity = '0';
  monEl.style.filter = 'brightness(1.8) blur(3px)';
  const t0 = performance.now();
  await new Promise((res) => {
    const id = setInterval(() => {
      const k = (performance.now() - t0) / 1300;
      for (let i = 0; i < 7; i++) {
        const x = r.left + rnd(0.05, 0.95) * r.width, y = r.top + rnd(0.05, 0.95) * r.height * (1 - k * 0.3);
        add({ el: key, c: pickC(key), x, y, vx: rnd(-14, 14), vy: rnd(-70, -20), g: key === 'rock' ? 30 : -10, life: rnd(0.8, 1.5), size: rnd(1.5, 3.4) * (Math.random() < 0.2 ? 1.8 : 1), shrink: true, fade: 'in',
          shape: key === 'grass' ? 'leaf' : key === 'rock' ? 'rock' : 'dot', rot: rnd(0, 6), vr: rnd(-3, 3), al: 0.6 });
      }
      kick();
      if (k >= 1) { clearInterval(id); res(); }
    }, 40);
  });
  await wait(250);
}

// ---------- Efecte pentru restul jocului (18 Dec): toate discrete, translucide, pe canvasul de deasupra ----------
const smoke = (x, y, c, size, vy = -22) => add({ el: 'dark', c, x, y, shape: 'flash', size, life: rnd(1, 1.6), vx: rnd(-10, 10), vy, al: 0.3 });

// Placă nouă: tile-ul „sare" puțin (o copie a lui, cu animație) și ridică praf fin.
export function tilePopFx(cellEl) {
  ensure();
  const r = cellEl.getBoundingClientRect();
  const src = cellEl.querySelector('img.tile');
  if (src) {
    const c = src.cloneNode(true), cs = getComputedStyle(src);
    c.className = 'tile-pop';
    c.style.cssText += `;position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;z-index:9990;pointer-events:none;transform-origin:50% 60%;`;
    c.style.setProperty('--rot', cs.transform === 'none' ? 'rotate(0deg)' : cs.transform);
    addFx(c);
    setTimeout(() => c.remove(), 650);
  }
  kick();
}
// Monstru nou pe placă: fum scurt, întunecat, care se ridică.
export function fumeFx(cellEl) {
  ensure();
  const r = cellEl.getBoundingClientRect(), cx0 = r.left + r.width / 2, cy0 = r.top + r.height * 0.6;
  for (let i = 0; i < 9; i++) smoke(cx0 + rnd(-r.width * 0.3, r.width * 0.3), cy0 + rnd(-6, 6), ['#3b2a4a', '#2a1d36', '#55406a'][i % 3], Math.max(14, r.width * 0.55), rnd(-30, -12));
  for (let i = 0; i < 8; i++) add({ el: 'dark', c: '#c27de6', x: cx0 + rnd(-10, 10), y: cy0, vx: rnd(-25, 25), vy: rnd(-45, -15), life: rnd(0.7, 1.2), size: rnd(1, 2.2), shrink: true, al: 0.55 });
  kick();
}
// Îmblânzire: la reușită, o rază blândă aurie și licurici care urcă; la eșec, monstrul se întunecă (fum violet, scuturare).
export function tameFx(imgEl, won) {
  if (!imgEl) return;
  ensure();
  const r = imgEl.getBoundingClientRect(), cx0 = r.left + r.width / 2, cy0 = r.top + r.height / 2;
  if (won) {
    add({ el: 'light', c: '#fff3a8', x: cx0, y: cy0, shape: 'flash', size: Math.max(r.width, r.height) * 0.7, life: 1.4, al: 0.3 });
    add({ el: 'light', c: '#ffe27a', x: cx0, y: cy0, shape: 'ring', size: r.width * 0.25, life: 1.4, al: 0.4 });
    for (let i = 0; i < 26; i++) add({ el: 'light', c: pickC('light'), x: r.left + rnd(0.1, 0.9) * r.width, y: r.top + rnd(0.5, 1) * r.height, vx: rnd(-8, 8), vy: rnd(-55, -20), life: rnd(1.1, 2), size: rnd(1.4, 3.4), shape: Math.random() < 0.3 ? 'glowdot' : 'dot', rot: rnd(0, 6), fade: 'in', shrink: true, al: 0.7 });
    imgEl.style.transition = 'filter .6s'; imgEl.style.filter = 'brightness(1.25) saturate(1.15)';
    setTimeout(() => { imgEl.style.filter = ''; }, 1400);
  } else {
    for (let i = 0; i < 10; i++) smoke(r.left + rnd(0.1, 0.9) * r.width, r.top + rnd(0.4, 0.95) * r.height, ['#3a1a2e', '#4a1f3a', '#2a1428'][i % 3], 26, rnd(-26, -10));
    imgEl.style.transition = 'filter .4s'; imgEl.style.filter = 'brightness(.7) contrast(1.15) hue-rotate(-18deg)';
    imgEl.classList.add('shaking-img'); setTimeout(() => imgEl.classList.remove('shaking-img'), 600);
  }
  kick();
}
// Cufăr: lumină în culoarea rarității; cu cât e mai rar, cu atât mai multe raze și particule.
export function chestFx(imgEl, color, tier) {
  if (!imgEl) return;
  ensure();
  const r = imgEl.getBoundingClientRect(), cx0 = r.left + r.width / 2, cy0 = r.top + r.height * 0.4;
  const n = [8, 24, 44, 76][Math.min(3, tier)];
  add({ el: 'light', c: color, x: cx0, y: cy0, shape: 'flash', size: [60, 120, 190, 280][tier], life: 1.5, al: 0.45 });
  add({ el: 'light', c: color, x: cx0, y: cy0, shape: 'ring', size: 20 + tier * 12, life: 1.3, al: 0.45 });
  if (tier >= 2) add({ el: 'light', c: color, x: cx0, y: cy0, shape: 'ring', size: 14 + tier * 8, life: 1.8, al: 0.35 });
  if (tier >= 3) add({ el: 'light', c: '#ffffff', x: cx0, y: cy0, shape: 'flash', size: 120, life: 0.7, al: 0.5 });
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + rnd(-1.1, 1.1), sp = rnd(40, 120 + tier * 30);
    add({ el: 'light', c: i % 3 ? color : '#ffffff', x: cx0, y: cy0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(0.9, 1.7), size: rnd(1.3, 3.2), shape: i % 4 === 0 ? 'star' : 'dot', rot: rnd(0, 6), g: 40, shrink: true, al: 0.7 });
  }
  kick();
}
// Boss: ecranul se întunecă, numele apare mare, apoi dispare lin. Se rezolvă când poate începe fereastra.
export async function bossIntroFx(name) {
  const d = document.createElement('div');
  d.className = 'fx-boss';
  d.innerHTML = `<div class="fb-s">A boss appears</div><div class="fb-n"></div>`;
  d.querySelector('.fb-n').textContent = name;
  addFx(d);
  const snd = sfx('boss'); // 22 Dec: sună cât e scrisul roșu, apoi se stinge încet
  await wait(1700);
  d.classList.add('out');
  await wait(350);
  d.remove();
  snd.fade(1500);
}
// Victorie la boss: artificii de mărimi și tipuri diferite (floare mare, salcie, inel, sclipici, scântei mici, fântână), translucide.
export function fireworksFx() {
  ensure();
  sfx('fireworks');
  const cols = [['#ffe27a', '#ffffff'], ['#ff8a6a', '#ffd0c0'], ['#7cc4ff', '#dff2ff'], ['#c27de6', '#ecd0ff'], ['#8fd05a', '#e0ffc0'], ['#ff7ab8', '#ffd6ea']];
  const burst = (type, x, y, c, S) => {
    add({ el: 'light', c: c[1], x, y, shape: 'flash', size: 40 + S * 50, life: 0.5, al: 0.3 });
    if (type === 'peony') for (let i = 0; i < 30 + S * 30; i++) { const a = rnd(0, 6.283), sp = rnd(0.35, 1) * (70 + S * 110); add({ el: 'light', c: i % 2 ? c[0] : c[1], x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 70, life: rnd(1, 1.7), size: rnd(1.3, 2.6) * (0.8 + S * 0.35), shrink: true, al: 0.95 });  }
    else if (type === 'ring') { add({ el: 'light', c: c[0], x, y, shape: 'ring', size: 10 + S * 22, life: 1.1, al: 0.5 }); for (let i = 0; i < 26 + S * 14; i++) { const a = (i / (26 + S * 14)) * 6.283, sp = 80 + S * 70; add({ el: 'light', c: c[0], x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 40, life: rnd(0.9, 1.3), size: 2 * (0.8 + S * 0.3), shrink: true, al: 0.9 }); } }
    else if (type === 'willow') for (let i = 0; i < 24 + S * 20; i++) { const a = rnd(0, 6.283), sp = rnd(50, 90 + S * 70); add({ el: 'light', c: i % 3 ? '#ffd27a' : '#fff1c0', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, g: 150, life: rnd(1.6, 2.6), size: rnd(1.2, 2.2), shrink: true, al: 0.85 }); }
    else if (type === 'glitter') for (let i = 0; i < 18 + S * 16; i++) { const a = rnd(0, 6.283), sp = rnd(30, 70 + S * 60); add({ el: 'light', c: c[1], x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 30, life: rnd(1.2, 2), size: rnd(1.4, 2.8), shape: 'star', rot: rnd(0, 6), al: 0.95 }); }
    else if (type === 'crackle') for (let i = 0; i < 16; i++) { const a = rnd(0, 6.283), sp = rnd(60, 130 + S * 30); add({ el: 'light', c: c[1], x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 60, life: rnd(0.3, 0.6), size: 1.8, shape: 'streak', al: 0.95 }); }
    else if (type === 'fountain') for (let i = 0; i < 40; i++) setTimeout(() => { add({ el: 'light', c: i % 2 ? c[0] : c[1], x, y, vx: rnd(-35, 35), vy: rnd(-230, -150), g: 190, life: rnd(1.1, 1.6), size: rnd(1.4, 2.4), shrink: true, al: 0.9 }); kick(); }, i * 35);
    kick();
  };
  const plan = [['peony', 3, 0], ['ring', 2, 150], ['crackle', 1, 300], ['willow', 3, 520], ['fountain', 1, 650], ['glitter', 2, 800], ['peony', 1, 980], ['ring', 3, 1150], ['peony', 2, 1350], ['willow', 2, 1500],
    ['glitter', 3, 1700], ['crackle', 2, 1850], ['peony', 3, 2050], ['fountain', 2, 2150], ['ring', 1, 2300], ['peony', 2, 2500], ['willow', 3, 2650], ['crackle', 1, 2800], ['peony', 1, 2950], ['glitter', 2, 3100]];
  plan.forEach(([type, S, t], i) => setTimeout(() => {
    const x = rnd(0.1, 0.9) * innerWidth, y = type === 'fountain' ? innerHeight * 0.92 : rnd(0.1, 0.5) * innerHeight;
    burst(type, x, y, cols[i % cols.length], S);
  }, t));
}

// Recompensa apare din fum: câteva puffuri translucide în locul cărții (cartea face fade in).
// Invers de „burn": cartea nu dispare în scântei, ci se formează din ele (ca la Hunt: Showdown). Doar opacity/filtru: nimic nu schimbă mărimea.
export function formFx(el, elem, delay = 0) {
  if (!el) return;
  ensure();
  const key = COLORS[elem] ? elem : 'fire';
  el.style.opacity = '0'; el.style.filter = 'brightness(3) blur(7px)';
  setTimeout(() => {
    const r = el.getBoundingClientRect(), cxp = r.left + r.width / 2, cyp = r.top + r.height / 2;
    el.style.transition = 'opacity .9s ease-in, filter 1s ease-out';
    el.style.opacity = '1'; el.style.filter = 'none';
    setTimeout(() => { el.style.transition = ''; el.style.opacity = ''; el.style.filter = ''; }, 1100);
    const t0 = performance.now();
    const id = setInterval(() => {
      const k = (performance.now() - t0) / 800;
      for (let i = 0; i < 9; i++) {
        const a = rnd(0, 6.283), d = rnd(90, 230) * (1 - k * 0.5), px = cxp + Math.cos(a) * d * 0.8, py = cyp + Math.sin(a) * d;
        add({ el: key, c: pickC(key), x: px, y: py, vx: (cxp + rnd(-0.4, 0.4) * r.width - px) / 0.5, vy: (cyp + rnd(-0.4, 0.4) * r.height - py) / 0.5, life: 0.5, size: rnd(1.6, 4), shrink: true, al: 0.85 });
      }
      add({ el: key, c: COLORS[key][1], x: cxp, y: cyp, shape: 'flash', size: 70 + k * 90, life: 0.15, al: 0.3 });
      kick();
      if (k >= 1) { clearInterval(id); add({ el: key, c: '#ffffff', x: cxp, y: cyp, shape: 'flash', size: 150, life: 0.3, al: 0.55 }); add({ el: key, c: COLORS[key][0], x: cxp, y: cyp, shape: 'ring', size: 26, life: 0.6, al: 0.6 }); kick(); }
    }, 30);
  }, delay);
}
export function revealFx(el) {
  if (!el) return;
  ensure();
  const r = el.getBoundingClientRect();
  for (let i = 0; i < 16; i++) add({ el: 'dark', c: ['#cfc6e0', '#9a8fb5', '#b8aed0'][i % 3], x: r.left + rnd(0.1, 0.9) * r.width, y: r.top + rnd(0.2, 0.95) * r.height, shape: 'flash', size: rnd(26, 48), life: rnd(1, 1.7), vx: rnd(-12, 12), vy: rnd(-26, -8), al: 0.22 });
  for (let i = 0; i < 22; i++) add({ el: 'light', c: pickC('light'), x: r.left + rnd(0.05, 0.95) * r.width, y: r.top + rnd(0.1, 1) * r.height, vx: rnd(-10, 10), vy: rnd(-40, -10), life: rnd(1, 1.8), size: rnd(1.2, 2.6), shrink: true, fade: 'in', al: 0.6 });
  kick();
}
