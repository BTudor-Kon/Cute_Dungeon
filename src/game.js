// Cute Dungeon: prototipul jucabil în browser, 1-4 jucători la același calculator (pe rând).
// Regulile sunt în README.md și src/rules.js. Lupta e deocamdată simplă (vezi README).
import { CLASSES, ZONES, PET_DIE, MONSTER_DIE, MAX_PLAYER_DICE, HAND_SIZE, DEFEAT } from './rules.js';
import { TILES, shapeOf, rotate, SHAPE_WEIGHTS, MONSTERS, BOSS } from './tiles.js';

const N = 13; // harta are 13 x 13 locuri (65 cm / 5 cm)
const MID = 6; // centrul hărții: aici stă Dragonul
const BASE_PET_SLOTS = 3;
const BASE_BONUS_SLOTS = 3;
const ENERGY_BASE = 5;
const COLORS = ['#ff6b6b', '#5aa9ff', '#6fe08a', '#ffd36b'];
// Fiecare jucător pornește de la mijlocul unei laturi (în dreptul unui scaun).
const STARTS = [
  { r: 12, c: 6, rot: 0 }, { r: 0, c: 6, rot: 0 }, { r: 6, c: 0, rot: 1 }, { r: 6, c: 12, rot: 1 },
];
const ZONE_NAMES = { 1: 'Pădurea', 2: 'Muntele înzăpezit', 3: 'Peștera cu cristale' };

const key = (r, c) => `${r},${c}`;
// Cercuri de la margine spre centru: zona 1 = marginea, zona 3 = centrul.
const ringOf = (r, c) => Math.max(Math.abs(r - MID), Math.abs(c - MID));
const zoneOf = (r, c) => { const k = ringOf(r, c); return k >= 5 ? 1 : k >= 3 ? 2 : 3; };
const BOSS_KEY = key(MID, MID);

const $ = (id) => document.getElementById(id);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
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
const CHEST_TABLE = [
  { w: 60, type: 'hp' }, { w: 10, type: 'die' }, { w: 5, type: 'move' }, { w: 5, type: 'dmg' },
  { w: 5, type: 'revive' }, { w: 5, type: 'slot' }, { w: 10, type: 'energy' },
];
const bonusLabel = (b) => `${BONUS[b.type].icon} ${BONUS[b.type].name}${b.val ? ' +' + b.val : ''}`;
const count = (P, type) => P.bonuses.filter((b) => b.type === type).length;
const maxLives = (P) => P.cls.lives + count(P, 'hp');
const movesPerTurn = (P) => P.cls.moves + count(P, 'move');
const dmgBonus = (P) => P.bonuses.filter((b) => b.type === 'dmg').reduce((a, b) => a + b.val, 0);

// ---------- Ecranul de alegere ----------
const SEL = { n: 1, picks: [] };

function groupDice(list) {
  const g = new Map();
  for (const f of list) { const k = f.join(''); g.set(k, (g.get(k) || 0) + 1); }
  return [...g].map(([faces, n]) => `${n}x ${faces}`);
}

function renderSelect() {
  const cr = $('count-row');
  cr.innerHTML = '<span>Câți jucători?</span>';
  for (let i = 1; i <= 4; i++) {
    const b = document.createElement('button');
    b.textContent = i;
    b.className = 'count-btn' + (i === SEL.n ? ' active' : '');
    b.onclick = () => { SEL.n = i; SEL.picks = []; renderSelect(); };
    cr.appendChild(b);
  }
  const k = SEL.picks.length + 1;
  $('select-title').textContent = SEL.n === 1
    ? 'Alege-ți personajul.'
    : `Jucătorul ${k} din ${SEL.n}: alege-ți personajul.`;
  const list = $('class-list');
  list.innerHTML = '';
  for (const [ck, cls] of Object.entries(CLASSES)) {
    const col = document.createElement('div');
    col.className = 'class-col';
    col.innerHTML = `<h2>Clasa ${ck}</h2>
      <div class="class-stats">${cls.lives} vieți · ${cls.moves} mutare pe tură<br>Zaruri: ${groupDice(cls.dice).map((t) => `<span class="die-chip">${t}</span>`).join(' ')}</div>
      <div class="class-cards"></div>`;
    const cards = col.querySelector('.class-cards');
    for (const ch of cls.characters) {
      const taken = SEL.picks.find((p) => p.ch === ch);
      let gender = 'female';
      const card = document.createElement('div');
      card.className = 'char-card' + (taken ? ' taken' : '');
      const draw = () => {
        card.innerHTML = `<img src="assets/characters/${ch[gender]}" alt="${ch.label}">
          <div class="name">${ch.label}</div>
          <div class="row2">
            <button class="g ${gender === 'female' ? 'active' : ''}" data-g="female">Femeie</button>
            <button class="g ${gender === 'male' ? 'active' : ''}" data-g="male">Bărbat</button>
          </div>
          <button class="choose" ${taken ? 'disabled' : ''}>${taken ? 'Ales deja' : 'Alege'}</button>`;
        card.querySelectorAll('.g').forEach((b) => { b.onclick = () => { gender = b.dataset.g; draw(); }; });
        card.querySelector('.choose').onclick = () => {
          SEL.picks.push({ classKey: ck, ch, gender });
          if (SEL.picks.length === SEL.n) startGame(SEL.picks); else renderSelect();
        };
      };
      draw();
      cards.appendChild(card);
    }
    list.appendChild(col);
  }
}

