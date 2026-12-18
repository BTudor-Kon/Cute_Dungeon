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
    if (p.shape === 'streak') {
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
    const rate = 14 + lvl * 7; // particule pe secundă
    const want = rate * dt, n = Math.floor(want) + (Math.random() < want % 1 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const x = r.left + rnd(0.05, 0.95) * r.width, y = Math.random() < 0.7 ? r.top + r.height * rnd(0.55, 1) : r.top + rnd(0, r.height);
      add({ el: key, c: pickC(key), x, y, vx: rnd(-10, 10), vy: rnd(-55, -20) - lvl * 6, life: rnd(0.7, 1.4), size: rnd(1.5, 2.6 + lvl * 0.3), fade: 'in', shrink: true,
        shape: key === 'grass' ? 'leaf' : key === 'rock' ? 'rock' : 'dot', rot: rnd(0, 6), vr: rnd(-3, 3), g: key === 'rock' ? 40 : 0 });
    }
  });
}
export function startCharge() { charging = true; kick(); }
export function stopCharge() { charging = false; }

// ---------- Atacul unei cărți: de la carte spre monstru, după element și după cost (0-5) ----------
function burst(el, x, y, lvl) {
  const n = 14 + lvl * 12;
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.283), sp = rnd(60, 180 + lvl * 50);
    add({ el, c: pickC(el), x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + (el === 'fire' ? -40 : 0), life: rnd(0.35, 0.8 + lvl * 0.06), size: rnd(2.5, 5 + lvl * 1.2),
      shape: el === 'grass' ? 'leaf' : el === 'rock' ? 'rock' : el === 'air' ? 'streak' : 'dot', g: el === 'rock' ? 420 : el === 'water' ? 160 : 0, rot: rnd(0, 6), vr: rnd(-8, 8), shrink: true });
  }
}
function stream(el, from, to, lvl, ms) {
  const steps = Math.round(ms / 16), per = 2 + lvl * 2;
  return new Promise((res) => {
    let i = 0;
    const id = setInterval(() => {
      const k = i / steps;
      const bx = from.x + (to.x - from.x) * k, by = from.y + (to.y - from.y) * k;
      const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy) || 1;
      for (let j = 0; j < per; j++) {
        const sp = 6 + lvl * 3;
        const base = { el, c: pickC(el), x: bx + rnd(-sp, sp), y: by + rnd(-sp, sp), life: rnd(0.25, 0.5), size: rnd(2.5, 4.5 + lvl * 1.1), shrink: true, vx: (dx / d) * 120 + rnd(-30, 30), vy: (dy / d) * 120 + rnd(-30, 30) };
        if (el === 'fire') add({ ...base, vy: base.vy - 40, size: base.size * 1.3 });
        else if (el === 'water') add({ ...base, g: 120 });
        else if (el === 'grass') add({ ...base, shape: 'leaf', vr: rnd(-9, 9), size: base.size * 0.9 });
        else if (el === 'air') add({ ...base, shape: 'streak', vx: base.vx * 4, vy: base.vy * 4, size: 3 + lvl });
        else if (el === 'rock') add({ ...base, shape: 'rock', g: 300, vr: rnd(-9, 9), life: rnd(0.35, 0.6) });
        else if (el === 'light') add({ ...base, vx: base.vx * 2, vy: base.vy * 2 });
        else add({ ...base, vx: base.vx * 0.5 + rnd(-40, 40), vy: base.vy * 0.5 + rnd(-40, 40), life: rnd(0.35, 0.7) });
      }
      kick();
      if (++i > steps) { clearInterval(id); res(); }
    }, 16);
  });
}
// Tsunami: cost mare la apă = un val lat care mătură monstrul de la stânga la dreapta.
function wave(rect, lvl) {
  const n = 40 + lvl * 25;
  for (let i = 0; i < n; i++) add({ el: 'water', c: pickC('water'), x: rect.left - rnd(60, 220), y: rect.top + rnd(0.05, 1) * rect.height, vx: rnd(520, 900), vy: rnd(-70, 40), g: 60, life: rnd(0.55, 0.9), size: rnd(4, 8 + lvl), shrink: true });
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
    const from = { x: c.rect.left + c.rect.width / 2, y: c.rect.top + c.rect.height / 2 };
    // Pietrele cad de sus, restul pleacă de la carte.
    const src = c.el === 'rock' ? { x: to.x + rnd(-30, 30), y: Math.max(20, mr.top - 120) } : from;
    await stream(c.el, src, to, lvl, c.el === 'rock' ? 260 : 340 + lvl * 20);
    if (c.el === 'water' && lvl >= 4) wave(mr, lvl);
    burst(c.el, to.x, to.y, lvl);
    if (c.el === 'light') for (let i = 0; i < 10; i++) add({ el: 'light', c: '#fffbe0', x: to.x, y: to.y, vx: Math.cos(i * 0.628) * 420, vy: Math.sin(i * 0.628) * 420, shape: 'streak', size: 5, life: 0.3 });
    hit(monEl);
    if (lvl >= 4) shake(box, lvl); else if (lvl >= 2) shake(box, 1);
    kick();
    await wait(260 + lvl * 25);
  }
  if (playEl) playEl.classList.remove('casting');
  await wait(180);
}

// ---------- Monstrul câștigă: slash roșu peste ecran + o inimă care se sparge ----------
export async function loseFx(shield) {
  ensure();
  const w = innerWidth, h = innerHeight;
  const flash = document.createElement('div');
  flash.className = 'fx-flash' + (shield ? ' shield' : '');
  document.body.appendChild(flash);
  if (!shield) {
    const x0 = w * 0.62, y0 = h * 0.38;
    [[0, 0], [46, 10], [-46, -10]].forEach(([dx, dy], i) => setTimeout(() => {
      bolts.push({ t: 0, life: 0.55, x1: x0 + dx + 80, y1: y0 + dy - 60, x2: x0 + dx - w * 0.3, y2: y0 + dy + h * 0.42, w: 7 }); kick();
    }, i * 70));
  }
  shake(document.querySelector('#modal-box .sfight'), shield ? 1 : 3);
  const heart = document.createElement('div');
  heart.className = 'fx-heart' + (shield ? ' shield' : '');
  heart.innerHTML = shield ? '<span class="h">🛡️</span><b>Blocked!</b>' : '<span class="h l">❤️</span><span class="h r">❤️</span><b>-1</b>';
  document.body.appendChild(heart);
  await wait(shield ? 900 : 1250);
  flash.remove(); heart.remove();
}
