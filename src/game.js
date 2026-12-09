// Cute Dungeon: prototipul jucabil în browser, 1-4 jucători la același calculator (pe rând).
// Regulile sunt în README.md și src/rules.js. Lupta e deocamdată simplă (vezi README).
// Trei moduri de joc pe același motor (vezi src/modes.js): Cercuri, Romb, Liber.
import { CLASSES, ZONES, PET_DIE, MONSTER_DIE, MAX_PLAYER_DICE, HAND_SIZE, DEFEAT } from './rules.js';
import { TILES, shapeOf, rotate, SHAPE_WEIGHTS, MONSTERS, BOSS } from './tiles.js';
import { MODES, GRID_N, MID, FREE_N, FREE_C, SIDES, SIDE_ORDER } from './modes.js';

const BASE_PET_SLOTS = 3;
const BASE_BONUS_SLOTS = 3;
const ENERGY_BASE = 5;
const END_TURN_SECONDS = 15;
const COLORS = ['#e5393b', '#2f7de1', '#3fb950', '#ff9137'];
const ZONE_NAMES = { 1: 'Pădurea', 2: 'Muntele înzăpezit', 3: 'Peștera cu cristale' };

const key = (r, c) => `${r},${c}`;
const parse = (k) => k.split(',').map(Number);
const $ = (id) => document.getElementById(id);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = rand(0, i); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
const tileById = (id) => TILES.find((t) => t.id === id);
const DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]]; // N E S V

let S = null; // starea jocului
const cp = () => S.players[S.cur]; // jucătorul curent

// ---------- Bonusuri ----------
const BONUS = {
  hp: { icon: '❤️', name: 'Viață în plus', text: '+1 viață maximă' },
  die: { icon: '🎲', name: 'Zar în plus', text: '+1 zar 1 1 1 0 0 0' },
  move: { icon: '👟', name: 'Mutare în plus', text: '+1 mutare pe tură' },
  dmg: { icon: '⚔️', name: 'Daune', text: 'bonus la fiecare aruncare' },
  revive: { icon: '🧪', name: 'Poțiune de revive', text: 'când pierzi toate viețile, te ridici cu viața plină' },
};
// Ce găsești într-o comoară (procente, total 100).
const RARITY = {
  common: { name: 'NORMAL', color: '#c5cbd3' }, rare: { name: 'RAR', color: '#4a8cff' },
  epic: { name: 'EPIC', color: '#b266ff' }, legendary: { name: 'LEGENDAR', color: '#ffb81c' },
};
// Ce găsești într-o comoară (procente date de Tudor, 9 Dec; adunate fac 106, se scalează la 100):
// normal: viață 70 | rar (albastru): zar 10, spell energy 10 | epic: mutare 5, poțiune revive 5 | legendar: daune 3, loc în plus 3.
const CHEST_TABLE = [
  { w: 70, type: 'hp', r: 'common' },
  { w: 10, type: 'die', r: 'rare' }, { w: 10, type: 'energy', r: 'rare' },
  { w: 5, type: 'move', r: 'epic' }, { w: 5, type: 'revive', r: 'epic' },
  { w: 3, type: 'dmg', r: 'legendary' }, { w: 3, type: 'slot', r: 'legendary' },
];
const CHEST_TOTAL = CHEST_TABLE.reduce((a, e) => a + e.w, 0);
const bonusLabel = (b) => `${BONUS[b.type].icon} ${BONUS[b.type].name}${b.val ? ' +' + b.val : ''}`;
const count = (P, type) => P.bonuses.filter((b) => b.type === type).length;
const maxLives = (P) => P.cls.lives + count(P, 'hp');
const movesPerTurn = (P) => P.cls.moves + count(P, 'move');
const dmgBonus = (P) => P.bonuses.filter((b) => b.type === 'dmg').reduce((a, b) => a + b.val, 0);

// ---------- Ecranul de alegere ----------
const SEL = { n: 1, slots: [null], mode: 'rings' };
// Culorile jucătorilor: P1 roșu, P2 albastru, P3 verde, P4 portocaliu.
const PCOLORS = ['#e5393b', '#2f7de1', '#3fb950', '#ff9137'];
const resetSlots = () => { SEL.slots = Array(SEL.n).fill(null); };

function groupDice(list) {
  const g = new Map();
  for (const f of list) { const k = f.join(''); g.set(k, (g.get(k) || 0) + 1); }
  return [...g].map(([faces, n]) => `${n}x ${faces}`);
}


// Desen mic al hărții, ca omul să vadă cum arată fiecare mod (nu doar text).
const ZONE_COL = { 1: '#5fa845', 2: '#7aa7d6', 3: '#9a5fc0' };
function miniMap(m) {
  const px = 13;
  if (m.free) {
    const N = 13, cells = [];
    const sd = [['#ffd23c', 'to top'], ['#4a8cff', 'to right'], ['#5fd47a', 'to bottom'], ['#f05050', 'to left']];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const inP = r >= 5 && r <= 7 && c >= 5 && c <= 7;
      let st = '';
      if (inP) {
        const g = [];
        if (r === 7) g.push(`linear-gradient(${sd[0][1]}, ${sd[0][0]}, transparent)`);
        if (c === 5) g.push(`linear-gradient(${sd[1][1]}, ${sd[1][0]}, transparent)`);
        if (r === 5) g.push(`linear-gradient(${sd[2][1]}, ${sd[2][0]}, transparent)`);
        if (c === 7) g.push(`linear-gradient(${sd[3][1]}, ${sd[3][0]}, transparent)`);
        g.push('linear-gradient(#e1d2b4,#e1d2b4)');
        st = `background:${g.join(',')}`;
      } else {
        const d = Math.max(Math.abs(r - 6), Math.abs(c - 6));
        const near = (r + c * 3) % 5 !== 0 && d <= 3 && !((r * 7 + c * 5) % 4 === 0 && d > 2);
        st = near ? `background:${ZONE_COL[d <= 2 ? 1 : 2]}` : 'background:transparent';
        if (d === 4 && (r * 3 + c) % 3 === 0) st = `background:${ZONE_COL[3]}`;
      }
      const dots = { '8,6': '#ffd23c', '6,4': '#4a8cff', '4,6': '#5fd47a', '6,8': '#f05050' };
      const dot = dots[`${r},${c}`] ? `<b class="st" style="background:${dots[`${r},${c}`]}"></b>` : '';
      cells.push(`<i style="${st}">${dot}</i>`);
    }
    return `<div class="mini" style="grid-template-columns:repeat(${N},${px}px)">${cells.join('')}</div>`;
  }
  const N = GRID_N, cells = [];
  const starts = new Map(m.starts.map((s, i) => [`${s.r},${s.c}`, COLORS[i]]));
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const k = `${r},${c}`;
    let inner = '';
    if (r === MID && c === MID) inner = '<b class="dr">D</b>';
    else if (starts.has(k)) inner = `<b class="st" style="background:${starts.get(k)}"></b>`;
    cells.push(`<i style="background:${ZONE_COL[m.zoneAt(r, c)]}">${inner}</i>`);
  }
  return `<div class="mini" style="grid-template-columns:repeat(${N},${px}px)">${cells.join('')}</div>`;
}

