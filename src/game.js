// Cute Dungeon: prototipul jucabil în browser (1 jucător).
// Regulile sunt în README.md și src/rules.js. Lupta e deocamdată simplă (vezi README).
import { CLASSES, ZONES, PET_DIE, MONSTER_DIE, MAX_PLAYER_DICE, HAND_SIZE, DEFEAT } from './rules.js';
import { TILES, shapeOf, rotate, SHAPE_WEIGHTS, MONSTERS, BOSS } from './tiles.js';

const N = 13; // harta are 13 x 13 locuri (65 cm / 5 cm)
const START = { r: N - 1, c: 6, tile: '2.4' };
const BOSS_AFTER = 5; // bossul apare după atâtea plăci puse în zona 3
const zoneOfRow = (r) => (r <= 3 ? 3 : r <= 7 ? 2 : 1);
const ZONE_NAMES = { 1: 'Pădurea', 2: 'Muntele înzăpezit', 3: 'Peștera cu cristale' };

const $ = (id) => document.getElementById(id);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const tileById = (id) => TILES.find((t) => t.id === id);
const key = (r, c) => `${r},${c}`;
const DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]]; // N E S V

let S = null; // starea jocului

// ---------- Ecranul de alegere a personajului ----------
function renderSelect() {
  const list = $('class-list');
  list.innerHTML = '';
  for (const [ck, cls] of Object.entries(CLASSES)) {
    const col = document.createElement('div');
    col.className = 'class-col';
    const diceTxt = cls.dice.map((d) => d.join(' ')).join(' / ');
    col.innerHTML = `<h2>Clasa ${ck}</h2>
      <div class="class-stats">${cls.lives} vieți · ${cls.moves} mutare pe tură · ${cls.dice.length} ${cls.dice.length === 1 ? 'zar' : 'zaruri'} <span class="die-chip">${diceTxt}</span></div>
      <div class="class-cards"></div>`;
    const cards = col.querySelector('.class-cards');
    for (const ch of cls.characters) {
      let gender = 'female';
      const card = document.createElement('div');
      card.className = 'char-card';
      const draw = () => {
        card.innerHTML = `<img src="assets/characters/${ch[gender]}" alt="${ch.label}">
          <div class="name">${ch.label} (${gender === 'female' ? 'femeie' : 'bărbat'})</div>
          <div class="row"><button class="flip">⟲ Întoarce</button><button class="choose">Alege</button></div>`;
        card.querySelector('.flip').onclick = () => { gender = gender === 'female' ? 'male' : 'female'; draw(); };
        card.querySelector('.choose').onclick = () => startGame(ck, ch, gender);
      };
      draw();
      cards.appendChild(card);
    }
    list.appendChild(col);
  }
}

// ---------- Începutul jocului ----------
function startGame(classKey, ch, gender) {
  const cls = CLASSES[classKey];
  S = {
    classKey, cls, ch, gender,
    img: `assets/characters/${ch[gender]}`,
    maxLives: cls.lives, lives: cls.lives,
    pets: [], extraDice: 0, dmgBonus: 0, energy: 0, extraFights: 0,
    spells: 0,
    board: new Map(),
    hand: [], selected: 0,
    zoneReached: 1, zoneCount: { 1: 0, 2: 0, 3: 0 }, bossDrawn: false, bossPos: null,
    turn: 1, movesLeft: cls.moves, cooldown: 0, heroPos: key(START.r, START.c),
    over: false, freeMode: false,
  };
  const t = tileById(START.tile);
  S.board.set(key(START.r, START.c), { id: t.id, rot: 0, roads: t.roads.slice(), zone: 1 });
  S.zoneCount[1] = 1;
  for (let i = 0; i < HAND_SIZE; i++) S.hand.push(drawTile());
  $('select-screen').classList.add('hidden');
  $('game-screen').classList.remove('hidden');
  $('log').innerHTML = '';
  log(`Începe aventura! Ești ${ch.label}, clasa ${classKey}.`);
  render();
}

