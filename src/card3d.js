// 2 Jan 2027: cărți 3D animate pe layere („Pixelated” în consola de admin ~). Regulile: card3d/REGULI-CARTI-3D.md (project files).
// Cât e oprit, jocul arată exact ca înainte. Pornit: pozele care au layere (vezi MAP) primesc deasupra un canvas cu layerele
// animate și înclinare mică după mouse. Poza de dedesubt rămâne în pagină (ascunsă), deci mărimile nu se schimbă deloc.
// Steagul e clasa „pix” pe <body>: gazda o pune, iar în co-op clasa ajunge la invitați (online.js trimite body.className),
// unde copia desenează singură animația (canvas-urile nu se trimit). Înclinarea e a fiecăruia, după mouse-ul lui.
const FW = 108, FH = 342; // un frame nativ (layerele sunt pixel art 108 x 342)
// [fișier, frame-uri, fps, adâncime (parallax), fel]  fel: bg = buclă 20% mai lentă, hero = 3 bucle + 1 s pauză,
// mon = o trecere + 2 s pauză. mir: de la ce rând se oglindește pe margini (0 = tot, -1 = deloc).
const L = (f, n, fps, d, kind, mir) => ({ f, n, fps, d, kind, mir });
const BG = (dir) => [L(`${dir}/05`, 5, 4, -2, 'bg', 0), L(`${dir}/04`, 5, 5, -1, 'bg', 0), L(`${dir}/03`, 5, 5, 0.5, 'bg', 0), L(`${dir}/02`, 5, 5, 1.6, 'bg', 0)];
const SETS = {
  druid_f: { cy: 190, win: 180, L: [...BG('druid_f'), L('druid_f/01', 6, 6, 3, 'hero', 262)] },
  moth: { cy: 214, win: 168, L: [...BG('moth'), L('moth/01', 6, 6, 3, 'mon', 262)] },
  moth_h: { cy: 210, win: 176, L: [...BG('moth'), L('moth_h/01', 6, 6, 3, 'bg', 262), L('moth_h/00', 7, 7, 3, 'mon', -1)] },
};
const MAP = [[/characters\/druid_02\.jpg$/, 'druid_f'], [/monsters\/moth_cute\.webp$/, 'moth'], [/monsters\/(hd\/)?moth_horror\.webp$/, 'moth_h']];
const MAXY = 8, MAXX = 6, PANX = 2.0, PANY = 1.4; // grade / pixeli nativi: înclinare mică, „să nu fie extremă”

function frameOf(t, n, fps, kind) {
  if (kind === 'bg') return Math.floor(t * fps * 0.8) % n;
  const loops = kind === 'hero' ? 3 : 1, pause = kind === 'hero' ? 1 : 2, play = (loops * n) / fps, tc = t % (play + pause);
  return tc < play ? Math.floor(tc * fps) % n : 0;
}
// Unde e poza: cum se animă (always / hover / sel) și dacă se înclină.
function placeOf(img) {
  if (img.closest('.bx-t')) return { key: 'still', mode: 'still', tilt: false }; // bestiary, lista din stânga: pixel art fără animație
  if (img.closest('.bx-pic')) return { key: 'bx', mode: 'always', tilt: true }; // bestiary, cartea deschisă în dreapta: animată + 3D
  if (img.closest('.char-card')) return { key: 'sel', mode: 'sel', tilt: true }; // alegerea eroului: hover sau ales (P1)
  if (img.closest('#hover-pop')) return { key: 'pop', mode: 'always', tilt: true }; // panoul din dreapta: cartea mare de la hover (tamed, erou)
  if (img.closest('#modal')) return { key: 'fight', mode: 'always', tilt: true }; // tame / fight
  if (img.id === 'hero-img' || img.closest('#pet-row .slot')) return { key: 'still', mode: 'still', tilt: false }; // panoul din dreapta: pixel art fără animație (animația e în pop-out)
  return null; // în rest (harta, fețele mici) rămâne poza
}