function renderSelect() {
  const mr = $('mode-row');
  mr.innerHTML = '';
  Object.values(MODES).forEach((m) => {
    const b = document.createElement('button');
    b.className = 'mode-btn' + (m.id === SEL.mode ? ' active' : '');
    b.innerHTML = `${miniMap(m)}<span class="mname">${m.short}</span>`;
    b.onclick = () => { SEL.mode = m.id; renderSelect(); };
    mr.appendChild(b);
  });
  $('mode-desc').textContent = MODES[SEL.mode].desc;
  const cr = $('count-row');
  cr.innerHTML = '<span>Players</span>';
  for (let i = 1; i <= 4; i++) {
    const b = document.createElement('button');
    b.textContent = i;
    b.className = 'count-btn' + (i === SEL.n ? ' active' : '');
    b.onclick = () => { SEL.n = i; resetSlots(); renderSelect(); };
    cr.appendChild(b);
  }
  const k = SEL.slots.indexOf(null) + 1;
  const full = k === 0;
  $('select-title').textContent = full ? 'Gata, apasă Start.'
    : (SEL.n === 1 ? 'Alege-ți personajul.' : `Player ${k} din ${SEL.n}: alege-ți personajul.`);
  const sb = $('start-btn');
  sb.disabled = !full;
  sb.onclick = () => startGame(SEL.slots, SEL.mode);
  const list = $('class-list');
  list.innerHTML = '';
  for (const [ck, cls] of Object.entries(CLASSES)) {
    const col = document.createElement('div');
    col.className = 'class-col';
    col.innerHTML = `<h2>Clasa ${ck}</h2>
      <div class="class-stats">${cls.lives} vieți · ${cls.moves} mutare pe tură<br>Zaruri: ${groupDice(cls.dice).map((t) => `<span class="die-chip">${t}</span>`).join(' ')}</div>
      <div class="class-cards"></div>`;
    const cards = col.querySelector('.class-cards');
    for (const [ci, ch] of cls.characters.entries()) {
      const idx = Object.keys(CLASSES).indexOf(ck) * 2 + ci; // 0-2 Female, 3-5 Male
      const slot = SEL.slots.findIndex((p) => p && p.ch === ch);
      const taken = slot >= 0 ? SEL.slots[slot] : null;
      const takenByOther = !taken && full;
      let gender = taken ? taken.gender : (idx < 3 ? 'female' : 'male');
      const card = document.createElement('div');
      card.className = 'char-card' + (taken ? ' chosen' : '');
      if (taken) card.style.setProperty('--pc', PCOLORS[slot]);
      const draw = () => {
        card.innerHTML = `<img src="assets/characters/${ch[gender]}" alt="${ch.label}">
          <div class="name">${ch.label}</div>
          <div class="row2">
            <button class="g f ${gender === 'female' ? 'active' : ''}" data-g="female">Female</button>
            <button class="g m ${gender === 'male' ? 'active' : ''}" data-g="male">Male</button>
          </div>
          <button class="choose${taken ? ' mine' : ''}" ${takenByOther ? 'disabled' : ''} ${taken ? `style="background:${PCOLORS[slot]}"` : ''}>${taken ? 'P' + (slot + 1) : 'Alege'}</button>`;
        card.querySelectorAll('.g').forEach((b) => {
          b.onclick = () => {
            gender = b.dataset.g;
            if (taken) taken.gender = gender;
            draw();
          };
        });
        card.querySelector('.choose').onclick = () => {
          if (taken) SEL.slots[slot] = null;
          else if (!full) SEL.slots[k - 1] = { classKey: ck, ch, gender };
          renderSelect();
        };
      };
      draw();
      cards.appendChild(card);
    }
    list.appendChild(col);
  }
}

// ---------- Începutul jocului ----------
function startGame(picks, modeId) {
  const mode = MODES[modeId];
  const n = picks.length;
  const sides = SIDE_ORDER[n];
  S = {
    mode, n, N: mode.N, cur: 0, turn: 1, over: false, view: 'table', setup: false,
    board: new Map(), bossPos: mode.free ? null : key(MID, MID),
    bossNeed: mode.free ? Math.max(1, n - 1) : 1, bossesDefeated: 0,
    bossesToDraw: n + 1, bossBag: [], timer: null,
    players: picks.map((p, i) => {
      const cls = CLASSES[p.classKey];
      return {
        idx: i, classKey: p.classKey, cls, ch: p.ch, gender: p.gender,
        color: mode.free ? SIDES[sides[i]].color : COLORS[i], side: mode.free ? sides[i] : null,
        img: `assets/characters/${p.ch[p.gender]}`,
        lives: cls.lives, pets: [], bonuses: [], petCap: BASE_PET_SLOTS, bonusCap: BASE_BONUS_SLOTS,
        energyMax: ENERGY_BASE, spells: 0, trophies: 0, hand: [], selected: 0, zoneReached: 1,
        movesLeft: cls.moves, cooldown: 0, heroPos: null, forced: null, retrace: false, arrow: null,
      };
    }),
  };
  if (mode.free) setupFreeBoard(); else setupGridBoard();
  S.players.forEach((P) => { for (let i = 0; i < HAND_SIZE; i++) P.hand.push(drawTile(P)); });
  $('select-screen').classList.add('hidden');
  $('game-screen').classList.remove('hidden');
  $('log').innerHTML = '';
  log(`Modul ${mode.name}. ` + (n === 1 ? `Ești ${picks[0].ch.label}.` : `${n} players.`));
  render();
  if (mode.free) arrowSetup();
}

function setupGridBoard() {
  // Dragonul stă în centrul hărții, cu drumul spre sud.
  S.board.set(S.bossPos, { id: '6.10', rot: 0, roads: [0, 0, 1, 0], zone: 3, special: 'boss', owner: -1 });
  S.players.forEach((P, i) => {
    const st = S.mode.starts[i];
    const t = tileById(st.tile);
    S.board.set(key(st.r, st.c), { id: t.id, rot: st.rot, roads: rotate(t.roads, st.rot), zone: 1, owner: i });
    P.heroPos = key(st.r, st.c);
  });
}

// Modul liber: pătrat 3x3 în mijloc (drumuri deschise pe toate părțile).
function setupFreeBoard() {
  for (let r = FREE_C - 1; r <= FREE_C + 1; r++) {
    for (let c = FREE_C - 1; c <= FREE_C + 1; c++) {
      S.board.set(key(r, c), { id: null, rot: 0, roads: [1, 1, 1, 1], zone: 1, special: 'plaza', owner: -1 });
    }
  }
  S.players.forEach((P) => { P.heroPos = key(...SIDES[P.side].edge[1]); });
  refillBossBag();
}

