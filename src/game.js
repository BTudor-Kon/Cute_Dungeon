// Cute Dungeon: prototipul jucabil în browser, 1-4 jucători la același calculator (pe rând).
// Regulile sunt în README.md și src/rules.js. Lupta e deocamdată simplă (vezi README).
// Trei moduri de joc pe același motor (vezi src/modes.js): Square, Diamond, Free.
// Textele din joc sunt în engleză (cerut de Tudor, 9 Dec); comentariile rămân în română.
import { CLASSES, ZONES, PET_DIE, PET_DICE, GOLD_DIE, monsterDieFor, HAND_SIZE, DEFEAT, ELEMENTS, ZONE_ELEMENTS, elementMult, SPELL_DECKS, START_SPELLS, POWERS, PASSIVES, ATYPICAL_CHANCE } from './rules.js';
import { TILES, shapeOf, rotate, SHAPE_WEIGHTS, MONSTERS, BOSSES } from './tiles.js';
import { MODES, DIGITAL_MODES, FREE_C, SIDES, SIDE_ORDER, genRandomMap, newSeed } from './modes.js';
import * as FX0 from './fx.js';
// 24 Dec, co-op online: fiecare efect pornit la gazdă e trimis și invitaților (ei îl rulează în copia lor).
const netFx = (name) => (...a) => { if (globalThis.__cdFxHook) globalThis.__cdFxHook(name, a); return FX0[name](...a); };
const [startCharge, stopCharge, attackFx, loseFx, dissolveFx, tilePopFx, fumeFx, tameFx, chestFx, bossIntroFx, fireworksFx, revealFx, formFx] =
  ['startCharge', 'stopCharge', 'attackFx', 'loseFx', 'dissolveFx', 'tilePopFx', 'fumeFx', 'tameFx', 'chestFx', 'bossIntroFx', 'fireworksFx', 'revealFx', 'formFx'].map(netFx);
import { track, flush, newGameId, mountNotice, visitSeconds } from './telemetry.js';
import { sfx, openSettings } from './music.js';
import * as NETW from './online.js';
import * as CARD3D from './card3d.js'; // 2 Jan 2027: cărți 3D animate (Pixelated în consola ~)
import * as DEMO from './demo/demo.js'; // DEMO TEST: the Demo Test map (delete with src/demo/)

const BASE_PET_SLOTS = 3;
const BASE_BONUS_SLOTS = 3;
const SPELL_SLOTS = 5; // locuri de vrăji la început (cufărul poate da +1 ca bonus)
const STEPS = 3; // pași de mers pe drum la începutul turei (mereu 3)
const END_TURN_SECONDS = 15;
// Culorile jucătorilor, la fel în toate modurile: P1 roșu, P2 albastru, P3 verde, P4 portocaliu.
const COLORS = ['#e5393b', '#2f7de1', '#3fb950', '#ff9137'];
const ZONE_NAMES = { 1: 'Forest', 2: 'Snowy Mountain', 3: 'Crystal Cave' };
// Cele 3 pachete de tiles (câte cărți are fiecare zonă).
const DECKS = {
  1: { name: 'Forest', size: 60, icon: '🌲', color: '#3f7d33', art: '2.3' },
  2: { name: 'Mountain', size: 40, icon: '⛰️', color: '#5b7fa8', art: '4.3' },
  3: { name: 'Cave', size: 30, icon: '💎', color: '#6f4596', art: '6.3' },
};

// Fața fiecărui personaj, ca să decupăm cercurile mici (jetoane): [centru x, centru y, mărime] ca fracțiuni din imagine.
const FACES = {
  'druid_02.jpg': [0.457, 0.271, 0.576],
  'druid_05.jpg': [0.476, 0.213, 0.495],
  'fairy_01.jpg': [0.494, 0.543, 0.462],
  'fairy_05.jpg': [0.49, 0.478, 0.517],
  'vampire_04.jpg': [0.504, 0.177, 0.44],
  'vampire_05.jpg': [0.501, 0.2, 0.46],
  'warrior_05.jpg': [0.508, 0.148, 0.388],
  'warrior_08.jpg': [0.487, 0.274, 0.433],
  'witch_06.6.jpg': [0.615, 0.294, 0.433],
  'witch_09_wizzard.jpg': [0.494, 0.225, 0.512],
  'wolf_3.jpg': [0.513, 0.175, 0.45],
  'wolf_4_boy.jpg': [0.535, 0.195, 0.51],
};
// Stilul unui cerc care arată doar fața (imaginile sunt 420 x 558).
function faceStyle(P) {
  const file = P.ch[P.gender];
  const [cx, cy, sz] = FACES[file] || [0.5, 0.25, 0.3];
  const r = 558 / 420;
  const px = (0.5 - cx / sz) / (1 - 1 / sz) * 100;
  const py = (0.5 - cy * r / sz) / (1 - r / sz) * 100;
  return `background-image:url(assets/characters/${file});background-size:${(100 / sz).toFixed(1)}% auto;background-position:${px.toFixed(1)}% ${py.toFixed(1)}%`;
}

// ---------- Statistici anonime (src/telemetry.js) ----------
// T = trimite un eveniment. Dacă s-a folosit consola de admin în partidă, partida nu mai trimite nimic.
let GAMES = 0, GAMES_END = 0;
const T = (ev, d) => {
  if (S && (ADM.tele || ADM.easy || ADM.die20 || ADM.luck || ADM.place || ADM.tp)) S.cheated = true;
  if (S && (S.cheated || S.tut)) return; // nici tutorialul nu trimite statistici
  if (globalThis.__cdTrack) globalThis.__cdTrack(ev, d); // boții din tools/sim citesc aceleași statistici
  if (HEADLESS) return; // partidele boților nu ajung în Google Sheet
  track(ev, d);
};
// Pe ce apasă jucătorii (UX): numărăm click-urile pe butoane, pe context (meniu / tablă / fereastră / luptă).
let UI = {}, MENU_UI = {};
function uiContext() {
  if (!$('select-screen').classList.contains('hidden')) return 'menu';
  if (!$('modal').classList.contains('hidden')) return document.querySelector('#modal-box .sfight') ? 'fight' : 'popup';
  return 'board';
}
addEventListener('click', (e) => {
  if (S && !S.over && !S.setup && S.turnT && !S.turnActed && !$('game-screen').classList.contains('hidden')) {
    S.turnActed = true;
    const k = stOf(cp()), sec = (Date.now() - S.turnT) / 1000;
    k.thinkN = (k.thinkN || 0) + 1; k.thinkSum = (k.thinkSum || 0) + sec; k.thinkMax = Math.max(k.thinkMax || 0, sec);
  }
  const el = e.target.closest && e.target.closest('button, .scard.hc, .zt, #zone-tabs *, .deck, .tile-card, #hand > *');
  if (!el) return;
  let label = (el.getAttribute('aria-label') || el.textContent || '').replace(/\(\d+\)/g, '').replace(/\s+/g, ' ').trim();
  if (el.matches('.scard.hc')) label = 'Spell card (hand)';
  else if (el.closest('#hand')) label = 'Tile in hand';
  else if (el.closest('#zone-tabs')) label = 'Zone tab';
  else if (el.closest('.deck')) label = 'Deck';
  if (!label) label = el.id || el.className || 'button';
  label = label.slice(0, 26);
  const ctx = uiContext();
  const bag = ctx === 'menu' ? MENU_UI : UI;
  bag[`${ctx}: ${label}`] = (bag[`${ctx}: ${label}`] || 0) + 1;
}, true);
// Cât stă mouse-ul pe ceva (peste 0,8 s) și cât timp rămâne o fereastră deschisă (citit).
let HOV = {}, READ = {}, hovEl = null, hovT = 0, hovLabel = '';
function hoverLabelOf(el) {
  if (el.closest('.info-i')) return 'Dice info (i)';
  if (el.closest('.scard')) return 'Spell card';
  if (el.closest('.ec-pop, .ec-back')) return 'Element chart';
  if (el.closest('.sf-wheel, .wheel')) return 'Element wheel';
  if (el.closest('.pcard')) return 'Monster card';
  if (el.closest('#hand')) return 'Tile in hand';
  if (el.closest('.deck')) return 'Deck';
  if (el.closest('#bonus-row')) return 'Bonus slot';
  if (el.closest('#pet-row')) return 'Monster slot';
  if (el.closest('#spell-row')) return 'Spell slot';
  if (el.closest('#dice-row')) return 'Dice (panel)';
  if (el.closest('#hero')) return 'Hero card';
  if (el.closest('#step-bar')) return 'Step bar';
  if (el.closest('.monster-img, .sf-mon')) return 'Monster picture';
  if (el.closest('.sf-stats, .sf-info')) return 'Fight numbers';
  const t = el.closest('[title]');
  return t ? t.getAttribute('title').replace(/\s+/g, ' ').slice(0, 24) : '';
}
const addStat = (bag, label, sec) => { const o = bag[label] || (bag[label] = { n: 0, sum: 0, max: 0 }); o.n++; o.sum += sec; o.max = Math.max(o.max, sec); };
function endHover() {
  if (hovLabel && !$('game-screen').classList.contains('hidden')) {
    const sec = (Date.now() - hovT) / 1000;
    if (sec >= 0.8) addStat(HOV, `${uiContext()}: ${hovLabel}`, Math.min(sec, 60));
  }
  hovLabel = ''; hovEl = null;
}
document.addEventListener('mouseover', (e) => {
  const lab = hoverLabelOf(e.target);
  if (lab === hovLabel) return;
  endHover();
  if (lab) { hovLabel = lab; hovT = Date.now(); }
});
document.addEventListener('mouseleave', endHover);
let modalT = 0;
function closeModalStat() {
  if (!modalT) return;
  const box = $('modal-box');
  const h = box.querySelector('h2');
  const lab = box.querySelector('.sfight') ? 'Spell fight' : box.querySelector('.fight, .mon-card, .monster-img') ? 'Monster popup (tame/PvP)' : h ? h.textContent.replace(/[^A-Za-z ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 22) : 'Popup';
  if (S && !$('game-screen').classList.contains('hidden')) addStat(READ, lab || 'Popup', Math.min((Date.now() - modalT) / 1000, 300));
  modalT = 0;
}
const watchModal = () => new MutationObserver(() => {
  if (!$('modal').classList.contains('hidden')) { if (!modalT) modalT = Date.now(); return; }
  closeModalStat();
}).observe($('modal'), { attributes: true, attributeFilter: ['class'] });

const statText = (bag) => Object.entries(bag).sort((a, b) => b[1].sum - a[1].sum).slice(0, 15)
  .map(([k, o]) => `${k} x${o.n} avg ${(o.sum / o.n).toFixed(1)}s max ${o.max.toFixed(0)}s`).join(' | ');
const topClicks = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${k} x${v}`).join(' | ');

const stOf = (P) => P.st || (P.st = {
  tiles: 0, chests: 0, skips: 0, tameAtt: 0, tameWin: 0, tameFirst: 0, tameZ: { 1: [0, 0], 2: [0, 0], 3: [0, 0] },
  fights: 0, fightWins: 0, fightFirst: 0, cards: 0, casts: {}, pvpAtt: 0, pvpWon: 0, pvpDef: 0, pvpPeace: 0,
  lifeLost: 0, deaths: 0, bossTurn: null, tilesAtBoss: null,
});
// Comportament după viețile rămase: „low" = jumătate din viețile maxime sau mai puțin, „high" = mai mult.
const LH_KEYS = ['resolve', 'skip', 'again', 'leave', 'pvp', 'peace'];
function bump(P, what) {
  const k = stOf(P), b = P.lives / maxLives(P) <= 0.5 ? 'low' : 'high';
  k.lh = k.lh || { low: {}, high: {} };
  k.lh[b][what] = (k.lh[b][what] || 0) + 1;
}
const zoneNow = (P) => (S.board.get(P.heroPos) || {}).zone || P.zoneReached || 1;
const who = (P) => ({ p: P.idx + 1, cls: P.classKey, char: P.ch.label, zone: zoneNow(P), turn: S.turn, lives: P.lives });
const sl = (c) => `${c.el} ${c.cost}m/${c.dmg}d`;
const tally = (list) => { const o = {}; list.forEach((x) => { o[x] = (o[x] || 0) + 1; }); return o; };
const tallyText = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${v}`).join(', ');
const topKey = (o) => { const e = Object.entries(o).sort((a, b) => b[1] - a[1]); return e.length ? e[0][0] : ''; };
const lhCols = (k) => {
  const o = {};
  for (const b of ['low', 'high']) for (const w of LH_KEYS) o[`${b}_${w}`] = ((k.lh || {})[b] || {})[w] || 0;
  return o;
};
function endReport(result) {
  if (!S || S.reported) return;
  S.reported = true;
  endHover(); closeModalStat();
  GAMES_END++;
  T('game_end', { result, mode: S.mode.name, size: SEL.size, players: S.n, turns: S.turn, duration_s: Math.round((Date.now() - S.t0) / 1000), bosses: S.bossesDefeated, bosses_needed: S.bossNeed, auto_end_turns: S.autoEnds || 0, clicks: Object.values(UI).reduce((a, b) => a + b, 0), button_clicks: topClicks(UI), hover: statText(HOV), reading: statText(READ) });
  S.players.forEach((P) => {
    const k = stOf(P), kept = tally(P.spells.map((c) => c.el));
    T('player_end', {
      p: P.idx + 1, cls: P.classKey, char: P.ch.label, result, won: P.trophies > 0, turns: S.turn, zone_reached: P.zoneReached,
      dice: playerDice(P).length, spells_kept: P.spells.length, spells: P.spells.map(sl), spells_by_el: tallyText(kept), fav_el_kept: topKey(kept),
      cast_by_el: tallyText(k.casts), fav_el_cast: topKey(k.casts), cards_cast: k.cards,
      pets: P.pets.map((x) => x.name), pet_count: P.pets.length, bonuses: P.bonuses.map(bonusName),
      tiles: k.tiles, chests: k.chests, skipped: k.skips, went_to_boss: k.bossTurn != null, boss_turn: k.bossTurn, tiles_before_boss: k.tilesAtBoss,
      tame_att: k.tameAtt, tame_win: k.tameWin, tame_first_try: k.tameFirst,
      tame_z1: k.tameZ[1].join('/'), tame_z2: k.tameZ[2].join('/'), tame_z3: k.tameZ[3].join('/'),
      fights: k.fights, fight_wins: k.fightWins, fight_first_try_wins: k.fightFirst,
      pvp_attacks: k.pvpAtt, pvp_won: k.pvpWon, pvp_defended: k.pvpDef, pvp_peace: k.pvpPeace,
      lives_lost: k.lifeLost, deaths: k.deaths, trophies: P.trophies,
      ...lhCols(k),
      think_avg_s: k.thinkN ? k.thinkSum / k.thinkN : '', think_max_s: k.thinkMax || '', turns_played: k.thinkN || 0,
    });
  });
}

const key = (r, c) => `${r},${c}`;
const parse = (k) => k.split(',').map(Number);
const $ = (id) => document.getElementById(id);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = rand(0, i); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
const tileById = (id) => TILES.find((t) => t.id === id);
const DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]]; // N E S V

let S = null; // starea jocului
// Boții de balans (tools/sim) pornesc jocul fără ecran: atunci nu desenăm nimic. În browser e mereu false.
// Și butonul Bots din consola ~ pornește jocul într-un iframe ascuns cu ?bots.
const HEADLESS = !!globalThis.__CD_HEADLESS || new URLSearchParams(location.search).has('bots');
const cp = () => S.players[S.cur]; // jucătorul curent
const handOf = (P) => P.hands[P.handZone]; // plăcile din mână (în modul Free, cele din zona aleasă)
const drawZone = (P) => P.handZone;
// Tab-urile de zonă (toate modurile): fiecare zonă are mâna ei de 3 tiles. În modurile cu hartă pe zone, mâna se schimbă
// singură după zona plăcii pe care stai (te întorci în zona 1 = mâna din zona 1). Poți apăsa tab-ul zonei următoare ca să iei tiles de acolo.
function syncHandZone(P) {
  if (S.mode.free) return;
  const c = S.board.get(P.heroPos);
  if (c && c.zone && c.zone !== P.handZone) { P.handZone = c.zone; P.selected = 0; }
  fillHand(P);
}
const zoneTabOpen = (P, z) => S.mode.free || ADM.place || z <= P.zoneReached + 1; // Admin Free place: every zone tab is open

// ---------- Bonusuri ----------
const BONUS = {
  hp: { icon: '❤️', name: 'Extra life', text: '+1 max life' },
  die: { icon: '🎲', name: 'Extra die', text: '+1 die 1 1 1 0 0 0' },
  gdie: { icon: '🎲', svg: '<svg class="ic-die" viewBox="0 0 24 24" width="1.1em" height="1.1em"><rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="#ffe9a8" stroke="#e8a91c" stroke-width="2.8"/><circle cx="8" cy="8" r="1.9" fill="#7a5200"/><circle cx="12" cy="12" r="1.9" fill="#7a5200"/><circle cx="16" cy="16" r="1.9" fill="#7a5200"/></svg>', name: 'Golden die', text: '+1 golden die 2 2 2 1 1 1' },
  move: { icon: '👟', name: 'Extra energy', text: '+1 energy per turn' },
  steps: { icon: '👣', name: 'Steps', text: 'extra steps every turn while you keep it (+1 common, +2 rare, +3 epic)' },
  fullhp: { icon: '🧪', name: 'Full HP potion', text: 'press Drink any time to heal to full life, then the card is discarded' },
  spellslot: { icon: '📜', name: 'Spell slots', text: 'extra spell slots while you keep it (+1 common, +2 rare, +3 epic)' },
  dmg: { icon: '⚔️', name: 'Damage', text: 'bonus on every roll (+1 zone 1, +2 zone 2, +3 zone 3)' },
  revive: { icon: '💫', name: 'Revive', text: 'when you lose all lives you get up with 1 life and do not skip a turn (used once)' },
  reroll: { icon: '🎲', svg: '<svg class="ic-reroll" viewBox="0 0 32 32" width="1.15em" height="1.15em"><defs><mask id="rr-cut"><rect width="32" height="32" fill="#fff"/><rect x="6.4" y="6.4" width="19.2" height="19.2" rx="4.4" fill="#000" transform="rotate(-12 16 16)"/></mask></defs><g mask="url(#rr-cut)" fill="#5ab0ff"><path d="M3.6 13.5 A12.6 12.6 0 0 1 25.6 6.6" fill="none" stroke="#5ab0ff" stroke-width="2.8" stroke-linecap="round"/><path d="M28.6 2.6 L27.9 10.6 L20.6 8.2 Z"/><path d="M28.4 18.5 A12.6 12.6 0 0 1 6.4 25.4" fill="none" stroke="#5ab0ff" stroke-width="2.8" stroke-linecap="round"/><path d="M3.4 29.4 L4.1 21.4 L11.4 23.8 Z"/></g><g transform="rotate(-12 16 16)"><rect x="8.2" y="8.2" width="15.6" height="15.6" rx="3.4" fill="#fff" stroke="#3a2a1a" stroke-width="1.3"/><g fill="#3a2a1a"><circle cx="11.9" cy="11.9" r="1.6"/><circle cx="16" cy="16" r="1.6"/><circle cx="20.1" cy="20.1" r="1.6"/></g></g></svg>', name: 'Taming reroll', text: 'when taming fails, roll all dice again once (every tame, the card stays)' },
  flat: { icon: '🗡️', name: 'Flat damage', text: '+1 on every roll and spell fight, in every zone' },
  shield: { icon: '🛡️', name: 'Shield', text: 'blocks the next 3 fights you lose: no life lost (3x, each block uses 1)' },
};
const RARITY = {
  common: { name: 'COMMON', color: '#c5cbd3' }, rare: { name: 'RARE', color: '#4a8cff' },
  epic: { name: 'EPIC', color: '#b266ff' }, legendary: { name: 'LEGENDARY', color: '#ffb81c' },
};
// 30 Dec (Tudor, v1.45): pachetul de cufere depinde de câți jucători sunt. Pe jucător: fiecare carte comună x4,
// fiecare rară x3, fiecare epică x2, fiecare legendară x1 (35 de cărți pe jucător, 2 jucători = 70).
// Spell slots și Steps există pe 3 rarități: +1 comun, +2 rar, +3 epic (val).
// w = cărți pe jucător; șansa unei cărți e aceeași oricâți jucători sunt (în prototip tragi cu înlocuire).
const CHEST_TABLE = [
  { w: 4, type: 'hp', r: 'common' }, { w: 4, type: 'spellslot', r: 'common', val: 1 }, { w: 4, type: 'steps', r: 'common', val: 1 },
  { w: 3, type: 'die', r: 'rare' }, { w: 3, type: 'spellslot', r: 'rare', val: 2 }, { w: 3, type: 'steps', r: 'rare', val: 2 },
  { w: 2, type: 'move', r: 'epic' }, { w: 2, type: 'fullhp', r: 'epic' }, { w: 2, type: 'spellslot', r: 'epic', val: 3 },
  { w: 2, type: 'steps', r: 'epic', val: 3 }, { w: 2, type: 'flat', r: 'epic' },
  { w: 1, type: 'revive', r: 'legendary' }, { w: 1, type: 'dmg', r: 'legendary' },
  { w: 1, type: 'reroll', r: 'legendary' }, { w: 1, type: 'shield', r: 'legendary' },
  { w: 1, type: 'gdie', r: 'legendary' },
];
const CHEST_TOTAL = CHEST_TABLE.reduce((a, e) => a + e.w, 0);
const SHIELD_CHARGES = 3; // 22 Dec: scutul are 3 bariere (3x), fiecare luptă pierdută consumă una
const bonusName = (b) => `${BONUS[b.type].name}${b.val ? ' +' + b.val : ''}${b.type === 'reroll' ? ' 1x' : ''}${b.type === 'shield' ? ` ${b.charges ?? SHIELD_CHARGES}x` : ''}`;
const bonusLabel = (b) => `${BONUS[b.type].icon} ${bonusName(b)}`;
const shLeft = (P) => { const b = P.bonuses.find((x) => x.type === 'shield'); return b ? b.charges ?? SHIELD_CHARGES : 0; };
const count = (P, type) => P.bonuses.filter((b) => b.type === type).length;
const petPass = (P, k) => P.pets.filter((p) => p.passive === k).length; // 30 Dec: pasivele de la monștrii atipici
const maxLives = (P) => P.cls.lives + count(P, 'hp');
const movesPerTurn = (P) => P.cls.moves + count(P, 'move') + petPass(P, 'energy');
// Admin Easy fights: în mână ai doar cele 7 vrăji de admin, deci 7 locuri.
const pw = (P) => POWERS[P.ch && P.ch.name] || {}; // puterea personajului (27 Dec)
const baseSlots = (P) => pw(P).spellSlots || SPELL_SLOTS;
const baseSteps = (P) => pw(P).steps || STEPS;
const spellCap = (P) => (ADM.easy && P.admStash ? 7 : 0) || baseSlots(P) + P.bonuses.filter((b) => b.type === 'spellslot').reduce((a, b) => a + b.val, 0) + petPass(P, 'slot');
const stepsPerTurn = (P) => baseSteps(P) + P.bonuses.filter((b) => b.type === 'steps').reduce((a, b) => a + (b.val || 2), 0) + petPass(P, 'step');
// Singurul dmg flat: cartea Damage (legendară, +1/+2/+3 după zonă) și cărțile +1 flat (epice). Se adună.
const dmgBonus = (P) => P.bonuses.filter((b) => b.type === 'dmg' || b.type === 'flat').reduce((a, b) => a + b.val, 0);

// ---------- Ecranul de alegere ----------
const SEL = { n: 1, slots: [null], mode: 'rings', start: 'middle', size: 'physical', samples: {}, turnSec: 45, botLevel: 'smart' };
// Modul ales, cu mărimea aleasă (hărțile Casual au Physical 13 x 13 sau Digital, mai mare).
const modeFor = (id) => (SEL.size === 'digital' && DIGITAL_MODES[id] ? DIGITAL_MODES[id] : MODES[id]);
// Co-op online (vezi mai jos, „Co-op online”).
const ONL = { on: false, role: null, my: 0, seats: [null, null, null, null], playing: false, names: [], status: '' };
const isGuest = () => ONL.on && ONL.role === 'guest';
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
    // jos P1 roșu, stânga P2 albastru, sus P3 verde, dreapta P4 portocaliu
    const sd = [[COLORS[0], 'to top'], [COLORS[1], 'to right'], [COLORS[2], 'to bottom'], [COLORS[3], 'to left']];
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
      const dots = { '8,6': COLORS[0], '6,4': COLORS[1], '4,6': COLORS[2], '6,8': COLORS[3] };
      const dot = dots[`${r},${c}`] ? `<b class="st" style="background:${dots[`${r},${c}`]}"></b>` : '';
      cells.push(`<i style="${st}">${dot}</i>`);
    }
    return `<div class="mini" style="grid-template-columns:repeat(${N},1fr);grid-template-rows:repeat(${N},1fr)">${cells.join('')}</div>`;
  }
  // Modul Random: un exemplu generat (se schimbă la fiecare joc). Celelalte au hartă fixă.
  let N = m.N, zoneAt = m.zoneAt, starts4 = m.starts, boss = m.bossAt;
  if (m.random) {
    // 24 Dec: desenul folosește seed-ul și numărul de jucători ales, deci e exact harta care pornește la Start.
    if (SEL.seed == null) SEL.seed = newSeed();
    const sk = `${SEL.n},${SEL.start},${SEL.seed}`;
    const smp = (SEL.samples[sk] = SEL.samples[sk] || genRandomMap(SEL.n, SEL.start, SEL.seed));
    zoneAt = (r, c) => smp.zones[r][c]; starts4 = smp.starts; boss = smp.boss;
  } else if (m.startsFor) starts4 = m.startsFor(4);
  const cells = []; // desenul are mereu aceeași mărime (vezi .mini în style.css)
  const starts = new Map(starts4.map((s, i) => [`${s.r},${s.c}`, COLORS[i]]));
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const k = `${r},${c}`;
    let inner = '';
    if (boss && r === boss.r && c === boss.c) inner = '<b class="dr">D</b>';
    else if (starts.has(k)) inner = `<b class="st" style="background:${starts.get(k)}"></b>`;
    cells.push(`<i style="background:${ZONE_COL[zoneAt(r, c)]}">${inner}</i>`);
  }
  return `<div class="mini" style="grid-template-columns:repeat(${N},1fr);grid-template-rows:repeat(${N},1fr)">${cells.join('')}</div>`;
}