// ---------- Începutul jocului ----------
function startGame(picks) {
  S = {
    n: picks.length, cur: 0, turn: 1, over: false, freeMode: false, view: 'table',
    board: new Map(), bossPos: BOSS_KEY,
    players: picks.map((p, i) => {
      const cls = CLASSES[p.classKey];
      return {
        idx: i, classKey: p.classKey, cls, ch: p.ch, gender: p.gender, color: COLORS[i],
        img: `assets/characters/${p.ch[p.gender]}`,
        lives: cls.lives, pets: [], bonuses: [], petCap: BASE_PET_SLOTS, bonusCap: BASE_BONUS_SLOTS,
        energyMax: ENERGY_BASE, spells: 0, hand: [], selected: 0, zoneReached: 1,
        movesLeft: cls.moves, cooldown: 0, heroPos: null,
      };
    }),
  };
  // Dragonul stă în centrul hărții, cu drumul spre sud.
  S.board.set(BOSS_KEY, { id: '6.10', rot: 0, roads: [0, 0, 1, 0], zone: 3, special: 'boss' });
  const startTile = tileById('2.4');
  S.players.forEach((P, i) => {
    const st = STARTS[i];
    S.board.set(key(st.r, st.c), { id: startTile.id, rot: st.rot, roads: rotate(startTile.roads, st.rot), zone: 1 });
    P.heroPos = key(st.r, st.c);
  });
  S.players.forEach((P) => { for (let i = 0; i < HAND_SIZE; i++) P.hand.push(drawTile(P)); });
  $('select-screen').classList.add('hidden');
  $('game-screen').classList.remove('hidden');
  $('log').innerHTML = '';
  log(S.n === 1 ? `Începe aventura! Ești ${picks[0].ch.label}.` : `Începe aventura cu ${S.n} jucători! Dragonul așteaptă în centru.`);
  render();
}