// Săgețile din tura 0: fiecare trage 3, pune una pentru jucătorul următor (în sensul ceasului), le aruncă pe celelalte.
const ARROWS = { inainte: { label: 'înainte', idx: 1, icon: '⬇️' }, stanga: { label: 'stânga', idx: 0, icon: '↪️' }, dreapta: { label: 'dreapta', idx: 2, icon: '↩️' } };
function arrowSetup() {
  S.setup = true;
  const kinds = [];
  Object.keys(ARROWS).forEach((a) => { for (let i = 0; i < 4; i++) kinds.push(a); });
  const deck = shuffle(kinds);
  const cols = shuffle(['galben', 'albastru', 'verde', 'rosu'].flatMap((c) => [c, c, c]));
  let i = 0;
  const next = () => {
    if (i >= S.n) { finishSetup(); return; }
    const giver = S.players[i], taker = S.players[(i + 1) % S.n];
    const hand = [0, 1, 2].map(() => ({ kind: deck.pop(), color: cols.pop() }));
    const gname = SIDES[giver.side].name, tname = SIDES[taker.side].name;
    showModal(`<h2>Tura 0: săgeți</h2><p class="info">Player ${giver.idx + 1} (<b>${gname}</b>) a tras 3 săgeți.<br>Alege una pentru Player ${taker.idx + 1} (<b>${tname}</b>). Celelalte două se aruncă.</p>`,
      [], true);
    const box = document.querySelector('#modal-box .buttons');
    box.className = 'arrow-btns';
    hand.forEach((a) => {
      const b = document.createElement('button');
      b.className = 'arrow-card';
      b.style.setProperty('--ac', { galben: '#ffd23c', albastru: '#4a8cff', verde: '#5fd47a', rosu: '#f05050' }[a.color]);
      b.innerHTML = `<span class="big">${ARROWS[a.kind].icon}</span>${ARROWS[a.kind].label}`;
      b.onclick = () => { hideModal(); taker.arrow = a.kind; log(`${gname} a ales pentru ${tname}: ${ARROWS[a.kind].label}.`); i++; next(); };
      box.appendChild(b);
    });
  };
  next();
}

function finishSetup() {
  S.players.forEach((P) => {
    const side = SIDES[P.side];
    const a = ARROWS[P.arrow || 'inainte'];
    const plaza = side.edge[a.idx];
    P.heroPos = key(...plaza);
    P.forced = key(plaza[0] + side.out[0], plaza[1] + side.out[1]);
  });
  S.setup = false;
  render();
  if (S.n > 1) showTurnModal();
}

// ---------- Plăci ----------
// Grămada de bossuri din zona 3 (modul liber): se amestecă printre plăcile normale.
function refillBossBag() {
  const k = S.bossesToDraw;
  S.bossBag = shuffle([...Array(k).fill('boss'), ...Array(k * 4).fill('tile')]);
}

function drawTile(P) {
  const z = P.zoneReached;
  if (S.mode.free && z === 3 && S.bossesToDraw > 0) {
    if (!S.bossBag.length) refillBossBag();
    if (S.bossBag.pop() === 'boss') {
      S.bossesToDraw--;
      log('Ai tras o placă cu boss!');
      return { id: '6.10', rot: rand(0, 3) };
    }
  }
  const pool = TILES.filter((t) => t.zone === z && t.special !== 'boss');
  const shapeCount = {};
  pool.forEach((t) => { const s = shapeOf(t.roads); shapeCount[s] = (shapeCount[s] || 0) + 1; });
  const weightOf = (t) => {
    if (t.special === 'heal') return SHAPE_WEIGHTS.heal;
    if (t.special === 'chest') return 0.5;
    const s = shapeOf(t.roads);
    return SHAPE_WEIGHTS[s] / shapeCount[s];
  };
  const total = pool.reduce((a, t) => a + weightOf(t), 0);
  let x = Math.random() * total;
  for (const t of pool) { x -= weightOf(t); if (x <= 0) return { id: t.id, rot: rand(0, 3) }; }
  return { id: pool[0].id, rot: 0 };
}

const handRoads = (h) => rotate(tileById(h.id).roads, h.rot);
const inBounds = (r, c) => r >= 0 && c >= 0 && r < S.N && c < S.N;

// Un loc e liber și drumurile se potrivesc cu toți vecinii.
function strictFit(roads, r, c) {
  for (let d = 0; d < 4; d++) {
    const nb = S.board.get(key(r + DIRS[d][0], c + DIRS[d][1]));
    if (nb && nb.roads[(d + 2) % 4] !== roads[d]) return false;
  }
  return true;
}
// Un loc „mort”: nicio placă din joc nu se potrivește acolo (vecinii cer drumuri imposibile).
// Acolo lăsăm să intre orice placă legată de drumul tău, ca să nu rămâi blocat.
const ALL_ROADS = [...new Set(TILES.flatMap((t) => [0, 1, 2, 3].map((r) => rotate(t.roads, r).join(''))))].map((s) => s.split('').map(Number));
function deadCell(r, c) { return !ALL_ROADS.some((rd) => strictFit(rd, r, c)); }
function fitsAt(roads, r, c) {
  if (!inBounds(r, c) || S.board.has(key(r, c))) return false;
  return strictFit(roads, r, c) || deadCell(r, c);
}

// Regula: pui o placă doar lângă placa pe care stai, pe drumul ei. Doar prima placă din modul liber are loc fix.
function candidateCells(P) {
  P.emergency = false;
  if (P.forced) return [parse(P.forced)];
  const hero = S.board.get(P.heroPos);
  const [hr, hc] = parse(P.heroPos);
  const out = [];
  DIRS.forEach(([dr, dc], d) => { if (hero.roads[d] && inBounds(hr + dr, hc + dc)) out.push([hr + dr, hc + dc]); });
  if (out.some(([r, c]) => !S.board.has(key(r, c))) || retraceTargets(P).length) return out;
  // Blocat de tot (drumurile tale s-au închis într-un cerc): spargi zidul, pui lângă orice placă a ta.
  const em = new Set();
  for (const [k, cell] of S.board) {
    if (cell.owner !== P.idx) continue;
    const [r, c] = parse(k);
    DIRS.forEach(([dr, dc]) => { if (inBounds(r + dr, c + dc) && !S.board.has(key(r + dr, c + dc))) em.add(key(r + dr, c + dc)); });
  }
  P.emergency = true;
  return [...em].map(parse);
}

function validCells(h) {
  const roads = handRoads(h);
  return candidateCells(cp()).filter(([r, c]) => fitsAt(roads, r, c) && hasLinkToHero(cp(), roads, r, c)).map(([r, c]) => key(r, c));
}

// Placa nouă trebuie să aibă drum spre placa pe care stai (altfel nu e „pe drumul ei”).
function hasLinkToHero(P, roads, r, c) {
  if (P.emergency) return true;
  const [hr, hc] = parse(P.heroPos);
  for (let d = 0; d < 4; d++) {
    if (r + DIRS[d][0] === hr && c + DIRS[d][1] === hc) return roads[d] === 1;
  }
  return false;
}

function anyMovePossible(P) {
  return P.hand.some((h) => [0, 1, 2, 3].some((rot) => {
    const roads = rotate(tileById(h.id).roads, rot);
    return candidateCells(P).some(([r, c]) => fitsAt(roads, r, c) && hasLinkToHero(P, roads, r, c));
  }));
}

// Dacă pui o placă în altă zonă decât cea din care a fost trasă, primește desenul zonei respective
// (aceeași formă de drum). Doar în modurile cu zone fixe.
function artFor(h, cellZone) {
  const t = tileById(h.id);
  const roads = handRoads(h);
  if (t.zone === cellZone) return { id: t.id, rot: h.rot, special: t.special };
  const shape = shapeOf(t.roads);
  let cands = TILES.filter((x) => x.zone === cellZone && x.special !== 'boss' && shapeOf(x.roads) === shape && x.special === t.special);
  if (!cands.length) cands = TILES.filter((x) => x.zone === cellZone && shapeOf(x.roads) === shape && !x.special);
  const art = pick(cands);
  for (let rot = 0; rot < 4; rot++) {
    if (rotate(art.roads, rot).join() === roads.join()) return { id: art.id, rot, special: art.special };
  }
  return { id: t.id, rot: h.rot, special: t.special };
}