function renderSelect() {
  // Online: nu redesenăm cât timp jucătorul își scrie numele (s-ar pierde caseta); redesenăm la ieșirea din ea.
  const ae = document.activeElement;
  if (ONL.on && ae && ae.classList && ae.classList.contains('nm-in')) { ONL.dirty = true; return; }
  ONL.dirty = false;
  const mr = $('mode-row');
  mr.innerHTML = '';
  document.querySelectorAll('.start-row').forEach((e) => e.remove());
  // Un singur rând: Casual Games (Square, Diamond, Band) | linie galbenă | Competitive (Random, Free for all).
  const mkGroup = (title) => {
    const grp = document.createElement('div');
    grp.className = 'mode-group';
    grp.innerHTML = `<div class="mode-group-title">${title}</div><div class="mode-line"></div>`;
    return grp;
  };
  const groups = [mkGroup('Casual Games'), mkGroup('Competitive'), mkGroup('Demo Test')]; // DEMO TEST: 3rd group
  const sep = document.createElement('div');
  sep.className = 'mode-sep';
  const sep2 = document.createElement('div');
  sep2.className = 'mode-sep';
  mr.append(groups[0], sep, groups[1], sep2, groups[2]);
  Object.values(MODES).forEach((m, i) => {
    const b = document.createElement('button');
    b.className = 'mode-btn' + (m.id === SEL.mode ? ' active' : '');
    b.innerHTML = `${miniMap(modeFor(m.id))}<span class="mname">${m.short}</span>`;
    b.onclick = () => { if (isGuest()) return; SEL.mode = m.id; if (m.random) SEL.seed = newSeed(); renderSelect(); };
    if (isGuest()) b.classList.add('net-locked');
    groups[m.demo ? 2 : i < 3 ? 0 : 1].querySelector('.mode-line').appendChild(b);
  });
  // Rândul de sub hărți apare mereu (ascuns la Free for all), ca textul și butonul Start să nu se mute.
  // Casual: mărimea hărții (Physical / Digital). Random: de unde pornesc jucătorii.
  {
    const cur = MODES[SEL.mode];
    const sr = document.createElement('div');
    sr.className = 'start-row' + (cur.random || cur.casual ? '' : ' ghost');
    const opts = cur.casual
      ? { label: 'Size:', key: 'size', list: [['physical', 'Physical board game'], ['digital', 'Digital']] }
      : { label: 'Start:', key: 'start', list: [['middle', 'Middle of the side'], ['corner', 'Corner'], ['random', 'Random']] };
    sr.innerHTML = `<span>${opts.label}</span>`;
    opts.list.forEach(([k, label]) => {
      const b = document.createElement('button');
      b.className = 'start-btn' + (SEL[opts.key] === k ? ' active' : '');
      b.textContent = label;
      b.onclick = () => { if (isGuest()) return; SEL[opts.key] = k; if (opts.key === 'start') SEL.seed = newSeed(); renderSelect(); };
      if (isGuest()) b.classList.add('net-locked');
      sr.appendChild(b);
    });
    mr.parentNode.insertBefore(sr, $('mode-desc'));
  }
  $('mode-desc').textContent = modeFor(SEL.mode).desc.replace(/ (\S+) (\S+)$/, '\u00a0$1\u00a0$2');
  const cr = $('count-row');
  cr.innerHTML = '<span>Players</span>';
  for (let i = 1; i <= 4; i++) {
    const b = document.createElement('button');
    b.textContent = i;
    b.className = 'count-btn' + (i === SEL.n ? ' active' : '');
    b.onclick = () => {
      if (isGuest()) return;
      // Online: alegerile celor care rămân în joc se păstrează când gazda schimbă numărul de jucători.
      if (ONL.on) SEL.slots = Array.from({ length: i }, (_, j) => SEL.slots[j] || null); else { SEL.n = i; resetSlots(); }
      SEL.n = i; renderSelect();
    };
    if (isGuest()) b.classList.add('net-locked');
    cr.appendChild(b);
  }
  // Online: fiecare își alege doar eroul lui (gazda = P1, invitații = P2-P4, după ordinea în care au intrat).
  const my = ONL.on ? ONL.my : -1;
  const k = ONL.on ? (my < SEL.n && !SEL.slots[my] ? my + 1 : 0) : SEL.slots.indexOf(null) + 1;
  // Online (23 Dec): gata de Start când toți cei intrați (și boții) au erou; locurile goale nu mai țin pe loc.
  const full = ONL.on ? (isGuest() ? !SEL.slots.includes(null) : [...Array(SEL.n).keys()].every((i) => !seatTaken(i) || SEL.slots[i])) : k === 0;
  $('select-title').textContent = ONL.on
    ? (my >= SEL.n ? 'The host picked fewer players. Wait for a free seat.' : SEL.slots[my] ? (full ? (isGuest() ? 'Ready, waiting for the host.' : 'Ready, press Start.') : 'Ready, waiting for the other players.') : 'Choose your character.')
    : full ? 'Ready, press Start.'
      : (SEL.n === 1 ? 'Choose your character.' : `Player ${k} of ${SEL.n}: choose your character.`);
  document.querySelector('#select-screen .mode-title').textContent = isGuest() ? 'Map (the host chooses)' : 'Choose the map';
  const sb = $('start-btn');
  sb.classList.toggle('net-wait', isGuest());
  if (isGuest()) { sb.disabled = true; sb.textContent = 'Waiting for the host…'; } else { sb.disabled = !full; sb.textContent = 'Start'; }
  sb.onclick = () => { if (isGuest()) return; SEL.useSeed = true; SEL.seedN = SEL.n; if (ONL.on) onlineStart(); else { startGame(SEL.slots, SEL.mode, SEL.start); if (S && S.n > 1 && !S.mode.free) { focusOn(cp()); render(); } } SEL.useSeed = false; };
  renderLobby(); // și când ieși din online: atunci se ascunde
  const list = $('class-list');
  list.innerHTML = '';
  for (const [ck, cls] of Object.entries(CLASSES)) {
    const col = document.createElement('div');
    col.className = 'class-col';
    col.innerHTML = `<h2>Class ${ck}</h2>
      <div class="class-stats">${cls.lives} lives · ${cls.moves} energy per turn · ${STEPS} steps<br>Dice: ${groupDice(cls.dice).map((t) => `<span class="die-chip">${t}</span>`).join(' ')}</div>
      <div class="class-cards"></div>`;
    const cards = col.querySelector('.class-cards');
    for (const [ci, ch] of cls.characters.entries()) {
      const idx = Object.keys(CLASSES).indexOf(ck) * 2 + ci; // 0-2 Female, 3-5 Male
      const slot = SEL.slots.findIndex((p) => p && p.ch === ch);
      const taken = slot >= 0 ? SEL.slots[slot] : null;
      const takenByOther = ONL.on ? (taken ? slot !== my : !k) : !taken && full;
      const mineHere = !ONL.on || (taken && slot === my);
      let gender = taken ? taken.gender : (idx < 3 ? 'female' : 'male');
      const card = document.createElement('div');
      card.className = 'char-card' + (taken ? ' chosen' : '');
      if (taken) card.style.setProperty('--pc', COLORS[slot]);
      const draw = () => {
        card.innerHTML = `<img src="assets/characters/${ch[gender]}" alt="${ch.label}">
          ${taken && mineHere ? '<div class="name name-edit"><span class="nl">Name:</span><input class="nm-in" maxlength="12" spellcheck="false" title="Click to change the name (max 12 characters)"></div>' : `<div class="name">${ch.label}</div>`}
          <div class="power" title="${(POWERS[ch.name] || {}).text || ''}">${(POWERS[ch.name] || {}).text || ''}</div>
          <div class="row2">
            <button class="g f ${gender === 'female' ? 'active' : ''}" data-g="female">Female</button>
            <button class="g m ${gender === 'male' ? 'active' : ''}" data-g="male">Male</button>
          </div>
          <button class="choose${taken ? ' mine' : ''}" ${takenByOther ? 'disabled' : ''} ${taken ? `style="background:${COLORS[slot]}"` : ''}>${taken ? 'P' + (slot + 1) : 'Choose'}</button>`;
        // Numele jucătorului: apare după ce alegi eroul, implicit numele eroului, max 12 caractere. Se schimbă cu un click în casetă.
        const inp = card.querySelector('.nm-in');
        if (inp) {
          // Lățimea casetei: 12 litere dintre cele mai late (W) + loc de 2 caractere în stânga și în dreapta, calculat cu fontul real.
          // Dacă nu încape pe rând (lângă „Name:”), se micșorează puțin litera, până la 11 px.
          const fit = () => {
            const row = inp.parentElement, lab = row.querySelector('.nl');
            const cx = document.createElement('canvas').getContext('2d');
            const need = (px) => { cx.font = `600 ${px}px ${getComputedStyle(inp).fontFamily}`; return Math.ceil(cx.measureText('W'.repeat(12)).width + 4 * cx.measureText('0').width + 4); };
            const avail = Math.floor(row.clientWidth - lab.offsetWidth - 5);
            let px = 14;
            while (px > 11 && need(px) > avail) px--;
            inp.style.fontSize = px + 'px';
            inp.style.width = Math.min(need(px), avail) + 'px';
          };
          if (card.isConnected) fit(); else card._fit = fit;
          inp.value = taken.name != null ? taken.name : ch.label;
          inp.onclick = (e) => e.stopPropagation();
          inp.oninput = () => { const v = inp.value.replace(/[<>&"'`]/g, '').slice(0, 12); if (v !== inp.value) inp.value = v; taken.name = v; onlinePick(); };
          inp.onkeydown = (e) => { if (e.key === 'Enter') inp.blur(); };
          inp.onblur = () => { if (!inp.value.trim()) { inp.value = ch.label; taken.name = ch.label; onlinePick(); } if (ONL.dirty) setTimeout(renderSelect, 0); };
        }
        card.querySelectorAll('.g').forEach((b) => {
          b.onclick = () => {
            if (taken && !mineHere) return; // eroul altui jucător (online)
            gender = b.dataset.g;
            if (taken) { taken.gender = gender; onlinePick(); }
            draw();
          };
        });
        card.querySelector('.choose').onclick = () => {
          if (ONL.on) {
            if (taken && slot !== my) return;
            if (taken) SEL.slots[my] = null;
            else if (my < SEL.n) SEL.slots[my] = { classKey: ck, ch, gender };
            onlinePick(); renderSelect(); return;
          }
          if (taken) SEL.slots[slot] = null;
          else if (!full) SEL.slots[k - 1] = { classKey: ck, ch, gender };
          renderSelect();
        };
      };
      draw();
      cards.appendChild(card);
    }
    list.appendChild(col);
    col.querySelectorAll('.char-card').forEach((cc) => { if (cc._fit) cc._fit(); }); // măsurăm abia acum, când cărțile sunt în pagină
  }
}

// ---------- Începutul jocului ----------
// Tutorialul (src/tutorial.js) pornește un meci normal, cu câteva lucruri aranjate dinainte (S.tut).
let TUT_NEXT = null;
function startGame(picks, modeId, startKind = 'middle') {
  // 22 Dec: fiecare meci nou pornește cu consola de admin resetată (nimic activ din meciul trecut).
  ADM.tele = false; ADM.easy = false; ADM.die20 = false; ADM.luck = false; ADM.place = false; ADM.tp = false;
  if (ADM.pause) setPause(false);
  const mode = modeFor(modeId);
  const n = picks.length;
  const sides = SIDE_ORDER[n];
  S = {
    mode, n, N: mode.N, cur: 0, turn: 1, over: false, view: 'table', setup: false, setupKind: null,
    board: new Map(), arrows: new Map(), zoomSz: null, pan: { x: 0, y: 0 }, curSz: 0, bossPos: null, zones: null, starts: null,
    bossNeed: Math.max(1, n - 1), bossesDefeated: 0, // 19 Dec: în toate modurile câștigă jucători - 1 (2 → 1, 3 → 2, 4 → 3)
    bossesToDraw: n + 2, bossBag: [], timer: null, decks: {}, // 24 Dec: Free for all are jucători + 2 bossi (mai ușor de găsit)
    players: picks.map((p, i) => {
      const cls = CLASSES[p.classKey];
      return {
        idx: i, classKey: p.classKey, cls, ch: p.ch, gender: p.gender, name: ((p.name || '').trim() || p.ch.label).slice(0, 12),
        color: COLORS[i], side: mode.free ? sides[i] : null,
        img: `assets/characters/${p.ch[p.gender]}`,
        lives: cls.lives, pets: [], bonuses: [], petCap: BASE_PET_SLOTS, bonusCap: BASE_BONUS_SLOTS,
        spells: [], trophies: 0,
        hands: { 1: [], 2: [], 3: [] }, handZone: 1, selected: 0, zoneReached: 1,
        movesLeft: cls.moves, stepsLeft: (POWERS[p.ch.name] || {}).steps || STEPS, cooldown: 0, heroPos: null, startPos: null, forced: null, arrowDir: null,
        retrace: false, pending: null, rotating: null,
      };
    }),
  };
  S.tut = TUT_NEXT; TUT_NEXT = null;
  // Mărimea pachetelor: 60 / 40 / 30 peste tot, doar Random (hartă 24 x 24) are pachete mai mari.
  for (const z of [1, 2, 3]) { const sz = (mode.decks && mode.decks[z]) || DECKS[z].size; S.decks[z] = { total: sz, cards: buildDeck(z, sz) }; }
  if (mode.random) {
    // doar butonul Start folosește harta din desen (online: cu numărul de jucători din desen, apoi primele n starturi)
    const gen = SEL.useSeed ? genRandomMap(Math.max(n, SEL.seedN || n), startKind, SEL.seed) : genRandomMap(n, startKind);
    gen.starts = gen.starts.slice(0, n);
    S.zones = gen.zones; S.starts = gen.starts; S.bossPos = key(gen.boss.r, gen.boss.c);
  } else if (!mode.free) {
    S.starts = mode.startsFor ? mode.startsFor(n) : mode.starts;
    S.bossPos = key(mode.bossAt.r, mode.bossAt.c);
  }
  if (mode.free) setupFreeBoard(); else setupGridBoard();
  S.players.forEach((P) => fillHand(P));
  // Fiecare jucător începe cu 3 vrăji la întâmplare din pachetul zonei 1.
  S.spellDecks = {};
  S.players.forEach((P) => { for (let i = 0; i < START_SPELLS; i++) P.spells.push(drawSpell(1)); });
  // Warrior pornește cu 1 pet din zona 1 (îi ocupă un loc de pet).
  S.players.forEach((P) => { for (let i = 0; i < (pw(P).startPet || 0); i++) { const b = pick(MONSTERS[1]); P.pets.push({ key: b.key, name: b.name, zone: 1 }); } });
  S.t0 = Date.now(); GAMES++; newGameId();
  const menuClicks = topClicks(MENU_UI); MENU_UI = {}; UI = {}; HOV = {}; READ = {};
  T('game_start', {
    mode: mode.name, size: mode.free ? '' : SEL.size, start: startKind, players: n, classes: picks.map((x) => x.classKey), chars: picks.map((x) => x.ch.label),
    screen: `${innerWidth}x${innerHeight}`, menu_clicks: menuClicks,
    start_spells: S.players.map((P) => `P${P.idx + 1}: ${P.spells.map(sl).join(' | ')}`),
  });
  $('select-screen').classList.add('hidden');
  $('game-screen').classList.remove('hidden');
  $('log').innerHTML = '';
  log(`${mode.name} map. ` + (n === 1 ? `You are ${((picks[0].name || '').trim() || picks[0].ch.label)}.` : `${n} players.`));
  if (mode.free) { S.setup = true; log('Turn 0: each player places an arrow next to the square.'); }
  render();
  if (!mode.free) showTurnModal();
}

function setupGridBoard() {
  // Dragonul stă în centrul hărții, cu drumul spre sud.
  S.board.set(S.bossPos, { id: '6.11', rot: 0, roads: [1, 1, 1, 1], zone: 3, special: 'boss', owner: -1 }); // 4 drumuri (21 Dec)
  S.players.forEach((P, i) => {
    const st = S.starts[i];
    const t = tileById(st.tile);
    S.board.set(key(st.r, st.c), { id: t.id, rot: st.rot, roads: rotate(t.roads, st.rot), zone: 1, owner: i });
    P.heroPos = key(st.r, st.c);
    P.startPos = P.heroPos;
  });
}

// Modul Free: pătrat 3x3 în mijloc (drumuri deschise pe toate părțile).
function setupFreeBoard() {
  for (let r = FREE_C - 1; r <= FREE_C + 1; r++) {
    for (let c = FREE_C - 1; c <= FREE_C + 1; c++) {
      S.board.set(key(r, c), { id: null, rot: 0, roads: [1, 1, 1, 1], zone: 1, special: 'plaza', owner: -1 });
    }
  }
  S.players.forEach((P) => { P.heroPos = key(...SIDES[P.side].edge[1]); P.startPos = P.heroPos; });
  refillBossBag();
}

// ---------- Tura 0 (modul Free): săgețile ----------
// Fiecare jucător are 3 săgeți gri: înainte, stânga, dreapta. Alege una și un loc lângă pătratul 3x3.
// Locul săgeții = unde pune prima lui placă. Direcția săgeții = încotro trebuie să iasă drumul acelei plăci.
const ARROWS = {
  forward: { label: 'Forward', turn: 0 },
  left: { label: 'Left', turn: 3 },
  right: { label: 'Right', turn: 1 },
};
// Cine primește săgeata pusă de jucătorul i: roșu (P1) pune pe latura portocalie (P4), P2 pe a lui P1, etc.
// Cu un singur jucător, își pune săgeata pe propria latură.
const takerOf = (giver) => S.players[(giver + S.n - 1) % S.n];
// Direcția „afară” (0 N, 1 E, 2 S, 3 V) a unui loc de lângă pătrat, sau -1 dacă nu e lângă pătrat.
function outDirOf(r, c) {
  const dr = r - FREE_C, dc = c - FREE_C;
  if (dr === 2 && Math.abs(dc) <= 1) return 2;
  if (dr === -2 && Math.abs(dc) <= 1) return 0;
  if (dc === 2 && Math.abs(dr) <= 1) return 1;
  if (dc === -2 && Math.abs(dr) <= 1) return 3;
  return -1;
}
// Locul unde pică prima placă: din săgeată, un pas în direcția în care arată (nu peste săgeată).
const arrowTarget = (r, c, kind) => { const d = arrowDirFor(kind, outDirOf(r, c)); return [r + DIRS[d][0], c + DIRS[d][1]]; };
// Cele 3 locuri de pe latura jucătorului care primește săgeata.
function arrowCells(taker = takerOf(cp().idx)) {
  const side = SIDES[taker.side];
  const used = new Set([...S.arrows.keys(), ...[...S.arrows.values()].map((a) => a.target)]);
  return side.edge.map(([r, c]) => key(r + side.out[0], c + side.out[1]))
    .filter((k) => !used.has(k) && !(S.setupKind && used.has(key(...arrowTarget(...parse(k), S.setupKind)))));
}
const arrowDirFor = (kind, out) => (out + ARROWS[kind].turn) % 4;

function placeArrow(k) {
  if (!S.setup || !S.setupKind || !arrowCells().includes(k)) return;
  const G = cp(), T = takerOf(G.idx);
  const [r, c] = parse(k);
  const out = outDirOf(r, c);
  const dir = arrowDirFor(S.setupKind, out);
  const target = key(r + DIRS[dir][0], c + DIRS[dir][1]);
  S.arrows.set(k, { dir, p: T.idx, target });
  T.forced = target; // prima placă a lui T pică pe locul din fața săgeții
  T.arrowDir = dir;
  T.heroPos = key(r - DIRS[out][0], c - DIRS[out][1]); // T stă pe marginea pătratului, lângă săgeată
  T.startPos = T.heroPos;
  log(`Player ${G.idx + 1} placed a ${ARROWS[S.setupKind].label.toLowerCase()} arrow for Player ${T.idx + 1}.`);
  S.setupKind = null;
  if (S.cur + 1 < S.n) { S.cur++; render(); return; }
  S.cur = 0;
  S.setup = false;
  render();
  showTurnModal();
}

// ---------- Pachetele de tiles ----------
function refillBossBag() {
  const k = S.bossesToDraw;
  S.bossBag = shuffle([...Array(k).fill('boss'), ...Array(k * 4).fill('tile')]);
}

// Un pachet: n cărți trase după cât de des apare fiecare formă de drum.
function buildDeck(z, n) {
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
  const deck = [];
  for (let i = 0; i < n; i++) {
    let x = Math.random() * total;
    deck.push((pool.find((t) => (x -= weightOf(t)) <= 0) || pool[0]).id);
  }
  return shuffle(deck);
}

function drawTile(P, z = drawZone(P)) {
  if (S.mode.free && z === 3 && S.bossesToDraw > 0) {
    if (!S.bossBag.length) refillBossBag();
    if (S.bossBag.pop() === 'boss') {
      S.bossesToDraw--;
      log('You drew a boss tile!');
      return { id: '6.10', rot: rand(0, 3) };
    }
  }
  const d = S.decks[z];
  if (!d.cards.length) {
    d.cards = buildDeck(z, d.total);
    log(`The ${DECKS[z].name} deck was empty and got reshuffled.`);
  }
  return { id: d.cards.pop(), rot: rand(0, 3) };
}

// Dă înapoi în pachet o placă (când o arunci); bossul se întoarce în grămada lui.
function returnTile(h) {
  if (h.id === '6.10') { S.bossesToDraw++; S.bossBag.splice(rand(0, S.bossBag.length), 0, 'boss'); }
}

function fillHand(P) {
  const hand = handOf(P);
  while (hand.length < HAND_SIZE) hand.push(drawTile(P));
}

const handRoads = (h) => rotate(tileById(h.id).roads, h.rot);
// Zona unui loc de pe hartă (modul Random are zone generate la începutul jocului).
const zoneOf = (r, c) => (S.zones ? S.zones[r][c] : S.mode.zoneAt(r, c));
const inBounds = (r, c) => r >= 0 && c >= 0 && r < S.N && c < S.N;

// Regula nouă (10 Dec): o placă trebuie să se lege prin cel puțin 1 drum (de placa pe care stai).
// Ceilalți vecini nu mai trebuie să se potrivească.
// Săgeata e doar un semn: o placă poate fi pusă și pe locul ei mai târziu (altfel ai putea rămâne blocat la start).
const isFree = (r, c) => !S.board.has(key(r, c));
function fitsAt(roads, r, c) {
  return inBounds(r, c) && isFree(r, c);
}

// Pui o placă doar lângă placa pe care stai, pe drumul ei. Prima placă din modul Free stă pe săgeată.
function candidateCells(P) {
  P.emergency = false;
  if (P.forced) return [parse(P.forced)];
  const hero = S.board.get(P.heroPos);
  const [hr, hc] = parse(P.heroPos);
  const out = [];
  DIRS.forEach(([dr, dc], d) => { if (hero.roads[d] && inBounds(hr + dr, hc + dc)) out.push([hr + dr, hc + dc]); });
  if (out.some(([r, c]) => isFree(r, c)) || retraceTargets(P).length || P.heroPos !== P.startPos) return out;
  // Blocat de tot (drumurile tale s-au închis într-un cerc): spargi zidul, pui lângă orice placă a ta.
  const em = new Set();
  for (const [k, cell] of S.board) {
    if (cell.owner !== P.idx) continue;
    const [r, c] = parse(k);
    DIRS.forEach(([dr, dc]) => { if (inBounds(r + dr, c + dc) && isFree(r + dr, c + dc)) em.add(key(r + dr, c + dc)); });
  }
  P.emergency = true;
  return [...em].map(parse);
}

function fitsFor(P, roads, r, c) {
  if (!fitsAt(roads, r, c)) return false;
  // Prima placă din modul Free: drumul ei trebuie să se întoarcă spre săgeată.
  if (P.forced) return roads[(P.arrowDir + 2) % 4] === 1;
  return hasLinkToHero(P, roads, r, c);
}

// Locurile din jurul plăcii pe care stai (și cele unde poți pune): le arătăm toate, roșu = nu intră.
function aroundCells(P) {
  const out = new Map(candidateCells(P).map(([r, c]) => [key(r, c), [r, c]]));
  if (!P.forced) {
    const [hr, hc] = parse(P.heroPos);
    DIRS.forEach(([dr, dc]) => { if (inBounds(hr + dr, hc + dc) && isFree(hr + dr, hc + dc)) out.set(key(hr + dr, hc + dc), [hr + dr, hc + dc]); });
  }
  return [...out.values()].filter(([r, c]) => isFree(r, c));
}

// Regula (21 Dec, înlocuiește regula din 20 Dec): o placă se pune DOAR pe zona ei (zona 1 pe verde, 2 pe albastru, 3 pe mov),
// în toate modurile în afară de Free for all.
const zoneOk = (h, r, c) => S.mode.free || zoneOf(r, c) === tileById(h.id).zone;
// Admin Free place (consola ~): orice loc liber de pe hartă, fără drum spre erou; doar regula de zonă rămâne.
function adminFreeCells() {
  const out = [];
  for (let r = 0; r < S.N; r++) for (let c = 0; c < S.N; c++) if (isFree(r, c)) out.push([r, c]);
  return out;
}
function validCells(h, P = cp()) {
  if (ADM.place) return adminFreeCells().filter(([r, c]) => zoneOk(h, r, c)).map(([r, c]) => key(r, c));
  const roads = handRoads(h);
  return candidateCells(P).filter(([r, c]) => fitsFor(P, roads, r, c) && zoneOk(h, r, c)).map(([r, c]) => key(r, c));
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

// Poți pune vreo placă? Cu regula de zonă (21 Dec) ne uităm la mâinile tuturor zonelor deschise:
// o mână goală (tab neatins încă) contează ca posibilă dacă există un loc liber de zona ei.
function anyMovePossible(P, hand = null) {
  const cells = candidateCells(P);
  const fitsHand = (hd) => hd.some((h) => [0, 1, 2, 3].some((rot) => {
    const roads = rotate(tileById(h.id).roads, rot);
    return cells.some(([r, c]) => fitsFor(P, roads, r, c) && zoneOk(h, r, c));
  }));
  if (hand) return fitsHand(hand);
  if (S.mode.free) return fitsHand(handOf(P));
  return [1, 2, 3].some((z) => zoneTabOpen(P, z) && (P.hands[z].length ? fitsHand(P.hands[z]) : cells.some(([r, c]) => zoneOf(r, c) === z)));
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

// La fel ca canPlace, dar fără să ceară energie (rotirea gratis a Fairy).
const canActFree = (P) => !S.over && !S.setup && !P.pending && !P.rotating && P.meet == null;
const canPlace = (P) => !S.over && !S.setup && (ADM.place || (P.movesLeft > 0 && !P.pending)) && !P.rotating && P.meet == null; // 25 Dec: meet = 0 (Player 1) era „fals” și lăsa jocul să meargă mai departe cu oferta de luptă deschisă

function placeTile(r, c) {
  const P = cp();
  if (!canPlace(P)) return;
  const hand = handOf(P);
  const h = hand[P.selected];
  if (!h || !validCells(h).includes(key(r, c))) return;
  const roads = handRoads(h);
  let art, zone;
  if (S.mode.free) { const t = tileById(h.id); art = { id: t.id, rot: h.rot, special: t.special }; zone = t.zone; }
  else { zone = zoneOf(r, c); art = artFor(h, zone); }
  const k = key(r, c);
  S.board.set(k, { id: art.id, rot: art.rot, roads, zone, special: art.special, owner: P.idx });
  (S.fxCells = S.fxCells || []).push({ k, kind: 'place' });
  // Admin Free place: the tile goes down empty, the hero stays where he is and no energy is used.
  if (ADM.place) {
    hand.splice(P.selected, 1);
    hand.push(drawTile(P));
    P.selected = Math.min(P.selected, hand.length - 1);
    fillHand(P); // 27 Dec: the zone tab you picked stays (no jump back to the hero's zone)
    render();
    return;
  }
    P.heroPos = k;
  P.forced = null;
  P.arrowDir = null;
  P.retrace = false;
  // Pașii rămân pe toată tura: dacă mai ai energy, poți merge iar înainte de următoarea placă.
  P.walkDone = false;
  if (zone > P.zoneReached) {
    P.zoneReached = zone;
    T('zone_change', { ...who(P), to: zone, tiles: stOf(P).tiles });
    log(`You entered zone ${zone}: ${ZONE_NAMES[zone]}! Monsters are stronger here.`);
  }
  stOf(P).tiles++;
  hand.splice(P.selected, 1);
  hand.push(drawTile(P));
  P.selected = Math.min(P.selected, hand.length - 1);
  syncHandZone(P);
  // Ce e pe placă: se vede pe hartă, iar jucătorul alege Fight / Explore sau Skip.
  let found = null;
  if (!S.mode.free) {
    for (let d = 0; d < 4; d++) {
      const nk = key(r + DIRS[d][0], c + DIRS[d][1]);
      if (roads[d] && nk === S.bossPos && !S.board.get(nk).defeated) found = { type: 'boss', bk: nk };
    }
  }
  if (!found) found = contentOf(k, art.special);
  if (found.type === 'none') {
    log('The tile is quiet. Nothing to find here.');
    afterMove();
    return;
  }
  P.pending = { k, zone, ...found };
  if (found.type === 'monster') (S.fxCells = S.fxCells || []).push({ k, kind: 'fume' });
  log({ monster: 'A monster is on this tile!', chest: 'There is a chest on this tile!', heal: 'You found a place to rest!', boss: 'A boss is waiting!' }[found.type]);
  render();
}

// Ce găsești pe o placă nouă.
function contentOf(k, special) {
  if (special === 'boss') return { type: 'boss', bk: k };
  if (S.tut && S.tut.content && S.tut.content.length) return S.tut.content.shift(); // tutorialul: ce găsești, ales dinainte
  if (special === 'heal') return { type: 'heal', where: 'a friendly castle' };
  if (special === 'chest') return { type: 'chest' };
  const deadEnd = shapeOf(S.board.get(k).roads) === '1';
  const x = Math.random();
  // Procente (Tudor, 16 Dec; 30 Dec v1.44: mai puține cufere, jocul mai greu). Fundătură (risc/recompensă): 65% monstru, 35% cufăr.
  // Restul: 75% monstru, 10% cufăr, 3% altar HP, 12% gol.
  if (deadEnd) return x < 0.65 ? { type: 'monster' } : { type: 'chest' };
  if (x < 0.75) return { type: 'monster' };
  if (x < 0.85) return { type: 'chest' };
  if (x < 0.88) return { type: 'heal', where: 'a fountain of living water' };
  return { type: 'none' };
}

// Pasul 2 al turei: rezolvi ce e pe placă (Fight / Explore / Rest) sau treci peste (Skip).
function resolvePending() {
  const P = cp();
  const p = P.pending;
  if (!p) return;
  bump(P, 'resolve');
  T('resolve', { ...who(P), what: p.type });
  if (p.type === 'monster') { const c = S.board.get(p.k || P.heroPos); const m0 = c && c.wild && c.wild.m; if (c) c.wild = null; return meetMonster(p.zone, m0); }
  if (p.type === 'chest') return openChest(p.zone);
  if (p.type === 'heal') return heal(p.where);
  if (p.type === 'boss') return bossFight(p.bk);
  if (p.type === 'foe') { const f = S.board.get(p.k).foe; if (f) return fight(f); P.pending = null; render(); }
}
function skipPending() {
  const P = cp();
  if (!P.pending) return;
  stOf(P).skips++;
  bump(P, 'skip');
  T('skip', { ...who(P), what: P.pending.type, walked: !!P.pending.walked });
  log('You skipped it.');
  // 24 Dec: un monstru pe care l-ai sărit rămâne pe placă: te poți întoarce la el (Fight sau Skip din nou).
  if (P.pending.type === 'monster') { const c = S.board.get(P.pending.k || P.heroPos); if (c) c.wild = { zone: P.pending.zone, m: P.pending.m }; }
  if (P.pending.walked) { P.pending = null; render(); return; }
  afterMove();
}

// ---------- Când ești blocat ----------
// Te muți înapoi pe o placă veche de-a ta. Consumă mutarea.
// Consola de admin (tasta ~): trucuri pentru testare rapidă. „Clear” le oprește pe toate.
const ADM = { tele: false, easy: false, die20: false, luck: false, place: false, tp: false, pix: false };
CARD3D.boot(document);
function retraceTargets(P) {
  const out = [];
  for (const [k, cell] of S.board) {
    if (cell.owner !== P.idx || k === P.heroPos) continue;
    const [r, c] = parse(k);
    if (ADM.tele || DIRS.some(([dr, dc], d) => cell.roads[d] && inBounds(r + dr, c + dc) && isFree(r + dr, c + dc))) out.push(k);
  }
  return out;
}

// ---------- Mersul (pasul 1 al turei) ----------
// Mergi gratis până la STEPS plăci, doar pe drumuri care se leagă. Nu treci de un boss neînvins.
function walkTargets(P) {
  const out = new Map();
  // 27 Dec: Admin Free place = unlimited steps (walk anywhere the roads go, every turn)
  const free = ADM.place;
  if (!canPlace(P) || (!free && (P.stepsLeft <= 0 || (P.walkDone && anyMovePossible(P)))) || P.forced || P.retrace || P.rotating || !S.board.has(P.heroPos)) return out;
  const prev = new Map([[P.heroPos, null]]);
  let front = [P.heroPos];
  for (let dist = 1; (free || dist <= P.stepsLeft) && front.length; dist++) {
    const next = [];
    for (const k of front) {
      const a = S.board.get(k);
      const [r, c] = parse(k);
      DIRS.forEach(([dr, dc], d) => {
        const nk = key(r + dr, c + dc);
        const b = S.board.get(nk);
        if (!a.roads[d] || !b || !b.roads[(d + 2) % 4] || prev.has(nk)) return;
        // Un boss neînvins: poți merge până la el (ca să-l lupți), dar nu treci mai departe prin el.
        const liveBoss = b.special === 'boss' && !b.defeated;
        prev.set(nk, k);
        if (!liveBoss) next.push(nk);
        const path = [nk];
        for (let x = k; x !== P.heroPos; x = prev.get(x)) path.unshift(x);
        out.set(nk, path);
      });
    }
    front = next;
  }
  return out;
}

function walkTo(k) {
  const P = cp();
  const path = walkTargets(P).get(k);
  if (!path) return;
  P.heroPos = k;
  if (ADM.place) fillHand(P); else syncHandZone(P); // Free place: the zone tab you picked stays
  if (!ADM.place) P.stepsLeft -= path.length;
  S.walkHover = null;
  log(`You walked ${path.length} step${path.length > 1 ? 's' : ''}.`);
  // Ai ajuns pe placa altui jucător: Come in peace sau Fight (dacă nu e în cooldown).
  const other = S.players.find((o) => o !== P && !o.done && o.heroPos === k && o.cooldown <= 0);
  // 25 Dec: lupta cu un jucător doar cât stai pe placa lui (mergi mai departe = oferta dispare).
  P.meet = other ? other.idx : null;
  P.meetMon = null;
  // Te-ai întors la un boss pe care l-ai lăsat: Fight the boss sau Skip (Skip nu consumă energy).
  const cell = S.board.get(k);
  if (!other && cell.special === 'boss' && !cell.defeated) {
    P.pending = { type: 'boss', bk: k, k, walked: true };
    log('You came back to the boss!');
  }
  if (!other && cell.wild && !cell.foe) {
    P.pending = { type: 'monster', k, zone: cell.wild.zone, walked: true, m: cell.wild.m };
    log('You came back to the monster!');
  }
  // Te-ai întors la un monstru pe care l-ai lăsat (token pe hartă): Fight sau Skip.
  if (!other && cell.foe) {
    P.pending = { type: 'foe', k, zone: cell.foe.zone, walked: true };
    log(`You came back to ${cell.foe.name}!`);
  }
  // 25 Dec (user): pe placă sunt și un jucător și un monstru: Come in peace / Fight player / Fight monster.
  if (other && cell.foe) P.meetMon = { type: 'foe', k, zone: cell.foe.zone, walked: true };
  else if (other && cell.wild) P.meetMon = { type: 'monster', k, zone: cell.wild.zone, walked: true, m: cell.wild.m };
  render();
}

// Drumul punctat în culoarea jucătorului, de la erou până la placa de sub mouse.
function drawWalkPath(P, path) {
  const b = $('board');
  const old = b.querySelector('.walk-path');
  if (old) old.remove();
  if (!path) return;
  const { r0, c0 } = viewBounds();
  const sz = S.curSz;
  const pts = [P.heroPos, ...path].map((k) => { const [r, c] = parse(k); return [(c - c0 + 0.5) * sz, (r - r0 + 0.5) * sz]; });
  const [ex, ey] = pts[pts.length - 1];
  const w = Math.max(1.6, sz * 0.072);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'walk-path');
  svg.innerHTML = `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#fff" stroke-width="${w + 1.5}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${w * 0.1} ${w * 2.2}"/>`
    + `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${P.color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${w * 0.1} ${w * 2.2}"/>`
    + `<circle cx="${ex}" cy="${ey}" r="${sz * 0.2}" fill="${P.color}" stroke="#fff" stroke-width="${Math.max(1.5, sz * 0.04)}"/>`
    + `<text x="${ex}" y="${ey}" dy=".35em" text-anchor="middle" fill="#fff" font-weight="bold" font-size="${sz * 0.24}">${path.length}</text>`;
  b.appendChild(svg);
}

// 27 Dec: Admin Teleport: click any tile on the map and your hero is there (free, no fight, no energy).
function adminTeleport(k) {
  const P = cp();
  if (!ADM.tp || !S.board.has(k) || k === P.heroPos) return;
  P.heroPos = k;
  P.pending = null; P.meet = null; P.meetMon = null; P.retrace = false; S.walkHover = null;
  if (ADM.place) fillHand(P); else syncHandZone(P);
  log('[admin] Teleported (free).');
  render();
}

function retraceTo(k) {
  const P = cp();
  if ((P.movesLeft <= 0 && !ADM.tele) || !retraceTargets(P).includes(k)) return;
  P.heroPos = k;
  syncHandZone(P);
  P.retrace = false;
  if (ADM.tele) { ADM.tele = false; log('[admin] Teleported to an old tile (free).'); render(); return; }
  log('You went back to an old tile.');
  afterMove();
}

function backToStart() {
  const P = cp();
  if (P.movesLeft <= 0 || P.heroPos === P.startPos) return;
  P.heroPos = P.startPos;
  syncHandZone(P);
  P.retrace = false;
  log('You went back to your start.');
  afterMove();
}

// Rotești placa pe care stai, oricare ar fi (și a altui jucător, cufăr, castel). Consumă mutarea când apeși Done.
// Excepție: piața din mijloc (Free for all) și bossul au drumuri pe toate părțile, nu ai ce roti.
const freeRot = (P) => !!pw(P).freeRotate && !P.freeRotUsed;
const canRotateHere = (P) => { const c = S.board.get(P.heroPos); return !!c && c.special !== 'plaza' && c.special !== 'boss'; };
function startRotate() {
  const P = cp();
  if (!canRotateHere(P) || P.rotating || (!freeRot(P) && P.movesLeft < 1)) return;
  const c = S.board.get(P.heroPos);
  P.rotating = { rot: c.rot, roads: c.roads.slice(), free: freeRot(P) };
  P.retrace = false;
  render();
}
function rotateHere(dir = 1) {
  const P = cp();
  if (!P.rotating) return;
  const c = S.board.get(P.heroPos);
  c.rot = (c.rot + dir + 4) % 4;
  c.roads = rotate(c.roads, (dir + 4) % 4);
  render();
}
function finishRotate(ok) {
  const P = cp();
  if (!P.rotating) return;
  if (!ok) { const c = S.board.get(P.heroPos); c.rot = P.rotating.rot; c.roads = P.rotating.roads; P.rotating = null; render(); return; }
  const free = P.rotating.free;
  P.rotating = null;
  if (free) { P.freeRotUsed = true; log('You rotated your tile (free).'); render(); return; } // Fairy: o rotire gratis pe tură
  log('You rotated your tile.');
  afterMove();
}

function discardSelected() {
  const P = cp();
  const hand = handOf(P);
  const h = hand[P.selected];
  if (!h) return;
  if (P.discardUsed) { if (P.movesLeft < 1) return; P.movesLeft--; }
  const paid = P.discardUsed;
  P.discardUsed = true;
  returnTile(h);
  hand[P.selected] = drawTile(P);
  log(paid ? 'You dropped a tile (1 energy) and drew a new one.' : 'You dropped a tile (free) and drew a new one.');
  render();
}

// ---------- Ce găsești pe placă ----------
function heal(where) {
  const P = cp();
  P.lives = maxLives(P);
  log(`You found ${where}. Your lives are full again (${P.lives}).`);
  showModal(`<h2>You rest</h2><p class="info">You found ${where}. You have ${P.lives} lives again.</p>`,
    [['Continue', () => { hideModal(); afterMove(); }]]);
}

// Alegi ce lași în urmă când nu mai ai loc (vrăji sau monștri). 20 Dec: titlul, sub el „New spell/monster” cu verde,
// cartea nouă cu glow care pulsează (în culoarea elementului / zonei). Cărțile tale: fără bifă; click = cartea se taie
// (25% culoare, tăietură roșie crăpată, cele două bucăți puțin despărțite), alt click = revine. Butoane: Skip roșu, Take verde.
// Fereastra are mărime fixă.
const ZONE_GLOW = { 1: '#5fd36a', 2: '#4f9bff', 3: '#c27cff' };
const petCardHtml = (p) => `<div class="pcard" style="--ec:${ZONE_GLOW[p.zone || 1]}"><img src="assets/monsters/${p.key}_cute.webp" alt=""><span>${p.passive ? PASSIVES[p.passive].icon + ' ' : ''}${p.name}</span></div>`;
// Tăietura (20 Dec): o lovitură dreaptă de katana, din dreapta sus în stânga jos.
const CUT = [[100, 14], [0, 86]];
const CUT_TOP = 'polygon(0% 0%, 100% 0%, 100% 14%, 0% 86%)';
const CUT_BOT = 'polygon(100% 14%, 100% 100%, 0% 100%, 0% 86%)';
const CUT_SVG = '<svg class="cut-line" viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="106,9.8 50.5,50.65 -6,90.2 49.5,49.35"/></svg>';
function askDrop(title, kind, olds, newHtml, done, bot = null) {
  const word = kind === 'spell' ? 'spell' : 'monster';
  showModal(`<div class="drop-box ${kind}"><h2>${title}</h2>
    <div class="dn-l">New ${word}</div>
    <div class="drop-new">${newHtml}</div>
    <div class="drop-lab">No more room. Click your ${word}s to drop them · <b class="drop-n">0 selected</b></div>
    <div class="drop-grid ${kind}">${olds.map((h, i) => `<div class="pick" data-i="${i}"><div class="half top" style="clip-path:${CUT_TOP}">${h}</div><div class="half bot" style="clip-path:${CUT_BOT}">${h}</div>${CUT_SVG}</div>`).join('')}</div></div>`, []);
  $('modal-box').classList.add('dropw');
  $('modal-box')._bot = bot && { kind, ...bot, tries: 0 }; // 24 Dec: datele pentru alegerea boților (smartPick)
  const sel = new Set();
  const go = (v) => { hideModal(); done(v); };
  setButtons([['Skip', () => go(null), 'drop-skip'], ['Take', () => sel.size && go([...sel].sort((a, b) => a - b)), 'main-take']]);
  const btn = document.querySelectorAll('#modal-box .buttons button')[1];
  const upd = () => { btn.disabled = !sel.size; document.querySelector('#modal-box .drop-n').textContent = `${sel.size} selected`; };
  document.querySelectorAll('#modal-box .pick').forEach((e) => {
    e.onclick = () => { const i = +e.dataset.i; if (sel.has(i)) sel.delete(i); else { sel.add(i); sfx('cut'); } e.classList.toggle('on', sel.has(i)); upd(); }; // 24 Dec: un slash mic, încet
  });
  upd();
}

function askKeep(title, olds, newLabel, done) {
  const btns = olds.map((o, i) => [`Drop: ${o}`, () => { hideModal(); done(i); }]);
  btns.push(['Don\'t take the new one', () => { hideModal(); done(-1); }]);
  showModal(`<h2>${title}</h2><p class="info">No more room. You get: <b>${newLabel}</b>.<br>Choose what to leave behind.</p>`, btns, true);
}

function applyGain(P, b) {
  if (b.type === 'hp') P.lives = Math.min(P.lives + 1, maxLives(P));
  if (b.type === 'move') P.movesLeft++;
  if (b.type === 'steps') P.stepsLeft = (P.stepsLeft || 0) + (b.val || 2); // 29 Dec: Steps se simte din tura în care îl iei
}
function removeBonus(P, i) {
  P.bonuses.splice(i, 1);
  P.lives = Math.min(P.lives, maxLives(P));
  P.movesLeft = Math.min(P.movesLeft, movesPerTurn(P));
  P.stepsLeft = Math.min(P.stepsLeft, stepsPerTurn(P));
}

// Poțiunea Full HP stă într-un slot; o bei când vrei și cartea se aruncă.
function drinkPotion() {
  const P = cp();
  const i = P.bonuses.findIndex((b) => b.type === 'fullhp');
  if (i < 0) return;
  if (P.lives >= maxLives(P)) { log('You are already at full life. Keep the potion for later.'); return; }
  P.bonuses.splice(i, 1);
  P.lives = maxLives(P);
  log('You drank the Full HP potion: fully healed.');
  render();
}

function gainBonus(b, next) {
  const P = cp();
  const put = () => { P.bonuses.push(b); applyGain(P, b); log(`Bonus: ${bonusLabel(b)}.`); };
  if (P.bonuses.length < P.bonusCap) { put(); return next(); }
  askKeep('Bonuses full', P.bonuses.map(bonusLabel), bonusLabel(b), (i) => {
    T('drop', { ...who(P), kind: 'bonus', took_new: i >= 0, new_item: bonusName(b), dropped: i >= 0 ? bonusName(P.bonuses[i]) : '' });
    if (i >= 0) { removeBonus(P, i); put(); } else log('You left the new bonus.');
    next();
  });
}

function gainPet(m, next, P = cp()) {
  const put = () => P.pets.push({ key: m.key, name: m.name, zone: m.zone || 1, ...(m.passive ? { passive: m.passive } : {}) });
  if (P.pets.length < P.petCap) { put(); return next(); }
  askDrop('Monsters full', 'monster', P.pets.map(petCardHtml), petCardHtml(m), (sel) => {
    T('drop', { ...who(P), kind: 'monster', took_new: !!sel, new_item: m.name, dropped: sel ? sel.map((i) => P.pets[i].name) : [] });
    if (sel) { log(`${sel.map((i) => P.pets[i].name).join(', ')} left, ${m.name} stays with you.`); P.pets = P.pets.filter((_, i) => !sel.includes(i)); put(); }
    else log(`You let ${m.name} go.`);
    next();
  }, { olds: P.pets, nw: m });
}

function openChest(zone) {
  const P = cp();
  // Admin Luck: din cufăr iese mereu o carte legendară (aleasă după aceleași șanse, doar dintre cele legendare).
  const table = ADM.luck ? CHEST_TABLE.filter((e) => e.r === 'legendary') : CHEST_TABLE;
  let x = Math.random() * table.reduce((a, e) => a + e.w, 0);
  const entry = table.find((e) => (x -= e.w) < 0) || table[0];
  const R = RARITY[entry.r];
  const tier = ['common', 'rare', 'epic', 'legendary'].indexOf(entry.r);
  const chest = `<img class="chest-img" src="assets/items/chest.png" style="width:110px;--gl:${[10, 26, 42, 64][Math.max(0, tier)]}px;--gc:${R.color}">`;
  const badge = `<div class="rar" style="background:${R.color}">${R.name}</div>`;
  const open = (title, body, done) => {
    sfx(`chest_${entry.r}`);
    showModal(`<h2 style="color:${R.color === '#c5cbd3' ? '#3a2210' : R.color}">${title}</h2>${badge}${chest}<p class="info ch-body"><span>${body}</span></p>`, [['Great!', done]]);
    const mb = $('modal-box');
    mb.classList.add('chestw'); // 24 Dec: mărime fixă, orice carte iese din cufăr
    mb.style.borderColor = R.color;
    mb.style.boxShadow = `0 0 ${[30, 60, 90, 130][Math.max(0, tier)]}px ${R.color}, 0 14px 50px #000`;
    if (!HEADLESS) chestFx(mb.querySelector('img'), R.color, Math.max(0, tier));
  };
  const b = { type: entry.type, rar: entry.r };
  stOf(P).chests++;
  T('chest', { ...who(P), item: entry.type, rarity: entry.r });
  if (entry.type === 'dmg') b.val = zone;
  if (entry.val) b.val = entry.val; // v1.45: Spell slots și Steps +1/+2/+3 după raritate
  if (entry.type === 'shield') b.charges = SHIELD_CHARGES;
  if (entry.type === 'flat') b.val = 1;
  open('Chest!', `<b>${BONUS[b.type].svg || BONUS[b.type].icon} ${bonusName(b)}</b>: ${BONUS[b.type].text}.`, () => { hideModal(); gainBonus(b, () => { render(); afterMove(); }); });
}

// ---------- Zaruri ----------
function playerDice(P) {
  const list = P.cls.dice.map((f) => ({ faces: f, kind: 'class' }));
  if (ADM.die20) list.unshift({ faces: [20, 20, 20, 20, 20, 20], kind: 'pet' });
  P.pets.forEach((p) => {
    const z = p.zone || 1, low = Math.max(1, z - 1), X = PASSIVES[p.passive] || {};
    const t = X.weakDie ? low : z; // Leech: zarul e cu o zonă mai slab
    list.push({ faces: PET_DICE[t], kind: 'pet', tier: t });
    if (X.twin) list.push({ faces: PET_DICE[low], kind: 'pet', tier: low }); // Twin: încă un zar (zona 1: tot zona 1)
  });
  for (let i = 0; i < count(P, 'die'); i++) list.push({ faces: PET_DIE, kind: 'pet', tier: 1 });
  for (let i = 0; i < count(P, 'gdie'); i++) list.push({ faces: GOLD_DIE, kind: 'pet', tier: 'gold' });
  return list;
}

function rollPlayer() { return rollFor(cp()); }
function rollFor(P) {
  const fixed = dmgBonus(P);
  // Tutorialul poate hotărî rezultatul: 'lose' = cele mai mici fețe, 'win' = cele mai mari.
  const rig = S.tut && S.tut.tame, face = (f) => (rig === 'lose' ? Math.min(...f) : rig === 'win' ? Math.max(...f) : pick(f));
  const dice = playerDice(P).map((d) => ({ ...d, value: face(d.faces) })); // arunci toate zarurile pe care le ai
  return { dice, fixed, total: dice.reduce((a, d) => a + d.value, 0) + fixed };
}

function rollMonster(m) {
  const face = monsterDieFor(m.zone);
  const rig = S.tut && S.tut.tame;
  const dice = Array.from({ length: m.dice }, () => ({ faces: face, kind: 'monster', value: rig === 'lose' ? Math.max(...face) : rig === 'win' ? Math.min(...face) : pick(face) }));
  return { dice, fixed: m.fixed, total: dice.reduce((a, d) => a + d.value, 0) + m.fixed };
}

function rollRow(who, roll, cls) {
  const dice = roll.dice.map((d) => `<div class="die ${d.kind === 'pet' ? 'pet t' + (d.tier || 1) : cls}">${d.value}</div>`).join('');
  const fixed = roll.fixed ? `<div class="die fixed">+${roll.fixed}</div>` : '';
  return `<div class="roll-row"><span class="who">${who}</span>${dice}${fixed}<span class="total">= ${roll.total}</span></div>`;
}

// Aruncă zarurile: zarurile de lângă monstru și erou se rostogolesc (fără să tremure ecranul), apoi done(player, monster).
// Efectul de aruncare (20 Dec). Utilizatorul a ales B; A rămâne doar ca variantă de test (__cd.setDiceFx('a')).
// A: zarurile se rostogolesc în coloanele de lângă poze (fețe cu puncte, fără cifre), apoi aterizează pe rând și apare cifra.
// B: VS mare, câte un cerc („masa”) de fiecare parte; zarurile se aruncă în cerc, apoi ard și dispar și apare totalul.
const DICE_FX = { mode: 'b' };
const PIPS = { 1: [[12, 12]], 2: [[7, 7], [17, 17]], 3: [[6, 6], [12, 12], [18, 18]], 4: [[7, 7], [17, 7], [7, 17], [17, 17]], 5: [[6, 6], [18, 6], [12, 12], [6, 18], [18, 18]], 6: [[7, 6], [17, 6], [7, 12], [17, 12], [7, 18], [17, 18]] };
const pipFace = () => `<svg viewBox="0 0 24 24">${PIPS[1 + Math.floor(Math.random() * 6)].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.3"/>`).join('')}</svg>`;
const dieCls = (d, cls) => cls || (d.kind === 'pet' ? 'pet t' + (d.tier || 1) : '');
// 24 Dec: pre = aruncări gata făcute (lupta între jucători: p = atacatorul, m = cel atacat, mc = '' = zaruri de jucător).
function animateRoll(zone, monster, done, pre = null) {
  const box = document.querySelector('#modal-box .rolls');
  const sm = document.querySelector('#modal-box .sd-m'), sp = document.querySelector('#modal-box .sd-p');
  const tm = document.querySelector('#modal-box .tray.tm'), tp = document.querySelector('#modal-box .tray.tp');
  const p = pre ? pre.p : rollPlayer(), m = pre ? pre.m : rollMonster(monster);
  const mc = pre ? pre.mc : 'monster';
  const finish = () => {
    box.innerHTML = rollRow('You', p, '') + rollRow(pre ? pre.name : monster.name, m, mc);
    const win = document.querySelector(p.total > m.total ? '#modal-box .arena .side.hero' : '#modal-box .arena .side.mon');
    if (win) win.classList.add('winner');
    done(p, m);
  };
  if (HEADLESS) return finish();
  sfx('dice');
  const fixedChip = (r) => (r.fixed ? `<div class="die sm fixed">+${r.fixed}</div>` : '');
  if (DICE_FX.mode === 'a') {
    // Aruncarea: fețe cu puncte care se rostogolesc, fiecare zar cu alt ritm.
    const tumble = (r, cls) => r.dice.map((d) => `<div class="die sm pipd tumble ${dieCls(d, cls)}" style="--d:${(Math.random() * 0.15).toFixed(2)}s;--r:${Math.random() < 0.5 ? -1 : 1}">${pipFace()}</div>`).join('');
    sm.innerHTML = tumble(m, mc); sp.innerHTML = tumble(p, '');
    let n = 0;
    const flick = setInterval(() => {
      document.querySelectorAll('#modal-box .die.tumble').forEach((e) => { e.innerHTML = pipFace(); });
      if (++n > 7) clearInterval(flick);
    }, 90);
    // Aterizează pe rând: zarul se oprește și apare cifra.
    const land = (wrap, r, cls) => r.dice.forEach((d, i) => setTimeout(() => {
      const e = wrap.children[i]; if (!e) return;
      e.className = `die sm land ${dieCls(d, cls)}`; e.textContent = d.value;
    }, 760 + i * 90));
    setTimeout(() => { clearInterval(flick); land(sm, m, mc); land(sp, p, ''); }, 0);
    const last = 760 + Math.max(m.dice.length, p.dice.length) * 90;
    setTimeout(() => { sm.insertAdjacentHTML('beforeend', fixedChip(m)); sp.insertAdjacentHTML('beforeend', fixedChip(p)); finish(); }, last + 120);
    return;
  }
  // B: zarurile zboară în cerc, se rostogolesc, apoi ard și apare totalul.
  if (!tm || !tp || !sm || !sp || !box) return; // fereastra zarurilor nu mai e deschisă
  // 28 Dec: la Reroll fereastra e aceeași; ștergem starea aruncării de dinainte, ca animația să ruleze iar de la zero.
  [tm, tp].forEach((t) => t.classList.remove('burn', 'show', 'won'));
  document.querySelectorAll('#modal-box .arena .side.winner').forEach((e) => e.classList.remove('winner'));
  const res0 = document.querySelector('#modal-box .result');
  if (res0) { res0.className = 'result'; res0.innerHTML = ''; }
  sm.innerHTML = ''; sp.innerHTML = ''; box.innerHTML = '';
  const throwIn = (tray, r, cls) => {
    tray.innerHTML = r.dice.map((d, i) => {
      const a = (i / r.dice.length) * Math.PI * 2 + Math.random() * 0.8, rad = r.dice.length > 1 ? 14 + Math.random() * 10 : 0;
      return `<div class="die xs pipd thrown ${dieCls(d, cls)}" style="--x:${(Math.cos(a) * rad).toFixed(1)}px;--y:${(Math.sin(a) * rad).toFixed(1)}px;--fx:${(Math.random() * 120 - 60).toFixed(0)}px;--fy:${(-40 - Math.random() * 40).toFixed(0)}px;--rot:${(Math.random() * 720 - 360).toFixed(0)}deg;--d:${(i * 0.05).toFixed(2)}s">${pipFace()}</div>`;
    }).join('') + `<div class="tray-total">${r.total}</div>`;
  };
  throwIn(tm, m, mc); throwIn(tp, p, '');
  let n = 0;
  const flick = setInterval(() => {
    document.querySelectorAll('#modal-box .tray .die').forEach((e) => { e.innerHTML = pipFace(); });
    if (++n > 6) clearInterval(flick);
  }, 95);
  // 28 Dec: zarul se oprește și arată cifra căzută (ex. 1, 1, 0, 0), la tine și la monstru, apoi arde.
  // 28 Dec (user): fața căzută cu puncte: 1 = un punct, 2 = două, 3 = trei, 0 = față goală (doar zarul de admin 20 rămâne cifră).
  const pipsOf = (v) => (v === 0 ? '<svg viewBox="0 0 24 24"></svg>' : PIPS[v] ? `<svg viewBox="0 0 24 24">${PIPS[v].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.3"/>`).join('')}</svg>` : null);
  const showVals = (tray, r) => tray.querySelectorAll('.die.xs').forEach((e, i) => {
    const v = r.dice[i].value, svg = pipsOf(v);
    e.style.animation = 'none';
    if (svg) e.innerHTML = svg; else { e.classList.remove('pipd'); e.classList.add('val'); e.textContent = v; }
  });
  setTimeout(() => { clearInterval(flick); showVals(tm, m); showVals(tp, p); }, 900);
  // Zarurile ard: fiecare se desface în particule (jar) care urcă și se sting.
  const embers = (tray) => tray.querySelectorAll('.die.xs').forEach((d) => {
    const x = parseFloat(d.style.getPropertyValue('--x')) || 0, y = parseFloat(d.style.getPropertyValue('--y')) || 0;
    for (let i = 0; i < 14; i++) {
      // ca o artificie: din zar în toate direcțiile
      const a = Math.random() * Math.PI * 2, dist = 26 + Math.random() * 30;
      const e = document.createElement('i');
      e.className = 'ember';
      e.style.cssText = `--sx:${x.toFixed(1)}px;--sy:${y.toFixed(1)}px;--tx:${(Math.cos(a) * dist).toFixed(1)}px;--ty:${(Math.sin(a) * dist).toFixed(1)}px;--s:${(3 + Math.random() * 4).toFixed(1)}px;--d:${(Math.random() * 0.06).toFixed(2)}s`;
      tray.appendChild(e);
    }
  });
  setTimeout(() => { [tm, tp].forEach((t) => { embers(t); t.classList.add('burn'); }); }, 1650);
  setTimeout(() => { [tm, tp].forEach((t) => t.classList.add('show')); }, 1830);
  setTimeout(() => {
    sm.innerHTML = m.dice.map((d) => `<div class="die sm ${pre ? dieCls(d, '') : 'monster'}">${d.value}</div>`).join('') + fixedChip(m);
    sp.innerHTML = p.dice.map((d) => `<div class="die sm ${dieCls(d, '')}">${d.value}</div>`).join('') + fixedChip(p);
    (p.total > m.total ? tp : tm).classList.add('won');
    finish();
  }, 2250);
}

// ---------- Întâlnire cu alt jucător (15 Dec) ----------
// Come in peace = nimic. Fight = amândoi aruncă toate zarurile; mai mare câștigă, egal câștigă cel atacat.
// Cel care pierde pierde 1 viață. Lupta consumă 1 energy; atacatorul nu mai poate ataca jucători în tura următoare.
const canAttack = (P) => P.pvpTurn == null || S.turn - P.pvpTurn >= 2;

function comeInPeace() {
  const P = cp();
  const D = S.players[P.meet];
  P.meet = null; P.meetMon = null;
  stOf(P).pvpPeace++;
  bump(P, 'peace');
  T('pvp_peace', { ...who(P), other: D.idx + 1, other_cls: D.classKey });
  log(`You meet Player ${D.idx + 1} (${D.name}) in peace.`);
  render();
}

// 25 Dec: „Fight monster” când pe placă e și un jucător: lași jucătorul în pace și lupți cu monstrul.
function meetFightMonster() {
  const P = cp();
  if (!P.meetMon) return;
  P.pending = P.meetMon;
  P.meet = null; P.meetMon = null;
  resolvePending();
}

function pvpHtml(A, D, zone) {
  // Același stil și aceeași mărime fixă ca lupta cu monștri: defenderul în stânga, atacatorul în dreapta.
  const stat = (X) => `<div class="fstat"><span class="fz">P${X.idx + 1} · ${X.name}</span>${diceRow(playerGroups(X), dmgBonus(X), 'bonus')}</div>`;
  const img = (X) => `<img class="hero-img-fight" src="${X.img}" style="border-color:${X.color}">`;
  return `<div class="fight"><h2>${ZONE_ICON[zone]} Zone ${zone}</h2>
    <div class="arena fight-b fx-${DICE_FX.mode}">
      <div class="side mon"><div class="pic">${img(D)}${stat(D)}</div><div class="sd sd-m"></div></div>
      <div class="vs"><div class="tray tm" style="--pc:${D.color}"></div><b>VS</b><div class="tray tp" style="--pc:${A.color}"></div></div>
      <div class="side hero"><div class="sd sd-p"></div><div class="pic">${img(A)}${stat(A)}</div></div>
    </div>
    <p class="ftie">⚖️ On a tie the defender wins.</p><p class="ftext">Player ${A.idx + 1} attacks Player ${D.idx + 1}. The loser loses 1 life and the winner takes loot.</p><div class="rolls"></div><div class="result"></div></div>`;
}

function pvpFight() {
  const A = cp();
  const D = S.players[A.meet];
  if (!D || !canAttack(A) || D.heroPos !== A.heroPos) return;
  A.meet = null; A.meetMon = null;
  A.pvpTurn = S.turn;
  bump(A, 'pvp');
  const zone = (S.board.get(A.heroPos) || {}).zone || 1;
  log(`Player ${A.idx + 1} attacks Player ${D.idx + 1}!`);
  showModal(pvpHtml(A, D, zone), []);
  // 24 Dec: aceeași animație ca la tame (VS mare, două mese, zarurile ard, apare totalul).
  animateRoll(zone, null, (a, d) => {
    const won = a.total > d.total;
    const res = document.querySelector('#modal-box .result');
    const L = won ? D : A;
    // 29 Dec (user): Scutul apără și în PvP: pierde o barieră în loc de o viață; la 0 cartea dispare.
    const sh = L.bonuses.findIndex((b) => b.type === 'shield');
    if (sh >= 0) { const sb = L.bonuses[sh]; sb.charges = (sb.charges ?? SHIELD_CHARGES) - 1; if (sb.charges <= 0) removeBonus(L, sh); } else L.lives--;
    stOf(A).pvpAtt++; stOf(D).pvpDef++; if (sh < 0) stOf(L).lifeLost++;
    if (won) stOf(A).pvpWon++;
    T('pvp', { ...who(A), defender: D.idx + 1, d_cls: D.classKey, a_dice: playerDice(A).length, d_dice: playerDice(D).length, a_total: a.total, d_total: d.total, attacker_won: won });
    res.className = 'result ' + (won ? 'win' : 'lose');
    const hit = sh >= 0 ? (shLeft(L) ? `Shield took the hit (${shLeft(L)}x left), no life lost.` : 'Shield took the last hit and broke, no life lost.') : null;
    res.textContent = won ? `You won (${a.total} to ${d.total}). ${hit ? D.name + "'s " + hit : D.name + ' loses 1 life.'}` : `You lost (${a.total} to ${d.total}). ${hit ? 'Your ' + hit : 'You lose 1 life.'}`;
    log(`Player ${(won ? A : D).idx + 1} won the fight. ${hit ? `Player ${L.idx + 1}'s Shield blocked it.` : `Player ${L.idx + 1} loses 1 life.`}`);
    setButtons([['Continue', () => {
      hideModal();
      // 24 Dec: cine câștigă poate lua 1 vrajă de la celălalt (sau Skip).
      stealSpell(won ? A : D, L, () => {
        if (L === A && A.lives <= 0) return knockedOut();
        if (L === D && D.lives <= 0) downOther(D);
        render(); afterMove();
      }, !won);
    }]]);
    render();
  }, { p: rollFor(A), m: rollFor(D), name: D.name, mc: '' });
}

// 24 Dec: după o luptă între jucători, câștigătorul W ia de la L (L pierde ce ia), sau Skip.
// 26 Dec (user): atacatorul câștigă = ia 1 spell SAU 1 monstru; atacatorul pierde = cel atacat ia 1 monstru ȘI 1 spell.
// both = true: câte una din fiecare rând. Dacă W e cel atacat, alegerea e a lui (online: doar el poate apăsa, prin S.actor).
// 25 Dec (user): fereastra e strânsă pe conținut; cu mai multe rânduri de cărți crește pe verticală (7 cărți pe rând).
const rowsH = (n, h = 122) => { const r = Math.max(1, Math.ceil(n / 7)); return r * h + (r - 1) * 8 + 14; };
const stealMonHtml = (p) => `<div class="smon" style="--ec:${ZONE_GLOW[p.zone || 1]}"><img src="assets/monsters/${p.key}_cute.webp" alt=""><span>${p.name}</span></div>`;
function stealSpell(W, L, done, both = false) {
  if ((!L.spells.length && !L.pets.length) || HEADLESS) return done();
  S.actor = W.idx;
  const end = () => { S.actor = null; render(); done(); };
  const title = both ? 'Take 1 spell and 1 monster' : 'Take 1 spell or 1 monster';
  const how = both ? `Pick one spell and one monster of ${L.name} and press <b>Take</b> (they lose them), or Skip.`
    : `Pick one spell or one monster of ${L.name} and press <b>Take</b> (they lose it), or Skip.`;
  // 26 Dec (user): dacă ai sloturile pline, tai aici una de-a ta (jos), apoi Take devine verde. Nu mai apare altă fereastră.
  const full = { s: W.spells.length >= spellCap(W), m: W.pets.length >= W.petCap };
  const loot = (k, i, ec, h) => `<div class="pick loot" data-k="${k}" data-i="${i}" style="--ec:${ec}">${h}</div>`;
  const own = (k, i, h) => `<div class="pick own ${full[k] ? '' : 'lock'}" data-k="${k}" data-i="${i}"><div class="half top" style="clip-path:${CUT_TOP}">${h}</div><div class="half bot" style="clip-path:${CUT_BOT}">${h}</div>${CUT_SVG}</div>`;
  const grp = (lab, n, cap, body) => `<div class="sm-g"><div class="sm-lab">${lab} <b>${n}/${cap}</b></div><div class="sm-row">${body}</div></div>`;
  showModal(`<div class="drop-box spell steal"><h2>${title}</h2>
    <div class="dn-l">${both ? `${L.name} attacked you and you won` : `You beat ${L.name}`}</div>
    <div class="drop-lab">${how}</div>
    <div class="st-lab">${L.name}'s spells <b>${L.spells.length}</b></div>
    <div class="drop-grid spell" style="height:${rowsH(L.spells.length)}px">${L.spells.length ? L.spells.map((c, i) => loot('s', i, ELEMENTS[c.el].color, spellCardHtml(c, 'big'))).join('') : '<div class="st-none">No spells</div>'}</div>
    <div class="st-lab">${L.name}'s monsters <b>${L.pets.length}</b></div>
    <div class="drop-grid spell" style="height:${rowsH(L.pets.length)}px">${L.pets.length ? L.pets.map((p, i) => loot('m', i, ZONE_GLOW[p.zone || 1], stealMonHtml(p))).join('') : '<div class="st-none">No monsters</div>'}</div>
    <div class="steal-mine">${grp('Your spells', W.spells.length, spellCap(W), W.spells.map((c, i) => own('s', i, spellCardHtml(c, 'big'))).join(''))}${grp('Your monsters', W.pets.length, W.petCap, W.pets.map((p, i) => own('m', i, stealMonHtml(p))).join(''))}</div>
    <div class="st-hint"></div></div>`, []);
  $('modal-box').classList.add('dropw', 'stealw');
  const sel = { s: -1, m: -1 }, cut = { s: -1, m: -1 };
  const picks = [...document.querySelectorAll('#modal-box .steal .pick.loot')];
  const owns = [...document.querySelectorAll('#modal-box .steal .pick.own')];
  // Take merge doar dacă tot ce iei are loc: pentru fiecare fel luat, cu slotul plin trebuie tăiată exact una de-a ta.
  const ok = () => (sel.s >= 0 || sel.m >= 0) && ['s', 'm'].every((k) => (sel[k] >= 0 ? (!full[k] || cut[k] >= 0) : cut[k] < 0));
  const hint = () => {
    const need = ['s', 'm'].filter((k) => sel[k] >= 0 && full[k] && cut[k] < 0).map((k) => (k === 's' ? 'spell' : 'monster'));
    return need.length ? `Your ${need.join(' and ')} slots are full: cut one of yours below.` : '';
  };
  const upd = () => {
    picks.forEach((x) => x.classList.toggle('sel', sel[x.dataset.k] === +x.dataset.i));
    owns.forEach((x) => x.classList.toggle('on', cut[x.dataset.k] === +x.dataset.i));
    btn.disabled = !ok();
    $('modal-box').querySelector('.st-hint').textContent = hint();
  };
  setButtons([['Skip', () => { hideModal(); log(`${W.name} took nothing.`); end(); }, 'drop-skip'],
    ['Take', () => {
      if (!ok()) return;
      if (cut.s >= 0) log(`${W.name} dropped ${spellLabel(W.spells.splice(cut.s, 1)[0])}.`);
      if (cut.m >= 0) log(`${W.pets.splice(cut.m, 1)[0].name} left ${W.name}.`);
      const c = sel.s >= 0 ? L.spells.splice(sel.s, 1)[0] : null;
      const m = sel.m >= 0 ? L.pets.splice(sel.m, 1)[0] : null;
      if (c) T('pvp_steal', { ...who(W), from: L.idx + 1, spell: sl(c), spell_el: c.el });
      if (m) T('pvp_steal', { ...who(W), from: L.idx + 1, monster: m.name, monster_zone: m.zone });
      log(`${W.name} took ${[c && spellLabel(c), m && m.name].filter(Boolean).join(' and ')} from ${L.name}.`);
      hideModal();
      const pet = () => (m ? gainPet(m, end, W) : end());
      if (c) gainSpell(W, c, pet); else pet();
    }, 'main-take']]);
  const btn = document.querySelectorAll('#modal-box .buttons button')[1];
  picks.forEach((e) => {
    e.onclick = () => {
      const k = e.dataset.k, i = +e.dataset.i;
      if (both) sel[k] = sel[k] === i ? -1 : i;
      else { const was = sel[k] === i; sel.s = -1; sel.m = -1; if (!was) sel[k] = i; }
      ['s', 'm'].forEach((x) => { if (sel[x] < 0) cut[x] = -1; }); // ce nu mai iei nu mai cere tăietură
      upd();
    };
  });
  owns.forEach((e) => {
    e.onclick = () => {
      const k = e.dataset.k, i = +e.dataset.i;
      if (!full[k] || sel[k] < 0) return; // tai doar când iei ceva de felul ăsta și n-ai loc
      cut[k] = cut[k] === i ? -1 : i;
      if (cut[k] >= 0) sfx('cut');
      upd();
    };
  });
  // Boți / AFK: după ce aleg, taie automat una de-a lor unde e nevoie (smart = cea mai slabă, altfel la întâmplare).
  $('modal-box')._bot = { kind: 'steal', cards: L.spells, pets: L.pets, both, tries: 0,
    autoCut: (smart) => ['s', 'm'].forEach((k) => {
      if (sel[k] < 0 || !full[k] || cut[k] >= 0) return;
      const arr = k === 's' ? W.spells : W.pets;
      const val = k === 's' ? cardValue : (p) => p.zone || 1;
      cut[k] = smart ? arr.reduce((w, x, i) => (val(x) < val(arr[w]) ? i : w), 0) : Math.floor(Math.random() * arr.length);
      upd();
    }) };
  upd();
}
// Celălalt jucător a rămas fără vieți în lupta ta: poțiunea îl ridică, altfel aceleași reguli ca la defeat().
function downOther(D) {
  const potion = D.bonuses.findIndex((b) => b.type === 'revive');
  if (potion >= 0) {
    D.bonuses.splice(potion, 1);
    D.lives = 1;
    log(`Player ${D.idx + 1}'s Revive got them up with 1 life.`);
    return;
  }
  const lost = loseSpells(D);
  stOf(D).deaths++;
  T('knocked_out', { ...who(D), foe: 'player', lost_spells: lost });
  D.lives = DEFEAT.livesAfter;
  D.cooldown = DEFEAT.cooldownTurns;
  log(`Player ${D.idx + 1} fell: loses ${lost} ${lost === 1 ? 'spell' : 'spells'} and skips a turn.`);
}

// ---------- Monștri ----------
function makeMonster(zone) {
  const z = ZONES[zone - 1];
  const base = pick(MONSTERS[zone]);
  if (S.tut && S.tut.monster) return { ...base, zone, ...S.tut.monster };
  let dice = rand(z.monsterDice[0], z.monsterDice[1]);
  if (z.rareExtra && Math.random() < 0.1) dice = z.rareExtra;
  const m = z.profiles ? (([f, n]) => ({ ...base, zone, fixed: f, dice: n }))(pick(z.profiles)) : { ...base, zone, fixed: rand(z.fixed[0], z.fixed[1]), dice };
  return S.tut || Math.random() >= ATYPICAL_CHANCE ? m : makeAtypical(m, pick(Object.keys(PASSIVES)));
}
// 30 Dec: monstru atipic = același monstru, cu o pasivă pentru pet și mai greu de bătut (fix/zaruri la tame, putere la vrăji).
function makeAtypical(m, k) {
  const X = PASSIVES[k], i = m.zone - 1;
  return { ...m, passive: k, fixed: m.fixed + X.tame[i][0], dice: m.dice + X.tame[i][1], power: m.power + X.power[i] };
}
const passTag = (k) => (PASSIVES[k] ? `${PASSIVES[k].icon} ${PASSIVES[k].name}` : '');

const diceWord = (n) => (n === 1 ? '1 die' : `${n} dice`);

// Iconițe mici pentru fereastra de luptă. Zarul monstrului și zarurile de la monștri îmblânziți sunt albe,
// zarurile clasei au culoarea jucătorului.
// Conturul zarurilor de la monștri (19 Dec): alb în zona 1, contur albastru zona 2, mov zona 3, auriu la zarul de aur.
const TIER_STROKE = { 1: '#3a2210', 2: '#2f7fd6', 3: '#a45cc4', gold: '#e8a91c' };
const TIER_NAME = { 1: 'zone 1 monsters', 2: 'zone 2 monsters', 3: 'zone 3 monsters', gold: 'golden die' };
const dieSvg = (fill, pip, stroke = '#3a2210') => `<svg class="ic-die" viewBox="0 0 24 24"><rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="${fill}" stroke="${stroke}" stroke-width="${stroke === '#3a2210' ? 2 : 2.8}"/><circle cx="8" cy="8" r="1.9" fill="${pip}"/><circle cx="12" cy="12" r="1.9" fill="${pip}"/><circle cx="16" cy="16" r="1.9" fill="${pip}"/></svg>`;
// Iconița pentru dmg fix / bonus: două săbii încrucișate (sabia din spate mai închisă, contur deschis între ele).
const swordsSvg = () => { const sw = (rot, col) => `<g transform="rotate(${rot} 16 16)" fill="${col}" stroke="#fff3dc" stroke-linejoin="round" paint-order="stroke"><path stroke-width="2" d="M16 0.5 L18.5 4 V19 H13.5 V4 Z"/><rect stroke-width="2" x="10.5" y="19" width="11" height="1.8" rx="0.8"/><rect stroke-width="0.7" x="14.9" y="20.8" width="2.2" height="6.5"/><circle stroke-width="0.7" cx="16" cy="28.4" r="1.7"/></g>`; return `<svg class="ic-sw" viewBox="-1 -2 34 36" overflow="visible">${sw(-40, '#5b3fa6')}${sw(40, '#7a5cc0')}</svg>`; };
// Săbiile pe fundal închis (lupta cu vrăji): mai mari, mov deschis, fără contur crem.
// Unde se încrucișează, sabia de dedesubt e tăiată transparent în jurul celei de deasupra.
const SWORD_SHAPE = '<path d="M16 0.5 L18.6 4 V19 H13.4 V4 Z"/><rect x="10" y="19" width="12" height="2.2" rx="1"/><rect x="14.8" y="21.2" width="2.4" height="6.2"/><circle cx="16" cy="28.8" r="1.9"/>';
const swordsDark = () => `<svg class="ic-sw dark" viewBox="0 0 32 32"><defs><mask id="sw-cut" maskUnits="userSpaceOnUse" x="-4" y="-4" width="40" height="40"><rect x="-4" y="-4" width="40" height="40" fill="#fff"/>
  <g transform="rotate(40 16 16)" fill="#000" stroke="#000" stroke-width="3.2" stroke-linejoin="round">${SWORD_SHAPE}</g></mask></defs>
  <g mask="url(#sw-cut)"><g transform="rotate(-40 16 16)" fill="#b49cf0">${SWORD_SHAPE}</g></g>
  <g transform="rotate(40 16 16)" fill="#d2c2ff">${SWORD_SHAPE}</g></svg>`;
const ZONE_ICON = { 1: '🌲', 2: '⛰️', 3: '💎' };
// groups: [{ n, faces, fill, pip, label }]. Rândul: zarurile + numărul fix + (i) cu fețele, minim, maxim și media.
function diceRow(groups, fixed, fixedLabel) {
  const total = (fn) => groups.reduce((a, g) => a + g.n * fn(g.faces), 0) + fixed;
  const min = total((f) => Math.min(...f)), max = total((f) => Math.max(...f));
  const avg = total((f) => f.reduce((x, y) => x + y, 0) / f.length);
  const tip = `<span class="tip"><i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i>${groups.map((g) => `<span class="tl">${dieSvg(g.fill, g.pip, g.stroke)}<b>×${g.n}</b> ${g.label}: <code>${g.faces.join(' ')}</code></span>`).join('')}
      <span class="tl">${swordsSvg()} ${fixedLabel}: <b>${fixed}</b></span>
      <span class="tl tot">Min <b>${min}</b> · Max <b>${max}</b> · Average <b>${avg.toFixed(1)}</b></span></span>`;
  // (zaruri ➕fix) și (i) mic sus în dreapta, în afara parantezei. Detaliile se deschid dedesubt.
  // Multe tipuri de zar (clasă + zone 1/2/3 + aur): rândul se strânge ca să încapă în aceeași lățime.
  return `<div class="frow${groups.length > 2 ? ' tight' : ''}"><span class="par">(</span>${groups.map((g) => `<span class="dl">${dieSvg(g.fill, g.pip, g.stroke)}${groups.length > 2 && g.n === 1 ? '' : `<b>×${g.n}</b>`}</span>`).join('')}
    <span class="fb" title="${fixedLabel}"><span class="sep">+</span>${swordsSvg()}<b>${fixed}</b></span><span class="par">)</span><span class="info-i">i${tip}</span></div>`;
}

// Zarurile unui jucător pentru rândul din fereastra de luptă: ale clasei în culoarea lui, cele de la monștri albe.
function playerGroups(X) {
  const all = playerDice(X);
  const own = all.filter((d) => d.kind === 'class'), pet = all.filter((d) => d.kind !== 'class');
  const groups = [];
  const byFaces = (list) => { const g = new Map(); list.forEach((d) => { const k = d.faces.join(''); g.set(k, { faces: d.faces, n: (g.get(k)?.n || 0) + 1 }); }); return [...g.values()]; };
  byFaces(own).forEach((g) => groups.push({ ...g, fill: X.color, pip: '#fff', label: 'your dice' }));
  // Zarurile de la monștri, grupate pe zonă (contur alb / albastru / mov / auriu).
  const byTier = new Map();
  pet.forEach((d) => { const t = d.tier || 1; byTier.set(t, { faces: d.faces, n: (byTier.get(t)?.n || 0) + 1, t }); });
  [1, 2, 3, 'gold'].filter((t) => byTier.has(t)).forEach((t) => { const g = byTier.get(t); groups.push({ faces: g.faces, n: g.n, fill: '#fff', pip: '#3a2210', stroke: TIER_STROKE[t], label: TIER_NAME[t] }); });
  return groups;
}

function monsterHtml(m, horror, text) {
  const P = cp();
  const pGroups = playerGroups(P);
  const pBonus = dmgBonus(P);
  const monStat = `<div class="fstat"><span class="fz">${m.passive ? PASSIVES[m.passive].icon + ' ' : ''}${m.name}${horror ? ' (angry)' : ''}</span>
      ${diceRow([{ n: m.dice, faces: monsterDieFor(m.zone), fill: '#fff', pip: '#3a2210', stroke: TIER_STROKE[m.zone], label: `zone ${m.zone} monster dice` }], m.fixed, 'fixed')}</div>`;
  const heroStat = `<div class="fstat"><span class="fz">${P.name}</span>
      ${diceRow(pGroups, pBonus, 'bonus')}</div>`;
  const monSrc = m.boss && !horror && m.cuteImg ? m.cuteImg : `assets/monsters/${m.boss ? m.key : m.key + (horror ? '_horror' : '_cute')}.webp`;
  const monImg = `<img class="monster-img ${horror ? 'horror' : ''}" src="${monSrc}">`;
  const heroImg = `<img class="hero-img-fight" src="${P.img}" style="border-color:${P.color}">`;
  const tie = '<p class="ftie">⚖️ On a tie the monster wins.</p>';
  // Fereastra de luptă are mărime fixă: textele lungi se taie cu „…”, zarurile au loc rezervat (până la 6).
  return `<div class="fight"><h2>${ZONE_ICON[m.zone]} Zone ${m.zone}</h2>
    <div class="arena fight-b fx-${DICE_FX.mode}">
      <div class="side mon"><div class="pic">${monImg}${monStat}</div><div class="sd sd-m"></div></div>
      <div class="vs"><div class="tray tm"></div><b>VS</b><div class="tray tp" style="--pc:${P.color}"></div></div>
      <div class="side hero"><div class="sd sd-p"></div><div class="pic">${heroImg}${heroStat}</div></div>
    </div>
    ${tie}<p class="ftext">${text}</p><div class="rolls"></div><div class="result"></div></div>`;
}

// Numele din fereastra de luptă se vede întreg: dacă nu încape (până la 12 litere late), litera se micșorează, minim 11 px.
function fitFightNames() {
  document.querySelectorAll('#modal-box .fight .fz').forEach((e) => {
    let px = 16;
    e.style.fontSize = px + 'px';
    while (px > 11 && e.scrollWidth > e.clientWidth) { px--; e.style.fontSize = px + 'px'; }
  });
}
new MutationObserver(fitFightNames).observe(document.getElementById('modal-box'), { childList: true });

function meetMonster(zone, m0 = null) {
  const P = cp();
  const m = m0 || makeMonster(zone);
  // 29 Dec: odată văzut, monstrul are elementul fixat și rămâne același dacă pleci (End turn, Skip, Leave) și te întorci.
  if (!m.el) m.el = pick(ZONE_ELEMENTS[m.zone]);
  if (P.pending && P.pending.type === 'monster') P.pending.m = m;
  S.meetM = m; // boții (Druid) se uită la monstru înainte să aleagă Leave sau Tame
  log(`You met ${m.name} (zone ${zone}).`);
  const btns = [['Tame', () => tame(m)]];
  // Druid (27 Dec): vede monstrul și poate pleca înainte de zar, 1 dată pe tură. Monstrul rămâne pe placă, la fel (ca la Skip).
  if (pw(P).leaveTame && !P.leftTame) btns.unshift(['Leave (Druid)', () => {
    P.leftTame = true;
    const c = S.board.get(P.heroPos);
    if (c) c.wild = { zone, m };
    log(`You left ${m.name}. It stays on the tile.`);
    hideModal();
    if (P.pending && P.pending.walked) { P.pending = null; render(); } else afterMove();
  }]);
  const X = PASSIVES[m.passive];
  showModal(monsterHtml(m, false, X ? `Rare ${X.icon} ${X.name}: as your pet, ${X.text}. Harder to tame and to beat.` : 'Try to tame it. If you succeed, it becomes your pet.'), btns);
}
// Vampire (27 Dec, 28 Dec: de la 2 vieți în jos): când bate un monstru (tame sau vrăji) și are cel mult 2 vieți, primește +1 viață.
function vampHeal(P) {
  // Leech (pet atipic, 30 Dec): la 1 viață, când bați un monstru, +1 viață. Nu se adună cu Vampirul în aceeași luptă.
  if (petPass(P, 'leech') && P.lives === 1 && P.lives < maxLives(P)) { P.lives++; log(`${P.name}'s Leech pet: +1 life (${P.lives}).`); return; }
  if (!pw(P).lastHeartHeal || P.lives > pw(P).lastHeartHeal || P.lives >= maxLives(P)) return;
  P.lives++;
  log(`${P.name} drinks: +1 life (${P.lives}).`);
}

// rerolled = ai folosit deja reroll-ul la tame-ul ăsta (21 Dec: cardul Taming reroll e permanent, 1 reroll la fiecare tame).
function tame(m, bk = null, rerolled = false) {
  const P = cp();
  setButtons([]);
  animateRoll(m.zone, m, (p, mo) => {
    const res = document.querySelector('#modal-box .result');
    const k = stOf(P), won = p.total > mo.total;
    if (!HEADLESS) tameFx(document.querySelector('#modal-box .side.mon .monster-img'), won);
    sfx(won ? 'tame_win' : 'tame_lost');
    m.att = (m.att || 0) + 1;
    if (!m.boss) {
      k.tameAtt++; k.tameZ[m.zone][0]++;
      if (won) { k.tameWin++; k.tameZ[m.zone][1]++; if (m.att === 1) k.tameFirst++; }
    }
    T('tame', { ...who(P), boss: !!m.boss, passive: m.passive || null, monster: m.name, m_dice: m.dice, m_fixed: m.fixed, p_dice: playerDice(P).length, p_total: p.total, m_total: mo.total, win: won, attempt: m.att, pets: P.pets.length });
    if (won) vampHeal(P);
    if (won && m.boss) {
      res.className = 'result win';
      log(`You tamed the boss ${m.name} (${p.total} to ${mo.total})!`);
      return bossBeaten(m, bk, res);
    }
    if (p.total > mo.total) {
      const sp = drawSpell(m.zone);
      res.className = 'result win';
      res.innerHTML = `<div class="res-l1">Tamed! ${m.name} is your pet</div>`
        + `<div class="res-l2">Gained: +1 ${dieSvg('#fff', '#3a2210', TIER_STROKE[m.zone || 1])} <span class="tc-and">&amp;</span> 1x <span class="tc"><span class="tc-back"></span><span class="tc-big">${spellCardHtml(sp, 'zoom')}<b>${ELEMENTS[sp.el].name} spell</b><i>Mana ${sp.cost} · Damage ${sp.dmg}</i></span></span></div>`;
      log(`${m.name} was tamed (${p.total} to ${mo.total}). +1 die, +1 spell (${spellLabel(sp)}).`);
      setButtons([['Continue', () => { hideModal(); gainPet(m, () => gainSpell(P, sp, () => { render(); afterMove(); })); }]]);
    } else {
      res.className = 'result lose';
      res.textContent = `It did not listen (${p.total} to ${mo.total}). It gets angry, you must fight!`;
      log(`${m.name} could not be tamed. Fight!`);
      // Rerolluri la fiecare tame: cartea Taming reroll + petul atipic Lucky (30 Dec), câte 1 fiecare.
      const rrN = count(P, 'reroll') + petPass(P, 'reroll'), used = +rerolled || 0;
      const btns = [['Fight!', () => fight(m, bk)]];
      if (used < rrN) btns.unshift([`Reroll (${rrN - used}x)`, () => {
        log('Taming reroll used.'); render(); tame(m, bk, used + 1);
      }]);
      setButtons(btns);
    }
  });
}

// Iconița elementului în joc. Grass = o singură frunză (desen), restul emoji.
const LEAF = '<svg class="ic-leaf" viewBox="3.2 3.2 17.6 16.6"><path d="M5 19 C4 10 10 4 20 4 C20 13 14 19 5 19 Z" fill="#4caf3f" stroke="#2c6e25" stroke-width="1.4"/><path d="M5 19 L15 9" stroke="#2c6e25" stroke-width="1.4" stroke-linecap="round"/></svg>';
// Rock = un bolovan desenat (contur maro închis, fețe în două nuanțe), se vede mai bine decât emoji-ul pe cercul alb.
const ROCK = '<svg class="ic-rock" viewBox="0 0 24 24"><defs><linearGradient id="rk-s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8f8780"/><stop offset="1" stop-color="#58666e"/></linearGradient><linearGradient id="rk-b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c7b7a6"/><stop offset="1" stop-color="#a29488"/></linearGradient><linearGradient id="rk-d" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8d857f"/><stop offset="1" stop-color="#4f5d66"/></linearGradient></defs><path d="M3.5 8.5 L8 5 L12 2.3 L15.8 1.8 L21 10 L22.2 15 L21.6 19.5 L15 23 L5 21.5 L1.5 15 Z" fill="#948b85" stroke="#948b85" stroke-width=".8" stroke-linejoin="round"/><path d="M8 5 L12 2.3 L15.8 1.8 L13 4.5 L9.5 6 Z" fill="url(#rk-s)"/><path d="M13 3.8 L15.8 1.8 L21 10 L19.6 10.6 L17.2 12.8 L13 7.8 Z" fill="url(#rk-b)"/><path d="M5.2 10 L11.8 9.2 L11.8 15.8 L9.5 18 L6 13.8 Z" fill="url(#rk-s)"/><path d="M12.6 15 L17 14.2 L22 12.6 L22.2 15.2 L17.2 18.6 L15 17.2 Z" fill="url(#rk-b)"/><path d="M1.5 15 L5.5 12.5 L9.5 18 L11.2 22.2 L5 21.5 Z" fill="url(#rk-d)"/><path d="M15 17.2 L17.2 18.6 L22.2 15.2 L21.6 19.5 L15 23 L11.5 22.2 L12.4 17 Z" fill="url(#rk-d)"/></svg>';
// Air = trei linii de vânt (desen), ca să nu semene cu tornada emoji.
const AIR = '<svg class="ic-air" viewBox="0 0 24 24" fill="none" stroke-linecap="round"><path d="M3 8.5 H14 a3 3 0 1 0 -3 -3" stroke="#3f8fb5" stroke-width="2.2"/><path d="M3 13 H18 a3.2 3.2 0 1 1 -3.2 3.2" stroke="#6bb6d6" stroke-width="2.2"/><path d="M3 17.5 H9 a2.6 2.6 0 1 1 -2.6 2.6" stroke="#9ed3e8" stroke-width="2.2"/></svg>';
// Dark = orb întunecat desenat, exact în centru (emoji-ul 🌑 stătea puțin într-o parte).
const DARK = '<svg class="ic-dark" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#26242e" stroke="#7d788c" stroke-width="1.4"/><path d="M12 5.5 a6.5 6.5 0 1 0 6.5 6.5 a5 5 0 1 1 -6.5 -6.5 Z" fill="#8a68c4"/></svg>';
// Iconițele butoanelor și ale hărții: cufărul (Explore) și inima verde cu plus (Rest).
const CHEST_IC = '<img class="ic-btn" src="assets/items/chest.png" alt="">';
const HEAL_IC = '<svg class="ic-btn ic-heal" viewBox="0 0 32 32"><path d="M16 29C6 22 2 17 2 11a7 7 0 0 1 14-3 7 7 0 0 1 14 3c0 6-4 11-14 18z" fill="#3fbf5a" stroke="#fff3dc" stroke-width="2"/><path d="M13 9h6v5h5v6h-5v5h-6v-5H8v-6h5z" fill="#fff" transform="translate(16 15.5) scale(.75) translate(-16 -17)"/></svg>';
const elIcon = (el) => (el === 'grass' ? LEAF : el === 'rock' ? ROCK : el === 'air' ? AIR : el === 'dark' ? DARK : ELEMENTS[el].icon);

// Cercul cu elemente din dreapta monstrului: săgeata arată cine face 2x dmg cui.
// Zona 1: 3 elemente, zona 2: 5, zona 3: aceleași 5 + Light și Dark separat, jos. Elementul monstrului e încercuit.
const WHEEL_ORDER = { 1: ['fire', 'grass', 'water'], 2: ['fire', 'grass', 'water', 'rock', 'air'] };
function elementWheel(zone, monEl) {
  const ring = WHEEL_ORDER[Math.min(zone, 2)];
  const W = 260, cx = 130, cy = 118, R = 84, r = 23;
  const pos = {};
  ring.forEach((el, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / ring.length; pos[el] = [cx + R * Math.cos(a), cy + R * Math.sin(a)]; });
  if (zone >= 3) { pos.light = [cx - 52, 262]; pos.dark = [cx + 52, 262]; }
  // Săgeată curbată, în culoarea elementului care atacă (stilul B), pe așezarea din A.
  const arrow = (a, b, bend) => {
    if (!pos[a] || !pos[b]) return '';
    const [x1, y1] = pos[a], [x2, y2] = pos[b];
    const d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
    const sx = x1 + ux * (r + 3), sy = y1 + uy * (r + 3), ex = x2 - ux * (r + 8), ey = y2 - uy * (r + 8);
    const mx = (sx + ex) / 2 - uy * bend, my = (sy + ey) / 2 + ux * bend;
    return `<path d="M${sx} ${sy} Q${mx} ${my} ${ex} ${ey}" class="w-ar" stroke="${ELEMENTS[a].color}" marker-end="url(#wa-${a})"/>`;
  };
  const pairs = [['fire', 'grass', 14], ['grass', 'water', 14], ['water', 'fire', 10], ['fire', 'air', -14], ['water', 'rock', 14],
    ['rock', 'fire', 10], ['air', 'grass', -10], ['light', 'dark', -14], ['dark', 'light', -14]];
  const defs = Object.keys(pos).map((el) => `<marker id="wa-${el}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="${ELEMENTS[el].color}"/></marker>`).join('');
  // Numele la hover, sub cerc. Desenul e destul de înalt ca și numele de sub Light/Dark să încapă (nu mai e tăiat).
  const nameTag = (el) => {
    const y = r + 4;
    return `<g class="w-nm"><rect x="-34" y="${y}" width="68" height="20" rx="5"/><text y="${y + 14}" text-anchor="middle">${ELEMENTS[el].name}</text></g>`;
  };
  const nodes = Object.entries(pos).map(([el, [x, y]]) => `<g class="w-n ${el === monEl ? 'mon' : ''}" transform="translate(${x} ${y})" style="--ec:${ELEMENTS[el].color}">
      <circle r="${r}"/><foreignObject x="-18" y="-18" width="36" height="36"><div class="w-ic e-${el}">${elIcon(el)}</div></foreignObject>
      ${nameTag(el)}</g>`).join('');
  return `<div class="sf-wheel"><div class="w-t">Element weakness</div>
    <svg viewBox="0 0 ${W} 312" width="${W}" height="312"><defs>${defs}</defs>
    ${pairs.map(([a, b, k]) => arrow(a, b, k)).join('')}${nodes}</svg>
    <div class="w-l"><b>→</b> 2× damage · the other way ½</div>
    <button class="w-btn">📖 Element chart</button></div>`;
}

// Fereastra cu tabelul (ca la Pokémon): sus monstrul de acum (2x / normal / ½), dedesubt fiecare element al zonei
// cu cine îi dă 2x (deasupra) și cine îi dă ½ (dedesubt, estompat). Mărime fixă.
let CHART_FLIP = false, CHART_DARK = true;
function elementChart(zone, monEl, unlocked = zone, sel = monEl) {
  const open = ZONE_ELEMENTS[Math.max(zone, unlocked)];
  // Monstrul de acum se compară cu elementele zonei lui; un element ales cu clic, cu tot ce ai deschis.
  const els = sel === monEl ? ZONE_ELEMENTS[zone] : open;
  const ic = (el, cls = '') => `<span class="ec-ic e-${el} ${cls}" style="--ec:${ELEMENTS[el].color}" title="${ELEMENTS[el].name}">${elIcon(el)}</span>`;
  const by = (d, m) => els.filter((a) => elementMult(a, d) === m);
  const line = (lab, cls, list) => `<div class="ec-line ${cls}"><span class="ec-lab">${lab}</span>${list.map((a) => ic(a, 'sm')).join('') || '<i>none</i>'}</div>`;
  // Toate cele 7 elemente: sus cele 3 din zona 1, jos Air/Rock (zona 2) și Light/Dark (zona 3).
  // Ce n-ai explorat încă are lacăt. Pe fiecare: Weak to (roșu, sus) = cine îi dă 2x; Strong vs (verde, jos) = cui îi dă el 2x.
  const row = (list) => list.map((a) => ic(a, 'xs')).join('') || '<i>–</i>';
  const names = (l) => l.map((e) => ELEMENTS[e].name).join(', ');
  const zoneOf = (el) => (ZONE_ELEMENTS[1].includes(el) ? 1 : ZONE_ELEMENTS[2].includes(el) ? 2 : 3);
  const cell = (d) => {
    if (!open.includes(d)) return `<div class="ec-cell lock"><div class="ec-tag">&nbsp;</div><div class="ec-row"></div><span class="ec-ic big locked">🔒</span>
      <div class="ec-name">???</div><div class="ec-row"></div><div class="ec-tag">Zone ${zoneOf(d)}</div></div>`;
    const weak = `<div class="ec-tag dn">Weak to</div><div class="ec-row">${row(open.filter((a) => elementMult(a, d) === 2))}</div>`;
    const strong = `<div class="ec-row">${row(open.filter((x) => elementMult(d, x) === 2))}</div><div class="ec-tag up">Strong vs</div>`;
    return `<div class="ec-cell pick ${d === monEl ? 'mon' : ''} ${d === sel ? 'sel' : ''}" data-el="${d}" title="Click to see ${ELEMENTS[d].name}">${weak}${ic(d, 'big')}<div class="ec-name">${ELEMENTS[d].name}</div>${strong}</div>`;
  };
  return `<div class="ec-pop ${CHART_DARK ? 'dark' : ''}"><button class="ec-x" title="Close">✕</button>
    <div class="ec-wrap"><div class="ec-now">${ic(sel, 'huge')}<div class="ec-name">${ELEMENTS[sel].name}${sel === monEl ? ' monster' : ' element'}</div>
      ${line('2× damage', 'ok', by(sel, 2))}${line('Normal', 'eq', by(sel, 1))}${line('½ damage', 'no', by(sel, 0.5))}</div>
    <div class="ec-grid"><h3>Element chart</h3><div class="ec-legend">Example: <b>Fire</b> is <b class="r">weak to</b> ${names(open.filter((a) => elementMult(a, 'fire') === 2))} · <b class="g">strong vs</b> ${names(open.filter((x) => elementMult('fire', x) === 2))} (2× damage)</div>
      <div class="ec-r">${ZONE_ELEMENTS[1].map(cell).join('')}</div><div class="ec-r">${['air', 'rock', 'light', 'dark'].map(cell).join('')}</div></div></div></div>`;
}

// ---------- Vrăji (17 Dec) ----------
// O vrajă = { el, cost, dmg, zone }. Trei pachete (zona 1 / 2 / 3); când un pachet se termină, se amestecă din nou.
function drawSpell(zone) {
  let d = S.spellDecks[zone];
  if (!d || !d.length) {
    d = [];
    for (const el of ZONE_ELEMENTS[zone]) for (const [cost, dmg, n] of SPELL_DECKS[zone]) for (let i = 0; i < n; i++) d.push({ el, cost, dmg, zone, pic: spellPic(cost, dmg, i + zone) });
    S.spellDecks[zone] = shuffle(d);
  }
  return { ...d.pop() };
}
// Poza cărții (assets/spells/<element>_<n>.webp) după (mana, dmg); Dark are două poze pentru 1 mana / 2 dmg.
const SPELL_PICS = { '0,1': ['0', '1'], '1,2': ['2'], '1,3': ['3'], '2,3': ['4'], '2,4': ['5'], '3,4': ['6'], '3,5': ['7'], '4,6': ['8', '9'], '5,8': ['10'] };
function spellPic(cost, dmg, k) { const l = SPELL_PICS[`${cost},${dmg}`]; return l ? l[k % l.length] : null; }
const spellImg = (c) => (c.pic ? (c.el === 'dark' && c.pic === '2' ? `dark_2${'ab'[c.zone % 2]}` : `${c.el}_${c.pic}`) : null);
// Nivelul efectelor = numărul pozei (0-10): 1 = 0-3, 2 = 4-5, 3 = 6-9, 4 = 10. Fără poză: după cost.
const spellTier = (c) => { const n = c.pic ? parseInt(c.pic, 10) : [1, 1, 3, 6, 8, 10][Math.min(5, c.cost)]; return n >= 10 ? 4 : n >= 6 ? 3 : n >= 4 ? 2 : 1; };
const spellLabel = (c) => `${ELEMENTS[c.el].icon} ${ELEMENTS[c.el].name} ${c.dmg} dmg, ${c.cost} mana`;
const fmt = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1));

// Cartea provizorie (până vine grafica): simbolul elementului, dmg mare, costul de mana în colț.
// size: 'mini' (panou) sau 'big' (luptă). vs = elementul monstrului, ca să arate ×2 / ×½.
function spellCardHtml(c, size, vs = null, extra = '', css = '') {
  const E = ELEMENTS[c.el];
  const m = vs ? elementMult(c.el, vs) : 1;
  const badge = m === 2 ? '<span class="sc-x up">×2</span>' : m === 0.5 ? '<span class="sc-x down">×½</span>' : '';
  const img = spellImg(c);
  if (img) return `<div class="scard img ${size}" style="--ec:${E.color};${css}" title="${spellLabel(c)}" ${extra}><img src="assets/spells/${img}.webp" alt="" draggable="false">${badge}</div>`;
  return `<div class="scard ${size}" style="--ec:${E.color};${css}" title="${spellLabel(c)}" ${extra}>
    <span class="sc-mana">${c.cost}</span><span class="sc-zone">${'•'.repeat(c.zone)}</span>
    <span class="sc-el">${elIcon(c.el)}</span><span class="sc-dmg">${c.dmg}</span><span class="sc-name">${E.name}</span>${badge}</div>`;
}

function gainSpell(P, c, next) {
  T('spell_gain', { ...who(P), spell: sl(c), spell_el: c.el, have: P.spells.length, cap: spellCap(P), full: P.spells.length >= spellCap(P) });
  // Admin Easy fights: vrăjile câștigate merg în pachetul tău adevărat (cel pus deoparte), dacă are loc.
  if (ADM.easy && P.admStash) { if (P.admStash.length < baseSlots(P) + P.bonuses.filter((b) => b.type === 'spellslot').reduce((a, b) => a + b.val, 0)) P.admStash.push(c); return next(); }
  if (P.spells.length < spellCap(P)) { P.spells.push(c); return next(); }
  askDrop('Spells full', 'spell', P.spells.map((x) => spellCardHtml(x, 'big')), spellCardHtml(c, 'big'), (sel) => {
    T('drop', { ...who(P), kind: 'spell', took_new: !!sel, new_item: sl(c), dropped: sel ? sel.map((i) => sl(P.spells[i])) : [] });
    if (sel) { log(`You dropped ${sel.length} spell${sel.length > 1 ? 's' : ''} and took ${spellLabel(c)}.`); P.spells = P.spells.filter((_, i) => !sel.includes(i)); P.spells.push(c); }
    else log('You left the new spell.');
    next();
  }, { olds: P.spells, nw: c });
}

// Când cazi (fără vieți) pierzi jumătate din vrăji, la întâmplare.
function loseSpells(P) {
  const lost = Math.floor(P.spells.length * DEFEAT.spellLossPercent / 100);
  shuffle(P.spells);
  P.spells.splice(0, lost);
  return lost;
}

// Lupta cu vrăji: monstrul (fața horror) e la mijloc, sub el Puterea și Mana lui, apoi cărțile jucate
// (carte + carte + ... = dmg) și jos cărțile din mână. Câștigi dacă dmg-ul tău e cel puțin egal cu Puterea (19 Dec: egal = câștigi).
// Vrăjile nu se consumă: după luptă se întorc în mână. bk = locul bossului pe hartă (doar la boss).
// Lupta deschisă acum: consola de admin o cheamă ca să schimbe cărțile pe loc.
let fightRefresh = null;
function fight(m, bk = null) {
  const P = cp();
  // Admin Easy fights: mana 0 (vrăjile de admin costă 0); se poate porni și opri în timpul luptei.
  const manaMax = () => (ADM.easy ? 0 : m.mana);
  const isBoss = bk !== null;
  if (!m.el) m.el = pick(ZONE_ELEMENTS[m.zone]);
  const E = ELEMENTS[m.el];
  const bonus = dmgBonus(P);
  const F = { played: [], done: false };
  // Poza horror la calitate mare (assets/monsters/hd, din pozele originale PNG).
  const img = `assets/monsters/hd/${m.boss ? m.key : m.key + '_horror'}.webp`;
  // Lupta pe tot ecranul, ca la Slay the Spire: monstrul sus la mijloc, cărțile jucate dedesubt cu Attack în dreapta,
  // mâna jos, ieșită pe jumătate din ecran (hover o ridică).
  $('modal-box').classList.add('wide');
  $('modal-box').innerHTML = `<div class="sfight">
    <h2><span class="sf-zi">${ZONE_ICON[m.zone]}</span>Zone ${m.zone}</h2>
    <div class="sf-mon"><img class="monster-img horror" src="${img}" style="--ec:${E.color}">
      <span class="sf-el" data-el="${m.el}" style="--ec:${E.color}">${elIcon(m.el)}<span class="sf-el-nm">${E.name}</span></span></div>${elementWheel(m.zone, m.el)}
    <div class="sf-name">${m.passive ? PASSIVES[m.passive].icon + ' ' : ''}${m.name}${isBoss ? ' (boss)' : ' (angry)'} · <span style="color:${E.color}">${E.name}</span></div>
    <div class="sf-stats"><span class="sf-pow">${swordsDark()} Power <b>${m.power}</b></span><span class="sf-mana"><i class="mdot"></i> Mana <b>${manaMax()}</b></span></div>
    <div class="sf-goal">Deal at least <b>${m.power}</b> damage. Use spells worth up to <b class="sf-mm">${manaMax()}</b> mana.</div>
    <div class="sf-mid"><div class="sf-play"></div><div class="buttons sf-btns"></div></div>
    <div class="sf-info"></div>
    <div class="result"></div>
    <div class="sf-hand"></div></div>`;
  const playEl = document.querySelector('#modal-box .sf-play'), handEl = document.querySelector('#modal-box .sf-hand');
  const infoEl = document.querySelector('#modal-box .sf-info');
  const manaUsed = () => F.played.reduce((a, i) => a + P.spells[i].cost, 0);
  const total = () => F.played.reduce((a, i) => a + P.spells[i].dmg * elementMult(P.spells[i].el, m.el), 0) + bonus;
  const overkill = (t) => m.power > 0 && t >= 2 * m.power;
  let castMax = 1; // câte cărți ai în mână (5/5, 6/6 ...)
  const sizeRow = () => { castMax = Math.max(1, spellCap(P)); playEl.style.setProperty('--cz', Math.min(1, (802 / castMax - 22) / 100).toFixed(3)); };
  sizeRow();
  const canPlay = (i) => !F.done && !F.played.includes(i) && F.played.length < castMax && manaUsed() + P.spells[i].cost <= manaMax();
  const play = (i) => { if (canPlay(i)) { F.played.push(i); draw(); } };
  const unplay = (i) => { if (!F.done) { F.played = F.played.filter((x) => x !== i); draw(); } };
  const draw = () => {
    // Rândul de joc: 6 locuri fixe, cu + între ele și = dmg la final.
    const slots = Array.from({ length: castMax }, (_, k) => {
      const i = F.played[k];
      const card = i === undefined || !P.spells[i] ? '<div class="scard big ph"></div>' : spellCardHtml(P.spells[i], 'big ready', m.el, `data-p="${i}" data-el="${P.spells[i].el}" data-cost="${P.spells[i].cost}" data-tier="${spellTier(P.spells[i])}"`);
      return (k ? `<span class="sf-op ${i === undefined ? 'dim' : ''}">+</span>` : '') + card;
    }).join('');
    const t = total();
    // 22 Dec: roșu = nu ajunge, verde = ajunge, verde cu contur galben + „Overkill” = cel puțin dublul Puterii (recompensă 1 din 4).
    const cls = F.played.length ? (t >= m.power ? (overkill(t) ? 'ok over' : 'ok') : 'no') : '';
    playEl.innerHTML = `${slots}<span class="sf-op">=</span><span class="sf-total ${cls}">${fmt(t)}<span class="sf-ok">Overkill</span></span>`;
    infoEl.innerHTML = `<span><i class="mdot"></i> Mana used <b>${manaUsed()}/${manaMax()}</b></span>`
      + `<span>Cards <b>${F.played.length}/${castMax}</b></span>`
      + `<span class="${bonus ? '' : 'inv'}">${swordsSvg()} Bonus <b>+${bonus}</b></span>`;
    // Mâna în evantai, jos pe ecran. Cărțile jucate pleacă din mână.
    const left = P.spells.map((c, i) => i).filter((i) => !F.played.includes(i));
    const n = left.length;
    const step = Math.min(122, n > 1 ? 760 / (n - 1) : 0);
    handEl.innerHTML = n ? left.map((i, k) => {
      const off = k - (n - 1) / 2;
      const st = `--x:${off * step}px;--r:${off * 4}deg;--y:${Math.abs(off) ** 2 * 5}px;z-index:${k + 1}`;
      return spellCardHtml(P.spells[i], `big hc ${canPlay(i) ? 'can' : 'off'}`, m.el, `data-h="${i}" data-el="${P.spells[i].el}" draggable="true"`, st);
    }).join('') : (P.spells.length ? '' : '<div class="sf-empty">You have no spells.</div>');
    handEl.querySelectorAll('[data-h]').forEach((e) => {
      e.onclick = () => play(+e.dataset.h);
      e.ondragstart = (ev) => ev.dataTransfer.setData('text/plain', 'h' + e.dataset.h);
    });
    playEl.querySelectorAll('[data-p]').forEach((e) => {
      e.onclick = () => unplay(+e.dataset.p);
      e.draggable = !F.done;
      e.ondragstart = (ev) => ev.dataTransfer.setData('text/plain', 'p' + e.dataset.p);
    });
  };
  // Tragi o carte din mână în rândul de joc (sau înapoi). Clic face același lucru.
  const drop = (zone, fn) => {
    zone.ondragover = (ev) => ev.preventDefault();
    zone.ondrop = (ev) => { ev.preventDefault(); fn(ev.dataTransfer.getData('text/plain')); };
  };
  drop(playEl, (d) => d[0] === 'h' && play(+d.slice(1)));
  drop(handEl, (d) => d[0] === 'p' && unplay(+d.slice(1)));
  const cast = () => {
    if (F.done) return;
    F.done = true;
    fightRefresh = null;
    stopCharge();
    if (HEADLESS) { draw(); return finish(); }
    // Efecte (src/fx.js): fiecare carte lovește monstrul, apoi se arată rezultatul.
    const cards = [...playEl.querySelectorAll('[data-p]')].map((e, k) => ({ el: e.dataset.el, cost: +e.dataset.cost, rect: e.getBoundingClientRect(), mult: elementMult(e.dataset.el, m.el) }));
    document.querySelector('#modal-box .sf-btns button')?.setAttribute('disabled', '');
    draw();
    const willLose = total() < m.power, shB = P.bonuses.find((b) => b.type === 'shield');
    const shielded = shB ? { from: shB.charges ?? SHIELD_CHARGES, to: (shB.charges ?? SHIELD_CHARGES) - 1 } : null;
    // Puterea scade live cu fiecare lovitură (dmg-ul cărții cu elementul), iar bonusul lovește la final.
    const powEl = document.querySelector('#modal-box .sf-pow b');
    let left = m.power;
    const dmgs = F.played.map((i) => P.spells[i].dmg * elementMult(P.spells[i].el, m.el));
    // 22 Dec: sub 0 Puterea arată cu roșu cât ai dat peste (ex. -10).
    const dropPow = (d) => { left -= d; if (powEl) { powEl.textContent = left < 0 ? '-' + fmt(-left) : fmt(left); powEl.classList.toggle('neg', left < 0); powEl.classList.remove('pow-hit'); void powEl.offsetWidth; powEl.classList.add('pow-hit'); } };
    attackFx(cards, document.querySelector('#modal-box .sf-mon .monster-img'), (k) => dropPow(dmgs[k]), bonus ? () => dropPow(bonus) : null).catch(() => {})
      // Dacă monstrul câștigă: 1,5 s pauză după efecte, apoi personajul pe ecran cu slash + inimă tăiată, abia apoi Leave.
      .then(() => willLose ? new Promise((r) => setTimeout(r, 1500)).then(() => loseFx(P.img, P.color, shielded)).catch(() => {})
        : dissolveFx(document.querySelector('#modal-box .sf-mon .monster-img'), m.el).catch(() => {}))
      .then(() => { draw(); finish(); });
  };
  const finish = () => {
    const t = total();
    const res = document.querySelector('#modal-box .result');
    if (!res) return; // fereastra luptei nu mai e deschisă (apel întârziat): nimic de făcut
    const used = F.played.map((i) => spellLabel(P.spells[i]));
    const k = stOf(P);
    m.fights = (m.fights || 0) + 1;
    const fightLog = (win, shield) => {
      k.fights++; k.cards += F.played.length;
      F.played.forEach((i) => { const el = P.spells[i].el; k.casts[el] = (k.casts[el] || 0) + 1; });
      if (win) { k.fightWins++; if (m.fights === 1) k.fightFirst++; } else if (!shield) k.lifeLost++;
      T('spell_fight', { ...who(P), boss: isBoss, passive: m.passive || null, monster: m.name, m_el: m.el, power: m.power, mana: manaMax(), spells: F.played.map((i) => sl(P.spells[i])), n_cards: F.played.length,
        mana_used: manaUsed(), dmg: t, bonus, win, overkill: win && overkill(t), try: m.fights, hand: P.spells.length, shield: !!shield });
    };
    if (t >= m.power) {
      res.className = 'result win';
      fightLog(true, false);
      vampHeal(P);
      if (isBoss) return bossBeaten(m, bk, res);
      if (S.board.get(P.heroPos)) S.board.get(P.heroPos).foe = null;
      const sp = drawSpell(m.zone);
      res.textContent = `You won (${fmt(t)} to ${m.power})!`;
      log(`You defeated ${m.name} (${fmt(t)} dmg vs ${m.power}). +1 spell.`);
      if (HEADLESS) { setButtons([['Continue', () => { hideModal(); gainSpell(P, sp, () => { render(); afterMove(); }); }]]); }
      else {
        // Recompensa (19 Dec): 3 cărți apar în locul monstrului, alegi 1 (click) sau Skip (roșu).
        // Cele nealese se întorc sub pachetul zonei. La tame rămâne 1 carte, ca înainte.
        setButtons([]);
        const picks = [sp, drawSpell(m.zone), drawSpell(m.zone)];
        if (overkill(t)) picks.push(drawSpell(m.zone)); // Overkill: 4 cărți de ales în loc de 3
        const back = (keep) => { picks.forEach((c) => { if (c !== keep) S.spellDecks[m.zone].unshift({ ...c }); }); };
        // Jos apare pachetul tău întreg (toate vrăjile pe care le ai), ca să știi ce ai înainte să alegi (20 Dec).
        { const ds = P.spells, dn = ds.length, dstep = Math.min(122, dn > 1 ? 760 / (dn - 1) : 0);
          handEl.innerHTML = dn ? ds.map((c, k) => { const off = k - (dn - 1) / 2;
            return spellCardHtml(c, 'big hc', m.el, '', `--x:${off * dstep}px;--r:${off * 4}deg;--y:${Math.abs(off) ** 2 * 5}px;z-index:${k + 1}`); }).join('') : ''; }
        document.querySelector('#modal-box .sfight')?.classList.add('choosing'); // restul ferestrei devine gri și întunecat
        const mon = document.querySelector('#modal-box .sf-mon');
        mon.querySelector('.sf-el')?.style.setProperty('opacity', '0');
        document.querySelector('#modal-box .sf-wheel')?.style.setProperty('visibility', 'hidden');
        mon.insertAdjacentHTML('beforeend', `<div class="rw rw3${picks.length > 3 ? ' rw4' : ''}"><div class="rw-t">Choose 1 card</div>
          <div class="rw-row">${picks.map((c, k) => `<div class="rw-card" data-k="${k}" data-el="${c.el}" style="--ec:${ELEMENTS[c.el].color}"><div class="rw-in"><div class="rw-back"></div><div class="rw-front">${spellCardHtml(c, 'zoom')}</div></div></div>`).join('')}</div>
          <button class="rw-x" title="Take none of these spells">Skip</button></div>`);
        $('modal-box')._bot = { kind: 'reward', picks, tries: 0 };
        mon.querySelectorAll('.rw-card').forEach((e) => {
          e.querySelectorAll('[title]').forEach((t) => t.removeAttribute('title')); // tooltip-ul nativ vine abia după ~1 s
          formFx(e.querySelector('.rw-in') || e, e.dataset.el, +e.dataset.k * 260);
          e.onclick = () => { const c = picks[+e.dataset.k]; back(c); T('spell_pick', { ...who(P), spell: sl(c), spell_el: c.el, slot: +e.dataset.k }); hideModal(); gainSpell(P, c, () => { render(); afterMove(); }); };
        });
        mon.querySelector('.rw-x').onclick = () => { back(null); T('spell_discard', { ...who(P), spell: sl(sp), spell_el: sp.el, none: true }); log(`You took none of the ${picks.length} spells.`); hideModal(); render(); afterMove(); };
      }
    } else {
      res.className = 'result lose';
      const sh = P.bonuses.findIndex((b) => b.type === 'shield');
      // Scutul (3x) pierde o barieră; la 0 cartea dispare.
      if (sh >= 0) { const sb = P.bonuses[sh]; sb.charges = (sb.charges ?? SHIELD_CHARGES) - 1; if (sb.charges <= 0) removeBonus(P, sh); } else P.lives--;
      P.lastFoe = m.name;
      // Monstrul rămâne pe placă (token pe hartă): te poți întoarce la el mai târziu (18 Dec).
      if (!isBoss && S.board.get(P.heroPos)) S.board.get(P.heroPos).foe = m;
      fightLog(false, sh >= 0);
      res.textContent = `Not enough (${fmt(t)} to ${m.power}). ${sh >= 0 ? (shLeft(P) ? `Your Shield took the hit: no life lost (${shLeft(P)}x left).` : 'Your Shield took the last hit and broke. No life lost.') : '-1 life.'}`;
      log((used.length ? `You cast ${used.length} spell${used.length > 1 ? 's' : ''}, ${fmt(t)} dmg. ` : '')
        + (sh >= 0 ? `${m.name} hit your Shield. No life lost.` : `${m.name} hurt you. ${Math.max(P.lives, 0)} ${P.lives === 1 ? 'life' : 'lives'} left.`));
      if (P.lives <= 0) setButtons([['Continue', () => { hideModal(); knockedOut(); }]]);
      // Fără Try again (18 Dec): îți vezi damage-ul și poți aranja cărțile cum vrei, deci o reîncercare nu ar fi un risc.
      else setButtons([
        ['Leave ➜', () => { bump(P, 'leave'); T('choice', { ...who(P), kind: 'leave', monster: m.name, boss: isBoss }); hideModal(); render(); afterMove(); }],
      ]);
    }
    render();
  };
  // Butonul Element chart deschide tabelul peste luptă; ✕ sau clic în afara lui îl închide.
  const wb = document.querySelector('#modal-box .w-btn');
  wb.onclick = () => {
    const box = document.querySelector('#modal-box .sfight');
    box.insertAdjacentHTML('beforeend', `<div class="ec-back">${elementChart(m.zone, m.el, P.zoneReached || m.zone)}</div>`);
    const back = box.querySelector('.ec-back');
    let sel = m.el;
    const show = () => { back.innerHTML = elementChart(m.zone, m.el, P.zoneReached || m.zone, sel); };
    back.onclick = (e) => {
      if (e.target === back || e.target.classList.contains('ec-x')) return back.remove();
      const c = e.target.closest('.ec-cell.pick');
      if (c) { sel = c.dataset.el; show(); }
    };
  };
  draw();
  fightRefresh = () => {
    if (F.done || !playEl.isConnected) return;
    F.played = []; // cărțile puse pe rând erau din mâna veche
    sizeRow();
    for (const el of document.querySelectorAll('#modal-box .sf-mana b, #modal-box .sf-mm')) el.textContent = manaMax();
    draw();
  };
  if (!HEADLESS) startCharge();
  setButtons([['⚔️ Attack', cast]]);
  $('modal').classList.remove('hidden');
}

// Fața „cute” a bossului = cartea personajului cu același nume (Nosferatu = Vampire, Werewolf = Wolf).
const BOSS_CUTE = { boss_druid: 'druid', boss_fairy: 'fairy', boss_nosferatu: 'vampire', boss_warrior: 'warrior', boss_werewolf: 'wolf', boss_witch: 'witch' };
function bossFight(bk) {
  const cell = S.board.get(bk);
  if (cell && !cell.bossMon) cell.bossMon = pick(BOSSES);
  const m = { ...(cell ? cell.bossMon : pick(BOSSES)), zone: 3 };
  { const P = cp(), k = stOf(P); if (k.bossTurn == null) { k.bossTurn = S.turn; k.tilesAtBoss = k.tiles; } T('boss_reach', { ...who(P), boss: m.name, tiles: k.tiles }); }
  log('You reached a boss!');
  // 19 Dec: la boss întâi încerci tame cu zarurile (boss-ul arată ca personajul lui, varianta cute);
  // dacă nu merge, lupta cu vrăji (cartea de boss). Tame reușit = boss învins (trofeu), fără pet.
  if (!m.cuteImg) {
    const ch = Object.values(CLASSES).flatMap((c) => c.characters).find((c) => c.name === BOSS_CUTE[m.key]);
    if (ch) m.cuteImg = `assets/characters/${ch[Math.random() < 0.5 ? 'female' : 'male']}`;
    if (cell && cell.bossMon) cell.bossMon.cuteImg = m.cuteImg;
  }
  const go = () => showModal(monsterHtml(m, false, 'Try to tame the boss with your dice. If it fails, you fight it with spells.'), [['Tame', () => tame(m, bk)]]);
  if (HEADLESS) return go();
  if (S.bossIntro) return; // 24 Dec: un al doilea apel cât rulează intro-ul (bot, clic dublu) nu mai deschide o a doua luptă peste prima
  S.bossIntro = true;
  bossIntroFx(m.name).catch(() => {}).then(() => { S.bossIntro = false; go(); });
}

function bossBeaten(m, bk, res) {
  const P = cp();
  if (!HEADLESS) fireworksFx();
  P.trophies++;
  S.bossesDefeated++;
  // Câștigătorul nu mai joacă; ceilalți continuă până se strâng destui câștigători.
  // În Free for all fiecare boss e o placă separată și moare; în celelalte moduri bossul rămâne pentru ceilalți.
  P.done = true;
  if (S.mode.free || S.bossesDefeated >= S.bossNeed) S.board.get(bk).defeated = true;
  (S.placings = S.placings || []).push(P.idx);
  log(`Boss defeated! (${S.bossesDefeated}/${S.bossNeed}). Trophy for Player ${P.idx + 1}.`);
  if (S.bossesDefeated >= S.bossNeed) {
    res.textContent = `You defeated the ${m.name}! The game is over.`;
    S.over = true;
    clearTimer();
    setButtons([['See the result', () => victory()]]);
  } else {
    const left = S.bossNeed - S.bossesDefeated;
    res.textContent = `You defeated the ${m.name}! You won a place and stop playing. ${left} more to go.`;
    setButtons([['Continue', () => { hideModal(); P.pending = null; endTurnNow(); }]]);
  }
  render();
}

// ---------- Ture, vieți, sfârșit ----------
function clearTimer() {
  if (S && S.timer) { clearInterval(S.timer.id); S.timer = null; }
}

// După ultima mutare a turei: cronometru de 15 secunde (poți aranja lucruri sau apăsa End turn).
function startEndTimer() {
  clearTimer();
  if (S.tut && !S.tut.done) return; // în tutorial tura nu se termină singură (citești în liniște)
  S.timer = { left: END_TURN_SECONDS };
  S.timer.id = setInterval(() => {
    S.timer.left--;
    if (S.timer.left <= 0) { S.autoEnds = (S.autoEnds || 0) + 1; endTurnNow(); } else renderSteps();
  }, 1000);
}

function endTurnNow() {
  if (!S || S.over || S.setup || !$('modal').classList.contains('hidden')) return;
  const P = cp();
  if (P.rotating) finishRotate(false);
  clearTimer();
  P.movesLeft = 0;
  P.retrace = false;
  // 24 Dec: și dacă termini tura fără să lupți, monstrul rămâne pe placă.
  // 29 Dec: un monstru văzut (fereastra lui s-a deschis) își păstrează numele și elementul; unul nevăzut poate fi altul data viitoare.
  if (P.pending && P.pending.type === 'monster') { const c = S.board.get(P.pending.k || P.heroPos); if (c) c.wild = { zone: P.pending.zone, m: P.pending.m }; }
  P.pending = null;
  P.meet = null; P.meetMon = null;
  nextPlayer();
  render();
}

function afterMove() {
  if (S.over) return;
  const P = cp();
  P.pending = null;
  P.movesLeft--;
  if (P.movesLeft <= 0) startEndTimer();
  render();
}

// Începutul turei: în loc de fereastră mare, un cerc cu personajul și o săgeată deasupra plăcii pe care stă (3 secunde).
function showTurnModal() {
  const P = cp();
  S.turnT = Date.now(); S.turnActed = false;
  S.cue = { p: P.idx, t: Date.now() };
  const mine = S.cue;
  setTimeout(() => { if (S && S.cue === mine) { S.cue = null; renderBoard(); } }, 1500);
  render();
}

// 24 Dec: cine stă o tură (a căzut) vede asta clar: un mesaj pe ecran 3 s (și la invitați).
function restToast(P) {
  if (HEADLESS) return;
  let t = $('rest-toast');
  if (!t) { t = document.createElement('div'); t.id = 'rest-toast'; document.body.appendChild(t); }
  t.innerHTML = `<span class="rt-face" style="${faceStyle(P)}"></span><span class="rt-txt">💤 ${P.name} fell and skips this turn</span>`;
  t.classList.remove('hidden');
  clearTimeout(restToast.t); restToast.t = setTimeout(() => t.classList.add('hidden'), 3000);
}
// Trece la următorul jucător. Cine are cooldown ratează tura.
function nextPlayer() {
  clearTimer();
  const prev = S.cur;
  for (let guard = 0; guard < 20; guard++) {
    S.cur = (S.cur + 1) % S.n;
    if (S.cur === 0) S.turn++;
    const P = cp();
    if (P.done) continue; // a câștigat deja: nu mai joacă
    if (P.cooldown > 0) { P.cooldown--; log(`${P.name} rests and skips the turn.`); restToast(P); continue; }
    P.movesLeft = movesPerTurn(P);
    P.stepsLeft = stepsPerTurn(P);
    P.walkDone = false;
    P.discardUsed = false;
    P.freeRotUsed = false; P.leftTame = false;
    break;
  }
  if (S.n > 1 && S.cur !== prev) { if (!ONL.on || (ONL.playing && ONL.role === 'host')) focusOn(cp()); showTurnModal(); } // 24 Dec: și offline, camera merge pe cel de la rând
  else { S.turnT = Date.now(); S.turnActed = false; }
}

function knockedOut() {
  const P = cp();
  const potion = P.bonuses.findIndex((b) => b.type === 'revive');
  if (potion >= 0) {
    P.bonuses.splice(potion, 1);
    P.lives = 1;
    T('revive', who(P));
    log('Revive: you got up with 1 life.');
    return showModal('<h2>Revive!</h2><p class="info">You get up with 1 life, lose nothing and do not skip a turn.</p>',
      [['Continue', () => { hideModal(); render(); afterMove(); }]]);
  }
  defeat();
}

function defeat() {
  const P = cp();
  const lost = loseSpells(P);
  stOf(P).deaths++;
  T('knocked_out', { ...who(P), foe: P.lastFoe || '', lost_spells: lost });
  P.lives = DEFEAT.livesAfter;
  P.cooldown = DEFEAT.cooldownTurns;
  P.pending = null;
  log(`Out of lives. You lose ${lost} ${lost === 1 ? 'spell' : 'spells'}, skip a turn and come back with 1 life.`);
  showModal(`<h2>You fell!</h2><img src="assets/items/1_skull.png" style="width:60px">
    <p class="info">It is not game over. You lose ${lost} of your spells, skip a turn and come back with 1 life.<br>
    Look for a fountain or a castle to heal.</p>`,
    [['Get up', () => { hideModal(); P.movesLeft = 0; nextPlayer(); render(); }]]);
}

function victory() {
  endReport('win');
  // Clasament: locurile se dau în ordinea în care s-au învins bossii (locuri = bossNeed = jucători - 1, minim 1, în toate modurile).
  const order = [...new Set(S.placings && S.placings.length ? S.placings : S.players.filter((p) => p.trophies > 0).map((p) => p.idx))].map((i) => S.players[i]);
  const ORD = ['first', 'second', 'third'];
  if (S.n === 1) {
    showModal(`<h2>You won!</h2><div class="vic-rows"><div class="vic-row" style="--pc:${order[0].color}"><img src="${order[0].img}"><span class="vic-t">Player 1: ${order[0].name}</span></div></div>
      <p class="info vic-info">Boss defeated in <b>${S.turn}</b> turns.</p>`, [['New game', () => { hideModal(); backToSelect(); }]]);
    return;
  }
  showModal(`<h2>${order.length > 1 ? 'They won!' : 'Winner!'}</h2>
    <div class="vic-rows">${order.map((p, i) => `<div class="vic-row" style="--pc:${p.color}"><img src="${p.img}"><span class="vic-t"><b>Player ${p.idx + 1}: ${p.name}</b> has won ${ORD[i] || (i + 1) + 'th'} place</span></div>`).join('')}</div>
    <p class="info vic-info">Bosses defeated: ${S.bossesDefeated}, in <b>${S.turn}</b> turns.</p>`,
    [['New game', () => { hideModal(); backToSelect(); }]]);
}

function backToSelect() {
  if (S && !S.over) endReport('quit');
  clearTimer();
  adminClear(true); adminRender(); // înapoi în meniu: consola de admin se resetează (Pixelated rămâne, e și pentru meniu)
  resetSlots();
  renderSelect();
  $('game-screen').classList.add('hidden');
  $('select-screen').classList.remove('hidden');
  if (ONL.on && ONL.role === 'host') {
    ONL.playing = false; NETW.stopHostMirror();
    ONL.seats.forEach((x, i) => { if (i > 0 && x && (x.wasHuman || (!x.bot && !NETW.NET.conns.includes(x.link)))) ONL.seats[i] = null; else if (x) { x.back = false; } });
    hostPanel();
    SEL.slots = Array.from({ length: SEL.n }, () => null);
    ONL.seats.forEach((x, i) => { if (x && x.bot && i < SEL.n) SEL.slots[i] = freePick(); }); // boții rămân, cu un erou nou
    renderSelect(); lobbySend();
  }
}

// ---------- Desenarea ----------
// Efecte pe plăci (src/fx.js): sar/praf la o placă nouă, fum când apare un monstru. Se rulează după ce harta e desenată.
function flushCellFx() {
  if (!S || !S.fxCells || !S.fxCells.length) return;
  const list = S.fxCells; S.fxCells = [];
  list.forEach(({ k, kind }) => {
    const el = document.querySelector(`#board .cell[data-k="${k}"]`);
    if (!el) return;
    if (kind === 'place') { tilePopFx(el); sfx('tile'); } else fumeFx(el);
  });
}
function render() {
  if (HEADLESS) return;
  hideHoverPop();
  renderBoard();
  flushCellFx();
  renderPanel();
  renderSteps();
  renderDecks();
}

// Partea din hartă care se vede. Modul Free: pe masă se vede toată harta (pătrățele mici),
// la zoom doar cât s-a extins (cel puțin 13 x 13).
function viewBounds() {
  if (!S.mode.free || S.view === 'table') return { r0: 0, r1: S.N - 1, c0: 0, c1: S.N - 1 };
  let r0 = FREE_C - 6, r1 = FREE_C + 6, c0 = FREE_C - 6, c1 = FREE_C + 6;
  for (const k of S.board.keys()) {
    const [r, c] = parse(k);
    r0 = Math.min(r0, r - 2); r1 = Math.max(r1, r + 2); c0 = Math.min(c0, c - 2); c1 = Math.max(c1, c + 2);
  }
  return { r0: Math.max(0, r0), r1: Math.min(S.N - 1, r1), c0: Math.max(0, c0), c1: Math.min(S.N - 1, c1) };
}

// Vederea „Table”: harta întreagă stă pe masa din fundal (masa are ~36% din lățimea imaginii).
function tableCell() {
  const w = $('board-wrap').clientWidth, h = $('board-wrap').clientHeight;
  const bgW = Math.max(w, h * 16 / 9);
  return Math.max(8, Math.min(64, Math.floor(bgW * 0.359 * 0.72 / S.N)));
}
const ZOOM_MIN = 12, ZOOM_MAX = 150;
function cellSize(rows, cols) {
  const w = $('board-wrap').clientWidth, h = $('board-wrap').clientHeight;
  if (S.view === 'zoom') {
    // Fără scroll: se potrivește singur (încape toată harta). După scroll: mărimea aleasă de tine.
    if (S.zoomSz) return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(S.zoomSz)));
    return Math.max(20, Math.floor(Math.min((h - 150) / rows, (w - 240) / cols)));
  }
  return tableCell();
}
// La zoom, masa din fundal crește la fel ca pătrățelele (aceeași proporție ca în vederea Table).
function setBackground(sz, r0, r1, c0, c1) {
  const wrap = $('board-wrap');
  const w = wrap.clientWidth, h = wrap.clientHeight;
  const bgW = Math.max(w, h * 16 / 9);
  const k = S.view === 'zoom' ? Math.min(5, sz / tableCell()) : 1;
  const W = bgW * k, H = W * 9 / 16;
  const center = S.mode.free ? FREE_C : (S.N - 1) / 2; // centrul mesei = centrul hărții
  const cols = c1 - c0 + 1, rows = r1 - r0 + 1;
  const pan = S.view === 'zoom' ? S.pan : { x: 0, y: 0 };
  const tx = (w - cols * sz) / 2 + (center - c0 + 0.5) * sz + pan.x;
  const ty = (h - rows * sz) / 2 + (center - r0 + 0.5) * sz + pan.y;
  wrap.style.backgroundSize = `${W}px ${H}px`;
  wrap.style.backgroundPosition = `${tx - W / 2}px ${ty - H / 2}px`;
}