// ---------- Plăci ----------
function drawTile(P) {
  const z = P.zoneReached;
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

function canPlace(roads, r, c, free = S.freeMode) {
  if (r < 0 || c < 0 || r >= N || c >= N || S.board.has(key(r, c))) return false;
  let neighbours = 0, links = 0;
  const entrance = r === MID + 1 && c === MID; // locul din fața Dragonului
  for (let d = 0; d < 4; d++) {
    const nbKey = key(r + DIRS[d][0], c + DIRS[d][1]);
    const nb = S.board.get(nbKey);
    if (!nb) continue;
    neighbours++;
    if (nb.roads[(d + 2) % 4] !== roads[d]) {
      // Drumurile trebuie să se potrivească. Doar dacă harta s-a blocat, intrarea la Dragon
      // se poate pune oricum (ca să nu rămână jocul fără final).
      if (!(S.freeMode && entrance && nbKey !== S.bossPos)) return false;
    }
    if (roads[d]) links++;
  }
  if (neighbours === 0) return false;
  if (free) return true; // harta s-a blocat: poți pune placa lângă oricare alta
  if (links === 0) return false;
  // Nu lăsa harta să se închidă: după ce pui placa trebuie să rămână cel puțin un drum deschis.
  return openEnds(key(r, c), roads) > 0;
}

// Câte drumuri duc spre un loc gol de pe hartă (unde se mai poate pune o placă).
function openEnds(extraKey, extraRoads) {
  let n = 0;
  const check = (k, roads) => {
    const [r, c] = k.split(',').map(Number);
    for (let d = 0; d < 4; d++) {
      if (!roads[d]) continue;
      const rr = r + DIRS[d][0], cc = c + DIRS[d][1];
      if (rr < 0 || cc < 0 || rr >= N || cc >= N) continue;
      const nk = key(rr, cc);
      if (nk !== extraKey && !S.board.has(nk)) n++;
    }
  };
  for (const [k, cell] of S.board) check(k, cell.roads);
  if (extraKey) check(extraKey, extraRoads);
  return n;
}

function validCells(h) {
  const roads = handRoads(h), out = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (canPlace(roads, r, c)) out.push(key(r, c));
  return out;
}

// Harta e blocată dacă nicio formă de placă (în nicio rotație) nu se mai poate pune normal.
const SHAPES = [[1, 0, 0, 0], [1, 0, 1, 0], [1, 1, 0, 0], [1, 1, 1, 0], [1, 1, 1, 1]];
function updateFreeMode() {
  const was = S.freeMode;
  S.freeMode = false;
  let stuck = true;
  outer: for (const sh of SHAPES) for (let rot = 0; rot < 4; rot++) {
    const roads = rotate(sh, rot);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (canPlace(roads, r, c, false)) { stuck = false; break outer; }
  }
  S.freeMode = stuck;
  if (stuck && !was) log('Drumurile s-au închis! Acum poți pune o placă lângă oricare alta, chiar dacă nu se leagă de drum.');
}

function anyMovePossible(P) {
  return P.hand.some((h) => [0, 1, 2, 3].some((rot) => validCells({ ...h, rot }).length > 0));
}

// Dacă pui o placă în altă zonă decât cea din care a fost trasă, primește desenul zonei respective
// (aceeași formă de drum).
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
  if (S.over || P.movesLeft <= 0) return;
  const h = P.hand[P.selected];
  if (!h || !canPlace(handRoads(h), r, c)) return;
  const zone = zoneOf(r, c);
  const art = artFor(h, zone);
  const roads = handRoads(h);
  S.board.set(key(r, c), { id: art.id, rot: art.rot, roads, zone, special: art.special });
  P.heroPos = key(r, c);
  if (zone > P.zoneReached) {
    P.zoneReached = zone;
    log(`Ai intrat în zona ${zone}: ${ZONE_NAMES[zone]}! Monștrii sunt mai puternici aici.`);
  }
  P.hand.splice(P.selected, 1);
  P.hand.push(drawTile(P));
  P.selected = Math.min(P.selected, P.hand.length - 1);
  render();
  // Dacă placa se leagă de drumul Dragonului, începe lupta cu el.
  for (let d = 0; d < 4; d++) {
    if (roads[d] && key(r + DIRS[d][0], c + DIRS[d][1]) === S.bossPos) return bossFight();
  }
  explore(r, c, art.special);
}