function placeTile(r, c) {
  const P = cp();
  if (S.over || S.setup || P.movesLeft <= 0) return;
  const h = P.hand[P.selected];
  if (!h || !validCells(h).includes(key(r, c))) return;
  const roads = handRoads(h);
  let art, zone;
  if (S.mode.free) { const t = tileById(h.id); art = { id: t.id, rot: h.rot, special: t.special }; zone = t.zone; }
  else { zone = S.mode.zoneAt(r, c); art = artFor(h, zone); }
  S.board.set(key(r, c), { id: art.id, rot: art.rot, roads, zone, special: art.special, owner: P.idx });
  P.heroPos = key(r, c);
  P.forced = null;
  P.retrace = false;
  if (zone > P.zoneReached && !S.mode.free) {
    P.zoneReached = zone;
    log(`Ai intrat în zona ${zone}: ${ZONE_NAMES[zone]}! Monștrii sunt mai puternici aici.`);
  }
  P.hand.splice(P.selected, 1);
  P.hand.push(drawTile(P));
  P.selected = Math.min(P.selected, P.hand.length - 1);
  render();
  if (!S.mode.free) {
    // Dacă placa se leagă de drumul Dragonului, începe lupta cu el.
    for (let d = 0; d < 4; d++) {
      if (roads[d] && key(r + DIRS[d][0], c + DIRS[d][1]) === S.bossPos) return bossFight(S.bossPos);
    }
  }
  explore(r, c, art.special, zone);
}

// Te muți înapoi pe o placă veche de-a ta (dacă nu mai ai pe unde merge). Consumă mutarea.
function retraceTargets(P) {
  const out = [];
  for (const [k, cell] of S.board) {
    if (cell.owner !== P.idx || k === P.heroPos) continue;
    const [r, c] = parse(k);
    if (DIRS.some(([dr, dc], d) => cell.roads[d] && inBounds(r + dr, c + dc) && !S.board.has(key(r + dr, c + dc)))) out.push(k);
  }
  return out;
}

function retraceTo(k) {
  const P = cp();
  if (P.movesLeft <= 0 || !retraceTargets(P).includes(k)) return;
  P.heroPos = k;
  P.retrace = false;
  log('Te-ai întors pe o placă veche.');
  afterMove();
}

// ---------- Ce găsești pe placă ----------
function explore(r, c, special, zone) {
  const cell = S.board.get(key(r, c));
  if (special === 'boss') return bossFight(key(r, c));
  if (special === 'heal') return heal('un castel prietenos');
  if (special === 'chest') return openChest(zone);
  const deadEnd = shapeOf(cell.roads) === '1';
  const x = Math.random();
  if (deadEnd) {
    if (x < 0.5) return openChest(zone);
    if (x < 0.85) return meetMonster(zone);
  } else {
    if (x < 0.45) return meetMonster(zone);
    if (x < 0.57) return openChest(zone);
    if (x < 0.61) return heal('o fântână cu apă vie');
  }
  log('Placa e liniștită. Nimic de găsit aici.');
  afterMove();
}

function heal(where) {
  const P = cp();
  P.lives = maxLives(P);
  log(`Ai găsit ${where}. Viețile s-au refăcut (${P.lives}).`);
  showModal(`<h2>Te odihnești</h2><p class="info">Ai găsit ${where}. Ai din nou ${P.lives} vieți.</p>`,
    [['Continuă', () => { hideModal(); afterMove(); }]]);
}

// Alegi ce lași în urmă când nu mai ai loc (bonusuri sau monștri).
function askKeep(title, olds, newLabel, done) {
  const btns = olds.map((o, i) => [`Renunț la: ${o}`, () => { hideModal(); done(i); }]);
  btns.push(['Nu-l iau pe cel nou', () => { hideModal(); done(-1); }]);
  showModal(`<h2>${title}</h2><p class="info">Nu mai ai loc. Primești: <b>${newLabel}</b>.<br>Alege ce lași în urmă.</p>`, btns, true);
}

function applyGain(P, b) {
  if (b.type === 'hp') P.lives = Math.min(P.lives + 1, maxLives(P));
  if (b.type === 'move') P.movesLeft++;
}
function removeBonus(P, i) {
  P.bonuses.splice(i, 1);
  P.lives = Math.min(P.lives, maxLives(P));
  P.movesLeft = Math.min(P.movesLeft, movesPerTurn(P));
}

function gainBonus(b, next) {
  const P = cp();
  const put = () => { P.bonuses.push(b); applyGain(P, b); log(`Bonus: ${bonusLabel(b)}.`); };
  if (P.bonuses.length < P.bonusCap) { put(); return next(); }
  askKeep('Bonusuri pline', P.bonuses.map(bonusLabel), bonusLabel(b), (i) => {
    if (i >= 0) { removeBonus(P, i); put(); } else log('Ai lăsat bonusul nou.');
    next();
  });
}

function gainPet(m, next) {
  const P = cp();
  const put = () => P.pets.push({ key: m.key, name: m.name });
  if (P.pets.length < P.petCap) { put(); return next(); }
  askKeep('Monștri pleni', P.pets.map((p) => p.name), m.name, (i) => {
    if (i >= 0) { log(`${P.pets[i].name} a plecat, ${m.name} a rămas cu tine.`); P.pets.splice(i, 1); put(); }
    else log(`Ai lăsat ${m.name} să plece.`);
    next();
  });
}

function openChest(zone) {
  const P = cp();
  let entry;
  do {
    let x = Math.random() * CHEST_TOTAL;
    entry = CHEST_TABLE.find((e) => (x -= e.w) < 0) || CHEST_TABLE[0];
  } while (entry.type === 'slot' && P.petCap > BASE_PET_SLOTS);
  const R = RARITY[entry.r];
  const chest = `<img src="assets/items/chest.png" style="width:110px;filter:drop-shadow(0 0 14px ${R.color})">`;
  const badge = `<div class="rar" style="background:${R.color}">${R.name}</div>`;
  const open = (title, body, done) => {
    showModal(`<h2 style="color:${R.color === '#c5cbd3' ? '#3a2210' : R.color}">${title}</h2>${badge}${chest}<p class="info">${body}</p>`, [['Super!', done]]);
    const mb = $('modal-box');
    mb.style.borderColor = R.color;
    mb.style.boxShadow = `0 0 40px ${R.color}, 0 14px 50px #000`;
  };
  if (entry.type === 'slot') {
    P.petCap++; P.bonusCap++;
    log('Comoară LEGENDARĂ! Un loc în plus pentru un monstru și pentru un bonus.');
    return open('Comoară!', '<b>Loc în plus</b>: poți ține 4 monștri și 4 bonusuri.', () => { hideModal(); afterMove(); });
  }
  if (entry.type === 'energy') {
    P.energyMax++;
    log(`Comoară! Spell energy ${P.energyMax}/${P.energyMax}.`);
    return open('Comoară!', `<b>Spell energy +1</b>: acum ai ${P.energyMax}. Vrăjile nu au efect încă.`, () => { hideModal(); afterMove(); });
  }
  const b = { type: entry.type, rar: entry.r };
  if (entry.type === 'dmg') b.val = zone === 1 ? 1 : 2;
  open('Comoară!', `<b>${bonusLabel(b)}</b>: ${BONUS[b.type].text}.`, () => { hideModal(); gainBonus(b, () => { render(); afterMove(); }); });
}

