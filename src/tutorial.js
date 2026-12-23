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
const STEPS = [
  { el: '#hero', dark: true, title: 'Your hero', text: 'Welcome to Cute Dungeon! This is your hero. <b>Lives</b> are the hearts you can lose. <b>Energy</b> is how many tiles you can place this turn.' },
  { el: '#dice-row', dark: true, title: 'Your dice', text: 'You roll these dice to <b>tame</b> monsters. Every monster you tame gives you one more die.' },
  { el: '#spell-row', dark: true, title: 'Your spells', text: 'Spell cards. You use them when a monster gets angry and you have to fight it.' },
  { el: '#step-bar', dark: true, title: 'Your turn', text: 'Every turn has 4 steps: <b>Move</b>, <b>Place a tile</b>, <b>Fight / Explore</b> and <b>End turn</b>. You can press End turn at any time.' },
  { el: '#hand', dark: true, title: 'Tiles in hand', text: 'These are your tiles. Click one to pick it. You place them on the map to explore the dungeon.' },
  { el: '#board', title: 'Place a tile', text: 'Move the mouse over a <b>green</b> spot. Turn the tile with the <b>mouse wheel</b>, <b>R</b> or <b>right click</b>. Then click the green spot.',
    done: (s) => s.board.size > s.tutBoard0 },
  { el: '#step-actions .main', title: 'A monster!', text: 'There is a monster on your new tile. Press <b>Fight</b> to meet it (Skip would leave it there).', done: () => !!q('#modal-box .fight') },
  { el: '#modal-box .fight', dark: true, title: 'Taming', text: 'You roll your dice. The monster rolls its dice and adds its fixed number. The higher total wins, a tie goes to the monster.' },
  { el: '#modal-box .buttons', title: 'Try it', text: 'Press <b>Tame</b> and see what happens.', done: () => !!q('#modal-box .result.lose') },
  { el: '#modal-box .result', dark: true, title: 'It did not listen', text: 'Bad luck! The monster gets angry. Now you fight it with your <b>spells</b>.' },
  { el: '#modal-box .buttons', title: 'Fight!', text: 'Press <b>Fight!</b>', done: () => !!q('#modal-box .sfight') },
  { el: '#modal-box .sf-stats', dark: true, title: 'Power and Mana', text: '<b>Power</b> is the damage you must deal. <b>Mana</b> is how much your cards may cost together (the blue number on each card).' },
  { el: '#modal-box .sf-wheel', dark: true, title: 'Elements', text: 'An arrow means <b>2x damage</b>, the other way only <b>½</b>. This monster is <b>Grass</b>, so <b>Fire</b> burns it for 2x!' },
  { el: '#modal-box .sf-hand', title: 'Play a card', text: 'Click the <b>Fire</b> card in your hand to play it.', done: () => !!q('#modal-box .sf-play [data-p]') },
  { el: '#modal-box .sf-btns', title: 'Attack', text: 'Now press <b>Attack</b>!', done: () => !!q('#modal-box .rw') || !modalOpen() },
  { el: '#modal-box .rw', title: 'You won!', text: 'Choose <b>1 card</b> to add to your spells. You can also skip it.', done: () => !modalOpen() },
  { el: '#stuck-box', dark: true, title: 'Your options', text: 'Always here: <b>Drop tile</b> (get a new one), <b>Back to start</b> and <b>Rotate here</b>. They help when no tile fits.' },
  { el: '#endturn-btn', title: 'End turn', text: 'Your energy is used up. Press <b>End turn</b>.', done: (s) => s.turn >= 2 },
  { el: '#board', title: 'Move', text: 'New turn! Step 1 is <b>Move</b>: click a tile with your color to walk there (up to 3 steps), or press <b>Next: Place a tile</b>.',
    enter: (s) => { const p = P(); p.movesLeft = 2; s.tutHero = p.heroPos; G().render(); }, done: (s) => P().heroPos !== s.tutHero || P().walkDone },
  { el: '#board', title: 'Place a tile', text: 'Place another tile next to the one you stand on.', enter: (s) => { s.tutBoard0 = s.board.size; }, done: (s) => s.board.size > s.tutBoard0 },
  { el: '#step-actions .main', title: 'A chest!', text: 'A chest! Press <b>Explore</b> to open it.', done: () => modalOpen() },
  { el: '#modal-box', dark: true, title: 'Bonus cards', text: 'Chests give <b>bonus cards</b>: more lives, more dice, more energy and rare cards. They go into your Bonuses.' },
  { el: '#modal-box .buttons', title: 'Take it', text: 'Press the button to take the card.', done: () => !modalOpen() },
  { el: '#stuck-box', title: 'Rotate here', text: 'You still have 1 energy. Press <b>Rotate here</b>: it turns the tile you stand on.', done: () => !!P().rotating },
  { el: '#stuck-box', title: 'Rotate', text: 'Press <b>Rotate</b> to turn the tile, then <b>Done</b> to keep it (Cancel puts it back).', done: () => !P().rotating },
  { el: null, dark: true, last: true, title: 'You are ready!', text: 'Tame monsters for more dice, win spells, go deeper (zone 2, zone 3) and beat the <b>Dragon</b> in the middle of the map. Good luck!' },
];

let T = null; // { i, timer, root }