// Locul unde se află un boss care poate fi atacat din nou (dacă ai pierdut lupta).
function bossTarget(P) {
  if (S.mode.free) {
    const cell = S.board.get(P.heroPos);
    return cell && cell.special === 'boss' && !cell.defeated ? P.heroPos : null;
  }
  // 21 Dec: bossul din mijloc are 4 drumuri, deci îl poți ataca de pe orice placă lipită de el care are drum spre el.
  const boss = S.board.get(S.bossPos);
  if (boss.defeated) return null;
  const [br, bc] = parse(S.bossPos), [hr, hc] = parse(P.heroPos), cell = S.board.get(P.heroPos);
  const d = DIRS.findIndex(([dr, dc]) => hr + dr === br && hc + dc === bc);
  return d >= 0 && cell && cell.roads[d] && boss.roads[(d + 2) % 4] ? S.bossPos : null;
}

// Pătratul din mijloc: fiecare latură are culoarea jucătorului care stă acolo.
function plazaStyle(r, c) {
  const rr = r - (FREE_C - 1), cc = c - (FREE_C - 1);
  const sideCol = {};
  S.players.forEach((p) => { sideCol[p.side] = p.color; });
  const g = [];
  const mk = (dir, col) => `linear-gradient(${dir}, ${col}ee, ${col}00)`;
  if (rr === 2 && sideCol[0]) g.push(mk('to top', sideCol[0]));
  if (cc === 0 && sideCol[1]) g.push(mk('to right', sideCol[1]));
  if (rr === 0 && sideCol[2]) g.push(mk('to bottom', sideCol[2]));
  if (cc === 2 && sideCol[3]) g.push(mk('to left', sideCol[3]));
  g.push('linear-gradient(#e1d2b4, #e1d2b4)');
  return g.join(', ');
}