// ---------- Plăci ----------
function drawTile() {
  const z = S.zoneReached;
  if (z === 3 && S.zoneCount[3] >= BOSS_AFTER && !S.bossDrawn) {
    S.bossDrawn = true;
    log('Ai tras bârlogul bossului! Pune-l în Peșteră ca să lupți cu el.');
    return { id: '6.10', rot: rand(0, 3) };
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

function canPlace(roads, r, c, tileId, free = S.freeMode) {
  if (r < 0 || c < 0 || r >= N || c >= N || S.board.has(key(r, c))) return false;
  if (tileId === '6.10' && zoneOfRow(r) !== 3) return false; // bossul stă doar în Peșteră
  let neighbours = 0, links = 0;
  for (let d = 0; d < 4; d++) {
    const nb = S.board.get(key(r + DIRS[d][0], c + DIRS[d][1]));
    if (!nb) continue;
    neighbours++;
    if (nb.roads[(d + 2) % 4] !== roads[d]) return false; // drumurile trebuie să se potrivească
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
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (canPlace(roads, r, c, h.id)) out.push(key(r, c));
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
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (canPlace(roads, r, c, '', false)) { stuck = false; break outer; }
  }
  S.freeMode = stuck;
  if (stuck && !was) log('Drumurile s-au închis! Acum poți pune o placă lângă oricare alta, chiar dacă nu se leagă de drum.');
}

function anyMovePossible() {
  return S.hand.some((h) => [0, 1, 2, 3].some((rot) => validCells({ ...h, rot }).length > 0));
}

// Dacă pui o placă în altă zonă decât cea din care a fost trasă, primește desenul zonei respective
// (aceeași formă de drum).
function artFor(h, cellZone) {
  const t = tileById(h.id);
  const roads = handRoads(h);
  if (t.zone === cellZone) return { id: t.id, rot: h.rot, special: t.special };
  const shape = shapeOf(t.roads);
  let cands = TILES.filter((x) => x.zone === cellZone && shapeOf(x.roads) === shape && x.special === t.special);
  if (!cands.length) cands = TILES.filter((x) => x.zone === cellZone && shapeOf(x.roads) === shape && !x.special);
  const art = pick(cands);
  for (let rot = 0; rot < 4; rot++) {
    if (rotate(art.roads, rot).join() === roads.join()) return { id: art.id, rot, special: art.special };
  }
  return { id: t.id, rot: h.rot, special: t.special };
}

function placeTile(r, c) {
  if (S.over || S.movesLeft <= 0) return;
  const h = S.hand[S.selected];
  if (!h || !canPlace(handRoads(h), r, c, h.id)) return;
  const zone = zoneOfRow(r);
  const art = artFor(h, zone);
  S.board.set(key(r, c), { id: art.id, rot: art.rot, roads: handRoads(h), zone, special: art.special });
  S.heroPos = key(r, c);
  S.zoneCount[zone]++;
  if (zone > S.zoneReached) {
    S.zoneReached = zone;
    log(`Ai intrat în zona ${zone}: ${ZONE_NAMES[zone]}! Monștrii sunt mai puternici aici.`);
  }
  S.hand.splice(S.selected, 1);
  S.hand.push(drawTile());
  S.selected = Math.min(S.selected, S.hand.length - 1);
  render();
  explore(r, c, art.special);
}

// ---------- Ce găsești pe placă ----------
function explore(r, c, special) {
  const zone = zoneOfRow(r);
  const cell = S.board.get(key(r, c));
  if (special === 'boss') { S.bossPos = key(r, c); return bossFight(); }
  if (special === 'heal') return heal('un castel prietenos');
  if (special === 'chest') return openChest();
  const deadEnd = shapeOf(cell.roads) === '1';
  const x = Math.random();
  if (deadEnd) {
    if (x < 0.5) return openChest();
    if (x < 0.85) return meetMonster(zone);
  } else {
    if (x < 0.45) return meetMonster(zone);
    if (x < 0.57) return openChest();
    if (x < 0.61) return heal('o fântână cu apă vie');
  }
  log('Placa e liniștită. Nimic de găsit aici.');
  afterMove();
}

function heal(where) {
  S.lives = S.maxLives;
  log(`Ai găsit ${where}. Viețile s-au refăcut (${S.lives}).`);
  showModal(`<h2>Te odihnești</h2><p class="info">Ai găsit ${where}. Ai din nou ${S.lives} vieți.</p>`,
    [['Continuă', () => { hideModal(); afterMove(); }]]);
}

const CHEST_BONUSES = [
  { name: 'Viață', text: '+1 viață maximă (și o primești acum).', apply: () => { S.maxLives++; S.lives++; } },
  { name: 'Zar', text: '+1 zar 1 1 1 0 0 0.', apply: () => { S.extraDice++; } },
  { name: 'Daune', text: '+1 la fiecare aruncare.', apply: () => { S.dmgBonus++; } },
  { name: 'Energie', text: '+1 mutare pe tură (maximum 2 în plus).', ok: () => S.energy < 2, apply: () => { S.energy++; S.movesLeft++; } },
  { name: 'Luptă în plus', text: 'Când pierzi o luptă, o poți repeta o dată.', apply: () => { S.extraFights++; } },
];

function openChest() {
  const b = pick(CHEST_BONUSES.filter((x) => !x.ok || x.ok()));
  b.apply();
  log(`Comoară! Bonus: ${b.name}.`);
  showModal(`<h2>Comoară!</h2><img src="assets/items/chest.png" style="width:110px"><p class="info"><b>${b.name}</b>: ${b.text}</p>`,
    [['Super!', () => { hideModal(); render(); afterMove(); }]]);
}

// ---------- Zaruri ----------
function playerDice() {
  const list = S.cls.dice.map((f) => ({ faces: f, kind: 'class' }));
  S.pets.forEach(() => list.push({ faces: PET_DIE, kind: 'pet' }));
  for (let i = 0; i < S.extraDice; i++) list.push({ faces: PET_DIE, kind: 'pet' });
  return list;
}

function rollPlayer(zone) {
  const all = playerDice();
  const used = all.slice(0, MAX_PLAYER_DICE);
  const extra = all.length - used.length;
  const zoneBonus = ZONES[zone - 1].playerBonus;
  const fixed = extra * zoneBonus + S.dmgBonus;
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

function monsterHtml(m, horror, text) {
  return `<h2>${m.name}${horror ? ' (furios)' : ''}</h2>
    <img class="monster-img ${horror ? 'horror' : ''}" src="assets/monsters/${m.key}_${horror ? 'horror' : 'cute'}.webp">
    <p class="info">Zona ${m.zone} · Monstrul are <b>${m.fixed}</b> fix + <b>${m.dice}</b> ${m.dice === 1 ? 'zar' : 'zaruri'} 1 1 1 0 0 0.<br>
    Tu ai ${diceWord(Math.min(playerDice().length, MAX_PLAYER_DICE))}${bonusText(m.zone)}. La egalitate câștigă monstrul.</p>
    <p>${text}</p><div class="rolls"></div><div class="result"></div>`;
}

const diceWord = (n) => (n === 1 ? '1 zar' : `${n} zaruri`);

function bonusText(zone) {
  const all = playerDice().length;
  const extra = Math.max(0, all - MAX_PLAYER_DICE);
  const b = extra * ZONES[zone - 1].playerBonus + S.dmgBonus;
  return b ? ` și +${b} bonus` : '';
}

function meetMonster(zone) {
  const m = makeMonster(zone);
  log(`Ai dat peste ${m.name} (zona ${zone}).`);
  showModal(monsterHtml(m, false, 'Încearcă să-l îmblânzești. Dacă reușești, devine animalul tău.'),
    [['Îmblânzește', () => tame(m)]]);
}

function tame(m) {
  setButtons([]);
  animateRoll(m.zone, m, (p, mo) => {
    const res = document.querySelector('#modal-box .result');
    if (p.total > mo.total) {
      S.pets.push(m.name);
      S.spells++;
      res.className = 'result win';
      res.textContent = `L-ai îmblânzit! ${m.name} e animalul tău: +1 zar și o vrajă.`;
      log(`${m.name} a fost îmblânzit (${p.total} la ${mo.total}). +1 zar, +1 vrajă.`);
      setButtons([['Continuă', () => { hideModal(); render(); afterMove(); }]]);
    } else {
      res.className = 'result lose';
      res.textContent = `Nu s-a lăsat (${p.total} la ${mo.total}). Se înfurie, trebuie să lupți!`;
      log(`${m.name} nu s-a lăsat îmblânzit. Luptă!`);
      setButtons([['Luptă!', () => fight(m)]]);
    }
  });
}

// Lupta simplă (temporar, până hotărâm vrăjile): aruncați din nou, ca la îmblânzire.
// Câștigi = primești o vrajă. Pierzi = pierzi o viață.
function fight(m, isBoss = false) {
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
        setButtons([['Vezi rezultatul', () => victory()]]);
        return;
      }
      S.spells++;
      res.textContent = `Ai câștigat lupta (${p.total} la ${mo.total}). Primești o vrajă.`;
      log(`Ai învins ${m.name}. +1 vrajă.`);
      setButtons([['Continuă', () => { hideModal(); render(); afterMove(); }]]);
    } else {
      res.className = 'result lose';
      S.lives--;
      res.textContent = `Ai pierdut lupta (${p.total} la ${mo.total}). -1 viață.`;
      log(`${m.name} te-a rănit. Mai ai ${Math.max(S.lives, 0)} ${S.lives === 1 ? 'viață' : 'vieți'}.`);
      const btns = [];
      if (S.extraFights > 0 && S.lives > 0) {
        btns.push(['Folosește lupta în plus', () => { S.extraFights--; fight(m, isBoss); }]);
      }
      btns.push(['Continuă', () => { hideModal(); render(); afterMove(); }]);
      setButtons(btns);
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
  if (S.lives <= 0) return defeat();
  S.movesLeft--;
  if (S.movesLeft <= 0) endTurn();
  render();
}

function endTurn() {
  S.turn++;
  S.movesLeft = S.cls.moves + S.energy;
  if (S.cooldown > 0) {
    S.cooldown--;
    log(`Tura ${S.turn}: te odihnești și o ratezi.`);
    S.turn++;
  }
}

function defeat() {
  const lost = Math.floor(S.spells * DEFEAT.spellLossPercent / 100);
  S.spells -= lost;
  S.lives = DEFEAT.livesAfter;
  S.cooldown = DEFEAT.cooldownTurns;
  log(`Ai rămas fără vieți. Pierzi ${lost} ${lost === 1 ? 'vrajă' : 'vrăji'}, ratezi o tură și revii cu 1 viață.`);
  showModal(`<h2>Ai căzut!</h2><img src="assets/items/1_skull.png" style="width:60px">
    <p class="info">Nu e game over. Pierzi ${lost} din vrăji, ratezi o tură și revii cu 1 viață.<br>
    Caută o fântână sau un castel ca să te vindeci.</p>`,
    [['Mă ridic', () => { hideModal(); S.movesLeft = 0; endTurn(); render(); }]]);
}

function victory() {
  showModal(`<h2>Ai câștigat!</h2><img src="${S.img}" style="width:160px;border-radius:12px">
    <p class="info">Ai trecut prin toate cele 3 zone și ai învins Dragonul în <b>${S.turn}</b> ture.<br>
    Animale îmblânzite: <b>${S.pets.length}</b> · Vrăji: <b>${S.spells}</b></p>`,
    [['Joc nou', () => { hideModal(); backToSelect(); }]]);
}

function backToSelect() {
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
  return Math.max(36, Math.floor(Math.min((innerHeight - 40) / N, (innerWidth - 360 - 50) / N)));
}

function renderBoard() {
  const b = $('board');
  const sz = cellSize();
  b.style.gridTemplateColumns = `repeat(${N}, ${sz}px)`;
  b.style.gridTemplateRows = `repeat(${N}, ${sz}px)`;
  b.innerHTML = '';
  const h = S.hand[S.selected];
  const valid = new Set(h && S.movesLeft > 0 && !S.over ? validCells(h) : []);
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const k = key(r, c), cell = document.createElement('div');
      cell.className = 'cell';
      const placed = S.board.get(k);
      if (placed) {
        cell.innerHTML = `<img class="tile" src="assets/tiles/${placed.id}.jpg" style="transform:rotate(${placed.rot * 90}deg)">`;
        if (k === S.bossPos && !S.over) {
          cell.innerHTML += '<img class="badge" src="assets/items/monster_token.png" title="Bossul te așteaptă">';
          cell.style.cursor = 'pointer';
          cell.onclick = () => { if (S.movesLeft > 0 && !S.over) bossFight(); };
        }
        if (k === S.heroPos) cell.innerHTML += `<img class="hero-token" src="${S.img}">`;
      } else {
        if (zoneOfRow(r) > S.zoneReached) cell.classList.add('locked');
        if (valid.has(k)) {
          cell.classList.add('valid');
          cell.onclick = () => placeTile(r, c);
          cell.onmouseenter = () => {
            cell.innerHTML = `<img class="tile ghost" src="assets/tiles/${h.id}.jpg" style="transform:rotate(${h.rot * 90}deg)">`;
          };
          cell.onmouseleave = () => { cell.innerHTML = ''; };
        }
      }
      b.appendChild(cell);
    }
  }
  // Etichete pentru zone
  for (const [zone, row] of [[3, 0], [2, 4], [1, 8]]) {
    const lbl = document.createElement('div');
    lbl.className = 'zone-label';
    lbl.style.top = `${row * sz + 4}px`;
    lbl.textContent = `Zona ${zone}: ${ZONE_NAMES[zone]}${zone > S.zoneReached ? ' (neexplorată)' : ''}`;
    b.appendChild(lbl);
    if (row > 0) {
      const line = document.createElement('div');
      line.className = 'zone-line';
      line.style.top = `${row * sz}px`;
      b.appendChild(line);
    }
  }
}