// ---------- Zaruri ----------
function playerDice(P) {
  const list = P.cls.dice.map((f) => ({ faces: f, kind: 'class' }));
  P.pets.forEach(() => list.push({ faces: PET_DIE, kind: 'pet' }));
  for (let i = 0; i < count(P, 'die'); i++) list.push({ faces: PET_DIE, kind: 'pet' });
  return list;
}

function rollPlayer(zone) {
  const P = cp();
  const all = playerDice(P);
  const used = all.slice(0, MAX_PLAYER_DICE);
  const extra = all.length - used.length;
  const fixed = extra * ZONES[zone - 1].playerBonus + dmgBonus(P);
  const dice = used.map((d) => ({ ...d, value: pick(d.faces) }));
  return { dice, fixed, total: dice.reduce((a, d) => a + d.value, 0) + fixed };
}

function rollMonster(m) {
  const dice = Array.from({ length: m.dice }, () => ({ faces: MONSTER_DIE, kind: 'monster', value: pick(MONSTER_DIE) }));
  return { dice, fixed: m.fixed, total: dice.reduce((a, d) => a + d.value, 0) + m.fixed };
}

function rollRow(who, roll, cls) {
  const dice = roll.dice.map((d) => `<div class="die ${d.kind === 'pet' ? 'pet' : cls}">${d.value}</div>`).join('');
  const fixed = roll.fixed ? `<div class="die fixed">+${roll.fixed}</div>` : '';
  return `<div class="roll-row"><span class="who">${who}</span>${dice}${fixed}<span class="total">= ${roll.total}</span></div>`;
}

// Aruncă zarurile cu o mică animație, apoi apelează done(player, monster).
function animateRoll(zone, monster, done) {
  let n = 0;
  const box = document.querySelector('#modal-box .rolls');
  const tick = () => {
    const p = rollPlayer(zone), m = rollMonster(monster);
    box.innerHTML = rollRow('Tu', p, '') + rollRow(monster.name, m, 'monster');
    const small = (r, cls) => r.dice.map((d) => `<div class="die sm ${cls || (d.kind === 'pet' ? 'pet' : '')}">${d.value}</div>`).join('')
      + (r.fixed ? `<div class="die sm fixed">+${r.fixed}</div>` : '');
    const sm = document.querySelector('#modal-box .sd-m'), sp = document.querySelector('#modal-box .sd-p');
    if (sm) sm.innerHTML = small(m, 'monster');
    if (sp) sp.innerHTML = small(p, '');
    document.querySelectorAll('#modal-box .arena .side').forEach((e) => e.classList.add('rolling'));
    if (++n < 12) setTimeout(tick, 85);
    else {
      document.querySelectorAll('#modal-box .arena .side').forEach((e) => e.classList.remove('rolling'));
      const win = document.querySelector(p.total > m.total ? '#modal-box .arena .side:last-child' : '#modal-box .arena .side:first-child');
      if (win) win.classList.add('winner');
      done(p, m);
    }
  };
  tick();
}

// ---------- Monștri ----------
function makeMonster(zone) {
  const z = ZONES[zone - 1];
  const base = pick(MONSTERS[zone]);
  let dice = rand(z.monsterDice[0], z.monsterDice[1]);
  if (z.rareExtra && Math.random() < 0.1) dice = z.rareExtra;
  return { ...base, zone, fixed: z.fixed, dice };
}

const diceWord = (n) => (n === 1 ? '1 zar' : `${n} zaruri`);

function bonusText(zone) {
  const P = cp();
  const extra = Math.max(0, playerDice(P).length - MAX_PLAYER_DICE);
  const b = extra * ZONES[zone - 1].playerBonus + dmgBonus(P);
  return b ? ` și +${b} bonus` : '';
}

function monsterHtml(m, horror, text) {
  const P = cp();
  return `<h2>${m.name}${horror ? ' (furios)' : ''}</h2>
    <div class="arena">
      <div class="side"><img class="monster-img ${horror ? 'horror' : ''}" src="assets/monsters/${m.key}_${horror ? 'horror' : 'cute'}.webp"><div class="sd sd-m"></div></div>
      <div class="vs">VS</div>
      <div class="side"><img class="hero-img-fight" src="${P.img}" style="border-color:${P.color}"><div class="sd sd-p"></div></div>
    </div>
    <p class="info">Zona ${m.zone} · Monstrul are <b>${m.fixed}</b> fix + <b>${m.dice}</b> ${m.dice === 1 ? 'zar' : 'zaruri'} 1 1 1 0 0 0.<br>
    Tu ai ${diceWord(Math.min(playerDice(P).length, MAX_PLAYER_DICE))}${bonusText(m.zone)}. La egalitate câștigă monstrul.</p>
    <p>${text}</p><div class="rolls"></div><div class="result"></div>`;
}

function meetMonster(zone) {
  const m = makeMonster(zone);
  log(`Ai dat peste ${m.name} (zona ${zone}).`);
  showModal(monsterHtml(m, false, 'Încearcă să-l îmblânzești. Dacă reușești, devine animalul tău.'),
    [['Îmblânzește', () => tame(m)]]);
}

function tame(m) {
  const P = cp();
  setButtons([]);
  animateRoll(m.zone, m, (p, mo) => {
    const res = document.querySelector('#modal-box .result');
    if (p.total > mo.total) {
      P.spells++;
      res.className = 'result win';
      res.textContent = `L-ai îmblânzit! ${m.name} e animalul tău: +1 zar și o vrajă.`;
      log(`${m.name} a fost îmblânzit (${p.total} la ${mo.total}). +1 zar, +1 vrajă.`);
      setButtons([['Continuă', () => { hideModal(); gainPet(m, () => { render(); afterMove(); }); }]]);
    } else {
      res.className = 'result lose';
      res.textContent = `Nu s-a lăsat (${p.total} la ${mo.total}). Se înfurie, trebuie să lupți!`;
      log(`${m.name} nu s-a lăsat îmblânzit. Luptă!`);
      setButtons([['Luptă!', () => fight(m)]]);
    }
  });
}