// Săgeata gri închis de pe hartă (➜ arată spre est, o rotim după direcție).
const arrowHtml = (dir, color, ghost = false) =>
  `<div class="arrow-mark${ghost ? ' ghost' : ''}" style="--pc:${color}"><span style="transform:rotate(${(dir - 1) * 90}deg)">➜</span></div>`;

function renderBoard() {
  if (HEADLESS) return;
  const b = $('board');
  const { r0, r1, c0, c1 } = viewBounds();
  const rows = r1 - r0 + 1, cols = c1 - c0 + 1;
  const sz = cellSize(rows, cols);
  b.className = (S.view === 'table' ? 'table-view' : '') + (sz < 22 ? ' small' : '');
  b.style.gridTemplateColumns = `repeat(${cols}, ${sz}px)`;
  b.style.gridTemplateRows = `repeat(${rows}, ${sz}px)`;
  S.curSz = sz;
  b.style.transform = S.view === 'zoom' ? `translate(${S.pan.x}px, ${S.pan.y}px)` : '';
  // 27 Dec: 45° view (View menu, every map). The map always starts in top view.
  // It tilts around the point in the middle of the screen, so what you look at stays in the middle.
  if (S.cam === 'iso') {
    const pan = S.view === 'zoom' && S.pan ? S.pan : { x: 0, y: 0 };
    b.style.transform = `${b.style.transform} rotateX(45deg)`.trim();
    b.style.transformOrigin = `calc(50% - ${pan.x}px) calc(50% - ${pan.y}px)`;
  } else b.style.transformOrigin = '';
  if (S.mode.demo && S.grid) b.classList.add('grid');
  viewMenuPaint();
  $('board-wrap').classList.toggle('zoomed', S.view === 'zoom');
  $('board-wrap').classList.toggle('table-mode', S.view === 'table');
  setBackground(sz, r0, r1, c0, c1);
  b.style.fontSize = `${Math.round(sz * 0.55)}px`; // săgețile de pe hartă cresc cu pătrățelul
  b.innerHTML = '';
  $('view-btn').textContent = S.view === 'table' ? '🔍 Zoom in' : '🎲 See the table';
  const P = cp();
  const h = handOf(P)[P.selected];
  const canAct = canPlace(P);
  const valid = new Set(h && canAct && !P.retrace ? validCells(h) : []);
  // Admin Free place: only the green cells show (no red on the whole map).
  const around = ADM.place ? valid : new Set(h && canAct && !P.retrace && !P.rotating ? aroundCells(P).map(([r, c]) => key(r, c)) : []);
  if (!around.has(S.hoverCell)) S.hoverCell = null;
  const retr = new Set(P.retrace && canAct ? retraceTargets(P) : []);
  const walk = walkTargets(P);
  if (!walk.has(S.walkHover)) S.walkHover = null;
  const arrowSpots = new Set(S.setup && S.setupKind ? arrowCells() : []);
  const maxZone = Math.max(...S.players.map((p) => p.zoneReached));
  const bt = canAct ? bossTarget(P) : null;
  const zoneAt = (r, c) => (!inBounds(r, c) ? 0 : zoneOf(r, c));
  const line = '2px dashed rgba(255, 210, 120, .55)';
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const k = key(r, c), cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.k = k;
      const z = S.mode.free ? 0 : zoneOf(r, c);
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
          if (!placed.defeated) cell.classList.add('boss-live');
          cell.innerHTML += placed.defeated
            ? '<span class="badge boss" style="font-size:1.4em;text-align:center">🏆</span>'
            : '<img class="badge boss" src="assets/items/monster_token.png" title="Boss">';
        }
        // Monstru lăsat în urmă: un token rotund cu poza lui, ca să știi că te poți întoarce.
        if (placed.foe && placed.special !== 'boss') {
          const f = placed.foe;
          cell.innerHTML += `<img class="badge foe" src="assets/monsters/${f.key}_cute.webp" style="--ec:${ELEMENTS[f.el || 'fire'].color}" title="${f.name} is still here. Walk back to fight it.">`;
        }
        // Ce așteaptă pe placa nouă (monstru, comoară, odihnă) până alegi Fight / Explore / Skip.
        const pend = S.players.find((p) => p.pending && p.pending.k === k);
        if (placed.wild && !placed.foe && !(pend && pend.pending.type === 'monster')) cell.innerHTML += '<img class="badge pend" src="assets/items/monster_token.png" title="A monster waits here. Walk back to meet it.">';
        if (pend && !['boss', 'foe'].includes(pend.pending.type)) {
          const t = pend.pending.type;
          cell.innerHTML += t === 'monster' ? '<img class="badge pend" src="assets/items/monster_token.png">'
            : t === 'chest' ? '<img class="badge pend" src="assets/items/chest.png">' : `<span class="badge pend">${HEAL_IC}</span>`;
        }
        if (P.rotating && k === P.heroPos) cell.classList.add('rotating');
        if (ADM.tp && k !== P.heroPos && !S.setup) { cell.classList.add('walk', 'tp'); cell.style.setProperty('--pc', P.color); cell.onclick = (e) => { e.stopPropagation(); adminTeleport(k); }; }
        else if (k === bt) { cell.classList.add('walk', 'boss-target'); cell.style.setProperty('--pc', P.color); cell.onclick = (e) => { e.stopPropagation(); bossFight(k); }; }
        if (ADM.tp) { /* Teleport is on: every tile is a target (set above) */ } else if (retr.has(k)) { cell.classList.add('valid'); cell.onclick = (e) => { e.stopPropagation(); retraceTo(k); }; }
        else if (walk.has(k) && k !== bt) {
          cell.classList.add('walk');
          cell.style.setProperty('--pc', P.color);
          cell.onclick = (e) => { e.stopPropagation(); walkTo(k); };
          cell.onmouseenter = () => { S.walkHover = k; drawWalkPath(P, walk.get(k)); };
          cell.onmouseleave = () => { if (S.walkHover === k) { S.walkHover = null; drawWalkPath(P, null); } };
        }
        const here = S.players.filter((p) => p.heroPos === k && !p.kicked);
        // Jucătorul activ: placa lui are un glow în culoarea lui dedesubt.
        if (here.includes(P) && !S.setup) { cell.classList.add('active-tile'); cell.style.setProperty('--pc', P.color); }
        if (S.cue && S.cue.p === P.idx && here.includes(P) && !S.setup) {
          const m = document.createElement('div');
          m.className = 'turn-cue';
          m.style.setProperty('--pc', P.color);
          m.style.animationDelay = `-${Date.now() - S.cue.t}ms`;
          // Pe diagonală, spre centrul hărții: acolo nu se pun niciodată plăci, deci nu acoperă locurile verzi.
          const mid = (S.N - 1) / 2;
          const dy = r > mid ? -1 : 1, dx = c > mid ? -1 : 1;
          m.style.setProperty('--dx', dx); m.style.setProperty('--dy', dy);
          const fs = Math.round(Math.max(34, Math.min(60, S.curSz * 0.95)));
          m.style.setProperty('--fs', `${fs}px`);
          m.style.setProperty('--ang', `${Math.atan2(dx, -dy) * 180 / Math.PI}deg`);
          m.innerHTML = `<div class="cue-face" style="${faceStyle(P)}"></div><span class="cue-arrow"><i>▼</i></span>`;
          cell.appendChild(m);
        }
        here.forEach((p, i) => {
          const t = document.createElement('div');
          t.className = 'hero-token' + (p === P ? ' current' : '');
          t.style.cssText = faceStyle(p);
          t.style.borderColor = p.color;
          if (here.length > 1) {
            t.style.width = '44%'; t.style.height = '44%';
            t.style.left = i % 2 ? '52%' : '4%'; t.style.top = i < 2 ? '4%' : '52%';
          }
          cell.appendChild(t);
        });
      } else {
        if (!S.mode.free) cell.classList.add('z' + z); // culoarea zonei (verde / albastru / mov), transparentă
        if (!S.mode.free && z > maxZone) cell.classList.add('locked');
        const arrow = S.arrows.get(k);
        if (arrow) cell.innerHTML = arrowHtml(arrow.dir, COLORS[arrow.p]);
        const restore = cell.innerHTML;
        if (around.has(k)) {
          const ok = valid.has(k);
          cell.classList.add(ok ? 'valid' : 'invalid');
          if (ok) cell.onclick = (e) => { e.stopPropagation(); placeTile(r, c); };
          else cell.onclick = (e) => { e.stopPropagation(); };
          const showGhost = () => {
            const spin = Date.now() - (S.spunAt || 0) < 250 ? ' spin' : '';
            const wz = !ok && !S.mode.free && tileById(h.id).zone !== z;
            showTilePop(h, ok, wz);
            cell.classList.toggle('wrongz', wz); // hașura roșie și pe tile-ul de pe hartă
            cell.innerHTML = `<img class="tile ghost${spin}" src="assets/tiles/${h.id}.jpg" style="--r:${h.rot * 90}deg;--sd:${S.spinDir || 1};transform:rotate(${h.rot * 90}deg)"><span class="rot-hint${spin}"><svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.34-5.66" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/><path d="M20.5 3v5h-5" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
          };
          cell.onmouseenter = () => { S.hoverCell = k; showGhost(); };
          cell.onmouseleave = () => { if (S.hoverCell === k) { S.hoverCell = null; hideTilePop(); } cell.classList.remove('wrongz'); cell.innerHTML = restore; };
          if (S.hoverCell === k) showGhost();
        }
        if (arrowSpots.has(k)) {
          cell.classList.add('valid');
          cell.onclick = (e) => { e.stopPropagation(); placeArrow(k); };
          cell.onmouseenter = () => { cell.innerHTML = arrowHtml(arrowDirFor(S.setupKind, outDirOf(r, c)), takerOf(P.idx).color, true); };
          cell.onmouseleave = () => { cell.innerHTML = restore; };
        }
      }
      b.appendChild(cell);
    }
  }
  if (S.walkHover) drawWalkPath(P, walk.get(S.walkHover));
  if (!S.hoverCell) hideTilePop();

  // DEMO TEST: new ground + voxel objects + coins (src/demo/demo.js). Other maps: nothing changes.
  if (S.mode.demo) DEMO.decorate(b, S, demoTokens(P), () => render()); else DEMO.off();
  demoNet(P);
}

// DEMO TEST în co-op (28 Dec): pozele tile-urilor și stratul cu obiecte se desenează în browserul fiecăruia
// (copia invitatului nu poate folosi pozele făcute la gazdă). Gazda trimite doar datele tile-urilor și ce stă pe ele.
const DNET = { last: '', at: 0 };
function demoNet(P) {
  if (!ONL.on || ONL.role !== 'host' || !NETW.NET.conns.length) return;
  const d = S.mode.demo ? {
    board: [...S.board].filter(([, c]) => c).map(([k, c]) => [k, { roads: c.roads, zone: c.zone, special: c.special, id: c.id }]),
    cam: S.cam, sun: S.sun, fog: S.fog, fogShape: S.fogShape, curSz: S.curSz, tokens: demoTokens(P),
  } : { off: true };
  const str = JSON.stringify(d);
  if (str === DNET.last && Date.now() - DNET.at < 2000) return; // la 2 s trimitem oricum (un invitat abia intrat)
  DNET.last = str; DNET.at = Date.now();
  NETW.toAll({ t: 'demo', s: str });
}
setInterval(() => { if (S && !HEADLESS) try { demoNet(cp()); } catch (e) { /* nimic */ } }, 2000);

// DEMO TEST: what stands on each tile, drawn as coins on the Demo Test map.
function demoTokens(P) {
  const out = [];
  S.players.forEach((p) => {
    if (!p.heroPos || p.kicked) return;
    const f = p.ch[p.gender];
    out.push({ k: p.heroPos, kind: 'hero', src: `assets/characters/${f}`, crop: FACES[f] || [0.5, 0.25, 0.3], color: p.color, cur: p === P });
  });
  for (const [k, placed] of S.board) {
    if (!placed) continue;
    if (placed.special === 'boss') out.push({ k, kind: placed.defeated ? 'trophy' : 'foe', boss: true, src: placed.defeated ? null : 'assets/items/monster_token.png', color: '#e5532b' });
    if (placed.foe && placed.special !== 'boss') out.push({ k, kind: 'foe', src: `assets/monsters/${placed.foe.key}_cute.webp`, color: ELEMENTS[placed.foe.el || 'fire'].color });
    const pend = S.players.find((p) => p.pending && p.pending.k === k);
    if (placed.wild && !placed.foe && !(pend && pend.pending.type === 'monster')) out.push({ k, kind: 'monster', src: 'assets/items/monster_token.png', color: '#b03030' });
    if (pend && !['boss', 'foe'].includes(pend.pending.type)) {
      const t = pend.pending.type;
      out.push({ k, kind: t === 'monster' ? 'monster' : t === 'chest' ? 'chest' : 'heal', src: t === 'monster' ? 'assets/items/monster_token.png' : t === 'chest' ? 'assets/items/chest.png' : null, color: t === 'chest' ? '#d9a441' : t === 'monster' ? '#b03030' : '#46aa5a' });
    }
  }
  return out;
}

// Pașii turei, jos la mijloc: 1 Move → 2 Place a tile → 3 Fight / Explore → 4 End turn.
// 23 Dec: butoanele se construiesc întâi deoparte și înlocuiesc pe cele de pe ecran doar dacă s-a schimbat ceva.
// Înainte se refăceau la fiecare desenare, iar un clic început pe End turn chiar atunci se pierdea.
function renderSteps() {
  if (HEADLESS) return;
  const bar = $('step-bar');
  if (!S || S.over) { bar.classList.add('hidden'); return; }
  bar.classList.remove('hidden');
  const live = $('step-actions');
  const acts = document.createElement('div');
  buildSteps(acts);
  const k = `${S.cur}|${S.turn}|${acts.innerHTML.replace(/Turn ending in <b>\d+<\/b>/, '')}`;
  if (live.dataset.k === k) {
    const b = live.querySelector('.turn-ending b'), nb = acts.querySelector('.turn-ending b');
    if (b && nb && b.textContent !== nb.textContent) b.textContent = nb.textContent;
    return;
  }
  live.dataset.k = k;
  live.replaceChildren(...acts.childNodes);
}
function buildSteps(acts) {
  const P = cp();
  // 3 coloane fixe: stânga goală, butonul mare la mijloc, butoanele mici în dreapta.
  acts.innerHTML = '<div class="sa-l"></div><div class="sa-m"></div><div class="sa-r"></div>';
  const btn = (label, cls, fn) => { const b = document.createElement('button'); b.innerHTML = label; b.className = cls; b.onclick = fn; acts.querySelector(cls.startsWith('small') ? '.sa-r' : '.sa-m').appendChild(b); return b; };
  if (S.setup) {
    const T = takerOf(P.idx);
    $('step-line').innerHTML = `<span class="step on" style="--pc:${P.color}">Turn 0 · Player ${P.idx + 1}: pick an arrow, then click one of the 3 green spots ${T === P ? 'on your side' : `on Player ${T.idx + 1}'s side`}</span>`;
    for (const [kind, a] of Object.entries(ARROWS)) {
      const dir = { forward: 0, left: 3, right: 1 }[kind];
      btn(`<span class="ab" style="transform:rotate(${(dir - 1) * 90}deg)">➜</span>${a.label}`, 'arrow-pick' + (S.setupKind === kind ? ' on' : ''), () => { S.setupKind = kind; render(); });
    }
    return;
  }
  const walking = walkTargets(P).size > 0;
  const step = P.pending ? 2 : P.movesLeft > 0 ? (walking ? 0 : 1) : 3;
  const names = ['Move', 'Place a tile', 'Fight / Explore', 'End turn'];
  const tileIcon = `<span class="si-tile"><img src="assets/tiles/${DECKS[1].art}.jpg"><svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.34-5.66" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M20.5 3v5h-5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
  const icons = ['<span class="si">👣</span>', tileIcon, '<span class="si">⚔️</span>', '<span class="si">⏳</span>'];
  $('step-line').innerHTML = names.map((t, i) => `<span class="step${i === step ? ' on' : ''}${i < step ? ' done' : ''}" style="--pc:${P.color}">${icons[i]}${i + 1}. ${t}</span>`).join('<span class="sarr">→</span>');
  // 25 Dec (user, varianta B): ai mers pe o placă cu monstru / boss: Move e gata, apare pasul roșu „Monster!” imediat după el,
  // iar 2-4 rămân neatinse (după Skip continui cu Place a tile). Rândul are clasa .intr (text mai mic, aceeași lățime).
  if (P.pending && P.pending.walked && !P.meetMon) {
    const lab = P.pending.type === 'boss' ? '🐉 Boss!' : '⚔️ Monster!';
    $('step-line').innerHTML = names.map((t, i) => `<span class="step${i === 0 ? ' done' : ''}" style="--pc:${P.color}">${icons[i]}${i + 1}. ${t}</span>`
      + (i === 0 ? `<span class="sarr">→</span><span class="step on intr-st" style="--pc:#b3121a">${lab}</span>` : '')).join('<span class="sarr">→</span>');
  }
  if (P.meet != null) {
    const D = S.players[P.meet];
    const mon = !!P.meetMon;
    $('step-line').innerHTML = `<span class="step on" style="--pc:${P.color}">You meet Player ${D.idx + 1} (${D.name})${mon ? ' and a monster' : ''}. What do you do?</span>`;
    btn('🕊️ Come in peace', mon ? 'main m3' : 'main', comeInPeace);
    const f = btn(mon ? (canAttack(P) ? '⚔️ Fight player' : '⚔️ Fight player (next turn)') : (canAttack(P) ? '⚔️ Fight' : '⚔️ Fight (next turn)'), mon ? 'main m3' : 'main', pvpFight);
    if (!canAttack(P)) { f.disabled = true; f.title = 'You attacked a player last turn. Wait one turn.'; }
    if (mon) btn('🐾 Fight monster', 'main m3', meetFightMonster);
    btn('End turn ⏭', 'small', endTurnNow).id = 'endturn-btn';
    return;
  }
  if (step === 0) {
    btn(`Next: Place a tile ➜ <span class="cd">(${P.stepsLeft} step${P.stepsLeft > 1 ? 's' : ''} left)</span>`, 'main', () => { P.walkDone = true; S.walkHover = null; render(); });
  }
  if (step === 2) {
    const t = P.pending.type;
    const label = { monster: '⚔️ Fight', chest: `${CHEST_IC}Explore`, heal: `${HEAL_IC}Rest`, boss: '🐉 Fight the boss', foe: '⚔️ Fight' }[t];
    btn(label, 'main', resolvePending);
    btn('Skip', 'small', skipPending);
    btn('End turn ⏭', 'small', endTurnNow).id = 'endturn-btn'; // 23 Dec: End turn se poate apăsa la orice pas
    return;
  }
  // La final: în mijloc doar textul cu secundele rămase, butonul End turn rămâne mic în dreapta.
  if (step === 3 && S.timer) {
    const t = document.createElement('div');
    t.className = 'turn-ending';
    t.innerHTML = `Turn ending in <b>${S.timer.left}</b>…`;
    acts.querySelector('.sa-m').appendChild(t);
  }
  const end = btn('End turn ⏭', 'small', endTurnNow);
  end.id = 'endturn-btn';
}

// Cele 3 pachete (Forest, Mountain, Cave): câte cărți au rămas. Teancul scade la fiecare 5%.
function renderDecks() {
  if (HEADLESS) return;
  const box = $('decks');
  box.innerHTML = [1, 2, 3].map((z) => {
    const d = S.decks[z], D = DECKS[z];
    const left = d.cards.length;
    const layers = Math.ceil((left / d.total) * 20); // 20 trepte = câte una la 5%
    const edge = layers > 1 ? `<i class="edge" style="height:${(layers - 1) * 2 + 8}px"></i>` : '';
    const top = layers ? `<b style="bottom:${(layers - 1) * 2}px;background-image:url(assets/tiles/${D.art}.jpg)"><span>${D.icon}</span></b>` : '';
    const cards = edge;
    return `<div class="deck d${z}${cp().handZone === z ? ' on' : ''}"><div class="stack">${cards}${top}</div><div class="dl">${D.name}<br><b>${left}/${d.total}</b></div></div>`;
  }).join('');
}

function renderPanel() {
  if (HEADLESS) return;
  const P = cp();
  $('panel').style.setProperty('--pc', P.color);
  $('players').innerHTML = S.n > 1 ? S.players.map((p) =>
    `<div class="pchip ${p === P ? 'current' : ''}" style="--pc:${p.color}"><div class="pface" style="${faceStyle(p)}"></div><div>P${p.idx + 1} · ${p.lives}❤️</div>${p.trophies ? '<span class="ptro" title="Won: stops playing">🏆</span>' : ''}${p.cooldown > 0 ? '<span class="prest" title="Fell: skips the next turn">💤</span>' : ''}</div>`).join('') : '';
  $('hero-img').src = P.img;
  $('hero-name').textContent = (S.n > 1 ? `Player ${P.idx + 1}: ` : '') + P.name;
  $('hero-class').textContent = `Class ${P.classKey} · ${P.gender}`;
  const ml = maxLives(P);
  $('lives').innerHTML = Array.from({ length: ml }, (_, i) =>
    `<span class="ic-cell" title="${i < P.lives ? 'life' : 'lost'}">${i < P.lives ? '❤️' : '🖤'}</span>`).join('');
  const mp = movesPerTurn(P);
  $('moves').innerHTML = Array.from({ length: mp }, (_, i) =>
    `<span class="boot bolt ${i < P.movesLeft ? '' : 'used'}" title="${i < P.movesLeft ? 'energy left: place a tile' : 'used'}"><svg viewBox="0 0 24 24"><path d="M13.5 2 4.5 13.5h6L9.5 22l9-12h-6.2z" fill="#9dff7a" stroke="#2f7a1e" stroke-width="1.4" stroke-linejoin="round"/></svg></span>`).join('')
    + `<span class="enum">${P.movesLeft}/${mp}</span>`;

  const dice = playerDice(P);
  // Rândul Dice: cuvântul + iconița de zar cu (i); hover = fereastră cu zarurile (2x 211000) și Min / Max / Average.
  const dg = playerGroups(P);
  const dmin = dice.reduce((a, d) => a + Math.min(...d.faces), dmgBonus(P)), dmax = dice.reduce((a, d) => a + Math.max(...d.faces), dmgBonus(P));
  const davg = dice.reduce((a, d) => a + d.faces.reduce((x, y) => x + y, 0) / d.faces.length, dmgBonus(P));
  const dtip = `<span class="tip"><i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i>${dg.map((g) => `<span class="tl">${dieSvg(g.fill, g.pip, g.stroke)}<b>${g.n}x</b> <code>${g.faces.join('')}</code> <small>${g.label}</small></span>`).join('')}${dmgBonus(P) ? `<span class="tl">Flat bonus from cards: <b>+${dmgBonus(P)}</b></span>` : ''}
    <span class="tl tot">Min <b>${dmin}</b> · Max <b>${dmax}</b> · Average <b>${davg.toFixed(1)}</b></span></span>`;
  $('dice-row').innerHTML = `<span class="steps-stat" title="Each turn you can first walk up to ${stepsPerTurn(P)} tiles along connected roads">👣 Steps <b>${stepsPerTurn(P)}</b></span><b>Dice</b> <span class="dice-i"><b class="dn">${dice.length}x</b>${dieSvg('#fff', '#3a2210')}<span class="info-i">i${dtip}</span></span>`;

  const slots = (cap, items, draw, cls) => Array.from({ length: cap }, (_, i) =>
    items[i] ? `<div class="slot full${cls ? ' ' + cls(items[i]) : ''}"${items[i].rar ? ` style="border-color:${RARITY[items[i].rar].color};box-shadow:0 0 8px ${RARITY[items[i].rar].color}"` : ''}>${draw(items[i])}</div>` : '<div class="slot empty">empty</div>').join('');
  $('bonus-row').innerHTML = slots(P.bonusCap, P.bonuses, (b) =>
    `<span class="si">${BONUS[b.type].svg || BONUS[b.type].icon}</span>${bonusName(b)}${b.type === 'fullhp' ? '<button class="drink">Drink</button>' : ''}`);
  document.querySelectorAll('#bonus-row .drink').forEach((btn) => { btn.onclick = drinkPotion; });
  $('pet-row').innerHTML = slots(P.petCap, P.pets, (p) =>
    {
      // 30 Dec: petul atipic arată pasiva (iconiță) și zarurile lui (Twin = 2, Leech = zar mai slab). Rândul are aceeași mărime.
      const X = PASSIVES[p.passive], z = p.zone || 1, lo = Math.max(1, z - 1);
      const dz = X ? (X.twin ? [z, lo] : X.weakDie ? [lo] : [z]) : [z];
      return `<img src="assets/monsters/${p.key}_cute.webp">${p.name}<span class="pdie"${X ? ` title="${X.name}: ${X.text}"` : ''}>${dz.length === 1 ? '1x ' : ''}${dz.map((t) => dieSvg('#fff', '#3a2210', TIER_STROKE[t])).join('')}${X ? `<i class="ppas">${X.icon}</i>` : ''}</span>`;
    }, (p) => 'pz' + (p.zone || 1));
  // Spells: 5 locuri (+1 cu bonusul Extra spell slot). Fiecare vrajă câștigată umple un loc (cărțile nu există încă).
  const sc = spellCap(P), sh = Math.min(P.spells.length, sc);
  $('spell-count').textContent = `${sh}/${sc}`;
  $('spell-row').innerHTML = Array.from({ length: sc }, (_, i) => (i < sh ? spellCardHtml(P.spells[i], 'mini')
    : '<div class="slot spell-card empty"></div>')).join('');

  $('turn-info').innerHTML = `Turn <b>${S.turn}</b> · Energy left: <b>${P.movesLeft}</b> · Zone <b>${P.zoneReached}</b><br>`
    + `Bosses defeated: <b>${S.bossesDefeated}/${S.bossNeed}</b>${S.mode.free ? ` · Bosses left to draw: ${S.bossesToDraw}` : ''}`;

  // Tab-urile de zonă (modul Free): fiecare zonă are mâna ei de 3 tiles, păstrată când schimbi.
  const tabs = $('zone-tabs');
  tabs.classList.remove('hidden');
  {
    tabs.innerHTML = '';
    [1, 2, 3].forEach((z) => {
      const b = document.createElement('button');
      const open = zoneTabOpen(P, z);
      b.className = 'ztab' + (P.handZone === z ? ' on' : '') + (open ? '' : ' lock');
      b.style.setProperty('--zc', DECKS[z].color);
      b.innerHTML = `Zone ${z}<small>${open ? '' : '🔒 '}${DECKS[z].name}</small>`;
      b.disabled = !open;
      b.onclick = () => { if (P.pending || P.rotating) return; P.handZone = z; P.selected = 0; fillHand(P); render(); };
      tabs.appendChild(b);
    });
  }

  const hand = $('hand');
  hand.innerHTML = '';
  handOf(P).forEach((h, i) => {
    const el = document.createElement('div');
    el.className = 'hand-tile' + (i === P.selected ? ' selected' : '');
    el.innerHTML = `<div class="pic"><img src="assets/tiles/${h.id}.jpg" style="transform:rotate(${h.rot * 90}deg)"></div><button title="Rotate">⟳</button>`;
    el.querySelector('.pic').onclick = () => { P.selected = i; render(); };
    el.querySelector('button').onclick = () => { P.selected = i; rotateSelected(); };
    hand.appendChild(el);
  });
  $('legend').textContent = S.mode.free
    ? 'Zone 1 = Forest, zone 2 = Mountain, zone 3 = Cave (bosses hide in it). Switch zones with the tabs above your tiles.'
    : 'Zone 1 = the edge (Forest), zone 2 = the middle (Mountain), zone 3 = the center (Cave, with the Dragon). Press the next zone to take its tiles; your tiles follow the zone you stand in.';
  renderStuck(P);
}

// Ești blocat: arunci o placă, te întorci la start, pe o placă veche sau rotești placa pe care stai.
// Când ești blocat: opțiunile apar ca 4 cartonașe fixe (icon, nume, cost în energie). Cele care nu merg acum rămân
// pe loc, estompate, ca nimic să nu sară. Primul drop de tile pe tură e gratis, următoarele costă 1 energie.
const BOLT = '<svg class="st-bolt" viewBox="0 0 24 24"><path d="M13.5 2 4.5 13.5h6L9.5 22l9-12h-6.2z" fill="#9dff7a" stroke="#2f7a1e" stroke-width="1.4" stroke-linejoin="round"/></svg>';
// Iconițe medievale pentru cartonașe: cerneală maro + auriu + roșu de ceară.
const INK = '#4a2c14', GOLD = '#d9a441', WAX = '#a8322a';
const ST_IC = {
  // tile de pergament rupt în două
  // tile tăiat în două de o sabie, pe diagonală
  // după schița ta: sabia în dreapta cu vârful în sus, tile-ul în stânga tăiat pe diagonală în două bucăți
  drop: `<svg viewBox="0 0 32 32" overflow="visible"><defs><clipPath id="dt-a"><path d="M-5 0 L19.1 0 L6.6 40 L-5 40 Z"/></clipPath><clipPath id="dt-b"><path d="M19.1 0 L40 0 L40 40 L6.6 40 Z"/></clipPath>
    <g id="dt-t"><rect x="2" y="10" width="17" height="17" rx="2" fill="#7fae4e" stroke="${INK}" stroke-width="1.5"/><path d="M10.5 10 V27 M2 18.5 H19" stroke="#e6c98a" stroke-width="3.6"/></g></defs>
    <g clip-path="url(#dt-a)" transform="translate(-3.8 1.4)"><use href="#dt-t"/></g><g clip-path="url(#dt-b)" transform="translate(-0.2 3.5)"><use href="#dt-t"/></g>
    <g transform="translate(29.2 14) rotate(-8)"><path d="M0 -14 L2.3 -11 V5 H-2.3 V-11 Z" fill="#e8eef2" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/><path d="M0 -11 V4" stroke="#9fb0bb" stroke-width=".8"/>
    <rect x="-5.5" y="5" width="11" height="2.2" rx="1" fill="${GOLD}" stroke="${INK}" stroke-width=".9"/><rect x="-1.1" y="7.2" width="2.2" height="5.2" fill="${INK}"/><circle cx="0" cy="13.6" r="1.7" fill="${GOLD}" stroke="${INK}" stroke-width=".8"/></g></svg>`,
  // turn de castel cu steag
  start: `<svg viewBox="0 0 32 32"><path d="M16 2 V9" stroke="${INK}" stroke-width="1.6"/><path d="M16 2.5 L24 4.5 L16 7 Z" fill="${WAX}" stroke="${INK}" stroke-width="1"/>
    <path d="M8 29 V13 H10.5 V10 H13 V13 H15 V10 H17 V13 H19 V10 H21.5 V13 H24 V29 Z" fill="${GOLD}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M13.5 29 V23 A2.5 2.5 0 0 1 18.5 23 V29" fill="${INK}"/><rect x="11" y="16" width="2" height="3" fill="${INK}"/><rect x="19" y="16" width="2" height="3" fill="${INK}"/></svg>`,
  // urme de pași pe drum înapoi
  old: `<svg viewBox="0 0 32 32"><path d="M3 29 C9 25 10 18 15 15 S25 9 29 3" fill="none" stroke="${GOLD}" stroke-width="2.2" stroke-dasharray="2.6 2.6" stroke-linecap="round"/>
    <g fill="${INK}"><path d="M6 22 C4 17 6 12 9.5 12 C12.5 12 12.5 16 11 19 C10 21 10 23 9 24.5 C8 26 6.6 25 6 22 Z"/><ellipse cx="9.8" cy="27.4" rx="2" ry="1.6"/>
    <path d="M17 13.5 C16 9 18.5 4.5 22 5 C25 5.5 24.5 9.5 22.5 12 C21.2 13.6 20.8 15.6 19.6 16.8 C18.4 18 17.3 16 17 13.5 Z"/><ellipse cx="20.6" cy="20" rx="2" ry="1.6" transform="rotate(20 20.6 20)"/></g>
    <path d="M23 27 H30 M23 27 L26 24 M23 27 L26 30" stroke="${WAX}" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  // roză a vânturilor cu săgeată de rotire
  rotate: `<svg viewBox="0 0 32 32"><path d="M27 16 A11 11 0 1 1 22.5 7.1" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><path d="M25.8 2.8 L24.6 9.6 L18.6 6.6 Z" fill="${INK}"/>
    <path d="M16 8.5 L18 14 L23.5 16 L18 18 L16 23.5 L14 18 L8.5 16 L14 14 Z" fill="${GOLD}" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><circle cx="16" cy="16" r="1.4" fill="${WAX}"/></svg>`,
  // sigiliu de ceară cu bifă
  done: `<svg viewBox="0 0 32 32"><path d="M16 3 L19 5.5 L23 5 L24 9 L27.5 11 L26 15 L27.5 19 L24 21 L23 25 L19 24.5 L16 27 L13 24.5 L9 25 L8 21 L4.5 19 L6 15 L4.5 11 L8 9 L9 5 L13 5.5 Z" fill="${WAX}" stroke="#6b1a14" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M10.5 15.5 L14.5 19.5 L21.5 11" fill="none" stroke="#ffe7b0" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  // două săbii încrucișate în X roșu
  cancel: `<svg viewBox="0 0 32 32"><path d="M7 7 L25 25 M25 7 L7 25" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M7 7 L25 25 M25 7 L7 25" stroke="${WAX}" stroke-width="3.4" stroke-linecap="round"/></svg>`,
};
function stuckCards(bb, cards) {
  bb.innerHTML = '';
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i];
    if (!c) continue; // lipsă = nu ocupă loc; cartonașele rămân centrate
    const b = document.createElement('button');
    b.className = 'st-card' + (c ? '' : ' blank') + (c && c.off ? ' off' : '');
    if (c) {
      const cost = c.cost == null ? '' : `<span class="st-cost">${BOLT}${c.cost === 0 ? 'Free' : c.cost}</span>`;
      b.innerHTML = `<span class="st-ic">${c.icon}</span><span class="st-n">${c.name}</span>${cost || '<span class="st-cost inv"></span>'}`;
      b.title = c.tip || c.name;
      if (c.off) b.disabled = true; else b.onclick = c.fn;
    } else b.disabled = true;
    bb.appendChild(b);
  }
}
// „Old tile” (mergi pe o placă veche de-a ta) apare doar când ești blocat de tot: nu mai există niciun loc liber
// lângă placa pe care stai, niciun loc liber pe drumurile la care poți ajunge mergând și nici lângă start.
// Locul cartonașului e rezervat mereu (invizibil), ca nimic să nu se mute.
const hasRoomAt = (k) => {
  const c = S.board.get(k);
  if (!c) return false;
  const [r, q] = parse(k);
  return DIRS.some(([dr, dc], d) => c.roads[d] && inBounds(r + dr, q + dc) && isFree(r + dr, q + dc));
};
const fullyStuck = (P) => S.testStuck === 'old' || !P.forced && !hasRoomAt(P.heroPos) && !hasRoomAt(P.startPos) && ![...walkTargets(P).keys()].some(hasRoomAt);
function renderStuck(P) {
  const box = $('stuck-box');
  const active = canPlace(P);
  if (P.rotating && !S.over) {
    box.classList.remove('hidden');
    box.innerHTML = '<div class="st-t">Rotate the tile you stand on, then press Done.</div><div class="st-b"></div>';
    stuckCards(box.querySelector('.st-b'), [
      { icon: ST_IC.rotate, name: 'Rotate', fn: () => rotateHere(1) }, // fără funcție directă: click-ul ar ajunge ca direcție
      { icon: ST_IC.done, name: 'Done', cost: P.rotating.free ? 0 : 1, fn: () => finishRotate(true) },
      { icon: ST_IC.cancel, name: 'Cancel', fn: () => finishRotate(false) }]);
    return;
  }
  const stuck = active && (S.testStuck || !anyMovePossible(P));
  box.classList.remove('hidden');
  box.classList.toggle('stuck', stuck);
  box.innerHTML = `<div class="st-t">${P.retrace ? 'Click a green tile of yours to go back there.' : !stuck ? 'Your options' : (bossTarget(P) ? 'No tile fits here. Click the boss to fight it, or:' : walkTargets(P).size ? `No tile fits here. Walk to another tile (${P.stepsLeft} step${P.stepsLeft > 1 ? 's' : ''} left), or:` : 'Stuck? No tile from this hand fits. You can:')}</div><div class="st-b"></div>`;
  const bb = box.querySelector('.st-b');
  if (stuck && !P.retrace) stuckTip(box);
  if (P.retrace) { stuckCards(bb, [{ icon: ST_IC.cancel, name: 'Cancel', fn: () => { P.retrace = false; render(); } }]); return; }
  const free = !P.discardUsed;
  const noEnergy = P.movesLeft < 1;
  stuckCards(bb, [
    { icon: ST_IC.drop, name: 'Drop tile', cost: free ? 0 : 1, off: !active || !handOf(P)[P.selected], fn: discardSelected,
      tip: free ? 'Drop the selected tile and draw a new one (first drop this turn is free)' : 'Drop the selected tile and draw a new one (1 energy)' },
    { icon: ST_IC.start, name: 'Back to start', cost: 1, off: !active || P.forced || noEnergy || P.heroPos === P.startPos, fn: backToStart },
    // 29 Dec: Fairy își poate roti gratis placa și cu 0 energie (o dată pe tură).
    { icon: ST_IC.rotate, name: 'Rotate here', cost: freeRot(P) ? 0 : 1, off: !(active || (freeRot(P) && canActFree(P))) || P.forced || (noEnergy && !freeRot(P)) || !canRotateHere(P), fn: startRotate },
    active && fullyStuck(P) ? { icon: ST_IC.old, name: 'Old tile', cost: 1, off: noEnergy || !retraceTargets(P).length, tip: 'You are completely stuck: go back to one of your old tiles that still has room', fn: () => { P.retrace = true; render(); } } : null]);
}