// ---------- Ce găsești pe placă ----------
function explore(r, c, special) {
  const zone = zoneOf(r, c);
  const cell = S.board.get(key(r, c));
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
    let x = Math.random() * 100;
    entry = CHEST_TABLE.find((e) => (x -= e.w) < 0) || CHEST_TABLE[0];
  } while (entry.type === 'slot' && P.petCap > BASE_PET_SLOTS);
  const chest = '<img src="assets/items/chest.png" style="width:110px">';
  if (entry.type === 'slot') {
    P.petCap++; P.bonusCap++;
    log('Comoară! Un loc în plus pentru un monstru și pentru un bonus.');
    return showModal(`<h2>Comoară rară!</h2>${chest}<p class="info"><b>Loc în plus</b>: poți ține 4 monștri și 4 bonusuri.</p>`,
      [['Super!', () => { hideModal(); afterMove(); }]]);
  }
  if (entry.type === 'energy') {
    P.energyMax++;
    log(`Comoară! Spell energy ${P.energyMax}/${P.energyMax}.`);
    return showModal(`<h2>Comoară!</h2>${chest}<p class="info"><b>Spell energy +1</b>: acum ai ${P.energyMax}. Vrăjile nu au efect încă.</p>`,
      [['Super!', () => { hideModal(); afterMove(); }]]);
  }
  const b = { type: entry.type };
  if (entry.type === 'dmg') b.val = zone === 1 ? 1 : 2;
  showModal(`<h2>Comoară!</h2>${chest}<p class="info"><b>${bonusLabel(b)}</b>: ${BONUS[b.type].text}.</p>`,
    [['Super!', () => { hideModal(); gainBonus(b, () => { render(); afterMove(); }); }]]);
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
    if (++n < 8) setTimeout(tick, 70); else done(p, m);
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
    <img class="monster-img ${horror ? 'horror' : ''}" src="assets/monsters/${m.key}_${horror ? 'horror' : 'cute'}.webp">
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
function fight(m, isBoss = false) {
  const P = cp();
  $('modal-box').innerHTML = monsterHtml(m, true, isBoss ? 'Bossul nu poate fi îmblânzit. Învinge-l!' : 'Luptă: cine are totalul mai mare câștigă.')
    + '<div class="buttons"></div>';
  animateRoll(m.zone, m, (p, mo) => {
    const res = document.querySelector('#modal-box .result');
    if (p.total > mo.total) {
      res.className = 'result win';
      if (isBoss) {
        res.textContent = `L-ai învins pe ${m.name}! Ai câștigat jocul!`;
        log(`VICTORIE! ${m.name} a fost învins în tura ${S.turn}.`);
        S.over = true;
        setButtons([['Vezi rezultatul', () => victory(P)]]);
        return;
      }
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
        ['Luptă din nou (riști o viață)', () => fight(m, isBoss)],
      ]);
    }
    render();
  });
}

function bossFight() {
  const m = { ...BOSS, zone: 3 };
  log('Ai ajuns la bârlogul Dragonului!');
  showModal(monsterHtml(m, true, 'Bossul nu poate fi îmblânzit. Învinge-l ca să câștigi!'),
    [['Luptă cu bossul', () => fight(m, true)]]);
}

// ---------- Ture, vieți, sfârșit ----------
function afterMove() {
  if (S.over) return;
  const P = cp();
  P.movesLeft--;
  if (P.movesLeft <= 0) nextPlayer();
  render();
}