// Lupta simplă (temporar, până hotărâm vrăjile): aruncați din nou, ca la îmblânzire.
// Câștigi = primești o vrajă. Pierzi = pierzi o viață, apoi pleci sau lupți din nou.
// bk = locul bossului pe hartă (doar la boss).
function fight(m, bk = null) {
  const P = cp();
  const isBoss = bk !== null;
  $('modal-box').innerHTML = monsterHtml(m, true, isBoss ? 'Bossul nu poate fi îmblânzit. Învinge-l!' : 'Luptă: cine are totalul mai mare câștigă.')
    + '<div class="buttons"></div>';
  animateRoll(m.zone, m, (p, mo) => {
    const res = document.querySelector('#modal-box .result');
    if (p.total > mo.total) {
      res.className = 'result win';
      if (isBoss) return bossBeaten(m, bk, res);
      P.spells++;
      res.textContent = `Ai câștigat lupta (${p.total} la ${mo.total}). Primești o vrajă.`;
      log(`Ai învins ${m.name}. +1 vrajă.`);
      setButtons([['Continuă', () => { hideModal(); render(); afterMove(); }]]);
    } else {
      res.className = 'result lose';
      P.lives--;
      res.textContent = `Ai pierdut lupta (${p.total} la ${mo.total}). -1 viață.`;
      log(`${m.name} te-a rănit. Mai ai ${Math.max(P.lives, 0)} ${P.lives === 1 ? 'viață' : 'vieți'}.`);
      if (P.lives <= 0) setButtons([['Continuă', () => { hideModal(); knockedOut(); }]]);
      else setButtons([
        ['Pleacă', () => { hideModal(); render(); afterMove(); }],
        ['Luptă din nou (riști o viață)', () => fight(m, bk)],
      ]);
    }
    render();
  });
}

function bossFight(bk) {
  const m = { ...BOSS, zone: 3 };
  log('Ai ajuns la un boss!');
  showModal(monsterHtml(m, true, 'Bossul nu poate fi îmblânzit. Învinge-l!'),
    [['Luptă cu bossul', () => fight(m, bk)]]);
}

function bossBeaten(m, bk, res) {
  const P = cp();
  S.board.get(bk).defeated = true;
  P.trophies++;
  S.bossesDefeated++;
  log(`Boss învins! (${S.bossesDefeated}/${S.bossNeed}). Trofeu pentru Player ${P.idx + 1}.`);
  if (S.bossesDefeated >= S.bossNeed) {
    res.textContent = `L-ai învins pe ${m.name}! Jocul s-a terminat.`;
    S.over = true;
    clearTimer();
    setButtons([['Vezi rezultatul', () => victory()]]);
  } else {
    res.textContent = `L-ai învins pe ${m.name}! Primești un trofeu. Mai trebuie ${S.bossNeed - S.bossesDefeated} boss${S.bossNeed - S.bossesDefeated === 1 ? '' : 'i'} învinși.`;
    setButtons([['Continuă', () => { hideModal(); render(); afterMove(); }]]);
  }
  render();
}

// ---------- Ture, vieți, sfârșit ----------
function clearTimer() {
  if (S && S.timer) { clearInterval(S.timer.id); S.timer = null; }
  const t = $('endturn-btn');
  if (t) t.innerHTML = 'Încheie tura ⏭';
}

// După ultima mutare a turei: cronometru de 15 secunde (poți aranja lucruri sau apăsa Încheie tura).
function startEndTimer() {
  clearTimer();
  let left = END_TURN_SECONDS;
  const show = () => { $('endturn-btn').innerHTML = `Încheie tura ⏭ <span class="cd">(${left})</span>`; };
  show();
  S.timer = {
    id: setInterval(() => {
      left--;
      if (left <= 0) endTurnNow(); else show();
    }, 1000),
  };
}

function endTurnNow() {
  if (!S || S.over || S.setup || !$('modal').classList.contains('hidden')) return;
  clearTimer();
  const P = cp();
  P.movesLeft = 0;
  P.retrace = false;
  nextPlayer();
  render();
}

function afterMove() {
  if (S.over) return;
  const P = cp();
  P.movesLeft--;
  if (P.movesLeft <= 0) startEndTimer();
  render();
}

function showTurnModal() {
  const P = cp();
  showModal(`<h2>Rândul lui Player ${P.idx + 1}</h2><img src="${P.img}" style="width:140px;border-radius:12px;border:4px solid ${P.color}"><p class="info"><b>${P.ch.label}</b></p>`,
    [['Gata, începem', () => { hideModal(); render(); }]]);
}

// Trece la următorul jucător. Cine are cooldown ratează tura.
function nextPlayer() {
  clearTimer();
  const prev = S.cur;
  for (let guard = 0; guard < 20; guard++) {
    S.cur = (S.cur + 1) % S.n;
    if (S.cur === 0) S.turn++;
    const P = cp();
    if (P.cooldown > 0) { P.cooldown--; log(`${P.ch.label} se odihnește și ratează tura.`); continue; }
    P.movesLeft = movesPerTurn(P);
    break;
  }
  if (S.n > 1 && S.cur !== prev) showTurnModal();
}

function knockedOut() {
  const P = cp();
  const potion = P.bonuses.findIndex((b) => b.type === 'revive');
  if (potion >= 0) {
    P.bonuses.splice(potion, 1);
    P.lives = maxLives(P);
    log('Poțiunea de revive te-a ridicat cu viața plină!');
    return showModal('<h2>Poțiunea te-a salvat!</h2><p class="info">Te ridici cu toate viețile și nu pierzi nimic.</p>',
      [['Continuă', () => { hideModal(); render(); afterMove(); }]]);
  }
  defeat();
}

function defeat() {
  const P = cp();
  const lost = Math.floor(P.spells * DEFEAT.spellLossPercent / 100);
  P.spells -= lost;
  P.lives = DEFEAT.livesAfter;
  P.cooldown = DEFEAT.cooldownTurns;
  log(`Ai rămas fără vieți. Pierzi ${lost} ${lost === 1 ? 'vrajă' : 'vrăji'}, ratezi o tură și revii cu 1 viață.`);
  showModal(`<h2>Ai căzut!</h2><img src="assets/items/1_skull.png" style="width:60px">
    <p class="info">Nu e game over. Pierzi ${lost} din vrăji, ratezi o tură și revii cu 1 viață.<br>
    Caută o fântână sau un castel ca să te vindeci.</p>`,
    [['Mă ridic', () => { hideModal(); P.movesLeft = 0; nextPlayer(); render(); }]]);
}

function victory() {
  const winners = S.players.filter((p) => p.trophies > 0);
  const names = winners.map((p) => `Player ${p.idx + 1} (${p.ch.label})`).join(' și ');
  showModal(`<h2>${winners.length > 1 ? 'Au câștigat!' : (S.n > 1 ? 'A câștigat!' : 'Ai câștigat!')}</h2>
    <div style="display:flex;gap:12px;justify-content:center">${winners.map((p) => `<img src="${p.img}" style="width:130px;border-radius:12px;border:4px solid ${p.color}">`).join('')}</div>
    <p class="info"><b>${names}</b><br>Boși învinși: ${S.bossesDefeated}, în <b>${S.turn}</b> ture.</p>`,
    [['Joc nou', () => { hideModal(); backToSelect(); }]]);
}

function backToSelect() {
  clearTimer();
  resetSlots();
  renderSelect();
  $('game-screen').classList.add('hidden');
  $('select-screen').classList.remove('hidden');
}

// ---------- Desenarea ----------
function render() {
  renderBoard();
  renderPanel();
}