// Prima dată când rămâi blocat într-un joc: ecranul se întunecă, doar cutia cu opțiuni rămâne luminată,
// cu o săgeată albă spre ea. O dată la fiecare joc nou (23 Dec). Clic oriunde o închide.
function stuckTip(box) {
  if (HEADLESS || $('stuck-tip')) return;
  if (S.stuckTipSeen || S.tut) return;
  S.stuckTipSeen = true;
  // 20 Dec: dacă inventarul e derulat și opțiunile nu se văd, întâi le aducem în ecran.
  requestAnimationFrame(() => {
    const pan = $('panel');
    const scrollable = pan && pan.scrollHeight > pan.clientHeight + 2;
    { const b0 = box.getBoundingClientRect(), pb = pan.getBoundingClientRect(); if (b0.bottom > pb.bottom - 8) pan.scrollTop += b0.bottom - pb.bottom + 14; } // instant, fără animație
    const r = box.getBoundingClientRect();
    if (!r.width) return;
    const off = scrollable || r.bottom > innerHeight - 4 || r.top < 0;
    const pad = 8;
    const tip = document.createElement('div');
    tip.id = 'stuck-tip';
    tip.innerHTML = `<div class="stt-hole" style="left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + 2 * pad}px;height:${r.height + 2 * pad}px"></div>
      <div class="stt-arrow" style="left:${r.left - pad - 190}px;top:${r.top + r.height / 2 - 30}px">
        <svg viewBox="0 0 170 60" width="170" height="60"><path d="M6 30 H140" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M122 10 L160 30 L122 50 Z" fill="#fff"/></svg></div>
      <div class="stt-text" style="left:${r.left - pad - 330}px;top:${r.top + r.height / 2 - 120}px"><b>Stuck?</b> Your options are here:<br>drop a tile, go back to start or rotate the tile you stand on.<i>Click anywhere to continue</i></div>
      <div class="stt-scroll${off ? '' : ' hid'}" style="left:${Math.round(r.left - pad - 150)}px"><b>Scroll down</b><svg viewBox="0 0 40 40" width="34" height="34"><path d="M20 4 V30" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M8 22 L20 36 L32 22" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg></div>`;
    tip.onclick = () => tip.remove();
    document.body.appendChild(tip);
  });
}