// Trece la următorul jucător. Cine are cooldown ratează tura.
function nextPlayer() {
  const prev = S.cur;
  for (let guard = 0; guard < 20; guard++) {
    S.cur = (S.cur + 1) % S.n;
    if (S.cur === 0) S.turn++;
    const P = cp();
    if (P.cooldown > 0) { P.cooldown--; log(`${P.ch.label} se odihnește și ratează tura.`); continue; }
    P.movesLeft = movesPerTurn(P);
    break;
  }
  if (S.n > 1 && S.cur !== prev) {
    const P = cp();
    showModal(`<h2>Rândul jucătorului ${P.idx + 1}</h2><img src="${P.img}" style="width:140px;border-radius:12px;border:4px solid ${P.color}"><p class="info"><b>${P.ch.label}</b></p>`,
      [['Gata, începem', () => { hideModal(); render(); }]]);
  }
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

function victory(P) {
  showModal(`<h2>${S.n > 1 ? `Jucătorul ${P.idx + 1} a câștigat!` : 'Ai câștigat!'}</h2><img src="${P.img}" style="width:160px;border-radius:12px">
    <p class="info">${P.ch.label} a învins Dragonul în <b>${S.turn}</b> ture.<br>
    Monștri îmblânziți: <b>${P.pets.length}</b> · Vrăji: <b>${P.spells}</b></p>`,
    [['Joc nou', () => { hideModal(); backToSelect(); }]]);
}

function backToSelect() {
  SEL.picks = [];
  renderSelect();
  $('game-screen').classList.add('hidden');
  $('select-screen').classList.remove('hidden');
}

// ---------- Desenarea ----------
function render() {
  if (!S.over) updateFreeMode();
  renderBoard();
  renderPanel();
}

function cellSize() {
  const w = $('board-wrap').clientWidth, h = $('board-wrap').clientHeight;
  if (S.view === 'zoom') return Math.max(30, Math.floor(Math.min((h - 40) / N, (w - 40) / N)));
  // Vederea „Masa”: harta stă pe masa din fundal (masa are ~36% din lățimea imaginii).
  const bgW = Math.max(w, h * 16 / 9);
  return Math.max(22, Math.floor(bgW * 0.359 * 0.72 / N));
}

function renderBoard() {
  const b = $('board');
  const sz = cellSize();
  b.className = S.view === 'table' ? 'table-view' : '';
  b.style.gridTemplateColumns = `repeat(${N}, ${sz}px)`;
  b.style.gridTemplateRows = `repeat(${N}, ${sz}px)`;
  b.innerHTML = '';
  $('view-btn').textContent = S.view === 'table' ? '🔍 Mărește harta' : '🍽️ Vezi masa';
  const P = cp();
  const h = P.hand[P.selected];
  const valid = new Set(h && P.movesLeft > 0 && !S.over ? validCells(h) : []);
  const maxZone = Math.max(...S.players.map((p) => p.zoneReached));
  const zoneAt = (r, c) => (r < 0 || c < 0 || r >= N || c >= N ? 0 : zoneOf(r, c));
  const bossHere = (P.heroPos === key(MID + 1, MID));
  const line = '2px dashed rgba(255, 210, 120, .55)';
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const k = key(r, c), cell = document.createElement('div');
      cell.className = 'cell';
      const z = zoneOf(r, c);
      // linii între zone
      if (zoneAt(r - 1, c) && zoneAt(r - 1, c) !== z) cell.style.borderTop = line;
      if (zoneAt(r + 1, c) && zoneAt(r + 1, c) !== z) cell.style.borderBottom = line;
      if (zoneAt(r, c - 1) && zoneAt(r, c - 1) !== z) cell.style.borderLeft = line;
      if (zoneAt(r, c + 1) && zoneAt(r, c + 1) !== z) cell.style.borderRight = line;
      const placed = S.board.get(k);
      if (placed) {
        cell.innerHTML = `<img class="tile" src="assets/tiles/${placed.id}.jpg" style="transform:rotate(${placed.rot * 90}deg)">`;
        if (k === S.bossPos) {
          cell.innerHTML += '<img class="badge boss" src="assets/items/monster_token.png" title="Dragonul te așteaptă">';
          if (bossHere && P.movesLeft > 0 && !S.over) {
            cell.style.cursor = 'pointer';
            cell.onclick = (e) => { e.stopPropagation(); bossFight(); };
          }
        }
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
        if (z > maxZone) cell.classList.add('locked');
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
    `<div class="pchip ${p === P ? 'current' : ''}" style="--pc:${p.color}"><img src="${p.img}"><div>J${p.idx + 1} · ${p.lives}❤️</div></div>`).join('') : '';
  $('hero-img').src = P.img;
  $('hero-name').textContent = (S.n > 1 ? `Jucătorul ${P.idx + 1}: ` : '') + P.ch.label;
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
    items[i] ? `<div class="slot full">${draw(items[i])}</div>` : '<div class="slot empty">liber</div>').join('');
  $('bonus-row').innerHTML = slots(P.bonusCap, P.bonuses, (b) =>
    `<span class="si">${BONUS[b.type].icon}</span>${BONUS[b.type].name}${b.val ? ' +' + b.val : ''}`);
  $('pet-row').innerHTML = slots(P.petCap, P.pets, (p) =>
    `<img src="assets/monsters/${p.key}_cute.webp">${p.name}<br>+1 zar`);
  $('spell-row').innerHTML = `<div class="slot empty">—</div><div class="slot empty">—</div><div class="slot empty">—</div>
    <div class="hint" style="width:100%">Vrăji câștigate: <b>${P.spells}</b> (nu au efect încă)</div>`;

  $('turn-info').innerHTML = `Tura <b>${S.turn}</b> · Mutări rămase: <b>${P.movesLeft}</b> · Ai ajuns în zona <b>${P.zoneReached}</b>`;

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
  const stuck = !S.over && !anyMovePossible(P);
  $('discard-btn').classList.toggle('hidden', !stuck);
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
  d.textContent = S && S.n > 1 ? `[J${cp().idx + 1}] ${text}` : text;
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
function hideModal() { $('modal').classList.add('hidden'); }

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
$('discard-btn').onclick = () => {
  const P = cp();
  P.hand[P.selected] = drawTile(P);
  log('Ai aruncat o placă și ai tras alta.');
  render();
};
addEventListener('resize', () => { if (S && !$('game-screen').classList.contains('hidden')) renderBoard(); });

renderSelect();

// Pentru teste din consolă.
window.__cd = { get state() { return S; }, placeTile, validCells };