// Partea din hartă care se vede. Modul liber arată doar cât s-a extins harta.
function viewBounds() {
  if (!S.mode.free) return { r0: 0, r1: S.N - 1, c0: 0, c1: S.N - 1 };
  let r0 = FREE_C - 3, r1 = FREE_C + 3, c0 = FREE_C - 3, c1 = FREE_C + 3;
  for (const k of S.board.keys()) {
    const [r, c] = parse(k);
    r0 = Math.min(r0, r - 1); r1 = Math.max(r1, r + 1); c0 = Math.min(c0, c - 1); c1 = Math.max(c1, c + 1);
  }
  return { r0: Math.max(0, r0), r1: Math.min(S.N - 1, r1), c0: Math.max(0, c0), c1: Math.min(S.N - 1, c1) };
}

function cellSize(rows, cols) {
  const w = $('board-wrap').clientWidth, h = $('board-wrap').clientHeight;
  const bgW = Math.max(w, h * 16 / 9);
  if (S.view === 'zoom') return Math.max(24, Math.floor(Math.min((h - 40) / rows, (w - 240) / cols)));
  // Vederea „Masa”: harta stă pe masa din fundal (masa are ~36% din lățimea imaginii).
  const side = bgW * 0.359 * 0.72;
  return Math.max(S.mode.free ? 20 : 22, Math.min(64, Math.floor(side / Math.max(rows, cols))));
}

// Locul unde se află un boss care poate fi atacat din nou (dacă ai pierdut lupta).
function bossTarget(P) {
  if (S.mode.free) {
    const cell = S.board.get(P.heroPos);
    return cell && cell.special === 'boss' && !cell.defeated ? P.heroPos : null;
  }
  const boss = S.board.get(S.bossPos);
  return P.heroPos === key(MID + 1, MID) && !boss.defeated ? S.bossPos : null;
}

function plazaStyle(r, c) {
  const rr = r - (FREE_C - 1), cc = c - (FREE_C - 1);
  const g = [];
  const mk = (dir, col) => `linear-gradient(${dir}, ${col}ee, ${col}00)`;
  if (rr === 2) g.push(mk('to top', SIDES[0].color));
  if (cc === 0) g.push(mk('to right', SIDES[1].color));
  if (rr === 0) g.push(mk('to bottom', SIDES[2].color));
  if (cc === 2) g.push(mk('to left', SIDES[3].color));
  g.push('linear-gradient(#e1d2b4, #e1d2b4)');
  return g.join(', ');
}

function renderBoard() {
  const b = $('board');
  const { r0, r1, c0, c1 } = viewBounds();
  const rows = r1 - r0 + 1, cols = c1 - c0 + 1;
  const sz = cellSize(rows, cols);
  b.className = S.view === 'table' ? 'table-view' : '';
  b.style.gridTemplateColumns = `repeat(${cols}, ${sz}px)`;
  b.style.gridTemplateRows = `repeat(${rows}, ${sz}px)`;
  b.innerHTML = '';
  $('view-btn').textContent = S.view === 'table' ? '🔍 Mărește harta' : '🍽️ Vezi masa';
  const P = cp();
  const h = P.hand[P.selected];
  const canAct = P.movesLeft > 0 && !S.over && !S.setup;
  const valid = new Set(h && canAct && !P.retrace ? validCells(h) : []);
  const retr = new Set(P.retrace && canAct ? retraceTargets(P) : []);
  const maxZone = Math.max(...S.players.map((p) => p.zoneReached));
  const bt = canAct ? bossTarget(P) : null;
  const zoneAt = (r, c) => (!inBounds(r, c) ? 0 : S.mode.zoneAt(r, c));
  const line = '2px dashed rgba(255, 210, 120, .55)';
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const k = key(r, c), cell = document.createElement('div');
      cell.className = 'cell';
      const z = S.mode.free ? 0 : S.mode.zoneAt(r, c);
      if (!S.mode.free) {
        if (zoneAt(r - 1, c) && zoneAt(r - 1, c) !== z) cell.style.borderTop = line;
        if (zoneAt(r + 1, c) && zoneAt(r + 1, c) !== z) cell.style.borderBottom = line;
        if (zoneAt(r, c - 1) && zoneAt(r, c - 1) !== z) cell.style.borderLeft = line;
        if (zoneAt(r, c + 1) && zoneAt(r, c + 1) !== z) cell.style.borderRight = line;
      }
      const placed = S.board.get(k);
      if (placed) {
        if (placed.special === 'plaza') {
          cell.classList.add('plaza');
          cell.style.background = plazaStyle(r, c);
        } else {
          cell.innerHTML = `<img class="tile" src="assets/tiles/${placed.id}.jpg" style="transform:rotate(${placed.rot * 90}deg)">`;
        }
        if (placed.special === 'boss') {
          cell.innerHTML += placed.defeated
            ? '<span class="badge boss" style="font-size:1.4em;text-align:center">🏆</span>'
            : '<img class="badge boss" src="assets/items/monster_token.png" title="Boss">';
        }
        if (k === bt) { cell.style.cursor = 'pointer'; cell.onclick = (e) => { e.stopPropagation(); bossFight(k); }; }
        if (retr.has(k)) { cell.classList.add('valid'); cell.onclick = (e) => { e.stopPropagation(); retraceTo(k); }; }
        const here = S.players.filter((p) => p.heroPos === k);
        here.forEach((p, i) => {
          const t = document.createElement('img');
          t.className = 'hero-token' + (p === P ? ' current' : '');
          t.src = p.img;
          t.style.borderColor = p.color;
          if (here.length > 1) {
            t.style.width = '44%'; t.style.height = '44%';
            t.style.left = i % 2 ? '52%' : '4%'; t.style.top = i < 2 ? '4%' : '52%';
          }
          cell.appendChild(t);
        });
      } else {
        if (!S.mode.free && z > maxZone) cell.classList.add('locked');
        if (valid.has(k)) {
          cell.classList.add('valid');
          cell.onclick = (e) => { e.stopPropagation(); placeTile(r, c); };
          cell.onmouseenter = () => {
            cell.innerHTML = `<img class="tile ghost" src="assets/tiles/${h.id}.jpg" style="transform:rotate(${h.rot * 90}deg)">`;
          };
          cell.onmouseleave = () => { cell.innerHTML = ''; };
        }
      }
      b.appendChild(cell);
    }
  }
}