// dir 1 = spre dreapta (ca acele ceasului), -1 = spre stânga. Rotița: în jos = dreapta, în sus = stânga.
function rotateSelected(dir = 1) {
  const P = cp();
  if (P.rotating) return rotateHere(dir);
  const h = handOf(P)[P.selected];
  if (!h) return;
  h.rot = (h.rot + dir + 4) % 4;
  S.spunAt = Date.now(); S.spinDir = dir;
  render();
}

// Fereastra mică din dreapta sus: tile-ul de sub mouse, mai mare. Se rotește cu animație.
let popAngle = 0, popRot = null, popId = null;
function showTilePop(h, ok, wrongZone = false) {
  const pop = $('tile-pop');
  if (popId !== h.id) { popId = h.id; popRot = h.rot; popAngle = h.rot * 90; }
  else if (popRot !== h.rot) { const d = (h.rot - popRot + 4) % 4; popAngle += (d === 3 ? -1 : d) * 90; popRot = h.rot; }
  pop.className = ok ? 'ok' : 'no';
  pop.innerHTML = `<div class="tp-pic${wrongZone ? ' wrong' : ''}"><img src="assets/tiles/${h.id}.jpg" style="transform:rotate(${popAngle}deg)"></div>`
    + `<div class="tp-cap">${wrongZone ? '<div class="tp-t">Unmatching zone</div>' : '<div class="tp-h">Scroll or R to rotate</div>'}</div>`;
  const img = pop.querySelector('img');
  img.style.transition = 'none';
  img.style.transform = `rotate(${popAngle - (Date.now() - (S.spunAt || 0) < 250 ? 90 * (S.spinDir || 1) : 0)}deg)`;
  requestAnimationFrame(() => { img.style.transition = ''; img.style.transform = `rotate(${popAngle}deg)`; });
}
function hideTilePop() { $('tile-pop').className = 'hidden'; }

function log(text) {
  const d = document.createElement('div');
  d.textContent = S && S.n > 1 && S.players ? `[P${cp().idx + 1}] ${text}` : text;
  $('log').prepend(d);
}

// ---------- Fereastra modală ----------
function showModal(html, buttons, wrap = false) {
  $('modal-box').classList.remove('wide', 'dropw', 'chestw');
  $('modal-box')._bot = null;
  $('modal-box').innerHTML = html + `<div class="buttons${wrap ? ' wrap' : ''}"></div>`;
  setButtons(buttons);
  $('modal').classList.remove('hidden');
}
function setButtons(buttons) {
  const wrap = document.querySelector('#modal-box .buttons');
  wrap.innerHTML = '';
  for (const [label, fn, cls, tip] of buttons) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = fn;
    if (cls) b.className = cls;
    if (tip) b.title = tip;
    wrap.appendChild(b);
  }
}
function hideModal() { stopCharge(); $('modal').classList.add('hidden'); const mb = $('modal-box'); mb.classList.remove('wide', 'dropw', 'stealw'); mb.style.borderColor = ''; mb.style.boxShadow = ''; }

