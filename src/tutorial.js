// Tutorial (23 Dec): un meci scurt pe harta Diamond, cu un singur erou, în care jucătorul e dus pas cu pas prin joc.
// Jocul rulează normal (game.js). Aici doar se uită ce e pe ecran și se pun deasupra un text, o săgeată și,
// când e ceva de explicat, un strat întunecat cu o „gaură” luminată peste ce explicăm (ca la mesajul de la primul blocaj).
// Ce e aranjat dinainte (S.tut, citit în game.js): primul tile are un monstru, al doilea un cufăr, primul tame
// se pierde (ca să vezi lupta cu vrăji), monstrul e de tip Grass și ai o vrajă Fire care îl bate.
import { CLASSES } from './rules.js';

const $ = (id) => document.getElementById(id);
const q = (sel) => document.querySelector(sel);
const G = () => window.__cd;
const st = () => G() && G().state;
const P = () => G() && G().cp();
const modalOpen = () => !$('modal').classList.contains('hidden');

// Fiecare pas: el = ce luminăm, text, dark = strat întunecat + Next (explicație), done = când trecem mai departe (acțiune).
// spot = strat întunecat cu doar ținta luminată, dar ținta se poate apăsa (pas de acțiune, fără Next).
// Celula de pe hartă (în modul Diamond se vede toată harta, deci copilul r * N + c al tablei).
const cellEl = (k) => { const s = st(); if (!s || !k) return null; const [r, c] = k.split(',').map(Number); return $('board').children[r * s.N + c] || null; };
// 24 Dec: zona din jurul eroului (placa lui + vecinii), ca săgeata să arate spre unde pui tile-ul.
const heroArea = () => {
  const s = st(), p = P(); if (!s || !p) return null;
  const e = cellEl(p.heroPos); if (!e) return null;
  const r = e.getBoundingClientRect(), [hr, hc] = p.heroPos.split(',').map(Number);
  const l = hc > 0 ? r.left - r.width : r.left, t = hr > 0 ? r.top - r.height : r.top;
  const rr = hc < s.N - 1 ? r.right + r.width : r.right, b = hr < s.N - 1 ? r.bottom + r.height : r.bottom;
  return { l, t, w: rr - l, h: b - t };
};
// Doar textul din cutia cu rezultatul (nu toată cutia albă), ca să fie un contur strâns.
const textBox = (sel) => {
  const e = q(sel); if (!e || !e.textContent.trim()) return null;
  const rg = document.createRange(); rg.selectNodeContents(e);
  const r = rg.getBoundingClientRect();
  return r.width ? { l: r.left - 6, t: r.top - 4, w: r.width + 12, h: r.height + 8 } : null;
};
const heroCell = () => cellEl(P().heroPos);
// 24 Dec: conturul stă strâns doar pe cele 3 tile-uri / cei 3 monștri, nu pe tot rândul.
const kidsBox = (sel) => () => {
  const rs = [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
  if (!rs.length) return null;
  const l = Math.min(...rs.map((r) => r.left)) - 8, t = Math.min(...rs.map((r) => r.top)) - 8;
  return { l, t, w: Math.max(...rs.map((r) => r.right)) + 8 - l, h: Math.max(...rs.map((r) => r.bottom)) + 8 - t };
};
const STEPS = [
  { el: '#hero', dark: true, title: 'Your hero', text: 'Welcome to Cute Dungeon! This is your hero. <b>Lives</b> are the hearts you can lose. <b>Energy</b> is how many tiles you can place this turn.' },
  { el: '#dice-row', dark: true, title: 'Your dice', text: 'You roll these dice to <b>tame</b> monsters. Every monster you tame gives you one more die.' },
  { el: '#spell-row', dark: true, title: 'Your spells', text: 'Spell cards. You use them when a monster gets angry and you have to fight it.' },
  { el: '#step-bar', dark: true, title: 'Your turn', text: 'Every turn has 4 steps: <b>Move</b>, <b>Place a tile</b>, <b>Fight / Explore</b> and <b>End turn</b>. You can press End turn at any time.' },
  { el: kidsBox('#hand .hand-tile'), dark: true, title: 'Tiles in hand', text: 'These are your tiles. Click one to pick it. You place them on the map to explore the dungeon.' },
  { el: heroArea, title: 'Place a tile', text: 'Move the mouse over a <b>green</b> spot. Turn the tile with the <b>mouse wheel</b>, <b>R</b> or <b>right click</b>. Then click the green spot.',
    done: (s) => s.board.size > s.tutBoard0 },
  { el: '#step-actions .main', spot: true, title: 'A monster!', text: 'There is a monster on your new tile. Press <b>Fight</b> to meet it (Skip would leave it there).', done: () => !!q('#modal-box .fight') },
  { el: '#modal-box .fight', dark: true, title: 'Taming', text: 'You roll your dice. The monster rolls its dice and adds its fixed number. The higher total wins, a tie goes to the monster.' },
  { el: '#modal-box .buttons button', spot: true, title: 'Try it', text: 'Press <b>Tame</b> and see what happens.', done: () => !!q('#modal-box .result.lose') },
  // 24 Dec: un singur pas: contur pe text și pe Fight!, iar Fight! se apasă direct.
  { el: () => [q('#modal-box .buttons button:last-child'), textBox('#modal-box .result')], spot: true, title: 'It did not listen', text: 'Bad luck! The monster gets angry. Now you fight it with your <b>spells</b>. Press <b>Fight!</b>', done: () => !!q('#modal-box .sfight') },
  { el: '#modal-box .sf-stats', dark: true, title: 'Power and Mana', text: '<b>Power</b> is the damage you must deal. <b>Mana</b> is how much your cards may cost together (the blue number on each card).' },
  { el: '#modal-box .sf-wheel', dark: true, title: 'Elements', text: 'An arrow means <b>2x damage</b>, the other way only <b>½</b>. This monster is <b>Grass</b>, so <b>Fire</b> burns it for 2x!' },
  // 24 Dec: doar cartea Fire strălucește; celelalte sunt gri și nu se pot alege.
  { el: '#modal-box .sf-hand', spot: true, body: 'tut-fire', title: 'Play a card', text: 'Click the <b>Fire</b> card in your hand to play it.', done: () => !!q('#modal-box .sf-play [data-p]') },
  { el: '#modal-box .sf-btns button', spot: true, title: 'Attack', text: 'Now press <b>Attack</b>!', done: () => !!q('#modal-box .sf-btns button[disabled]') || !!q('#modal-box .rw') || !modalOpen() },
  // Cât lovesc vrăjile: fără strat negru, ca să vezi atacul (pasul nu se numără).
  { el: null, hide: true, title: '', text: '', done: () => !!q('#modal-box .rw') || !modalOpen() },
  { el: '#modal-box .rw', spot: true, title: 'You won!', text: 'Choose <b>1 card</b> to add to your spells. You can also skip it.', done: () => !modalOpen() },
  { el: '#stuck-box', dark: true, title: 'Your options', text: 'Always here: <b>Drop tile</b> (get a new one), <b>Back to start</b> and <b>Rotate here</b>. They help when no tile fits.' },
  { el: '#endturn-btn', spot: true, title: 'End turn', text: 'Your energy is used up. Press <b>End turn</b>.', done: (s) => s.turn >= 2 },
  // Tura 2: întâi mergi pe drum până la placa de start (nu poți pune tile acum: restul ecranului e blocat).
  { el: () => cellEl(P().startPos), spot: true, title: 'Move', text: 'New turn! Step 1 is <b>Move</b>: you can walk on your roads (up to 3 steps). Click your <b>start tile</b> to walk back there.',
    enter: (s) => { const p = P(); p.movesLeft = 2; G().render(); }, done: () => P().heroPos === P().startPos },
  { el: heroArea, title: 'Place a tile', text: 'Now place a tile next to the one you stand on. If none fits, use <b>Drop tile</b> to get a new one.', enter: (s) => { s.tutBoard0 = s.board.size; }, done: (s) => s.board.size > s.tutBoard0 },
  { el: '#step-actions .main', spot: true, title: 'A chest!', text: 'A chest! Press <b>Explore</b> to open it.', done: () => modalOpen() },
  { el: '#modal-box', dark: true, title: 'Bonus cards', text: 'Chests give <b>bonus cards</b>: more lives, more dice, more energy and rare cards. They go into your Bonuses.' },
  { el: '#modal-box .buttons button', spot: true, title: 'Take it', text: 'Press the button to take the card.', done: () => !modalOpen() },
  { el: () => [q('#stuck-box'), heroCell()], spot: true, title: 'Rotate here', text: 'You still have 1 energy. Press <b>Rotate here</b>: it turns the tile you stand on.',
    enter: () => { const p = P(); if (p.movesLeft < 1) { p.movesLeft = 1; G().render(); } }, done: () => !!P().rotating }, // energia e sigură aici
  { el: () => [q('#stuck-box'), heroCell()], spot: true, title: 'Rotate', text: 'Press <b>Rotate</b> to turn the tile, then <b>Done</b> to keep it (Cancel puts it back).', done: () => !P().rotating },
  { el: '#endturn-btn', spot: true, title: 'End turn', text: 'Energy used up again. Press <b>End turn</b>.', done: (s) => s.turn >= 3 },
  // Tura 3: ai deja 3 monștri îmblânziți (locurile sunt pline), îmblânzești al 4-lea și alegi pe cine schimbi.
  { el: kidsBox('#pet-row .slot'), dark: true, title: 'Tamed monsters', text: 'Let\'s say you already tamed <b>3 monsters</b>. Each one gives you <b>+1 die</b>. You have only 3 places for them. Now a new monster appears!',
    enter: (s) => { const p = P(); p.pets = [0, 1, 2].map(() => { const m = G().makeMonster(1); return { key: m.key, name: m.name, zone: 1 }; }); s.tut.tame = 'win'; G().render(); } },
  { el: '#modal-box .buttons button', spot: true, title: 'Tame it', enter: () => G().meetMonster(1), /* un monstru nou apare direct (fără tile) */ text: 'Press <b>Tame</b>. With 5 dice your chances are much better!', done: () => !!q('#modal-box .result.win') },
  { el: '#modal-box .buttons button', spot: true, title: 'Tamed!', text: 'It listens to you! Press <b>Continue</b>.', done: () => /Monsters full/.test((q('#modal-box h2') || {}).textContent || '') },
  { el: '#modal-box', dark: true, title: 'Monsters full', text: 'No free place. Click the monster you want to <b>replace</b>, then <b>Take</b>. Or <b>Skip</b> to let the new one go.' },
  { el: '#modal-box', spot: true, title: 'Your choice', text: 'Pick one and press <b>Take</b> (or <b>Skip</b>).', done: () => !modalOpen() },
  { el: null, dark: true, last: true, title: 'You are ready!', text: 'Tame monsters for more dice, win spells, go deeper (zone 2, zone 3) and beat the <b>Dragon</b> in the middle of the map. Good luck!' },
];

let T = null; // { i, timer, root }

function picks() {
  const ch = CLASSES.B.characters[0]; // Fairy, clasa B (2 zaruri)
  return [{ classKey: 'B', ch, gender: 'female', name: ch.label }];
}
// Vrăjile de start din tutorial: Fire 1 mana / 3 dmg (bate monstrul Grass), Water 0 / 1, Grass 2 / 3.
const SPELLS = [{ el: 'fire', cost: 1, dmg: 3, zone: 1, pic: '3' }, { el: 'water', cost: 0, dmg: 1, zone: 1, pic: '0' }, { el: 'grass', cost: 2, dmg: 3, zone: 1, pic: '4' }];

// Săgeata din Next e desenată (nu un caracter), ca textul să stea exact la mijlocul butonului.
const NEXT_ARROW = '<svg class="tut-na" viewBox="0 0 16 12" width="16" height="12"><path d="M1 6h11M8 1.5L13.5 6 8 10.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const stepNo = (i) => STEPS.slice(0, i + 1).filter((x) => !x.hide).length;
const STEP_N = STEPS.filter((x) => !x.hide).length;

export function startTutorial() {
  stopTutorial();
  G().startTutorialGame(picks(), {
    content: [{ type: 'monster' }, { type: 'chest' }],
    monster: { fixed: 1, dice: 1, power: 5, mana: 3, el: 'grass' },
    tame: 'lose',
  });
  const s = st();
  s.players[0].spells = SPELLS.map((c) => ({ ...c }));
  s.tutBoard0 = s.board.size;
  G().render();
  const root = document.createElement('div');
  root.id = 'tut';
  root.innerHTML = `<div class="tut-block"></div><div class="tut-dim"></div><div class="tut-holes"></div><div class="tut-ring"></div>
    <div class="tut-arrow"><svg viewBox="0 0 60 60" width="60" height="60"><path d="M6 30 H40" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M34 12 L56 30 L34 48 Z" fill="#fff"/></svg></div>
    <div class="tut-bub"><div class="tut-top"><span class="tut-n"></span><button type="button" class="tut-x">✕ Exit tutorial</button></div>
      <div class="tut-t"></div><div class="tut-txt"></div><div class="tut-btns"><button type="button" class="tut-next"><span>Next</span>${NEXT_ARROW}</button><button type="button" class="tut-alt">Back to menu</button></div></div>`;
  document.body.appendChild(root);
  root.querySelector('.tut-x').onclick = () => { stopTutorial(); G().backToSelect(); };
  root.querySelector('.tut-next').onclick = () => {
    const S0 = STEPS[T.i];
    if (S0.last) { st().tut = { done: true }; stopTutorial(); G().render(); return; } // „Keep playing”
    go(T.i + 1);
  };
  root.querySelector('.tut-alt').onclick = () => { stopTutorial(); G().backToSelect(); };
  T = { i: -1, root, timer: setInterval(tick, 150) };
  go(0);
}

export function stopTutorial() {
  if (!T) return;
  clearInterval(T.timer);
  T.root.remove();
  document.body.classList.remove('tut-fire');
  T = null;
}

function go(i) {
  T.i = i;
  const S0 = STEPS[i];
  if (S0.enter) S0.enter(st());
  const r = T.root;
  r.querySelector('.tut-n').textContent = `Tutorial · ${stepNo(i)} / ${STEP_N}`;
  document.body.classList.toggle('tut-fire', S0.body === 'tut-fire');
  r.classList.toggle('off', !!S0.hide);
  r.querySelector('.tut-t').textContent = S0.title;
  r.querySelector('.tut-txt').innerHTML = S0.text;
  r.querySelector('.tut-next').innerHTML = S0.last ? '<span>Keep playing</span>' : `<span>Next</span>${NEXT_ARROW}`;
  r.querySelector('.tut-alt').classList.toggle('gone', !S0.last);
  r.querySelector('.tut-btns').classList.toggle('gone', !S0.dark); // la pașii de acțiune: faci tu pasul, nu apeși Next
  r.classList.toggle('dark', !!S0.dark);
  r.classList.toggle('spot', !!S0.spot);
  const el = targets(S0)[0];
  if (el && el.closest && el.closest('#panel')) el.scrollIntoView({ block: 'nearest' });
  T.last = '';
  tick();
}

function tick() {
  const s = st();
  // Ai ieșit din joc (meniu, joc nou): tutorialul se oprește.
  if (!s || !s.tut || s.tut.done || $('game-screen').classList.contains('hidden')) { stopTutorial(); return; }
  const S0 = STEPS[T.i];
  if (S0.done && S0.done(s)) { if (T.i + 1 < STEPS.length) go(T.i + 1); return; }
  // Mesajul de la primul blocaj nu apare în tutorial (game.js), dar dacă apare altă fereastră peste, o lăsăm să se vadă.
  const boxes = targets(S0).map(boxOf).filter(Boolean);
  const key = boxes.length ? boxes.map((b) => `${Math.round(b.l)},${Math.round(b.t)},${Math.round(b.w)},${Math.round(b.h)}`).join('|') : 'none';
  if (key === T.last) return;
  T.last = key;
  place(boxes);
}

// Ținta unui pas: un selector, un element, o cutie {l,t,w,h} sau o listă (primul = lângă el stă bula).
const targets = (S0) => {
  const v = typeof S0.el === 'function' ? S0.el() : S0.el && q(S0.el);
  return (Array.isArray(v) ? v : [v]).filter(Boolean);
};
const boxOf = (x) => {
  if (!x) return null;
  if (!x.getBoundingClientRect) return x.w ? x : null;
  const rc = x.getBoundingClientRect();
  return rc.width ? { l: rc.left, t: rc.top, w: rc.width, h: rc.height } : null;
};
// Dreptunghi cu colțuri rotunjite, pentru clip-path (stratul negru cu găuri).
const rrect = (b, rad = 12) => { const { l, t, w, h } = b, r = Math.min(rad, w / 2, h / 2);
  return `M${l + r} ${t}H${l + w - r}A${r} ${r} 0 0 1 ${l + w} ${t + r}V${t + h - r}A${r} ${r} 0 0 1 ${l + w - r} ${t + h}H${l + r}A${r} ${r} 0 0 1 ${l} ${t + h - r}V${t + r}A${r} ${r} 0 0 1 ${l + r} ${t}Z`; };

// Bula are mărime fixă (380 x 214), conținutul exact pe mijlocul ei. O punem lângă ce luminăm, unde e loc: dedesubt, deasupra, stânga, dreapta, altfel la mijloc.
const BW = 380, BH = 214, PAD = 8, GAP = 70;
// 24 Dec: stratul negru e un singur div cu găuri (clip-path): se vede o singură dată, oricâte găuri ar fi,
// iar prin găuri se poate apăsa (la pașii „spot”). Fiecare gaură are contur alb.
function place(list) {
  const r = T.root, W = document.documentElement.clientWidth, H = document.documentElement.clientHeight;
  const ring = r.querySelector('.tut-ring'), bub = r.querySelector('.tut-bub'), arr = r.querySelector('.tut-arrow');
  const dim = r.querySelector('.tut-dim'), holes = r.querySelector('.tut-holes');
  const dark = r.classList.contains('dark') || r.classList.contains('spot');
  if (!list.length) {
    ring.style.display = 'none'; arr.style.display = 'none'; holes.innerHTML = '';
    bub.style.left = `${(W - BW) / 2}px`; bub.style.top = `${(H - BH) / 2}px`;
    r.classList.toggle('full', dark);
    dim.style.clipPath = 'none';
    return;
  }
  r.classList.remove('full');
  const bs = list.map((x) => ({ l: x.l - PAD, t: x.t - PAD, w: x.w + 2 * PAD, h: x.h + 2 * PAD }));
  let b = bs[0];
  ring.style.display = dark ? 'none' : '';
  Object.assign(ring.style, { left: `${b.l}px`, top: `${b.t}px`, width: `${b.w}px`, height: `${b.h}px` });
  holes.innerHTML = dark ? bs.map((x) => `<div class="tut-hole" style="left:${x.l}px;top:${x.t}px;width:${x.w}px;height:${x.h}px"></div>`).join('') : '';
  dim.style.clipPath = `path(evenodd, '${`M-10 -10H${W + 10}V${H + 10}H-10Z`} ${bs.map((x) => rrect(x)).join(' ')}')`;
  const clampX = (x) => Math.max(10, Math.min(W - BW - 10, x)), clampY = (y) => Math.max(10, Math.min(H - BH - 10, y));
  // Bula nu are voie să acopere celelalte găuri (ex. placa eroului la Rotate).
  const hits = (x, y) => bs.some((o) => x < o.l + o.w && x + BW > o.l && y < o.t + o.h && y + BH > o.t);
  const optsFor = (b) => {
    const cx = b.l + b.w / 2, cy = b.t + b.h / 2;
    return [
      { ok: b.t + b.h + GAP + BH < H, x: clampX(cx - BW / 2), y: b.t + b.h + GAP, ang: -90 }, // dedesubt, săgeata în sus
      { ok: b.t - GAP - BH > 0, x: clampX(cx - BW / 2), y: b.t - GAP - BH, ang: 90 }, // deasupra, săgeata în jos
      { ok: b.l - GAP - BW > 0, x: b.l - GAP - BW, y: clampY(cy - BH / 2), ang: 0 }, // stânga, săgeata spre dreapta
      { ok: b.l + b.w + GAP + BW < W, x: b.l + b.w + GAP, y: clampY(cy - BH / 2), ang: 180 }, // dreapta
    ];
  };
  let opts = optsFor(b), o = opts.find((x) => x.ok && !hits(x.x, x.y));
  if (!o && bs.length > 1) { // nu încape lângă prima țintă: bula stă lângă toate țintele la un loc
    const l = Math.min(...bs.map((x) => x.l)), t = Math.min(...bs.map((x) => x.t));
    const u = { l, t, w: Math.max(...bs.map((x) => x.l + x.w)) - l, h: Math.max(...bs.map((x) => x.t + x.h)) - t };
    const o2 = optsFor(u).find((x) => x.ok && !hits(x.x, x.y));
    if (o2) { b = u; o = o2; }
  }
  if (!o) o = opts.find((x) => x.ok);
  const cx = b.l + b.w / 2, cy = b.t + b.h / 2;
  if (!o) { // ce luminăm e foarte mare (harta): bula stă în colțul de sus din stânga, fără săgeată
    bub.style.left = '20px'; bub.style.top = '20px'; arr.style.display = 'none'; return;
  }
  bub.style.left = `${o.x}px`; bub.style.top = `${o.y}px`;
  arr.style.display = '';
  // Săgeata stă între bulă și ce luminăm, cu vârful spre el.
  const ax = o.ang === 0 ? b.l - 64 : o.ang === 180 ? b.l + b.w + 4 : cx - 30;
  const ay = o.ang === 90 ? b.t - 64 : o.ang === -90 ? b.t + b.h + 4 : cy - 30;
  arr.style.left = `${ax}px`; arr.style.top = `${ay}px`;
  arr.style.setProperty('--ang', `${o.ang}deg`);
}

window.__cdTutorial = { start: startTutorial, stop: stopTutorial, get step() { return T ? T.i : -1; } };