export function boot(doc = document) {
  const win = doc.defaultView;
  const imgs = {}, live = new Map(), clocks = new Map();
  const pic = (f) => { if (!imgs[f]) { imgs[f] = new win.Image(); imgs[f].src = `assets/card3d/${f}.webp`; } return imgs[f]; };
  if (!doc.getElementById('c3d-css')) {
    const st = doc.createElement('style'); st.id = 'c3d-css';
    st.textContent = '.c3d-under{opacity:0!important}.c3d-host{position:relative}.c3d-iso{isolation:isolate}canvas.c3d{position:absolute;z-index:-1;pointer-events:none;image-rendering:pixelated;transition:none}';
    doc.head.appendChild(st);
  }
  const on = () => doc.body && doc.body.classList.contains('pix');
  function detach(img) {
    const c = live.get(img); if (!c) return;
    c.cv.remove(); img.classList.remove('c3d-under'); c.host.classList.remove('c3d-host', 'c3d-iso'); c.off(); live.delete(img);
  }
  function attach(img, set, place) {
    const cv = doc.createElement('canvas'); cv.className = 'c3d';
    const host = img.parentElement;
    // Canvasul se așază față de părintele pozei; dacă părintele nu e poziționat, primește position:relative (fără mutare).
    if (win.getComputedStyle(host).position === 'static') host.classList.add('c3d-host');
    host.classList.add('c3d-iso'); // canvasul stă sub tot ce e peste poză (ex. simbolul elementului din fight)
    const clockKey = set + '|' + place.key;
    if (!clocks.has(clockKey)) clocks.set(clockKey, { t0: 0, was: false });
    const c = { img, cv, set, place, host, clock: clocks.get(clockKey), on: false, tx: 0, ty: 0, cx: 0, cy: 0, g: cv.getContext('2d') };
    const mv = (e) => { const r = img.getBoundingClientRect(); if (!r.width) return; c.tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2)); c.ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2)); };
    const en = () => { c.on = true; }, lv = () => { c.on = false; c.tx = 0; c.ty = 0; };
    host.addEventListener('mousemove', mv); host.addEventListener('mouseenter', en); host.addEventListener('mouseleave', lv);
    c.off = () => { host.removeEventListener('mousemove', mv); host.removeEventListener('mouseenter', en); host.removeEventListener('mouseleave', lv); };
    c.on = host.matches(':hover');
    SETS[set].L.forEach((l) => pic(l.f));
    host.appendChild(cv); // ultimul copil: în co-op nu mută indicii celorlalte elemente (clicurile se trimit după poziție)
    img.classList.add('c3d-under');
    live.set(img, c);
  }
  function scan() {
    if (!doc.body) return;
    if (!on()) { [...live.keys()].forEach(detach); return; }
    for (const img of [...live.keys()]) {
      const c = live.get(img);
      if (!img.isConnected || !c.cv.isConnected || c.cv.parentElement !== img.parentElement || !MAP.some(([re, s]) => s === c.set && re.test(img.getAttribute('src') || ''))) detach(img);
    }
    doc.querySelectorAll('img').forEach((img) => {
      if (live.has(img)) return;
      const src = img.getAttribute('src') || '', hit = MAP.find(([re]) => re.test(src));
      if (!hit) return;
      const place = placeOf(img);
      if (place) attach(img, hit[1], place);
    });
  }
  function draw(c, now) {
    const { img, cv, g, place } = c, S = SETS[c.set];
    // Canvasul stă exact peste poză (aceeași cutie, margine, colțuri, transformare), în același părinte.
    const cs = win.getComputedStyle(img);
    const w = img.clientWidth, h = img.clientHeight;
    if (!w || !h) { cv.style.display = 'none'; return; }
    cv.style.display = '';
    const dpr = Math.min(2, win.devicePixelRatio || 1), W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const sty = `left:${img.offsetLeft}px;top:${img.offsetTop}px;width:${w}px;height:${h}px;border:${cs.borderTopWidth} ${cs.borderTopStyle} ${cs.borderTopColor};border-radius:${cs.borderRadius};box-sizing:content-box;box-shadow:${cs.boxShadow};backface-visibility:${cs.backfaceVisibility};`;
    const act = place.mode !== 'still' && (place.mode === 'always' || c.on) || (place.mode === 'sel' && !!img.closest('.char-card.chosen'));
    const k0 = c.clock;
    if (act && !k0.was) k0.t0 = now; // pornește de la primul frame de fiecare dată când începe animația
    k0.was = act;
    const t = (now - k0.t0) / 1000;
    if (!place.tilt) { c.tx = 0; c.ty = 0; }
    c.cx += (c.tx - c.cx) * 0.12; c.cy += (c.ty - c.cy) * 0.12;
    if (Math.abs(c.cx) < 0.001) c.cx = 0; if (Math.abs(c.cy) < 0.001) c.cy = 0;
    const base = cs.transform && cs.transform !== 'none' ? cs.transform + ' ' : '';
    const tr = place.tilt && (c.cx || c.cy) ? `perspective(700px) rotateY(${(c.cx * MAXY).toFixed(2)}deg) rotateX(${(-c.cy * MAXX).toFixed(2)}deg)` : '';
    const full = sty + `transform:${base}${tr || (base ? '' : 'none')};`;
    if (c.sty !== full) { cv.style.cssText = full; c.sty = full; }
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, W, H);
    const k = H / S.win;
    for (const l of S.L) {
      const im = imgs[l.f]; if (!im || !im.complete || !im.naturalWidth) continue;
      const f = act ? frameOf(t, l.n, l.fps, l.kind) : 0;
      const ox = -c.cx * l.d * PANX, oy = -c.cy * l.d * PANY;
      const dw = FW * k, dh = FH * k, dx = W / 2 - dw / 2 + ox * k, dy = H / 2 - (S.cy + oy) * k;
      g.drawImage(im, f * FW, 0, FW, FH, dx, dy, dw, dh);
      if (l.mir < 0) continue;
      // Layerele sunt late cât cartea: marginile se umplu cu același layer în oglindă (la cel din față doar solul).
      for (const side of [-1, 1]) {
        g.save(); g.translate(side < 0 ? dx : dx + 2 * dw, 0); g.scale(-1, 1);
        g.drawImage(im, f * FW, l.mir, FW, FH - l.mir, 0, dy + l.mir * k, dw, (FH - l.mir) * k);
        g.restore();
      }
    }
  }
  let queued = false;
  const obs = new win.MutationObserver(() => { if (!queued) { queued = true; win.requestAnimationFrame(() => { queued = false; scan(); }); } });
  const start = () => { obs.observe(doc.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'src'] }); scan(); };
  if (doc.body) start(); else doc.addEventListener('DOMContentLoaded', start);
  const loop = (now) => { if (live.size) live.forEach((c) => draw(c, now)); win.requestAnimationFrame(loop); };
  win.requestAnimationFrame(loop);
  return { scan };
}
export function setPix(on, doc = document) { doc.body.classList.toggle('pix', !!on); }