// ---------- Taste și evenimente ----------
// ---------- Consola de admin (tasta ~) ----------
function adminSpells() { return ['fire', 'grass', 'water', 'air', 'rock', 'light', 'dark'].map((el) => ({ el, cost: 0, dmg: 20, zone: 3, admin: true })); }
// 2 Jan 2027: Pixelated = cărțile cu layere devin animate 3D. Clasa „pix” pe <body> ajunge și la invitații din co-op.
function setPix(on) { ADM.pix = !!on; CARD3D.setPix(ADM.pix); if (ONL.on && ONL.role === 'host') lobbySend(); }
function adminClear(keepPix) {
  if (!keepPix) setPix(false);
  ADM.tele = false; ADM.easy = false; ADM.die20 = false; ADM.luck = false; ADM.place = false; ADM.tp = false;
  if (ADM.pause) setPause(false);
  if (S) { S.players.forEach((P) => { P.spells = P.admStash || P.spells.filter((c) => !c.admin); P.admStash = null; }); if (S.players[S.cur]) S.players[S.cur].retrace = false; }
}
// 28 Dec: Pauză (consola ~, mai ales pentru co-op): timerul turei stă pe loc, boții nu joacă, nimeni nu poate apăsa în joc
// (gazda are un strat peste joc, apăsările invitaților sunt ignorate). Invitații văd același strat „Paused”.
function setPause(on) {
  ADM.pause = on;
  globalThis.__cdPaused = on;
  let ov = $('pause-ov');
  if (!ov) { ov = document.createElement('div'); ov.id = 'pause-ov'; ov.innerHTML = '<div class="po-box"><b>⏸️ Paused</b><i>The host paused the game</i></div>'; document.body.appendChild(ov); }
  ov.classList.toggle('hidden', !on);
  if (on) AFK.pauseLeft = Math.max(0, (AFK.end || Date.now()) - Date.now());
  else if (AFK.pauseLeft != null) { AFK.end = Date.now() + AFK.pauseLeft; AFK.pauseLeft = null; }
}
function adminRender() {
  const box = $('admin-box');
  if (!box || box.classList.contains('hidden')) return;
  const row = (id, ic, name, sub, on) => `<div class="cdx-b${on ? ' on' : ''}" role="button" tabindex="0" data-a="${id}"><span class="cdx-ic">${ic}</span><span class="cdx-t"><b>${name}</b><i>${sub}</i></span><span class="cdx-on">${on ? 'ON' : ''}</span></div>`;
  box.innerHTML = `<div class="cdx-h"><b>Admin / test</b><span>~ to close</span></div>
    ${row('tele', '🌀', 'Old tile Teleport', 'Click, then pick any of your tiles (free)', ADM.tele)}
    ${row('easy', '⚔️', 'Easy fights', 'Mana 0, only 7 spells of 20 dmg', ADM.easy)}
    ${row('die', '🎲', '20 dmg die', '1 extra die, all 6 faces are 20', ADM.die20)}
    ${row('luck', '🍀', 'Luck', 'Every chest gives a legendary card', ADM.luck)}
    ${row('place', '<span class="cdx-tiles"><img src="assets/tiles/2.1.jpg"><svg viewBox="0 0 28 30" width="28" height="30"><path d="M9 3 A 14 14 0 0 1 23 18" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M18.5 16 L23 21.5 L27.5 16" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 3 A 14 14 0 0 1 23 18" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M18.5 16 L23 21.5 L27.5 16" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>', 'Free place', 'Any number of tiles anywhere (own zone), unlimited steps', ADM.place)}
    ${row('tp', '📍', 'Teleport', 'Click any tile on the map: your hero goes there (free)', ADM.tp)}
    ${row('pause', '⏸️', 'Pause', 'Stops the game and the turn timer for everyone', ADM.pause)}
    ${row('bots', '🤖', 'Bots', 'Bots play many games and show the balance numbers', !!BOTS.open)}
    ${row('pix', '🃏', 'Pixelated', 'Animated 3D cards, also for co-op guests', ADM.pix)}
    <div class="cdx-b clear" role="button" tabindex="0" data-a="clear"><span class="cdx-ic">🧹</span><span class="cdx-t"><b>Clear</b><i>Turn everything above off</i></span><span class="cdx-on"></span></div>`;
  box.querySelectorAll('.cdx-b').forEach((b) => {
    b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'bots') { BOTS.open = !BOTS.open; botsRender(); adminRender(); return; }
      if (a === 'pause') { setPause(!ADM.pause); adminRender(); return; }
      if (a === 'pix') { if (ONL.on && ONL.role === 'guest') return; setPix(!ADM.pix); adminRender(); return; } // merge și în meniu; în co-op doar gazda
      if (a === 'clear' && (!S || S.over)) { setPix(false); adminRender(); return; }
      if (!S || S.over) return;
      const P = cp();
      if (a === 'tele') { ADM.tele = !ADM.tele; P.retrace = ADM.tele; if (ADM.tele) box.classList.add('hidden'); }
      if (a === 'easy') {
        ADM.easy = !ADM.easy;
        // ON: vrăjile tale sunt puse deoparte și ai doar cele 7 de admin. OFF: îți revin exact vrăjile tale.
        S.players.forEach((Q) => {
          if (ADM.easy) { Q.admStash = Q.spells.filter((c) => !c.admin); Q.spells = adminSpells(); }
          else { Q.spells = Q.admStash || Q.spells.filter((c) => !c.admin); Q.admStash = null; }
        });
      }
      if (a === 'die') ADM.die20 = !ADM.die20;
      if (a === 'luck') ADM.luck = !ADM.luck;
      if (a === 'place') ADM.place = !ADM.place;
      if (a === 'tp') ADM.tp = !ADM.tp;
      if (a === 'clear') adminClear();
      if (a === 'easy' || a === 'clear') fightRefresh?.();
      render(); adminRender();
    };
  });
}
// ---------- Bots (consola ~) ----------
// Fereastra Bots: alegi harta, jucătorii, botul și câte partide; boții joacă într-un iframe ascuns
// (tools/sim/browser.mjs, încărcat doar când apeși Run) și aici apar cifrele. Mărime fixă, nimic nu sare.
const BOTS = { open: false, map: 'rings', size: 'physical', start: 'middle', players: 1, hero: 'all', bot: 'smart', pvp: 'off', turns: 200, games: 50, running: false, stop: false, done: 0, text: '' };
const BOT_OPTS = [
  ['map', 'Map', [['rings', 'Square'], ['diamond', 'Diamond'], ['band', 'Band'], ['random', 'Random'], ['free', 'Free for all']]],
  ['size', 'Size', [['physical', 'Physical'], ['digital', 'Digital']]], // Square/Diamond/Band
  ['start', 'Start', [['middle', 'Middle'], ['corner', 'Corner'], ['random', 'Random']]], // doar Random map
  ['players', 'Players', [[1, '1'], [2, '2'], [3, '3'], [4, '4']]],
  // 28 Dec: Hero = toți pe rând (fiecare personaj joacă la fel de des) sau toți boții cu același personaj.
  ['hero', 'Hero', [['all', 'All'], ['warrior', 'Warrior'], ['vampire', 'Vampire'], ['fairy', 'Fairy'], ['witch', 'Witch'], ['druid', 'Druid'], ['wolf', 'Wolf']]],
  ['bot', 'Bot', [['simple', 'Easy'], ['smart', 'Smart'], ['expert', 'Expert']]],
  ['pvp', 'PvP', [['off', 'Off'], ['on', 'On']]], // On: Smart/Expert atacă alt jucător când au zaruri mai bune
  ['turns', 'Max turns', [[100, '100'], [200, '200'], [300, '300']]],
  ['games', 'Games', [[20, '20'], [50, '50'], [100, '100'], [200, '200']]],
];
// Rândul 2 are loc fix: Size (Square/Diamond/Band), Start (Random), sau gol invizibil (Free for all).
function botsSizeRow(dis) {
  const k = BOTS.map === 'random' ? 'start' : BOTS.map === 'free' ? null : 'size';
  if (!k) return '<div class="bb-row" style="visibility:hidden"><span class="bb-l">Size</span></div>';
  const [, label, opts] = BOT_OPTS.find((o) => o[0] === k);
  return `<div class="bb-row"><span class="bb-l">${label}</span>${opts.map(([v, t]) => `<button class="bb-o${BOTS[k] === v ? ' on' : ''}" data-k="${k}" data-v="${v}"${dis}>${t}</button>`).join('')}</div>`;
}
function botsRender() {
  let box = $('bots-box');
  if (!box) { box = document.createElement('div'); box.id = 'bots-box'; document.body.appendChild(box); }
  box.classList.toggle('hidden', !BOTS.open);
  if (!BOTS.open) return;
  const dis = BOTS.running ? ' disabled' : '';
  const pct = BOTS.games ? Math.round((100 * BOTS.done) / BOTS.games) : 0;
  box.innerHTML = `<div class="bb-h"><b>🤖 Bots</b><span>balance test, your game is not touched</span><button class="bb-x" title="Close">✕</button></div>
    ${BOT_OPTS.map(([k, label, opts]) => k === 'size' || k === 'start' ? null : [k, label, opts]).filter(Boolean).slice(0, 1).map(([k, label, opts]) => `<div class="bb-row"><span class="bb-l">${label}</span>${opts.map(([v, t]) => `<button class="bb-o${BOTS[k] === v ? ' on' : ''}" data-k="${k}" data-v="${v}"${dis}>${t}</button>`).join('')}</div>`).join('')}
    ${botsSizeRow(dis)}
    ${BOT_OPTS.filter(([k]) => !['map', 'size', 'start'].includes(k)).map(([k, label, opts]) => `<div class="bb-row"><span class="bb-l">${label}</span>${opts.map(([v, t]) => `<button class="bb-o${BOTS[k] === v ? ' on' : ''}${k === 'hero' ? ' sm' : ''}" data-k="${k}" data-v="${v}"${dis}>${t}</button>`).join('')}</div>`).join('')}
    <div class="bb-run"><button class="bb-go${BOTS.running ? ' stop' : ''}">${BOTS.running ? '■ Stop' : '▶ Run'}</button>
      <div class="bb-bar"><i style="width:${pct}%"></i><span>${BOTS.running || BOTS.done ? `Game ${BOTS.done} / ${BOTS.games}` : 'Not started'}</span></div></div>
    <pre class="bb-out">${BOTS.text ? BOTS.text.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c]) : 'Press Run. The numbers show up here.'}</pre>`;
  box.querySelector('.bb-x').onclick = () => { BOTS.open = false; botsRender(); adminRender(); };
  box.querySelectorAll('.bb-o').forEach((b) => {
    b.onclick = () => { const k = b.dataset.k, v = b.dataset.v; BOTS[k] = ['players', 'games', 'turns'].includes(k) ? +v : v; botsRender(); };
  });
  box.querySelector('.bb-go').onclick = async () => {
    if (BOTS.running) { BOTS.stop = true; return; }
    BOTS.running = true; BOTS.stop = false; BOTS.done = 0; BOTS.text = 'Running…';
    botsRender();
    try {
      const { runBots } = await import('../tools/sim/browser.mjs');
      BOTS.text = await runBots(BOTS, (n) => { BOTS.done = n; const bar = document.querySelector('#bots-box .bb-bar'); if (bar) { bar.querySelector('i').style.width = Math.round((100 * n) / BOTS.games) + '%'; bar.querySelector('span').textContent = `Game ${n} / ${BOTS.games}`; } }, () => BOTS.stop);
    } catch (err) { BOTS.text = 'Error: ' + err.message; }
    BOTS.running = false;
    botsRender();
  };
}
document.addEventListener('keydown', (e) => {
  if (e.key !== '`' && e.key !== '~' && e.code !== 'Backquote') return;
  if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
  e.preventDefault();
  let box = $('admin-box');
  if (!box) { box = document.createElement('div'); box.id = 'admin-box'; box.className = 'hidden'; document.body.appendChild(box); }
  box.classList.toggle('hidden');
  adminRender();
});
document.addEventListener('keydown', (e) => {
  if (!S || S.over || !$('modal').classList.contains('hidden')) return;
  if (e.key === 'r' || e.key === 'R') rotateSelected();
  if (['1', '2', '3'].includes(e.key)) { cp().selected = Number(e.key) - 1; render(); }
  // Săgețile de la tastatură mută harta (vederea Zoom).
  const mv = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (mv && S.view === 'zoom') { e.preventDefault(); S.pan = { x: S.pan.x + mv[0] * 60, y: S.pan.y + mv[1] * 60 }; render(); }
});
$('board').addEventListener('contextmenu', (e) => { e.preventDefault(); rotateSelected(); });
// Clic pe masă (nu pe un loc verde) mărește harta.
// Masă: clic oriunde pe masă = zoom in (lupa +). Zoom: clic în afara hărții = înapoi la masă (lupa -).
$('board-wrap').addEventListener('click', (e) => {
  if (!S || S.over || e.target.closest('button, #step-bar, #decks, #view-menu, .cell.valid, .cell.invalid, .cell.walk')) return;
  if (S.lock) return; // Lock view: no zoom by click
  if (S.view === 'table') { if (e.target.closest('#board')) { S.view = 'zoom'; render(); } return; }
  if (!e.target.closest('#board')) { S.view = 'table'; render(); }
});
$('view-btn').onclick = () => { S.view = S.view === 'table' ? 'zoom' : 'table'; render(); };
$('fit-btn').onclick = () => { S.zoomSz = null; S.pan = { x: 0, y: 0 }; render(); };
// ---------- View menu (27 Dec): Camera settings (See the table, Fit all, Lock view) + Map settings (45° view, Sun, Grid) ----------
// Sun and Grid are only on Demo Test; on the other maps their rows keep their space, invisible.
function viewMenuPaint() {
  if (!S) return;
  const on = (id, v) => $(id).classList.toggle('on', !!v);
  $('fit-btn').disabled = S.view !== 'zoom';
  on('lock-btn', S.lock); on('tilt-btn', S.cam === 'iso'); on('sun-btn', S.sun !== false); on('grid-btn', S.grid); on('fog-btn', S.fog);
  $('sun-btn').classList.toggle('gone', !S.mode.demo);
  $('grid-btn').classList.toggle('gone', !S.mode.demo);
  $('fog-btn').classList.toggle('gone', !S.mode.demo);
  // fog shape: Square (default at every start) or Circle; the row keeps its place when the fog is off
  on('fog-sq', S.fogShape !== 'circle'); on('fog-ci', S.fogShape === 'circle');
  $('fog-shape').classList.toggle('off', !S.fog);
  $('fog-shape').classList.toggle('gone', !S.mode.demo);
  // Light settings has only Demo Test rows: the whole section stays in its place, invisible, on the other maps.
  document.querySelectorAll('#vm-panel .vm-light').forEach((e) => e.classList.toggle('gone', !S.mode.demo));
}
$('vm-btn').onclick = (e) => { e.stopPropagation(); const p = $('vm-panel'); p.classList.toggle('hidden'); $('vm-btn').classList.toggle('open', !p.classList.contains('hidden')); };
$('vm-panel').addEventListener('click', (e) => e.stopPropagation()); // a click in the menu never zooms the map
addEventListener('mousedown', (e) => { if (!e.target.closest('#view-menu')) { $('vm-panel').classList.add('hidden'); $('vm-btn').classList.remove('open'); } });
$('lock-btn').onclick = () => { S.lock = !S.lock; viewMenuPaint(); };
$('tilt-btn').onclick = () => { S.cam = S.cam === 'iso' ? 'top' : 'iso'; render(); };
$('sun-btn').onclick = () => { S.sun = S.sun === false; render(); };
$('grid-btn').onclick = () => { S.grid = !S.grid; render(); };
$('fog-btn').onclick = () => { S.fog = !S.fog; render(); };
$('fog-sq').onclick = () => { S.fogShape = 'square'; render(); };
$('fog-ci').onclick = () => { S.fogShape = 'circle'; render(); };
// Scroll = zoom in / out (în vederea Zoom), rămâne sub cursor. Tragi cu mouse-ul ca să muți harta.
let lastSpin = 0;
$('board-wrap').addEventListener('wheel', (e) => {
  if (!S || S.over || !$('modal').classList.contains('hidden')) return;
  // Cu mouse-ul peste un loc din jurul plăcii tale, rotița rotește tile-ul ales (în loc de zoom).
  if (S.hoverCell) {
    e.preventDefault();
    if (Date.now() - lastSpin > 110) { lastSpin = Date.now(); rotateSelected(e.deltaY > 0 ? 1 : -1); }
    return;
  }
  if (S.view !== 'zoom') return;
  e.preventDefault();
  if (S.lock) return; // Lock view: no zoom by scroll
  const base = S.zoomRaf ? S.zoomSz : S.curSz, next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, base * Math.pow(1.0015, -e.deltaY)));
  if (Math.round(next) === base) return;
  const rect = $('board-wrap').getBoundingClientRect();
  const mx = e.clientX - (rect.left + rect.width / 2), my = e.clientY - (rect.top + rect.height / 2);
  const f = next / base;
  S.pan = { x: mx - (mx - S.pan.x) * f, y: my - (my - S.pan.y) * f };
  S.zoomSz = next;
  // 27 Dec: many wheel steps in one screen frame = one redraw of the map
  if (!S.zoomRaf) S.zoomRaf = requestAnimationFrame(() => { S.zoomRaf = 0; renderBoard(); flushCellFx(); });
}, { passive: false });
let drag = null, dragMoved = false;
$('board-wrap').addEventListener('mousedown', (e) => {
  // 27 Dec: left button or the mouse wheel held down (middle button) both pan the map
  if (!S || S.view !== 'zoom' || (e.button !== 0 && e.button !== 1) || e.target.closest('button')) return;
  // 27 Dec: no browser auto-scroll (middle) and no native drag of a tile picture (left): that drag ate the mouseup,
  // so the map stayed stuck to the mouse until the next click
  e.preventDefault();
  drag = { x: e.clientX, y: e.clientY, px: S.pan.x, py: S.pan.y, mid: e.button === 1 };
  dragMoved = false;
});
$('board-wrap').addEventListener('dragstart', (e) => e.preventDefault());
addEventListener('mousemove', (e) => {
  if (!drag) return;
  if (!(e.buttons & (drag.mid ? 4 : 1))) { drag = null; setTimeout(() => { dragMoved = false; }, 0); return; } // the button was let go somewhere we did not hear it: stop panning
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!dragMoved && Math.hypot(dx, dy) < 5) return;
  dragMoved = true;
  S.pan = { x: drag.px + dx, y: drag.py + dy };
  panOnly();
});
// 27 Dec: panning only moves the map (once per screen frame); it does not build all the cells again like render() does.
let panRaf = 0;
function panOnly() {
  if (panRaf) return;
  panRaf = requestAnimationFrame(() => {
    panRaf = 0;
    if (!S) return;
    const b = $('board');
    const { r0, r1, c0, c1 } = viewBounds();
    setBackground(S.curSz, r0, r1, c0, c1);
    b.style.transform = S.view === 'zoom' ? `translate(${S.pan.x}px, ${S.pan.y}px)` : '';
    if (S.cam === 'iso') {
      const pan = S.view === 'zoom' && S.pan ? S.pan : { x: 0, y: 0 };
      b.style.transform = `${b.style.transform} rotateX(45deg)`.trim();
      b.style.transformOrigin = `calc(50% - ${pan.x}px) calc(50% - ${pan.y}px)`;
    }
    if (S.mode.demo) DEMO.nudge(); // the voxel objects slide with the map in the same frame
    hideHoverPop();
  });
}
// Clickul care vine imediat după tragere e înghițit o singură dată. Dacă browserul nu trimite acel click
// (placa de sub mouse e redesenată în timpul tragerii), steagul se șterge oricum, ca să nu mănânce următorul click (ex. End turn).
addEventListener('mouseup', () => { drag = null; if (dragMoved) setTimeout(() => { dragMoved = false; }, 0); });
// După o tragere nu vrem să se pună o placă din greșeală.
addEventListener('click', (e) => { if (dragMoved) { e.stopPropagation(); e.preventDefault(); dragMoved = false; } }, true);
addEventListener('resize', () => { if (S && !$('game-screen').classList.contains('hidden')) renderBoard(); });

// Hover pe un spell sau un tamed monster din panou: o fereastră mare în stânga panoului (mărime fixă).
function hideHoverPop() { clearTimeout(POPT); const h = $('hover-pop'); if (h) h.classList.add('hidden'); }
// 2 Jan 2027 (Pixelated): la tamed și la portretul eroului, fereastra rămâne 0,2 s după ce iei mouse-ul, ca să ajungi cu el
// peste carte (animată, se înclină). Când pleci de pe ea, dispare după 0,2 s. Fără Pixelated totul e ca înainte.
let POPT = 0;
const popGrace = () => document.body.classList.contains('pix');
function popLater() { clearTimeout(POPT); POPT = setTimeout(hideHoverPop, 200); }
function showHoverPop(b, grace) {
  clearTimeout(POPT);
  let h = $('hover-pop');
  if (!h) {
    h = document.createElement('div'); h.id = 'hover-pop'; document.body.appendChild(h);
    h.addEventListener('mouseenter', () => { if (h.classList.contains('grab')) clearTimeout(POPT); });
    h.addEventListener('mouseleave', () => { if (h.classList.contains('grab')) popLater(); });
  }
  const wasHidden = h.classList.contains('hidden');
  h.className = (b.desc ? 'bon' : '') + (grace ? ' grab' : '') + (wasHidden ? ' hidden' : '');
  const html = b.desc
    ? `<div class="hp-ic">${b.pic}</div><div class="hp-t">${b.title}</div><div class="hp-r" style="color:${b.color}">${b.sub}</div><div class="hp-d">${b.desc}</div>`
    : `<div class="hp-pic">${b.pic}</div><div class="hp-t">${b.title}</div><div class="hp-s">${b.sub}</div>`;
  if (h._html !== html || wasHidden) { h.innerHTML = html; h._html = html; } // aceeași carte: nu o redesenăm (animația merge mai departe)
  // Un singur loc fix pentru toate (spells, tamed, bonusuri, erou). 2 Jan 2027 (user): pe înălțime la mijlocul blocului
  // format din rândul Bonuses și rândul Tamed monsters (de la sus-ul lui Bonuses la jos-ul lui Tamed).
  const a = $('bonus-row').getBoundingClientRect(), c = $('pet-row').getBoundingClientRect();
  const mid = (a.top + c.bottom) / 2;
  h.style.top = `${Math.max(8, Math.min(innerHeight - 306, mid - 149))}px`;
  // 25 Dec: cartea stă mereu lângă panou (10 px în stânga lui), nu peste el, la orice mărime a ferestrei.
  h.style.right = `${Math.max(0, innerWidth - $('panel').getBoundingClientRect().left + 10)}px`;
  h.classList.remove('hidden');
}
function wireHoverPop(rowId, build, grace = false) {
  const row = $(rowId);
  row.addEventListener('mouseover', (e) => {
    const slot = e.target.closest('.slot, .scard');
    const i = slot ? [...row.children].indexOf(slot) : -1;
    const b = slot && slot.classList.contains('empty') ? null : (i >= 0 ? build(i) : null);
    if (!b) return hideHoverPop();
    showHoverPop(b, grace && popGrace());
  });
  row.addEventListener('mouseleave', () => { if (grace && popGrace()) popLater(); else hideHoverPop(); });
}
// Portretul eroului din panou: doar cu Pixelated are fereastra (cartea animată), în același loc ca la tamed.
$('hero-img').addEventListener('mouseenter', () => {
  if (!S || !popGrace()) return;
  const P = cp();
  showHoverPop({ pic: `<img src="${P.img}" alt="">`, title: P.name, sub: `Class ${P.classKey || ''} · ${P.gender}` }, true);
});
$('hero-img').addEventListener('mouseleave', () => { if (popGrace()) popLater(); });
wireHoverPop('spell-row', (i) => {
  const c = cp().spells[i];
  return c && { pic: spellCardHtml(c, 'zoom'), title: `${ELEMENTS[c.el].name} spell`, sub: `Mana ${c.cost} · Damage ${c.dmg}` };
});
// Hover pe un bonus (22 Dec): ce face cartea, cu valorile ei (ex. Damage +3).
const BONUS_DESC = {
  hp: () => '+1 max life while you keep this card.',
  die: () => '+1 die <b>1 1 1 0 0 0</b> on every taming roll.',
  gdie: () => '+1 golden die <b>2 2 2 1 1 1</b> on every taming roll.',
  move: () => '+1 energy every turn: you can place one more tile.',
  steps: (b) => `+${b.val || 2} step${(b.val || 2) > 1 ? 's' : ''} every turn: you can walk more tiles.`,
  fullhp: () => 'Press <b>Drink</b> any time to heal to full life. Then the card is discarded.',
  spellslot: (b) => `+${b.val} spell slot${b.val > 1 ? 's' : ''}: you can hold and play more spells.`,
  dmg: (b) => `+${b.val} on every taming roll and +${b.val} damage in every spell fight.`,
  flat: () => '+1 on every taming roll and +1 damage in every spell fight, in every zone.',
  revive: () => 'When you lose all your lives, you get up with 1 life and do not skip a turn. Used once.',
  reroll: () => 'When a taming fails, roll all dice again once. Works on every tame, the card stays.',
  shield: (b) => `Blocks the next <b>${b.charges ?? SHIELD_CHARGES}</b> fight${(b.charges ?? SHIELD_CHARGES) > 1 ? 's' : ''} you lose: no life lost. Each block uses 1 (starts at 3x).`,
};
wireHoverPop('bonus-row', (i) => {
  const b = cp().bonuses[i];
  if (!b) return null;
  const R = RARITY[b.rar] || RARITY.common;
  return { pic: BONUS[b.type].svg || BONUS[b.type].icon, title: bonusName(b), sub: R.name, color: R.color, desc: BONUS_DESC[b.type](b) };
});
wireHoverPop('pet-row', (i) => {
  const p = cp().pets[i];
  return p && { pic: `<img src="assets/monsters/${p.key}_cute.webp" alt="">`, title: p.name, sub: `Tamed · +1 die ${PET_DICE[p.zone || 1].join(' ')}` };
}, true);

// 25 Dec: emoji-urile arată diferit pe Windows; clasa .win permite corecturi mici de centrare doar acolo.
if (/Win/i.test(navigator.userAgentData?.platform || navigator.platform || '')) document.documentElement.classList.add('win');
renderSelect();
mountNotice();
watchModal();
// Când jucătorul închide pagina: raportul partidei neterminate + durata vizitei, apoi trimitem tot.
addEventListener('pagehide', () => {
  endReport('left');
  track('visit_end', { duration_s: visitSeconds(), games: GAMES, finished: GAMES_END });
  flush(true);
});

// ---------- Meniul din stânga (22 Dec) ----------
const MENU = { mode: 'offline' };
function renderMenu() {
  document.querySelectorAll('#main-menu .mm-b').forEach((b) => b.classList.toggle('on', b.dataset.m === MENU.mode));
}
document.querySelectorAll('#main-menu .mm-b').forEach((b) => {
  b.onclick = () => {
    const m = b.dataset.m;
    if (m === 'settings') { openSettings(); return; }
    if (m === 'teaser') { openTeaser(); return; }
    if (m === 'bestiary') { openBestiary(); return; }
    if (m === 'tutorial') { // 23 Dec: meci scurt ghidat (src/tutorial.js); din Online co-op ieșim întâi
      if (MENU.mode === 'online') { MENU.mode = 'offline'; onlineLeave(); renderMenu(); }
      if (window.__cdTutorial) window.__cdTutorial.start();
      return;
    }
    if (m === MENU.mode) return;
    MENU.mode = m;
    if (m === 'online') onlineHost(); else onlineLeave();
    renderMenu();
  };
});

// 24 Dec: Teaser = clipurile jocului (1920x1080, arătate la 960x540), pe mijlocul ecranului, cu X sus în dreapta.
// Se deschide mereu primul; în stânga jos sunt butoanele Teaser 1 A / 1 B / 2 / 3 / 4 / 5 / 6 Final (numele date de utilizator, 24 Dec).
// Litera A / B e mai mică (small). Toate pornesc la 25% volum (24 Dec).
const TEASERS = [
  ['assets/video/teaser1a.mp4', 'Teaser 1', 'A'],
  ['assets/video/teaser1b.mp4', 'Teaser 1', 'B'],
  ['assets/video/teaser2.mp4', 'Teaser 2', ''],
  ['assets/video/teaser3.mp4', 'Teaser 3', ''],
  ['assets/video/teaser4.mp4', 'Teaser 4', ''], // 26 Dec: clipul „Dav Teaser 5” al utilizatorului
  ['assets/video/teaser5.mp4', 'Teaser 5', ''], // 27 Dec: clipul „Dav Teaser 6” (848x480, arătat tot la 960x540)
  ['assets/video/teaser6.mp4', 'Teaser 6', 'Final'], // 27 Dec: clipul „Dav Teaser 7”, numit de utilizator „Teaser 6: Final”
  ['assets/video/teaser8.mp4', 'Secret', 'bonus'], // 27 Dec: clipul „Dav Teaser 8”, teaserul bonus secret (butonul cu ochi)
];
// 27 Dec: butonul secret, un pătrățel 38 x 38 lângă Teaser 6 Final.
// 27 Dec: ochiul închis (varianta E: C fără lacrimă, cu coroana de la B) e desenat cu tools/secret-button/closed.py,
// inelele roșii și ochiul cu pupila sunt decupate din poza 3 a owner-ului cu tools/secret-button/cut.py; ochiul stă pe diagonală (30°). Poze în assets/ui/secret/.
// Repaus: ochi închis. Hover: pătratul se luminează puțin. Click: inelele intră rotindu-se, ochiul roșu se deschide și rămâne cât rulează teaserul.
const SECRET_EYE = ['t-closed:shut', 't-rings:rg', 't-rings2:rg rg2', 't-reye:re']
  .map((x) => { const [f, c] = x.split(':'); return `<img class="se ${c}" src="assets/ui/secret/${f}.png" alt="" draggable="false">`; }).join('');
function openTeaser() {
  let w = document.getElementById('teaser');
  if (!w) {
    w = document.createElement('div');
    w.id = 'teaser';
    w.innerHTML = '<div class="tz-box"><video width="960" height="540" controls playsinline preload="metadata"></video>'
      + ['tl', 'tr', 'bl', 'br'].map((c) => `<i class="tz-c ${c}"></i>`).join('')
      + '<button class="tz-x" type="button" title="Close">✕</button>'
      + '<div class="tz-pick">' + TEASERS.map(([, name, sub], i) => (name === 'Secret'
        ? `<button class="tz-b tz-secret" type="button" data-i="${i}" title="">${SECRET_EYE}</button>`
        : `<button class="tz-b" type="button" data-i="${i}">${name}${sub ? `<small>${sub}</small>` : ''}</button>`)).join('') + '</div></div>';
    document.body.appendChild(w);
    const close = () => { const v = w.querySelector('video'); v.pause(); w.classList.add('hidden'); if (window.__cdMusicResume) window.__cdMusicResume(); };
    w.querySelector('.tz-x').onclick = close;
    w.querySelectorAll('.tz-b').forEach((b) => { b.onclick = () => playTeaser(w, +b.dataset.i); });
    w.addEventListener('mousedown', (e) => { if (e.target === w) close(); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && !w.classList.contains('hidden')) close(); });
  }
  w.classList.remove('hidden');
  if (window.__cdMusicPause) window.__cdMusicPause();
  playTeaser(w, 0);
}
function playTeaser(w, i) {
  const v = w.querySelector('video');
  w.querySelectorAll('.tz-b').forEach((b) => b.classList.toggle('on', +b.dataset.i === i));
  // butonul secret: la click pornește animația spre ochiul demonic (reluată de la început la fiecare click)
  const sb = w.querySelector('.tz-secret');
  if (sb) { sb.classList.remove('evil'); if (TEASERS[i][1] === 'Secret') { void sb.offsetWidth; sb.classList.add('evil'); } }
  if (!v.src.endsWith(TEASERS[i][0])) v.src = TEASERS[i][0];
  v.currentTime = 0;
  v.volume = 0.25;
  v.play().catch(() => {});
}


// ---------- Bestiary (24 Dec) ----------
// Fereastră fixă (1180 x 700): tab-uri sus (Characters / Monsters / Bosses / Spells / Bonuses), sub ele un rând
// de sub-tab-uri (zone la monștri, elemente la vrăji; rândul își păstrează locul și când e gol), grila în stânga
// și info în dreapta. Reverse întoarce cartea: monstru cute / horror, personaj femeie / bărbat, boss cartea drăguță / boss.
const BX = { tab: 'monsters', sub: 1, sel: 0, rev: false };

const BX_TABS = [['characters', 'Characters'], ['monsters', 'Monsters'], ['bosses', 'Bosses'], ['spells', 'Spells'], ['bonuses', 'Bonuses']];
const SPELL_ORDER = ['fire', 'grass', 'water', 'air', 'rock', 'light', 'dark'];
// Toate cele 11 poze ale unui element, cu mana / dmg-ul lor și zonele în care apar.
function bxSpells(el) {
  const out = [];
  for (const [k, pics] of Object.entries(SPELL_PICS)) {
    const [cost, dmg] = k.split(',').map(Number);
    const zones = [1, 2, 3].filter((z) => ZONE_ELEMENTS[z].includes(el) && SPELL_DECKS[z].some(([c, d]) => c === cost && d === dmg));
    const copies = zones.map((z) => SPELL_DECKS[z].find(([c, d]) => c === cost && d === dmg)[2]);
    pics.forEach((pic) => out.push({ el, cost, dmg, pic, zone: zones[0] || 1, zones, copies }));
  }
  return out;
}
const bxChars = () => Object.entries(CLASSES).flatMap(([k, c]) => c.characters.map((ch) => ({ ...ch, classKey: k, cls: c })));
function bxItems() {
  if (BX.tab === 'characters') return bxChars();
  if (BX.tab === 'monsters') return MONSTERS[BX.sub];
  if (BX.tab === 'bosses') return BOSSES;
  if (BX.tab === 'spells') return bxSpells(SPELL_ORDER[BX.sub - 1]);
  return Object.keys(BONUS).map((type) => { const es = CHEST_TABLE.filter((x) => x.type === type); return { type, r: es.length ? es[0].r : 'common', n: es.reduce((a, x) => a + x.w, 0) }; });
}
const bxCharImg = (ch, male) => `assets/characters/${male ? ch.male : ch.female}`;
const bxBossCute = (b) => bxChars().find((c) => c.name === BOSS_CUTE[b.key]);
const dieTxt = (d) => d.join(' ');
function bxThumb(it, i) {
  const on = i === BX.sel ? ' on' : '';
  if (BX.tab === 'characters') return `<div class="bx-t${on}" data-i="${i}"><img src="${bxCharImg(it, false)}" alt=""><b>${it.label}</b><span>Class ${it.classKey}</span></div>`;
  if (BX.tab === 'monsters') return `<div class="bx-t${on}" data-i="${i}"><img src="assets/monsters/${it.key}_cute.webp" alt=""><b>${it.name}</b><span>Zone ${BX.sub}</span></div>`;
  if (BX.tab === 'bosses') { const ch = bxBossCute(it); return `<div class="bx-t${on}" data-i="${i}"><img src="${ch ? bxCharImg(ch, false) : `assets/monsters/${it.key}.webp`}" alt=""><b>${it.name}</b><span>Boss</span></div>`; }
  if (BX.tab === 'spells') return `<div class="bx-t sp${on}" data-i="${i}"><img src="assets/spells/${spellImg(it)}.webp" alt=""><span>${it.cost} mana · ${it.dmg} dmg</span></div>`;
  const B = BONUS[it.type], R = RARITY[it.r];
  return `<div class="bx-t bo${on}" data-i="${i}" style="--rc:${R.color}"><div class="bx-ic">${B.svg || B.icon}</div><b>${B.name}</b><span>${R.name}</span></div>`;
}
// Info: poza (220 x 300), nume, rândul de sub nume, 7 rânduri fixe de date, Reverse. Ce lipsește rămâne gol, cu locul păstrat.
function bxInfo(it) {
  let pic = '', name = '', sub = '', rows = [], rev = false, rc = '', src = null;
  const row = (k, v) => `<div class="bx-r"><span>${k}</span><b>${v}</b></div>`;
  if (BX.tab === 'characters') {
    src = (r) => bxCharImg(it, r); name = it.label; sub = `Class ${it.classKey} · ${BX.rev ? 'male' : 'female'}`; rev = true;
    rows = [row('Lives', it.cls.lives), row('Energy / turn', it.cls.moves), row('Steps / turn', (POWERS[it.name] || {}).steps || STEPS), row('Dice', `${it.cls.dice.length} × ${dieTxt(it.cls.dice[0])}`), row('Spells at start', START_SPELLS), row('Spell slots', (POWERS[it.name] || {}).spellSlots || SPELL_SLOTS), row('Power', (POWERS[it.name] || {}).text || '-')];
  } else if (BX.tab === 'monsters') {
    const z = ZONES[BX.sub - 1], prof = z.profiles ? z.profiles.map(([f, n]) => `+${f}/${n}`).join(' ') + ' (fixed/dice)' : `+${z.fixed[0]} or +${z.fixed[1]}, ${z.monsterDice[0]}-${z.monsterDice[1]} dice`;
    src = (r) => `assets/monsters/${r ? `hd/${it.key}_horror` : `${it.key}_cute`}.webp`; name = it.name; sub = `${BX.rev ? 'Horror side · spell fight' : 'Cute side · taming'}`; rev = true;
    rows = [row('Zone', `${BX.sub} · ${ZONE_NAMES[BX.sub]}`), row('Taming', prof), row('Monster die', dieTxt(monsterDieFor(BX.sub))), row('Tamed gives', `+1 die ${dieTxt(PET_DICE[BX.sub])}`),
      row('Power', it.power), row('Mana', it.mana), row('Element', `<span class="bx-els">${ZONE_ELEMENTS[BX.sub].map((e) => elIcon(e)).join('')}</span>`)];
  } else if (BX.tab === 'bosses') {
    const ch = bxBossCute(it);
    src = (r) => (r || !ch ? `assets/monsters/hd/${it.key}.webp` : bxCharImg(ch, false)); name = it.name; sub = BX.rev ? 'Boss side · spell fight' : 'Cute side · taming'; rev = !!ch;
    rows = [row('Zone', '3 · Cave'), row('Taming', `+${it.fixed} and ${it.dice} dice`), row('Boss die', dieTxt(PET_DICE[3])), row('Tamed', 'boss defeated, no pet'), row('Power', it.power), row('Mana', it.mana), row('Element', 'random, zone 3')];
  } else if (BX.tab === 'spells') {
    const E = ELEMENTS[it.el];
    pic = `<img src="assets/spells/${spellImg(it)}.webp" alt="">`; name = `${E.name} spell`; sub = 'Spell card'; rc = E.color;
    const strong = SPELL_ORDER.filter((d) => elementMult(it.el, d) === 2), weak = SPELL_ORDER.filter((d) => elementMult(it.el, d) === 0.5);
    rows = [row('Mana', it.cost), row('Damage', it.dmg), row('Zones', it.zones.join(', ') || '-'), row('Copies', it.copies.map((c, k) => `${c} in zone ${it.zones[k]}`).join(', ') || '-'),
      row('2× vs', `<span class="bx-els">${strong.map(elIcon).join('') || '-'}</span>`), row('½ vs', `<span class="bx-els">${weak.map(elIcon).join('') || '-'}</span>`)];
  } else {
    const B = BONUS[it.type], R = RARITY[it.r];
    pic = `<div class="bx-big">${B.svg || B.icon}</div>`; name = B.name; sub = R.name; rc = R.color;
    const val = { spellslot: { val: 1 }, steps: { val: 1 }, dmg: { val: 1 }, shield: { charges: SHIELD_CHARGES } }[it.type] || {};
    rows = [row('Rarity', `<span style="color:${R.color}">${R.name}</span>`), row('In the chest deck', `${it.n} per player (of ${CHEST_TOTAL})`), `<div class="bx-desc">${BONUS_DESC[it.type](val)}${it.type === 'dmg' ? ' (+1 zone 1, +2 zone 2, +3 zone 3)' : it.type === 'spellslot' || it.type === 'steps' ? ' (+1 common, +2 rare, +3 epic)' : ''}</div>`];
  }
  // 24 Dec: carte 3D cu două fețe (fața de acum și cea de pe spate) și margine groasă, ca la Reverse să se vadă cum se rotește.
  if (src) pic = rev ? `<div class="bx-card"><img class="bx-f" src="${src(BX.rev)}" alt=""><img class="bx-b" src="${src(!BX.rev)}" alt=""><i class="bx-e l"></i><i class="bx-e r"></i></div>` : `<img src="${src(BX.rev)}" alt="">`;
  while (BX.tab !== 'bonuses' && rows.length < 7) rows.push('<div class="bx-r"></div>');
  return `<div class="bx-pic">${pic}</div><div class="bx-n">${name}</div><div class="bx-s" style="${rc ? `color:${rc}` : ''}">${sub}</div>
    <div class="bx-rows">${rows.slice(0, 7).join('')}</div>
    <button class="bx-rev" type="button" style="visibility:${rev ? 'visible' : 'hidden'}">⟲ Reverse</button>`;
}
function bxRender(w) {
  const items = bxItems(); if (BX.sel >= items.length) BX.sel = 0;
  const subs = BX.tab === 'monsters' ? [1, 2, 3].map((z) => [z, `Zone ${z}`]) : BX.tab === 'spells' ? SPELL_ORDER.map((e, k) => [k + 1, `${elIcon(e)} ${ELEMENTS[e].name}`]) : [];
  w.querySelector('.bx-tabs').innerHTML = BX_TABS.map(([k, n]) => `<button type="button" class="bx-tab${BX.tab === k ? ' on' : ''}" data-k="${k}">${n}</button>`).join('');
  w.querySelector('.bx-subs').innerHTML = subs.map(([k, n]) => `<button type="button" class="bx-sub${BX.sub === k ? ' on' : ''}" data-k="${k}">${n}</button>`).join('');
  const g = w.querySelector('.bx-grid'); g.className = `bx-grid g-${BX.tab}`; g.innerHTML = items.map(bxThumb).join('');
  w.querySelector('.bx-info').innerHTML = bxInfo(items[BX.sel]);
  w.querySelectorAll('.bx-tab').forEach((b) => { b.onclick = () => { BX.tab = b.dataset.k; BX.sub = 1; BX.sel = 0; BX.rev = false; bxRender(w); }; });
  w.querySelectorAll('.bx-sub').forEach((b) => { b.onclick = () => { BX.sub = +b.dataset.k; BX.sel = 0; BX.rev = false; bxRender(w); }; });
  g.querySelectorAll('.bx-t').forEach((t) => { t.onclick = () => { BX.sel = +t.dataset.i; BX.rev = false; bxRender(w); }; });
  // 24 Dec: Reverse rotește cartea 3D cu 180° (se vede spatele, apoi cealaltă față), apoi textele trec pe fața nouă.
  w.querySelector('.bx-rev').onclick = () => {
    if (BX.flipping) return;
    const c = w.querySelector('.bx-card');
    BX.flipping = true;
    const done = () => { BX.rev = !BX.rev; BX.flipping = false; bxRender(w); };
    if (!c || !c.animate) return done();
    c.animate([
      { transform: 'rotateY(0deg) scale(1)' },
      { transform: 'rotateY(90deg) scale(1.08)', offset: 0.5 },
      { transform: 'rotateY(180deg) scale(1)' },
    ], { duration: 650, easing: 'ease-in-out', fill: 'forwards' }).finished.catch(() => {}).then(done);
  };
}
function openBestiary() {
  let w = document.getElementById('bestiary');
  if (!w) {
    w = document.createElement('div');
    w.id = 'bestiary';
    w.innerHTML = '<div class="bx-box">' + ['tl', 'tr', 'bl', 'br'].map((c) => `<i class="tz-c ${c}"></i>`).join('')
      + '<button class="tz-x" type="button" title="Close">✕</button><h2>Bestiary</h2><div class="bx-tabs"></div><div class="bx-subs"></div>'
      + '<div class="bx-main"><div class="bx-grid"></div><div class="bx-info"></div></div></div>';
    document.body.appendChild(w);
    const close = () => w.classList.add('hidden');
    w.querySelector('.tz-x').onclick = close;
    w.addEventListener('mousedown', (e) => { if (e.target === w) close(); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && !w.classList.contains('hidden')) close(); });
  }
  w.classList.remove('hidden');
  bxRender(w);
}