function picks() {
  const ch = CLASSES.B.characters[0]; // Fairy, clasa B (2 zaruri)
  return [{ classKey: 'B', ch, gender: 'female', name: ch.label }];
}
// Vrăjile de start din tutorial: Fire 1 mana / 3 dmg (bate monstrul Grass), Water 0 / 1, Grass 2 / 3.
const SPELLS = [{ el: 'fire', cost: 1, dmg: 3, zone: 1, pic: '3' }, { el: 'water', cost: 0, dmg: 1, zone: 1, pic: '0' }, { el: 'grass', cost: 2, dmg: 3, zone: 1, pic: '4' }];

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
  root.innerHTML = `<div class="tut-block"></div><div class="tut-hole"></div><div class="tut-ring"></div>
    <div class="tut-arrow"><svg viewBox="0 0 60 60" width="60" height="60"><path d="M6 30 H40" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M34 12 L56 30 L34 48 Z" fill="#fff"/></svg></div>
    <div class="tut-bub"><div class="tut-top"><span class="tut-n"></span><button type="button" class="tut-x">✕ Exit tutorial</button></div>
      <div class="tut-t"></div><div class="tut-txt"></div><div class="tut-btns"><button type="button" class="tut-next">Next ➜</button><button type="button" class="tut-alt">Back to menu</button></div></div>`;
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
  T = null;
}

function go(i) {
  T.i = i;
  const S0 = STEPS[i];
  if (S0.enter) S0.enter(st());
  const r = T.root;
  r.querySelector('.tut-n').textContent = `Tutorial · ${i + 1} / ${STEPS.length}`;
  r.querySelector('.tut-t').textContent = S0.title;
  r.querySelector('.tut-txt').innerHTML = S0.text;
  r.querySelector('.tut-next').textContent = S0.last ? 'Keep playing' : 'Next ➜';
  r.querySelector('.tut-alt').classList.toggle('gone', !S0.last);
  r.querySelector('.tut-btns').classList.toggle('gone', !S0.dark); // la pașii de acțiune: faci tu pasul, nu apeși Next
  r.classList.toggle('dark', !!S0.dark);
  const el = S0.el && q(S0.el);
  if (el && el.closest('#panel')) el.scrollIntoView({ block: 'nearest' });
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
  const el = S0.el && q(S0.el);
  const rc = el ? el.getBoundingClientRect() : null;
  const box = rc && rc.width ? { l: rc.left, t: rc.top, w: rc.width, h: rc.height } : null;
  const key = box ? `${Math.round(box.l)},${Math.round(box.t)},${Math.round(box.w)},${Math.round(box.h)}` : 'none';
  if (key === T.last) return;
  T.last = key;
  place(box);
}

// Bula are mărime fixă (380 x 196). O punem lângă ce luminăm, unde e loc: dedesubt, deasupra, stânga, dreapta, altfel la mijloc.
const BW = 380, BH = 196, PAD = 8, GAP = 70;
function place(box) {
  const r = T.root, W = innerWidth, H = innerHeight;
  const hole = r.querySelector('.tut-hole'), ring = r.querySelector('.tut-ring'), bub = r.querySelector('.tut-bub'), arr = r.querySelector('.tut-arrow');
  const dark = r.classList.contains('dark');
  if (!box) {
    hole.style.display = 'none'; ring.style.display = 'none'; arr.style.display = 'none';
    bub.style.left = `${(W - BW) / 2}px`; bub.style.top = `${(H - BH) / 2}px`;
    r.classList.toggle('full', dark);
    return;
  }
  r.classList.remove('full');
  const b = { l: box.l - PAD, t: box.t - PAD, w: box.w + 2 * PAD, h: box.h + 2 * PAD };
  const target = dark ? hole : ring;
  hole.style.display = dark ? '' : 'none'; ring.style.display = dark ? 'none' : '';
  Object.assign(target.style, { left: `${b.l}px`, top: `${b.t}px`, width: `${b.w}px`, height: `${b.h}px` });
  const cx = b.l + b.w / 2, cy = b.t + b.h / 2;
  const clampX = (x) => Math.max(10, Math.min(W - BW - 10, x)), clampY = (y) => Math.max(10, Math.min(H - BH - 10, y));
  const opts = [
    { ok: b.t + b.h + GAP + BH < H, x: clampX(cx - BW / 2), y: b.t + b.h + GAP, ang: -90 }, // dedesubt, săgeata în sus
    { ok: b.t - GAP - BH > 0, x: clampX(cx - BW / 2), y: b.t - GAP - BH, ang: 90 }, // deasupra, săgeata în jos
    { ok: b.l - GAP - BW > 0, x: b.l - GAP - BW, y: clampY(cy - BH / 2), ang: 0 }, // stânga, săgeata spre dreapta
    { ok: b.l + b.w + GAP + BW < W, x: b.l + b.w + GAP, y: clampY(cy - BH / 2), ang: 180 }, // dreapta
  ];
  const o = opts.find((x) => x.ok);
  if (!o) { // ce luminăm e foarte mare (harta): bula stă în colțul de sus din stânga, fără săgeată
    bub.style.left = '20px'; bub.style.top = '20px'; arr.style.display = 'none'; return;
  }
  bub.style.left = `${o.x}px`; bub.style.top = `${o.y}px`;
  arr.style.display = '';
  // Săgeata stă între bulă și ce luminăm, cu vârful spre el.
  const ax = o.ang === 0 ? b.l - 64 : o.ang === 180 ? b.l + b.w + 4 : cx - 30;
  const ay = o.ang === 90 ? b.t - 64 : o.ang === -90 ? b.t + b.h + 4 : cy - 30;
  arr.style.left = `${ax}px`; arr.style.top = `${ay}px`;
  arr.style.setProperty('--ang', `${o.ang === 0 ? 0 : o.ang === 180 ? 180 : o.ang === 90 ? 90 : -90}deg`);
}

window.__cdTutorial = { start: startTutorial, stop: stopTutorial, get step() { return T ? T.i : -1; } };