function renderPanel() {
  const P = cp();
  $('panel').style.setProperty('--pc', P.color);
  $('players').innerHTML = S.n > 1 ? S.players.map((p) =>
    `<div class="pchip ${p === P ? 'current' : ''}" style="--pc:${p.color}"><img src="${p.img}"><div>P${p.idx + 1} · ${p.lives}❤️${p.trophies ? ' ' + p.trophies + '🏆' : ''}</div></div>`).join('') : '';
  $('hero-img').src = P.img;
  $('hero-name').textContent = (S.n > 1 ? `Player ${P.idx + 1}: ` : '') + P.ch.label;
  $('hero-class').textContent = `Clasa ${P.classKey} · ${P.gender === 'female' ? 'femeie' : 'bărbat'}`;
  const ml = maxLives(P);
  $('lives').innerHTML = Array.from({ length: ml }, (_, i) =>
    `<span title="${i < P.lives ? 'viață' : 'pierdută'}">${i < P.lives ? '❤️' : '🖤'}</span>`).join('');
  const mp = movesPerTurn(P);
  $('moves').innerHTML = Array.from({ length: mp }, (_, i) =>
    `<span class="boot ${i < P.movesLeft ? '' : 'used'}" title="${i < P.movesLeft ? 'mutare rămasă' : 'folosită'}">👟</span>`).join('')
    + `<span class="enum">${P.movesLeft}/${mp}</span>`;
  $('energy').innerHTML = Array.from({ length: P.energyMax }, () => '<span class="edot"></span>').join('')
    + `<span class="enum">${P.energyMax}/${P.energyMax} (inactiv)</span>`;

  const dice = playerDice(P);
  const used = Math.min(dice.length, MAX_PLAYER_DICE), extra = dice.length - used;
  const cls = groupDice(P.cls.dice).map((t) => `<span class="die-chip">${t}</span>`);
  const petN = dice.filter((d) => d.kind === 'pet').length;
  const pet = petN ? [`<span class="die-chip pet">${petN}x ${PET_DIE.join('')}</span>`] : [];
  $('dice-row').innerHTML = `<b>Zaruri (${used})</b>${extra ? ` <span class="enum">+${extra} zaruri peste 6 = bonus fix</span>` : ''}<div class="dice-row">${cls.concat(pet).join('')}</div>`;

  const slots = (cap, items, draw) => Array.from({ length: cap }, (_, i) =>
    items[i] ? `<div class="slot full"${items[i].rar ? ` style="border-color:${RARITY[items[i].rar].color};box-shadow:0 0 8px ${RARITY[items[i].rar].color}"` : ''}>${draw(items[i])}</div>` : '<div class="slot empty">liber</div>').join('');
  $('bonus-row').innerHTML = slots(P.bonusCap, P.bonuses, (b) =>
    `<span class="si">${BONUS[b.type].icon}</span>${BONUS[b.type].name}${b.val ? ' +' + b.val : ''}`);
  $('pet-row').innerHTML = slots(P.petCap, P.pets, (p) =>
    `<img src="assets/monsters/${p.key}_cute.webp">${p.name}<br>+1 zar`);
  $('spell-row').innerHTML = `<div class="slot empty">—</div><div class="slot empty">—</div><div class="slot empty">—</div>
    <div class="hint" style="width:100%">Vrăji câștigate: <b>${P.spells}</b> (nu au efect încă)</div>`;

  $('turn-info').innerHTML = `Tura <b>${S.turn}</b> · Mutări rămase: <b>${P.movesLeft}</b> · Zona <b>${P.zoneReached}</b><br>`
    + `Boși învinși: <b>${S.bossesDefeated}/${S.bossNeed}</b>${S.mode.free ? ` · Bossuri de tras: ${S.bossesToDraw}` : ''}`;

  const hand = $('hand');
  hand.innerHTML = '';
  P.hand.forEach((h, i) => {
    const el = document.createElement('div');
    el.className = 'hand-tile' + (i === P.selected ? ' selected' : '');
    el.innerHTML = `<div class="pic"><img src="assets/tiles/${h.id}.jpg" style="transform:rotate(${h.rot * 90}deg)"></div><button title="Rotește">⟳</button>`;
    el.querySelector('.pic').onclick = () => { P.selected = i; render(); };
    el.querySelector('button').onclick = () => { P.selected = i; rotateSelected(); };
    hand.appendChild(el);
  });
  const active = !S.over && !S.setup && P.movesLeft > 0;
  const stuck = active && !anyMovePossible(P);
  $('discard-btn').classList.toggle('hidden', !stuck);
  const sb = $('stage-btn');
  const showStage = S.mode.free && active && P.zoneReached < 3;
  sb.classList.toggle('hidden', !showStage);
  if (showStage) sb.textContent = `Treci în zona ${P.zoneReached + 1} (tragi plăci noi)`;
  const rb = $('retrace-btn');
  const showRetrace = active && (stuck || P.retrace) && retraceTargets(P).length > 0;
  rb.classList.toggle('hidden', !showRetrace);
  rb.textContent = P.retrace ? 'Renunț la întoarcere' : 'Întoarce-te pe o placă veche (consumă mutarea)';
  $('endturn-btn').disabled = S.over || S.setup;
  $('endturn-box').classList.toggle('hidden', S.over);
}

function rotateSelected() {
  const P = cp();
  const h = P.hand[P.selected];
  if (!h) return;
  h.rot = (h.rot + 1) % 4;
  render();
}

function log(text) {
  const d = document.createElement('div');
  d.textContent = S && S.n > 1 && S.players ? `[P${cp().idx + 1}] ${text}` : text;
  $('log').prepend(d);
}

// ---------- Fereastra modală ----------
function showModal(html, buttons, wrap = false) {
  $('modal-box').innerHTML = html + `<div class="buttons${wrap ? ' wrap' : ''}"></div>`;
  setButtons(buttons);
  $('modal').classList.remove('hidden');
}
function setButtons(buttons) {
  const wrap = document.querySelector('#modal-box .buttons');
  wrap.innerHTML = '';
  for (const [label, fn] of buttons) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = fn;
    wrap.appendChild(b);
  }
}
function hideModal() { $('modal').classList.add('hidden'); const mb = $('modal-box'); mb.style.borderColor = ''; mb.style.boxShadow = ''; }

// ---------- Taste și evenimente ----------
document.addEventListener('keydown', (e) => {
  if (!S || S.over || !$('modal').classList.contains('hidden')) return;
  if (e.key === 'r' || e.key === 'R') rotateSelected();
  if (['1', '2', '3'].includes(e.key)) { cp().selected = Number(e.key) - 1; render(); }
});
$('board').addEventListener('contextmenu', (e) => { e.preventDefault(); rotateSelected(); });
// Clic pe masă (nu pe un loc verde) mărește harta.
$('board').addEventListener('click', () => { if (S && S.view === 'table') { S.view = 'zoom'; render(); } });
$('view-btn').onclick = () => { S.view = S.view === 'table' ? 'zoom' : 'table'; render(); };
$('endturn-btn').onclick = () => endTurnNow();
$('discard-btn').onclick = () => {
  const P = cp();
  const h = P.hand[P.selected];
  if (S.mode.free && h.id === '6.10') { S.bossesToDraw++; S.bossBag.splice(rand(0, S.bossBag.length), 0, 'boss'); }
  P.hand[P.selected] = drawTile(P);
  log('Ai aruncat o placă și ai tras alta.');
  render();
};
$('stage-btn').onclick = () => {
  const P = cp();
  if (P.zoneReached >= 3) return;
  P.zoneReached++;
  P.hand.forEach((h) => { if (S.mode.free && h.id === '6.10') { S.bossesToDraw++; S.bossBag.splice(rand(0, S.bossBag.length), 0, 'boss'); } });
  P.hand = [];
  for (let i = 0; i < HAND_SIZE; i++) P.hand.push(drawTile(P));
  P.selected = 0;
  log(`Treci în zona ${P.zoneReached}: ${ZONE_NAMES[P.zoneReached]}. Tragi plăci noi.`);
  render();
};
$('retrace-btn').onclick = () => { const P = cp(); P.retrace = !P.retrace; render(); };
addEventListener('resize', () => { if (S && !$('game-screen').classList.contains('hidden')) renderBoard(); });

renderSelect();

// Pentru teste din consolă.
window.__cd = { get state() { return S; }, openChest, afterMoveForTest: () => afterMove(), placeTile, validCells, retraceTo, retraceTargets, endTurnNow };