// Cine poate apăsa acum: de obicei jucătorul de la rând; după o luptă între jucători, câștigătorul (S.actor).
const actor = () => (S && S.actor != null ? S.actor : S ? S.cur : 0);
// ---------- Co-op online (22 Dec, src/online.js) ----------
// Gazda = cel care apasă Online co-op: P1, alege câți jucători, harta și apasă Start. Linkul ?room=COD aduce invitații,
// care primesc locurile P2-P4 în ordinea în care intră. Locurile peste numărul de jucători ales au lacăt.
// În joc rulează totul la gazdă; invitații văd o copie a ecranului ei și pot apăsa doar în tura lor.
const pickOut = (p) => p && { classKey: p.classKey, ci: CLASSES[p.classKey].characters.indexOf(p.ch), gender: p.gender, name: p.name };
const pickIn = (p) => p && { classKey: p.classKey, ch: CLASSES[p.classKey].characters[p.ci], gender: p.gender, name: p.name };
// Gazda: trimite tuturor cum arată lobby-ul acum.
function lobbySend() {
  if (!ONL.on || ONL.role !== 'host') return;
  const st = { n: SEL.n, mode: SEL.mode, start: SEL.start, size: SEL.size, turnSec: SEL.turnSec, botLevel: SEL.botLevel, seed: SEL.seed, slots: SEL.slots.map(pickOut),
    seats: ONL.seats.map((x, i) => i === 0 || !!(x && (x.link || x.bot))), bots: ONL.seats.map((x) => !!(x && x.bot)), pix: !!ADM.pix };
  ONL.seats.forEach((x, i) => { if (x && x.link) x.link.send({ t: 'lobby', st, you: i }); });
}
// 23 Dec: un loc e „ocupat” dacă e gazda, un invitat conectat sau un bot. Un invitat plecat din lobby nu mai contează.
function seatTaken(i) { return i === 0 || !!(ONL.seats[i] && (ONL.seats[i].link || ONL.seats[i].bot)); }
// Un erou liber pentru un bot (primul care nu e luat de nimeni).
function freePick() {
  for (const [ck, cls] of Object.entries(CLASSES)) for (const ch of cls.characters) {
    if (!SEL.slots.some((p) => p && p.ch === ch)) return { classKey: ck, ch, gender: Math.random() < 0.5 ? 'female' : 'male', name: `${ch.label} bot`.slice(0, 12) };
  }
  return null;
}
// Un invitat a ieșit (a închis pagina, i-a căzut netul, sau l-a dat afară gazda).
function seatGone(i, why = 'left') {
  const x = ONL.seats[i];
  if (!x || i === 0) return;
  if (x.link) { try { x.link.close(); } catch (e) { /* gata */ } NETW.NET.conns = NETW.NET.conns.filter((c) => c !== x.link); }
  x.link = null;
  if (ONL.playing) {
    // În joc: un bot Smart îi ia locul până se întoarce (și gazda îl primește înapoi).
    if (!x.bot) { x.bot = true; x.wasHuman = true; if (S) log(`${S.players[i] ? S.players[i].name : 'Player ' + (i + 1)} ${why === 'kick' ? 'was removed' : 'left'}. A bot plays for them.`); }
    x.back = false;
  } else {
    ONL.seats[i] = null; SEL.slots[i] = null; // în lobby: locul se eliberează
  }
  renderSelect(); lobbySend(); hostPanel();
}
function onlineHost() {
  ONL.on = true; ONL.role = 'host'; ONL.my = 0; ONL.seats = [{ host: true }, null, null, null];
  NETW.hostRoom((d, link) => {
    let seat = ONL.seats.findIndex((x) => x && x.link === link);
    if (seat > 0) ONL.seats[seat].seen = Date.now();
    if (d.t === 'ping') return;
    if (d.t === 'hello') {
      if (seat < 0) {
        // 23 Dec: același cod (refresh / net căzut) = același loc, și în lobby, și în joc.
        const old = d.cid ? ONL.seats.findIndex((x, i) => i > 0 && x && x.cid === d.cid) : -1;
        if (old > 0) {
          const x = ONL.seats[old];
          if (x.link && x.link !== link) { try { x.link.close(); } catch (e) { /* gata */ } }
          x.link = link; x.seen = Date.now(); seat = old;
          if (ONL.playing) {
            if (x.bot) x.back = true; // botul joacă până îl primește gazda (Accept)
            link.send({ t: 'start', names: ONL.names, you: old });
            link.send({ t: 'seat', state: x.back ? 'back' : 'ok' });
            if (NETW.NET.pushNow) NETW.NET.pushNow();
            hostPanel();
            return;
          }
        } else {
          const free = ONL.seats.findIndex((x, i) => i > 0 && !x);
          if (free < 0 || ONL.playing) { link.send({ t: 'full' }); return; }
          ONL.seats[free] = { link, cid: d.cid || null, seen: Date.now() };
        }
      }
      renderSelect(); lobbySend();
    } else if (d.t === 'pick' && seat > 0 && !ONL.playing) {
      if (seat < SEL.n) SEL.slots[seat] = pickIn(d.pick);
      renderSelect(); lobbySend();
    } else if (ONL.playing && seat > 0 && S && seat === actor() && !ONL.seats[seat].bot) {
      afkTouch();
      if (d.t === 'pan') {
        // invitatul trage harta (doar în vederea Zoom)
        if (S.view === 'zoom' && Number.isFinite(d.dx) && Number.isFinite(d.dy)) { S.pan = { x: S.pan.x + d.dx, y: S.pan.y + d.dy }; renderBoard(); }
        return;
      }
      REMOTE.on = true;
      try { NETW.applyRemote(d); } finally { REMOTE.on = false; }
    }
  }, () => {
    // cineva a intrat sau a plecat
    ONL.seats.forEach((x, i) => { if (i > 0 && x && x.link && !NETW.NET.conns.includes(x.link)) seatGone(i); });
    renderSelect(); lobbySend();
  });
  SEL.slots = Array.from({ length: SEL.n }, (_, j) => (j === 0 ? SEL.slots[0] : null));
  renderSelect();
}
// Gazda: un invitat care nu a mai trimis nimic 9 secunde (nici „ping”) a plecat (net căzut fără să se închidă legătura).
setInterval(() => {
  if (!ONL.on || ONL.role !== 'host') return;
  ONL.seats.forEach((x, i) => { if (i > 0 && x && x.link && x.seen && Date.now() - x.seen > 9000) seatGone(i); });
  if (NETW.NET.conns.length) NETW.toAll({ t: 'ping' });
}, 2000);
function onlineLeave() {
  if (!ONL.on) return;
  CARD3D.setPix(ADM.pix); // înapoi la steagul propriu (la invitat venea de la gazdă)
  if (NETW.NET.peer) try { NETW.NET.peer.destroy(); } catch (e) { /* gata */ }
  NETW.leaveLink();
  NETW.stopHostMirror();
  ONL.on = false; ONL.role = null; ONL.playing = false; clearInterval(ONL.retryT);
  NETW.NET.role = null; NETW.NET.conns = []; NETW.NET.host = null; NETW.NET.peer = null;
  if (location.search.includes('room=')) history.replaceState(null, '', location.pathname);
  hostPanel();
  resetSlots(); renderSelect();
}
function onlineJoin(code) {
  ONL.on = true; ONL.role = 'guest'; ONL.my = -1; MENU.mode = 'online'; ONL.code = code; ONL.tries = 0; renderMenu();
  const onMsg = (d) => {
    ONL.tries = 0;
    if (d.t === 'lobby') {
      const st = d.st;
      ONL.my = d.you; ONL.seatsOn = st.seats; ONL.botsOn = st.bots || [];
      CARD3D.setPix(!!st.pix); // 2 Jan 2027: cărțile 3D apar la invitat doar dacă gazda are Pixelated bifat
      Object.assign(SEL, { n: st.n, mode: st.mode, start: st.start, size: st.size, turnSec: st.turnSec || 45, botLevel: st.botLevel || 'smart', seed: st.seed });
      const mine = SEL.slots[ONL.my];
      SEL.slots = st.slots.map(pickIn);
      const ae = document.activeElement;
      if (mine && ae && ae.classList && ae.classList.contains('nm-in') && SEL.slots[ONL.my]) SEL.slots[ONL.my] = mine; // îți scrii numele acum
      if (ONL.playing) { ONL.playing = false; NETW.showGuestMirror(false); $('select-screen').classList.remove('hidden'); }
      NETW.NET.note = '';
      renderSelect();
    } else if (d.t === 'start') {
      ONL.playing = true; ONL.names = d.names; if (d.you != null) ONL.my = d.you;
      $('select-screen').classList.add('hidden');
      NETW.showGuestMirror(true);
      NETW.NET.note = '';
    } else if (d.t === 'dom') NETW.guestDom(d, ONL.my, ONL.names);
    else if (d.t === 'clock') { NETW.NET.left = d.left; NETW.NET.frac = d.frac; NETW.guestNote(); }
    else if (d.t === 'seat') { NETW.NET.note = d.state === 'back' ? 'A bot plays for you. Wait for the host to accept you.' : ''; NETW.guestNote(); }
    else if (d.t === 'sfx') sfx(d.name);
    else if (d.t === 'fx' || d.t === 'demo') NETW.guestFx(d);
    else if (d.t === 'full') { ONL.status = 'The room is full or the game already started.'; ONL.dead = true; renderLobby(); }
    else if (d.t === 'kicked') { ONL.dead = true; ONL.status = 'The host removed you from the room.'; NETW.NET.note = 'The host removed you from the game.'; NETW.guestNote(); NETW.leaveLink(); renderLobby(); }
  };
  const onState = () => {
    // 23 Dec: legătura a căzut: încercăm din nou la 3 secunde (de 10 ori). Gazda ne pune înapoi pe locul nostru.
    if (NETW.NET.status === 'lost' && !ONL.dead) {
      if (ONL.tries++ < 10) {
        NETW.NET.status = 'Connection lost. Reconnecting…';
        NETW.NET.note = ONL.playing ? 'Connection lost. Reconnecting…' : ''; NETW.guestNote();
        clearTimeout(ONL.retryT); ONL.retryT = setTimeout(() => NETW.joinRoom(code, onMsg, onState), 3000);
      } else {
        NETW.NET.status = 'The host left. The game is over.';
        const w = document.querySelector('#net-mirror .nm-wait');
        if (w) { w.textContent = 'The host left. The game is over.'; w.classList.add('gone'); }
      }
    }
    renderLobby();
  };
  NETW.joinRoom(code, onMsg, onState);
  renderSelect();
}
// Invitatul: dacă de la gazdă nu mai vine nimic 10 secunde (nici „ping”), legătura e moartă: ne reconectăm.
setInterval(() => {
  if (!ONL.on || ONL.role !== 'guest' || ONL.dead || !NETW.NET.host) return;
  if (Date.now() - (NETW.NET.lastHost || 0) > 10000) { const h = NETW.NET.host; NETW.NET.host = null; NETW.NET.status = 'lost'; try { h.close(); } catch (e) { /* gata */ } onlineRetry(); }
}, 2000);
function onlineRetry() {
  if (ONL.dead) return;
  NETW.NET.ready = false;
  if (ONL.tries++ < 10) {
    NETW.NET.note = ONL.playing ? 'Connection lost. Reconnecting…' : ''; NETW.guestNote();
    clearTimeout(ONL.retryT); ONL.retryT = setTimeout(() => onlineJoinAgain(), 3000);
  }
}
function onlineJoinAgain() {
  const tries = ONL.tries, playing = ONL.playing, my = ONL.my;
  onlineJoin(ONL.code);
  ONL.tries = tries; ONL.playing = playing; ONL.my = my;
}
// Invitatul își trimite eroul la gazdă; gazda doar redesenează lobby-ul pentru toți.
function onlinePick() {
  if (!ONL.on) return;
  if (isGuest()) NETW.toHost({ t: 'pick', pick: pickOut(SEL.slots[ONL.my]) });
  else lobbySend();
}
function onlineStart() {
  if (!ONL.on) return;
  // 23 Dec: se poate porni și dacă nu au intrat toți: locurile goale dispar, jucătorii se strâng în ordine (P1, P2…).
  const idx = [...Array(SEL.n).keys()].filter(seatTaken);
  if (idx.some((i) => !SEL.slots[i])) return;
  ONL.seats = [...idx.map((i) => ONL.seats[i]), null, null, null, null].slice(0, 4);
  SEL.slots = idx.map((i) => SEL.slots[i]); SEL.n = idx.length;
  ONL.playing = true;
  const names = SEL.slots.map((p) => ((p.name || '').trim() || p.ch.label).slice(0, 12));
  ONL.names = names;
  ONL.seats.forEach((x, i) => { if (x && x.link) { x.seen = Date.now(); x.link.send({ t: 'start', names, you: i }); } });
  globalThis.__cdSfxHook = (name) => { if (ONL.playing) NETW.toAll({ t: 'sfx', name }); };
  globalThis.__cdFxHook = (name, args) => { if (ONL.playing && ONL.role === 'host') NETW.sendFx(name, args); };
  startGame(SEL.slots, SEL.mode, SEL.start);
  if (S && !S.mode.free) { focusOn(cp()); render(); } // camera pe P1 de la început (Free for all începe cu tura 0, harta întreagă)
  NETW.startHostMirror(() => (S && !S.over ? actor() : 0), names);
  afkTouch();
  hostPanel();
}
// Gazda nu poate apăsa în joc când e tura altcuiva (doar clicurile trimise de invitatul aflat la rând trec).
const REMOTE = { on: false };
const blockHost = (e) => {
  if (!ONL.on || ONL.role !== 'host' || !ONL.playing || REMOTE.on || !e.isTrusted || !S || S.over) return;
  if (actor() === 0) return;
  if (e.target && e.target.closest && e.target.closest('#music-box, #settings-win, #admin-box, #net-host')) return;
  e.stopPropagation(); e.preventDefault();
};
// 23 Dec: și apăsarea / tragerea (cărțile de vrăji se pot trage, harta se mută trăgând), ca gazda să nu atingă nimic din tura altuia.
['click', 'dblclick', 'auxclick', 'contextmenu', 'wheel', 'keydown', 'keyup', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'dragstart', 'dragover', 'drop',
  'mouseover', 'mouseenter', 'mouseout', 'mouseleave'].forEach((t) => addEventListener(t, blockHost, { capture: true, passive: false }));
// 23 Dec: la începutul fiecărei ture online, camera se mută singură pe jucătorul care e la rând (zoom pe placa lui).
function focusOn(P) {
  if (HEADLESS || !P || !P.heroPos) return;
  const { r0, r1, c0, c1 } = viewBounds();
  const rows = r1 - r0 + 1, cols = c1 - c0 + 1;
  const wrap = $('board-wrap');
  const w = wrap.clientWidth, h = wrap.clientHeight;
  S.view = 'zoom';
  const fitSz = Math.max(20, Math.floor(Math.min((h - 150) / rows, (w - 240) / cols)));
  const sz = Math.min(ZOOM_MAX, Math.max(fitSz, Math.floor(Math.min(h - 150, w - 240) / 9))); // cam 9 x 9 pătrățele în jurul lui
  S.zoomSz = sz;
  // Centrul camerei = eroul, dar nu mai aproape de marginea hărții de 4 pătrățele (altfel s-ar vedea mai mult masă decât hartă).
  const [hr, hc] = parse(P.heroPos);
  const cl = (v, a, b) => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)));
  const r = cl(hr, r0 + 4, r1 - 4), c = cl(hc, c0 + 4, c1 - 4);
  S.pan = { x: -((c - c0 + 0.5) - cols / 2) * sz, y: -((r - r0 + 0.5) - rows / 2) * sz };
}

// ---------- 23 Dec: AFK, boți și Kick (doar online, la gazdă) ----------
// AFK: dacă jucătorul de la rând nu atinge nimic 15 secunde (30 într-o fereastră de tame / luptă), jocul face pasul pentru el:
// în afara luptei pierde tura; la tame aruncă zarurile, apoi intră în lupta cu vrăji, pune vrăjile pe care le are,
// la câștig ia o carte la întâmplare dacă are loc (altfel Skip), iar celelalte ferestre se închid.
// 24 Dec: timpul e pe toată tura (30 / 45 / 60 s, ales în lobby), cu ceasul real: nu se mai resetează la clic,
// la o fereastră nouă sau când schimbi tab-ul. Când se termină, jocul face pașii de AFK până se termină tura.
const AFK = { t: Date.now(), cur: -1, turn: 0, end: 0, act: 0 };
const TURN_TIMES = [45, 60, 90];
// 24 Dec: nivelele boților (cheile din tools/sim/bots.mjs): Easy, Smart, Expert (mai îndrăzneț la boss).
const BOT_NAME = { simple: 'Easy', smart: 'Smart', expert: 'Expert' };
function afkTouch() { /* 24 Dec: activitatea nu mai dă timp înapoi */ }
// Bara de timp (stânga jos): verdele se golește pe măsură ce trece tura.
function turnBar(frac, left) {
  NETW.NET.frac = frac;
  if (NETW.NET.banner) NETW.NET.banner();
}
let BOT = null, botBusy = false;
async function botFor() {
  if (BOT && BOT.bot.kind !== (SEL.botLevel || 'smart')) BOT.bot = BOT.makeBot(SEL.botLevel || 'smart'); // 24 Dec: nivelul ales în lobby
  if (BOT) return BOT;
  const { makeBot, bestCombo } = await import('../tools/sim/bots.mjs');
  BOT = { bot: makeBot(SEL.botLevel || 'smart'), bestCombo, makeBot };
  return BOT;
}
const botG = () => ({
  cd: window.__cd, CLASSES, events: [],
  $: (q) => document.querySelector(q), $$: (q) => [...document.querySelectorAll(q)],
  click: (e) => e.dispatchEvent(new MouseEvent('click', { bubbles: true })),
  modalOpen: () => !$('modal').classList.contains('hidden'),
  buttons: () => [...document.querySelectorAll('#modal-box .buttons button')],
});
// 24 Dec: alegerea de cărți pentru boți și AFK (nimic nu mai rămâne blocat aici):
// „Choose 1 card”: cu loc liber ia una la întâmplare; fără loc 50% Skip, 50% ia una și aruncă una la întâmplare.
// „Spells full” / „Monsters full”: 50% Skip, 50% taie una dintre ale tale și Take.
// 24 Dec: boții din co-op aleg cea mai bună carte (vrăji după dmg - 0,35 × mana, monștri după zonă).
// Dacă ceva nu merge (lipsesc datele, eroare, fereastra rămâne deschisă după 2 încercări), trec la regula 50/50 din autoPick.
const cardValue = (c) => (c ? c.dmg - c.cost * 0.35 : -99);
function smartPick() {
  const P = cp(), mb = $('modal-box'), d = mb._bot;
  if (!d || ++d.tries > 2) return false;
  try {
    const btn = (re) => [...mb.querySelectorAll('.buttons button')].find((b) => re.test(b.textContent));
    const worstI = (arr, val) => arr.reduce((w, x, i) => (val(x) < val(arr[w]) ? i : w), 0);
    if (d.kind === 'reward') {
      const cards = [...mb.querySelectorAll('.rw-card')], skip = mb.querySelector('.rw-x');
      if (!cards.length || !skip) return false;
      const best = d.picks.reduce((b, c, i) => (cardValue(c) > cardValue(d.picks[b]) ? i : b), 0);
      const full = P.spells.length >= spellCap(P);
      if (!full || cardValue(d.picks[best]) > cardValue(P.spells[worstI(P.spells, cardValue)])) cards[best].click(); else skip.click();
      return true;
    }
    if (d.kind === 'steal') {
      const take = btn(/Take/);
      const sp = [...mb.querySelectorAll('.steal .pick.loot[data-k="s"]')], mo = [...mb.querySelectorAll('.steal .pick.loot[data-k="m"]')];
      if ((!sp.length && !mo.length) || !take) return false;
      // Cea mai bună vrajă (dmg - 0,35 × mana) și cel mai bun monstru (zona cea mai mare).
      const bs = sp.length ? sp[d.cards.reduce((b, c, i) => (cardValue(c) > cardValue(d.cards[b]) ? i : b), 0)] : null;
      const bm = mo.length ? mo[d.pets.reduce((b, p, i) => ((p.zone || 1) > (d.pets[b].zone || 1) ? i : b), 0)] : null;
      if (d.both) { if (bs) bs.click(); if (bm) bm.click(); }
      else if (bm && (!bs || (d.pets[+bm.dataset.i].zone || 1) >= 2)) bm.click(); else bs.click();
      d.autoCut(true);
      take.click();
      return true;
    }
    if (d.kind === 'spell' || d.kind === 'monster') {
      const mine = [...mb.querySelectorAll('.drop-grid .pick')], take = btn(/Take/), skip = btn(/Skip/);
      if (!mine.length || !take || !skip) return false;
      const val = d.kind === 'spell' ? cardValue : (p) => (p ? p.zone || 1 : 0);
      const w = worstI(d.olds, val);
      if (val(d.nw) > val(d.olds[w])) { mine[w].click(); take.click(); } else skip.click();
      return true;
    }
  } catch (e) { return false; }
  return false;
}
function autoPick() {
  const P = cp(), mb = $('modal-box');
  if (mb.querySelector('.rw')) {
    const cards = [...mb.querySelectorAll('.rw-card')];
    const skip = mb.querySelector('.rw-x');
    if (cards.length && (P.spells.length < spellCap(P) || Math.random() < 0.5)) pick(cards).click();
    else if (skip) skip.click();
    return true;
  }
  if (mb.querySelector('.steal')) {
    const cards = [...mb.querySelectorAll('.steal .pick.loot')];
    const btns = [...mb.querySelectorAll('.buttons button')];
    const skip = btns.find((b) => /Skip/.test(b.textContent)), take = btns.find((b) => /Take/.test(b.textContent));
    const both = mb._bot && mb._bot.both;
    if (cards.length && take && Math.random() < 0.5) {
      if (both) ['s', 'm'].forEach((k) => { const c = cards.filter((x) => x.dataset.k === k); if (c.length) pick(c).click(); });
      else pick(cards).click();
      if (mb._bot && mb._bot.autoCut) mb._bot.autoCut(false);
      take.click();
    } else if (skip) skip.click();
    return true;
  }
  if (mb.querySelector('.drop-box')) {
    const btns = [...mb.querySelectorAll('.buttons button')];
    const skip = btns.find((b) => /Skip/.test(b.textContent)), take = btns.find((b) => /Take/.test(b.textContent));
    const mine = [...mb.querySelectorAll('.drop-grid .pick')];
    if (take && mine.length && Math.random() < 0.5) { pick(mine).click(); take.click(); } else if (skip) skip.click();
    return true;
  }
  return false;
}
function afkAct() {
  const P = cp();
  const mb = $('modal-box');
  const open = !$('modal').classList.contains('hidden');
  if (!open) {
    if (S.setup) { for (const k of ['forward', 'left', 'right']) { S.setupKind = k; const cells = arrowCells(); if (cells.length) { placeArrow(pick(cells)); return; } } return; }
    log(`${P.name} was away. Turn over.`);
    endTurnNow();
    return;
  }
  const btns = [...mb.querySelectorAll('.buttons button')].filter((b) => !b.disabled);
  const by = (re) => btns.find((b) => re.test(b.textContent));
  // Lupta cu vrăji: pune cea mai bună combinație de vrăji (în mana dată), apoi Attack.
  const atk = by(/Attack/);
  if (mb.querySelector('.sfight') && atk) {
    const mana = +(mb.querySelector('.sf-mana b') || {}).textContent || 0;
    const nm = (mb.querySelector('.sf-el-nm') || {}).textContent || '';
    const el = Object.keys(ELEMENTS).find((k) => ELEMENTS[k].name === nm.trim());
    mb.querySelectorAll('.sf-play [data-p]').forEach((e) => e.click()); // înapoi în mână ce era pus
    const pickI = BOT && el ? BOT.bestCombo(P.spells, mana, el, dmgBonus(P), Math.max(1, spellCap(P))).pick : [];
    if (!BOT || !el) { // fără bot: cele mai mari dmg întâi
      let used = 0;
      [...P.spells.keys()].sort((a, b) => P.spells[b].dmg - P.spells[a].dmg).forEach((i) => { if (pickI.length < Math.max(1, spellCap(P)) && used + P.spells[i].cost <= mana) { pickI.push(i); used += P.spells[i].cost; } });
    }
    for (const i of pickI) { const e = mb.querySelector(`.sf-hand [data-h="${i}"]`); if (e) e.click(); }
    log(`${P.name} was away. The game played their spells.`);
    atk.click();
    return;
  }
  if (autoPick()) return;
  const b = by(/^\s*Tame/) || by(/Fight!/) || by(/^Skip$/) || by(/Leave/) || btns.find((x) => !/Element chart|Reroll|New game/.test(x.textContent));
  if (b) b.click();
}
setInterval(() => {
  if (!ONL.on || ONL.role !== 'host' || !ONL.playing || !S || S.over || HEADLESS) { if (ONL.role !== 'guest') { NETW.NET.left = null; NETW.NET.frac = null; } return; }
  const seat = ONL.seats[actor()];
  const open = !$('modal').classList.contains('hidden');
  if (AFK.cur !== S.cur || AFK.turn !== S.turn) { AFK.cur = S.cur; AFK.turn = S.turn; AFK.end = Date.now() + (SEL.turnSec || 45) * 1000; AFK.act = 0; }
  if (ADM.pause) { AFK.end = Date.now() + (AFK.pauseLeft || 0); return; } // pauză: timpul stă, nimeni nu joacă
  const total = (SEL.turnSec || 45) * 1000, ms = Math.max(0, AFK.end - Date.now());
  const left = Math.ceil(ms / 1000);
  turnBar(ms / total, left);
  if (NETW.NET.left !== left) { NETW.NET.left = left; NETW.toAll({ t: 'clock', left, frac: ms / total }); }
  // Locul unui bot (adăugat în lobby sau în locul cuiva plecat): botul Smart face câte un pas la 0,7 secunde.
  // 24 Dec: și botul are timpul turei. De obicei termină repede; dacă se blochează, la 0 jocul face pașii de AFK și tura trece.
  if (seat && seat.bot && ms > 0) {
    if (botBusy || Date.now() - (AFK.botT || 0) < 700) return;
    AFK.botT = Date.now(); botBusy = true;
    botFor().then(({ bot }) => {
      try {
        if (globalThis.__cdBotHold) return; // test: botul „blocat”
        const G = botG();
        if (G.modalOpen() && !G.buttons().some((x) => !x.disabled) && !document.querySelector('#modal-box .rw, #modal-box .sfight')) return; // animație: așteaptă
        if (G.modalOpen() && (smartPick() || autoPick())) return; // cea mai bună carte; dacă nu merge, 50/50
        bot.act(G);
      } catch (e) { if ($('modal').classList.contains('hidden')) endTurnNow(); }
    }).finally(() => { botBusy = false; });
    return;
  }
  if (ms <= 0) {
    // o fereastră fără butoane (zarurile se rostogolesc, efecte): mai așteptăm puțin
    const mb = $('modal-box');
    if (open && ![...mb.querySelectorAll('button')].some((b) => !b.disabled) && !mb.querySelector('.rw-card')) return;
    if (Date.now() - AFK.act < 1200) return; // un pas la 1,2 s, ca efectele să se vadă
    AFK.act = Date.now();
    botFor().catch(() => null).finally(afkAct);
  }
}, 250);

// Fereastra mică a gazdei din joc (stânga jos, nu se vede la invitați): fiecare invitat, starea lui, Kick și Accept.
function hostPanel() {
  let box = $('net-host');
  const show = ONL.on && ONL.role === 'host' && ONL.playing && S && S.n > 1;
  if (!box) { if (!show) return; box = document.createElement('div'); box.id = 'net-host'; box.className = 'net-skip'; document.body.appendChild(box); }
  box.classList.toggle('hidden', !show);
  if (!show) return;
  const rows = [1, 2, 3].map((i) => {
    const x = ONL.seats[i], P = S.players[i];
    if (!P || !x) return '<div class="nh-row ghost"></div>';
    const st = x.kicked ? '✕ removed' : x.back ? '🔔 is back' : x.bot ? (x.wasHuman ? '🤖 bot (left)' : '🤖 bot') : '● online';
    const acc = x.back ? `<button class="nh-acc" data-i="${i}">Accept</button>` : '<button class="nh-acc ghost" disabled>Accept</button>';
    const kick = !x.kicked ? `<button class="nh-kick" data-i="${i}">Kick</button>` : '<button class="nh-kick ghost" disabled>Kick</button>';
    return `<div class="nh-row" style="--pc:${P.color}"><span class="nh-n">P${i + 1} · ${P.name}</span><span class="nh-s${x.back ? ' back' : ''}">${st}</span>${acc}${kick}</div>`;
  }).join('');
  box.innerHTML = `<div class="nh-t">Online players</div>${rows}`;
  box.querySelectorAll('.nh-kick[data-i]').forEach((b) => { b.onclick = () => { const i = +b.dataset.i; const x = ONL.seats[i]; if (!x) return; if (!x.link && x.bot) { kickBot(i); return; } if (x.link) x.link.send({ t: 'kicked' }); setTimeout(() => seatGone(i, 'kick'), 150); }; });
  box.querySelectorAll('.nh-acc[data-i]').forEach((b) => { b.onclick = () => {
    const i = +b.dataset.i; const x = ONL.seats[i];
    if (!x || !x.link) return;
    x.bot = false; x.back = false; x.wasHuman = false; x.link.send({ t: 'seat', state: 'ok' });
    log(`${S.players[i].name} is back.`); hostPanel();
  }; });
}

// 24 Dec: Kick pe un bot în joc: jucătorul iese din joc (turele lui se sar, nu mai poate fi întâlnit, eroul dispare de pe hartă).
// Câștigători necesari = jucătorii rămași - 1 (minim 1); dacă sunt deja destui, jocul se termină.
function kickBot(i) {
  const x = ONL.seats[i], P = S && S.players[i];
  if (!x || !P || x.kicked) return;
  x.kicked = true; P.kicked = true; P.done = true;
  log(`${P.name} was removed from the game.`);
  const active = S.players.filter((p) => !p.kicked).length;
  S.bossNeed = Math.max(1, active - 1);
  hostPanel();
  if (S.bossesDefeated >= S.bossNeed && S.bossesDefeated > 0) { S.over = true; clearTimer(); victory(); return; }
  if (S.cur === i) { hideModal(); nextPlayer(); render(); } else render();
}

// Panoul „Online room” din dreapta: linkul, Copy și 4 locuri (P1 gazda, P2-P4 invitații, cele în plus cu lacăt).
// 23 Dec: gazda poate pune un bot (Smart) pe un loc gol și poate scoate un invitat sau un bot (×).
function renderLobby() {
  const box = $('lobby');
  box.classList.toggle('hidden', !ONL.on);
  if (!ONL.on) return;
  const host = ONL.role === 'host';
  const net = NETW.NET;
  const link = host && net.ready ? NETW.roomLink() : host ? 'Opening the room…' : '';
  const status = ONL.status || (net.status === 'lost' ? '' : net.status);
  const cells = [0, 1, 2, 3].map((i) => {
    const p = SEL.slots[i];
    const locked = i >= SEL.n;
    const present = host ? seatTaken(i) : (i === 0 || (ONL.seatsOn && ONL.seatsOn[i]));
    const bot = host ? !!(ONL.seats[i] && ONL.seats[i].bot) : !!(ONL.botsOn && ONL.botsOn[i]);
    const me = i === ONL.my;
    const who = me ? 'You' : i === 0 ? 'Host' : 'Player ' + (i + 1);
    const nm = p ? ((p.name || '').trim() || p.ch.label) : '';
    let cls = 'lb-cell', face = '', t1, t2, act = '';
    if (locked) {
      cls += ' locked'; face = '<span class="lb-lock">🔒</span>';
      t1 = `P${i + 1} · locked`; t2 = present ? 'joined, host must pick more players' : `host picks ${i + 1}${i < 3 ? '+' : ''} players`;
    } else if (!present) {
      cls += ' empty'; t1 = `P${i + 1} · waiting…`; t2 = host ? 'send the link or add a bot' : 'not joined yet';
      if (host && !ONL.playing) act = `<button type="button" class="lb-bot" data-i="${i}">+ Bot</button>`;
    } else {
      cls += ' in' + (bot ? ' bot' : '');
      if (p) face = `<span class="lb-face" style="${faceStyle(p)}"></span>`;
      t1 = `P${i + 1} · ${me ? 'You' : nm || who}${i === 0 ? ' (host)' : ''}`;
      t2 = bot ? `🤖 ${BOT_NAME[SEL.botLevel] || 'Smart'} bot` : p ? `${p.ch.label} · ready` : 'choosing a hero…';
      if (host && i > 0 && !ONL.playing) act = `<button type="button" class="lb-x" data-i="${i}" title="${bot ? 'Remove the bot' : 'Kick'}">×</button>`;
    }
    if (act) cls += act.includes('lb-bot') ? ' act-b' : ' act-x';
    return `<div class="${cls}${me ? ' me' : ''}" style="--pc:${COLORS[i]}">${face || '<span class="lb-ring"></span>'}<div class="lb-t"><b>${t1}</b><small>${t2}</small></div>${act || (!locked && present && p ? '<i class="lb-dot"></i>' : '')}</div>`;
  }).join('');
  box.innerHTML = `<h3>Online room</h3>
    <div class="lb-link${host ? '' : ' ghost'}"><input readonly value="${link}"><button type="button" class="lb-copy">Copy</button></div>
    ${cells}
    <div class="lb-time lb-lvl${host && !ONL.playing ? '' : ' net-locked'}"><span>Bots</span>${Object.entries(BOT_NAME).map(([k, v]) => `<button type="button" class="lb-bl${SEL.botLevel === k ? ' on' : ''}" data-v="${k}">${v}</button>`).join('')}</div>
    <div class="lb-time${host && !ONL.playing ? '' : ' net-locked'}"><span>Time / turn</span>${TURN_TIMES.map((v) => `<button type="button" class="lb-tm${SEL.turnSec === v ? ' on' : ''}" data-v="${v}">${v}s</button>`).join('')}</div>
    <p class="lb-foot">${status || (host ? 'Pick the players and the map, then press Start. Empty seats can stay empty.' : 'The host picks the map and presses Start.')}</p>`;
  const cb = box.querySelector('.lb-copy');
  cb.onclick = () => {
    const v = box.querySelector('.lb-link input').value;
    (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(() => { cb.textContent = 'Copied'; setTimeout(() => { cb.textContent = 'Copy'; }, 1200); }, () => box.querySelector('.lb-link input').select());
  };
  box.querySelectorAll('.lb-bl').forEach((b) => { b.onclick = () => { if (!host || ONL.playing) return; SEL.botLevel = b.dataset.v; renderLobby(); lobbySend(); }; });
  box.querySelectorAll('.lb-tm').forEach((b) => { b.onclick = () => { if (!host || ONL.playing) return; SEL.turnSec = +b.dataset.v; renderLobby(); lobbySend(); }; });
  box.querySelectorAll('.lb-bot').forEach((b) => { b.onclick = () => { const i = +b.dataset.i; const pk = freePick(); if (!pk) return; ONL.seats[i] = { bot: true }; SEL.slots[i] = pk; renderSelect(); lobbySend(); }; });
  box.querySelectorAll('.lb-x').forEach((b) => { b.onclick = () => {
    const i = +b.dataset.i; const x = ONL.seats[i];
    if (x && x.link) { x.link.send({ t: 'kicked' }); const l = x.link; setTimeout(() => { try { l.close(); } catch (e) { /* gata */ } }, 150); NETW.NET.conns = NETW.NET.conns.filter((c) => c !== l); }
    ONL.seats[i] = null; SEL.slots[i] = null; renderSelect(); lobbySend();
  }; });
}
{
  const code = new URLSearchParams(location.search).get('room');
  if (code && !HEADLESS) setTimeout(() => onlineJoin(code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)), 0);
}

// Pentru teste din consolă.
window.__cd = {
  get state() { return S; }, playerDice, canAttack, fullyStuck, SEL, startGame, walkTo, drinkPotion, comeInPeace, pvpFight, fillHand, openChest, afterMoveForTest: () => afterMove(), placeTile, validCells, retraceTo, retraceTargets,
  endTurnNow, placeArrow, resolvePending, skipPending, backToStart, startRotate, rotateHere, finishRotate, discardSelected,
  startTutorialGame: (picks, cfg) => { TUT_NEXT = cfg; SEL.size = 'physical'; startGame(picks, 'diamond', 'middle'); }, backToSelect, cp: () => cp(), focusOn, makeMonster,
  meetMonster, applyGain, removeBonus, fight, bossFight, stealSpell, meetFightMonster, setDiceFx: (v) => { DICE_FX.mode = v; }, victory, gainSpell, gainPet, render, rollFor, ADM, syncHandZone, openBestiary, BX, autoPick, smartPick, elementChart, setChartFlip: (v) => { CHART_FLIP = v; }, setChartDark: (v) => { CHART_DARK = v; }, drawSpell, walkTargets, arrowCells, anyMovePossible, takerOf, setKind: (k) => { S.setupKind = k; },
};
