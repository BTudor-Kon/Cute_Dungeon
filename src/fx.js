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
    const k = p.t / p.life, a = (p.fade === 'in' ? Math.min(1, k * 4) : 1) * (1 - k * k);
    cx.globalAlpha = Math.max(0, a);
    cx.globalCompositeOperation = GLOW.has(p.el) ? 'lighter' : 'source-over';
    cx.fillStyle = cx.strokeStyle = p.c;
    const s = p.size * (p.shrink ? 1 - k * 0.7 : 1);
    if (p.shape === 'ring') {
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
  // Zgârieturi (slash): linii care se întind rapid și apoi se sting.
  bolts = bolts.filter((b) => (b.t += dt) < b.life);
  for (const b of bolts) {
    const k = b.t / b.life, grow = Math.min(1, k * 4.5), a = k < 0.5 ? 1 : 1 - (k - 0.5) * 2;
    cx.globalAlpha = a; cx.globalCompositeOperation = 'lighter'; cx.lineCap = 'round';
    const x2 = b.x1 + (b.x2 - b.x1) * grow, y2 = b.y1 + (b.y2 - b.y1) * grow;
    cx.shadowColor = '#ff2a1a'; cx.shadowBlur = 24; cx.strokeStyle = 'rgba(255,60,40,.9)'; cx.lineWidth = b.w * 2.2;
    cx.beginPath(); cx.moveTo(b.x1, b.y1); cx.lineTo(x2, y2); cx.stroke();
    cx.shadowBlur = 0; cx.strokeStyle = '#fff1ea'; cx.lineWidth = b.w * 0.8;
    cx.beginPath(); cx.moveTo(b.x1, b.y1); cx.lineTo(x2, y2); cx.stroke();
  }
  cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
  if (parts.length || bolts.length || charging) raf = requestAnimationFrame(loop); else cx.clearRect(0, 0, cv.width, cv.height);
}
const kick = () => { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(loop); } };
const add = (o) => parts.push({ t: 0, life: 0.6, size: 4, vx: 0, vy: 0, g: 0, rot: 0, vr: 0, shape: 'dot', ...o });

// ---------- Particule în sloturile cărților jucate (strălucesc ca și cum sunt gata de tras) ----------
function emitCharge(dt) {
  document.querySelectorAll('#modal-box .sf-play .scard[data-p]').forEach((e) => {
    const r = e.getBoundingClientRect();
    const key = COLORS[e.dataset.el] ? e.dataset.el : 'fire';
    const lvl = +e.dataset.cost || 0; // 0-5
    const want = (16 + lvl * 8) * dt, n = Math.floor(want) + (Math.random() < want % 1 ? 1 : 0);
    const per = 2 * (r.width + r.height);
    for (let i = 0; i < n; i++) {
      // Un punct pe conturul cărții; particula pleacă spre exterior și urcă (nimic în interiorul cărții).
      let d = Math.random() * per, x, y, nx = 0, ny = 0;
      if (d < r.width) { x = r.left + d; y = r.top; ny = -1; }
      else if ((d -= r.width) < r.height) { x = r.right; y = r.top + d; nx = 1; }
      else if ((d -= r.height) < r.width) { x = r.right - d; y = r.bottom; ny = 1; }
      else { d -= r.width; x = r.left; y = r.bottom - d; nx = -1; }
      add({ el: key, c: pickC(key), x, y, vx: nx * rnd(8, 28) + rnd(-6, 6), vy: ny * rnd(8, 28) - rnd(25, 60) - lvl * 5, life: rnd(0.7, 1.4), size: rnd(1.6, 2.8 + lvl * 0.35), fade: 'in', shrink: true,
        shape: key === 'grass' ? 'leaf' : key === 'rock' ? 'rock' : 'dot', rot: rnd(0, 6), vr: rnd(-3, 3), g: key === 'rock' ? 40 : 0 });
    }
  });
}
export function startCharge() { charging = true; kick(); }
export function stopCharge() { charging = false; }

// ---------- Atacul unei cărți: proiectil cu urmă spre monstru + impact cu undă de șoc, după element și cost (0-5) ----------
function impact(el, x, y, lvl) {
  const n = 18 + lvl * 14, big = 18 + lvl * 7;
  add({ el, c: pickC(el), x, y, shape: 'flash', size: 70 + lvl * 28, life: 0.35 });
  add({ el, c: COLORS[el][0], x, y, shape: 'ring', size: big, life: 0.55 });
  if (lvl >= 2) add({ el, c: COLORS[el][1], x, y, shape: 'ring', size: big * 0.7, life: 0.75 });
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.283), sp = rnd(70, 200 + lvl * 55);
    const o = { el, c: pickC(el), x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(0.35, 0.85 + lvl * 0.07), size: rnd(2.5, 5 + lvl * 1.2), shrink: true, rot: rnd(0, 6), vr: rnd(-9, 9) };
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
  const base = { el, c: pickC(el), x: x + rnd(-4, 4), y: y + rnd(-4, 4), life: rnd(0.25, 0.55), size: rnd(2, 3.5 + lvl), shrink: true, vx: -vx * 0.12 + rnd(-35, 35), vy: -vy * 0.12 + rnd(-35, 35) };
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
    const id = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms), e = k * k * (3 - 2 * k) * 0.35 + k * k * 0.65;
      const x = from.x + (to.x - from.x) * e, y = from.y + (to.y - from.y) * e;
      const vx = (to.x - from.x) / ms * 1000, vy = (to.y - from.y) / ms * 1000;
      const head = 7 + lvl * 3;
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
  for (const c of cards) {
    const lvl = Math.min(5, Math.max(0, c.cost));
    const from = { x: c.rect.left + c.rect.width / 2, y: c.rect.top };
    if (c.el === 'light') await beam(to, lvl);
    else if (c.el === 'rock') await projectile('rock', { x: to.x + rnd(-40, 40), y: Math.max(10, mr.top - 160) }, to, lvl, 320);
    else await projectile(c.el, from, to, lvl, 380 + lvl * 25);
    if (c.el === 'water' && lvl >= 4) wave(mr, lvl);
    impact(c.el, to.x, to.y, lvl);
    hit(monEl);
    if (lvl >= 4) shake(box, lvl); else if (lvl >= 2) shake(box, 1);
    kick();
    await wait(220 + lvl * 30);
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
    const cx0 = hero.left + hero.width / 2, cy0 = hero.top + hero.height / 2;
    // Un slash foarte mare peste personaj + două mai mici.
    bolts.push({ t: 0, life: 0.7, x1: cx0 + w * 0.34, y1: cy0 - h * 0.46, x2: cx0 - w * 0.34, y2: cy0 + h * 0.46, w: 16 });
    [[60, 18], [-70, -14]].forEach(([dx, dy], i) => setTimeout(() => { bolts.push({ t: 0, life: 0.5, x1: cx0 + dx + w * 0.2, y1: cy0 + dy - h * 0.3, x2: cx0 + dx - w * 0.2, y2: cy0 + dy + h * 0.3, w: 8 }); kick(); }, 90 + i * 70));
    kick();
    dim.classList.add('slashed');
  }
  shake(document.querySelector('#modal-box .sfight'), shield ? 1 : 3);
  await wait(shield ? 800 : 1500);
  dim.classList.add('out');
  await wait(300);
  dim.remove();
}