function renderPanel() {
  $('hero-img').src = S.img;
  $('hero-name').textContent = S.ch.label;
  $('hero-class').textContent = `Clasa ${S.classKey} · ${S.gender === 'female' ? 'femeie' : 'bărbat'}`;
  $('lives').innerHTML = Array.from({ length: S.maxLives }, (_, i) =>
    `<span title="${i < S.lives ? 'viață' : 'pierdută'}">${i < S.lives ? '❤️' : '🖤'}</span>`).join('');
  const dice = playerDice();
  const chips = dice.map((d, i) => `<span class="die-chip ${d.kind === 'pet' ? 'pet' : ''}" style="${i >= MAX_PLAYER_DICE ? 'opacity:.45' : ''}">${d.faces.join('')}</span>`).join('');
  const bonuses = [];
  if (S.dmgBonus) bonuses.push(`+${S.dmgBonus} daune`);
  if (S.energy) bonuses.push(`+${S.energy} energie`);
  if (S.extraFights) bonuses.push(`${S.extraFights} luptă în plus`);
  $('stats').innerHTML = `<b>Zaruri (${Math.min(dice.length, MAX_PLAYER_DICE)}/${MAX_PLAYER_DICE}):</b><div class="dice-row">${chips}</div>
    <b>Animale:</b> ${S.pets.length ? S.pets.join(', ') : 'niciunul încă'}<br>
    <b>Vrăji:</b> ${S.spells} <span style="opacity:.7">(fără efect deocamdată)</span><br>
    <b>Bonusuri:</b> ${bonuses.length ? bonuses.join(', ') : 'niciunul'}`;
  $('turn-info').innerHTML = `Tura <b>${S.turn}</b> · Mutări rămase: <b>${S.movesLeft}</b> · Ești în zona <b>${S.zoneReached}</b>`
    + (S.zoneReached === 3 && !S.bossDrawn ? `<br>Bossul apare după ${Math.max(0, BOSS_AFTER - S.zoneCount[3])} plăci în Peșteră.` : '');

  const hand = $('hand');
  hand.innerHTML = '';
  S.hand.forEach((h, i) => {
    const el = document.createElement('div');
    el.className = 'hand-tile' + (i === S.selected ? ' selected' : '');
    el.innerHTML = `<div class="pic"><img src="assets/tiles/${h.id}.jpg" style="transform:rotate(${h.rot * 90}deg)"></div><button title="Rotește">⟳</button>`;
    el.querySelector('.pic').onclick = () => { S.selected = i; render(); };
    el.querySelector('button').onclick = () => { S.selected = i; rotateSelected(); };
    hand.appendChild(el);
  });
  const stuck = !S.over && !anyMovePossible();
  $('discard-btn').classList.toggle('hidden', !stuck);
}

function rotateSelected() {
  const h = S.hand[S.selected];
  if (!h) return;
  h.rot = (h.rot + 1) % 4;
  render();
}

function log(text) {
  const d = document.createElement('div');
  d.textContent = text;
  $('log').prepend(d);
}

// ---------- Fereastra modală ----------
function showModal(html, buttons) {
  $('modal-box').innerHTML = html + '<div class="buttons"></div>';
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
  if (['1', '2', '3'].includes(e.key)) { S.selected = Number(e.key) - 1; render(); }
});
$('board').addEventListener('contextmenu', (e) => { e.preventDefault(); rotateSelected(); });
$('discard-btn').onclick = () => {
  const h = S.hand[S.selected];
  if (h.id === '6.10') { log('Bârlogul bossului nu se aruncă. Alege altă placă.'); return; }
  S.hand[S.selected] = drawTile();
  log('Ai aruncat o placă și ai tras alta.');
  render();
};
addEventListener('resize', () => { if (S) renderBoard(); });

renderSelect();

// Pentru teste din consolă.
window.__cd = { get state() { return S; }, placeTile, validCells };
