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

function ensure() {
  if (!cv) {
    cv = document.createElement('canvas');
    cv.id = 'fx-canvas';
    cv.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:9999';
    document.body.appendChild(cv);
    cx = cv.getContext('2d');
  }
  if (cv.width !== innerWidth || cv.height !== innerHeight) { cv.width = innerWidth; cv.height = innerHeight; }
}
function loop(t) {
  raf = 0;
  ensure();
  const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016); lastT = t;
  if (charging && !document.querySelector('#modal-box .sf-play')) charging = false;
  if (charging && !document.getElementById('modal').classList.contains('hidden') && !document.querySelector('#modal-box .sf-play.casting')) emitCharge(dt);
  cx.clearRect(0, 0, cv.width, cv.height);
  parts = parts.filter((p) => (p.t += dt) < p.life);
  for (const p of parts) {
    p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += (p.vr || 0) * dt;
    const k = p.t / p.life;
    let a = (p.fade === 'in' ? Math.min(1, k * 4) : 1) * (1 - k * k);
    // Particulele care trec peste o carte sunt mai transparente (cartea rămâne lizibilă).
    if (p.rects && p.rects.some((r) => p.x > r.left && p.x < r.right && p.y > r.top && p.y < r.bottom)) a *= 0.32;
    cx.globalAlpha = Math.max(0, a);
    cx.globalCompositeOperation = GLOW.has(p.el) ? 'lighter' : 'source-over';
    cx.fillStyle = cx.strokeStyle = p.c;
    const s = p.size * (p.shrink ? 1 - k * 0.7 : 1);
    if (p.shape === 'bubble') {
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
const add = (o) => parts.push({ t: 0, life: 0.6, size: 4, vx: 0, vy: 0, g: 0, rot: 0, vr: 0, shape: 'dot', ...o });

// ---------- Particule în sloturile cărților jucate (strălucesc ca și cum sunt gata de tras) ----------
// Nivelul cărții = numărul pozei (0-10). 0-3: doar contur care palpaie; 4-5: + sclipiri mici specifice elementului;
// 6-9: contur mai puternic, mai multe particule și 1-2 tipuri în plus; 10: și strălucire în interior, și mai multe particule.
let addFn = null;
function spawnKind(kind, key, x, y, big, inside) {
  const add = (o) => (addFn || ((q) => parts.push({ t: 0, life: 0.6, size: 4, vx: 0, vy: 0, g: 0, rot: 0, vr: 0, shape: 'dot', ...q })))(o);
  const z = big; // 1 = mic, 2 = mediu, 3 = mare
  const up = inside ? rnd(-30, -10) : rnd(-60, -22);
  const o = { el: key, c: pickC(key), x, y, fade: 'in', shrink: true, life: rnd(1.3, 2.4), size: rnd(1.1, 2 + z * 1.5) * (Math.random() < 0.2 ? 1.8 : 1), vx: rnd(-8, 8), vy: up * 0.55 };
  switch (key + ':' + kind) {
    case 'fire:0': return add({ ...o, vy: up - 15, size: o.size * rnd(0.7, 1.5) });                                     // jar
    case 'fire:1': return add({ ...o, shape: 'streak', vx: rnd(-25, 25), vy: up * 2.2, life: 0.4, size: 3 });          // scânteie
    case 'fire:2': return add({ ...o, shape: 'flash', c: '#7a2a14', size: 9 + z * 4, life: 1.1, vy: up * 0.5 });       // fum cald
    case 'water:0': return add({ ...o, shape: 'bubble', size: rnd(2, 3.5 + z * 1.6), vx: rnd(-14, 14), life: rnd(1, 1.8) }); // bule
    case 'water:1': return add({ ...o, vy: rnd(10, 40), g: 140, life: 0.9, size: rnd(1.2, 2.4) });                      // picături
    case 'water:2': return add({ ...o, shape: 'flash', c: '#2f7fd6', size: 10 + z * 4, life: 1.1, vy: up * 0.4 });     // ceață
    case 'grass:0': return add({ ...o, shape: 'leaf', rot: rnd(0, 6), vr: rnd(-4, 4), vx: rnd(-20, 20), size: rnd(1.6, 2.6 + z * 0.7) }); // frunze
    case 'grass:1': return add({ ...o, c: '#f3ff9a', size: rnd(1, 1.9), life: 1.6, vy: up * 0.5, vx: rnd(-18, 18) });    // polen
    case 'grass:2': return add({ ...o, shape: 'star', c: '#d9ff7a', size: 2 + z * 0.7, life: 1.2, vy: up * 0.3 });      // licurici
    case 'air:0': return add({ ...o, shape: 'streak', vx: rnd(-90, 90), vy: rnd(-30, 10), life: 0.5, size: 2.5 + z });   // dungi de vânt
    case 'air:1': return add({ ...o, shape: 'bubble', c: '#ffffff', size: rnd(2, 3 + z), life: 0.8, vx: rnd(-40, 40), vy: rnd(-20, 5) });
    case 'air:2': return add({ ...o, c: '#ffffff', vx: rnd(-50, 50), vy: rnd(-25, 0), life: 0.7 });
    case 'rock:0': return add({ ...o, shape: 'rock', size: rnd(1.6, 2.4 + z * 0.6), vy: up * 0.5, g: 90, vr: rnd(-4, 4) }); // așchii
    case 'rock:1': return add({ ...o, c: '#a98a62', size: rnd(1.2, 2.2), life: 1.3, vy: up * 0.4 });                    // praf
    case 'rock:2': return add({ ...o, shape: 'flash', c: '#6b5438', size: 8 + z * 3, life: 1, vy: up * 0.3 });
    case 'light:0': return add({ ...o, shape: 'star', size: rnd(1.2, 2 + z * 0.9), life: rnd(0.6, 1.1), vy: up * 0.4 });  // sclipiri
    case 'light:1': return add({ ...o, shape: 'streak', vx: 0, vy: up * 2, life: 0.45, size: 3 });
    case 'light:2': return add({ ...o, shape: 'flash', c: '#fff3a8', size: 8 + z * 4, life: 0.9, vy: up * 0.3 });
    case 'dark:0': return add({ ...o, size: rnd(1.5, 2.5 + z * 0.9), vx: rnd(-22, 22), vy: up * 0.6, life: rnd(1, 1.8) });  // fum violet
    case 'dark:1': return add({ ...o, shape: 'ring', size: 2 + z, life: 0.7, vx: 0, vy: up * 0.3 });
    default: return add({ ...o, shape: 'flash', c: '#5a2a78', size: 9 + z * 4, life: 1.1, vy: up * 0.4 }); // dark:2
  }
}
function emitCharge(dt) {
  const rects = [...document.querySelectorAll('#modal-box .sf-play .scard[data-p]')].map((e) => e.getBoundingClientRect());
  addFn = (o) => parts.push({ t: 0, life: 0.6, size: 4, vx: 0, vy: 0, g: 0, rot: 0, vr: 0, shape: 'dot', rects, ...o });
  document.querySelectorAll('#modal-box .sf-play .scard[data-p]').forEach((e) => {
    const r = e.getBoundingClientRect();
    const key = COLORS[e.dataset.el] ? e.dataset.el : 'fire';
    const tier = +e.dataset.tier || 1; // 1: 0-3, 2: 4-5, 3: 6-9, 4: 10
    if (tier < 2) return; // doar conturul care palpaie (CSS)
    const rate = [0, 0, 11, 28, 60][tier], kinds = [0, 0, 1, 2, 3][tier]; // câte tipuri de particule
    const big = [0, 0, 1, 2, 3][tier];
    const want = rate * dt, n = Math.floor(want) + (Math.random() < want % 1 ? 1 : 0);
    const per = 2 * (r.width + r.height);
    for (let i = 0; i < n; i++) {
      const kind = Math.min(kinds - 1, Math.floor(Math.random() * kinds ** 1.2)); // tipul principal cel mai des
      if (tier === 4 && Math.random() < 0.4) { // nivel 10: și în interiorul cărții
        spawnKind(kind, key, r.left + rnd(0.1, 0.9) * r.width, r.top + rnd(0.15, 0.95) * r.height, big, true); continue;
      }
      let d = Math.random() * per, x, y;
      if (d < r.width) { x = r.left + d; y = r.top; }
      else if ((d -= r.width) < r.height) { x = r.right; y = r.top + d; }
      else if ((d -= r.height) < r.width) { x = r.right - d; y = r.bottom; }
      else { d -= r.width; x = r.left; y = r.bottom - d; }
      spawnKind(kind, key, x, y, big, false);
    }
  });
}
export function startCharge() { charging = true; kick(); }
export function stopCharge() { charging = false; }

// ---------- Atacul unei cărți: proiectil cu urmă spre monstru + impact cu undă de șoc, după element și cost (0-5) ----------
function impact(el, x, y, lvl) {
  const n = 18 + lvl * 14, big = 18 + lvl * 7;
  add({ el, c: pickC(el), x, y, shape: 'flash', size: 60 + lvl * 28, life: 0.6 });
  add({ el, c: COLORS[el][0], x, y, shape: 'ring', size: big, life: 0.9 });
  if (lvl >= 2) add({ el, c: COLORS[el][1], x, y, shape: 'ring', size: big * 0.7, life: 0.75 });
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.283), sp = rnd(70, 200 + lvl * 55);
    const o = { el, c: pickC(el), x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(0.5, 1.2 + lvl * 0.1), size: rnd(1.5, 4) * (Math.random() < 0.3 ? 2.2 : 1) + lvl * 0.8, shrink: true, rot: rnd(0, 6), vr: rnd(-7, 7) };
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
      const head = (7 + lvl * 3) * sc;
      add({ el, c: COLORS[el][0], x, y, shape: 'flash', size: head * 2.6, life: 0.09 });          // miezul strălucitor
      add({ el, c: COLORS[el][2], x, y, size: head, life: 0.12, shape: el === 'air' ? 'streak' : 'dot', vx: vx * 0.3, vy: vy * 0.3 });
      for (let j = 0; j < 2 + lvl; j++) trail(el, x, y, vx, vy, lvl);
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
function beam(to, lvl) {
  return new Promise((res) => {
    let i = 0;
    const id = setInterval(() => {
      for (let j = 0; j < 14 + lvl * 4; j++) {
        const y = rnd(0, to.y);
        add({ el: 'light', c: pickC('light'), x: to.x + rnd(-10 - lvl * 3, 10 + lvl * 3), y, vx: rnd(-14, 14), vy: rnd(100, 300), size: rnd(2, 4 + lvl), life: rnd(0.2, 0.4), shrink: true });
      }
      add({ el: 'light', c: '#ffffff', x: to.x, y: to.y * 0.5, shape: 'flash', size: 40 + lvl * 8, life: 0.12 });
      kick();
      if (++i > 14) { clearInterval(id); res(); }
    }, 16);
  });
}
// Tsunami: cost mare la apă = un val lat care mătură monstrul de la stânga la dreapta.
function wave(rect, lvl) {
  const n = 60 + lvl * 30;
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
// cards: [{ el, cost, rect }] în ordinea jucată. Se rezolvă după ultima lovitură.
export async function attackFx(cards, monEl) {
  ensure();
  const mr = monEl.getBoundingClientRect();
  const to = { x: mr.left + mr.width / 2, y: mr.top + mr.height * 0.5 };
  const box = document.querySelector('#modal-box .sfight');
  const playEl = document.querySelector('#modal-box .sf-play');
  if (playEl) playEl.classList.add('casting');
  await wait(350);
  for (const c of cards) {
    const lvl = Math.min(5, Math.max(0, c.cost));
    const from = { x: c.rect.left + c.rect.width / 2, y: c.rect.top };
    if (c.el === 'light') await beam(to, lvl);
    else if (c.el === 'rock') await projectile('rock', { x: to.x + rnd(-40, 40), y: Math.max(10, mr.top - 160) }, to, lvl, 560);
    else await projectile(c.el, from, to, lvl, 700 + lvl * 60);
    if (c.el === 'water' && lvl >= 4) wave(mr, lvl);
    impact(c.el, to.x, to.y, lvl);
    hit(monEl);
    if (lvl >= 4) shake(box, lvl); else if (lvl >= 2) shake(box, 1);
    kick();
    await wait(520 + lvl * 50);
  }
  if (playEl) playEl.classList.remove('casting');
  await wait(180);
}

// ---------- Monstrul câștigă: personajul apare mare pe ecran, slash uriaș peste el, inima tăiată în două ----------
export async function loseFx(img, color, shield) {
  ensure();
  const w = innerWidth, h = innerHeight;
  const dim = document.createElement('div');
  dim.className = 'fx-dim';
  dim.innerHTML = `<div class="fx-hero${shield ? ' shield' : ''}" style="--pc:${color}"><img src="${img}" alt=""></div>
    <div class="fx-heart${shield ? ' shield' : ''}">${shield ? '<span class="h">🛡️</span><b>Blocked!</b>'
      : '<span class="h l">❤️</span><span class="h r">❤️</span><i class="cut"></i><b>-1</b>'}</div>`;
  document.body.appendChild(dim);
  const hero = dim.querySelector('.fx-hero').getBoundingClientRect();
  await wait(600); // personajul apare
  if (!shield) {
    // 3 gheare paralele, curbate, toate odată, de sus-dreapta spre jos-stânga, peste tot personajul.
    const cx0 = hero.left + hero.width / 2, cy0 = hero.top + hero.height / 2;
    [-1, 0, 1].forEach((o) => {
      const ox = o * 80, oy = o * 18;
      bolts.push({ t: 0, life: 1.0, x1: cx0 + 200 + ox, y1: cy0 - 260 + oy, cx: cx0 + 50 + ox + 60, cy: cy0 + oy - 30, x2: cx0 - 200 + ox, y2: cy0 + 260 + oy, w: 38 - Math.abs(o) * 6 });
    });
    kick();
    dim.classList.add('slashed');
  }
  shake(document.querySelector('#modal-box .sfight'), shield ? 1 : 3);
  await wait(shield ? 800 : 1500);
  dim.classList.add('out');
  await wait(300);
  dim.remove();
}
