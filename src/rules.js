// Cute Dungeon: regulile ca date. Fetele zarurilor sunt cele 6 valori de pe zar.
// Regulile complete (in romana) sunt in README.md.

export const PET_DIE = [1, 1, 1, 0, 0, 0]; // zarul de la un animal imblanzit din zona 1 (si zarul din cufar)
// 19 Dec: petul da zarul zonei lui. Zona 2 = zarul clasei B, zona 3 = zarul clasei A (tot 4 tipuri de zar fizic).
export const PET_DICE = { 1: [1, 1, 1, 0, 0, 0], 2: [2, 1, 1, 1, 0, 0], 3: [3, 2, 1, 1, 0, 0] };
export const GOLD_DIE = [2, 2, 2, 1, 1, 1]; // carte legendara din cufar
export const MONSTER_DIE = [1, 1, 1, 0, 0, 0];
// 21 Dec: monștrii aruncă același zar ca cel pe care îl primești când îi îmblânzești (zona 1: 111000, zona 2: 211100, zona 3: 321100).
export const monsterDieFor = (zone) => PET_DICE[zone] || MONSTER_DIE;
export const HAND_SIZE = 3; // plăci in mana
export const TILE_CM = 5; // marimea fizica a unei placi
export const MAP_CM = 65; // marimea fizica a hartii

// Imaginile sunt in assets/characters/ (micsorate pentru web).
// Clase: A / B / C. Fiecare personaj e o carte cu doua fete (femeie / barbat).
export const CLASSES = {
  A: {
    lives: 4, moves: 1,
    dice: [[3, 2, 2, 1, 0, 0]], // 1 zar (28 Dec, user: 322100 pentru toată clasa A, după testul de balans; era 321100)
    characters: [
      { name: 'warrior', label: 'Warrior', female: 'warrior_05.jpg', male: 'warrior_08.jpg' },
      { name: 'vampire', label: 'Vampire', female: 'vampire_04.jpg', male: 'vampire_05.jpg' },
    ],
  },
  B: {
    lives: 3, moves: 1,
    dice: [[2, 1, 1, 1, 0, 0], [2, 1, 1, 1, 0, 0]], // 2 zaruri
    characters: [
      { name: 'fairy', label: 'Fairy', female: 'fairy_01.jpg', male: 'fairy_05.jpg' },
      { name: 'witch', label: 'Witch', female: 'witch_06.6.jpg', male: 'witch_09_wizzard.jpg' },
    ],
  },
  C: {
    lives: 2, moves: 1,
    dice: [[1, 1, 1, 1, 0, 0], [1, 1, 1, 1, 0, 0], [1, 1, 1, 1, 0, 0]], // 3 zaruri
    characters: [
      { name: 'druid', label: 'Druid', female: 'druid_02.jpg', male: 'druid_05.jpg' },
      { name: 'wolf', label: 'Wolf', female: 'wolf_3.jpg', male: 'wolf_4_boy.jpg' },
    ],
  },
};

// Puterile personajelor (27 Dec, de la user). Textul apare pe cartea personajului.
export const POWERS = {
  warrior: { text: 'Starts with 1 pet', startPet: 1 },
  vampire: { text: 'Win at 1-2 lives: +1 life', lastHeartHeal: 2 }, // 28 Dec, user: se activează la 2 vieți sau mai puțin (era doar la 1)
  fairy: { text: 'Rotate here: free once per turn', freeRotate: true },
  witch: { text: '+2 extra spell slots', spellSlots: 7 },
  druid: { text: '1x free leave before taming', leaveTame: true },
  wolf: { text: '+2 extra steps', steps: 5 },
};

// Zone (regiuni). fixed = [min, max]: numarul fix al fiecarui monstru, ales la intamplare intre cele doua (21 Dec). monsterDice = [min, max] zaruri.
export const ZONES = [
  // 19 Dec: zona 1 fix 0 + 1-2 zaruri (erou fara peti ~44/64/77%), zona 2 fix 1.
  { id: 1, fixed: [0, 1], monsterDice: [1, 2] },
  { id: 2, fixed: [1, 2], monsterDice: [1, 3] },
  // 21 Dec: zona 3 are monștri variați: fiecare primește la întâmplare una din perechile [fix, zaruri] (media ~40% la tame).
  { id: 3, fixed: [2, 3], monsterDice: [1, 1], profiles: [[3, 1], [2, 1], [2, 2], [1, 2], [1, 3]] },
];

// 30 Dec (Tudor): monștri atipici. Când îl îmblânzești, petul îți dă o pasivă în plus (cât timp e în slot).
// Sunt mai greu de bătut, după cât de bună e pasiva: tame = [fix în plus, zaruri în plus] pe zona 1/2/3, power = putere în plus la vrăji pe zona 1/2/3.
// Ținte la primul tame (erou cu peți obișnuiți): ușoare ~50/30/35%, energie ~38/28/36%, 2 zaruri și reroll ~20% (vrăji ~30%).
export const ATYPICAL_CHANCE = 0.2; // 1 din 5 monștri (nu bossii)
export const PASSIVES = {
  slot: { name: 'Spell slot', icon: '📜', text: '+1 spell slot', tame: [[0, 1], [0, 1], [0, 1]], power: [1, 1, 1] },
  step: { name: 'Swift', icon: '👣', text: '+1 step each turn', tame: [[0, 1], [0, 1], [0, 1]], power: [1, 1, 1] },
  // Leech: zarul petului e cu o zonă mai slab (zona 2 dă zar de zona 1); la 1 viață, când bați un monstru (tame sau vrăji) iei +1 viață.
  leech: { name: 'Leech', icon: '🩸', text: 'at 1 life, beating a monster heals 1', tame: [[0, 1], [0, 1], [0, 1]], power: [1, 1, 1], weakDie: true },
  energy: { name: 'Energy', icon: '⚡', text: '+1 energy each turn', tame: [[0, 2], [1, 0], [1, 0]], power: [2, 2, 2] },
  reroll: { name: 'Lucky', icon: '🍀', text: '1 free taming reroll each tame', tame: [[1, 2], [0, 2], [1, 1]], power: [2, 3, 2] },
  // 2 zaruri: zona 1 = 2 zaruri de zona 1, zona 2 = zar de zona 2 + zar de zona 1, zona 3 = zona 3 + zona 2.
  twin: { name: 'Twin', icon: '👥', text: '2 dice instead of 1', tame: [[1, 2], [0, 2], [1, 1]], power: [2, 3, 2], twin: true },
};

export const DEFEAT = { cooldownTurns: 1, spellLossPercent: 50, livesAfter: 1 };

const roll = (die) => die[Math.floor(Math.random() * die.length)];
const rollAll = (dice) => dice.reduce((sum, d) => sum + roll(d), 0);

// Incercare de imblanzire: castiga jucatorul doar daca totalul lui e MAI MARE (egalitate = pierde).
export function tameAttempt({ playerDice, playerBonus = 0, monsterFixed, monsterDiceCount, zone = 1 }) {
  const monsterDice = Array.from({ length: monsterDiceCount }, () => monsterDieFor(zone));
  const player = rollAll(playerDice) + playerBonus;
  const monster = monsterFixed + rollAll(monsterDice);
  return { player, monster, tamed: player > monster };
}

// ---------- Vrăji și elemente (17 Dec) ----------
// Când îmblânzirea nu merge, monstrul se întoarce pe fața horror și te lupți cu vrăjile din mână.
// Monstrul are Putere (dmg) și Mana: poți juca vrăji care costă în total cel mult Mana lui,
// iar suma dmg-ului lor (cu multiplicatorii de element) trebuie să fie MAI MARE decât Puterea lui.
export const ELEMENTS = {
  fire: { icon: '🔥', name: 'Fire', color: '#e5532b' },
  grass: { icon: '🌿', name: 'Grass', color: '#3f9a3a' },
  water: { icon: '💧', name: 'Water', color: '#2f7fd6' },
  air: { icon: '🌪️', name: 'Air', color: '#8fb7c9' },
  rock: { icon: '🪨', name: 'Rock', color: '#8a6d4d' },
  light: { icon: '☀️', name: 'Light', color: '#e8b81c' },
  dark: { icon: '🌑', name: 'Dark', color: '#a45cc4' },
};
// Elementele care apar în fiecare zonă (la monștri și în pachetul de vrăji al zonei).
export const ZONE_ELEMENTS = {
  1: ['fire', 'grass', 'water'],
  2: ['fire', 'grass', 'water', 'air', 'rock'],
  3: ['fire', 'grass', 'water', 'air', 'rock', 'light', 'dark'],
};
// Cât dmg face o vrajă de elementul `a` unui monstru de elementul `d`: 2 = slăbiciune, 0.5 = rezistență, 1 = neutru.
const STRONG = new Set(['fire>grass', 'grass>water', 'water>fire', 'fire>air', 'water>rock', 'rock>fire', 'air>grass', 'light>dark', 'dark>light']);
const RESIST = new Set(['fire>water', 'grass>fire', 'water>grass', 'grass>air', 'fire>rock']);
export function elementMult(a, d) {
  if (STRONG.has(`${a}>${d}`)) return 2;
  if (RESIST.has(`${a}>${d}`)) return 0.5;
  if (d === 'dark') return ['dark', 'fire', 'air'].includes(a) ? 1 : 0.5;
  if (d === 'light') return ['rock', 'light', 'water'].includes(a) ? 1 : 0.5;
  return 1;
}
// Pachetele de vrăji, câte unul pe zonă. Pentru FIECARE element al zonei: [cost mana, dmg, câte copii].
// Minim 8 cărți pe element (2 pe jucător la 4 jucători). Cost 0-3 în zona 1, 0-4 în zona 2, 0-5 în zona 3. Zona 1: 30 (3 x 10), zona 2: 50 (5 x 10), zona 3: 63 (7 x 9).
export const SPELL_DECKS = {
  1: [[0, 1, 4], [1, 2, 3], [2, 3, 2], [3, 4, 1]],
  2: [[0, 1, 2], [1, 2, 3], [2, 3, 2], [3, 5, 2], [4, 6, 1]],
  3: [[0, 1, 1], [1, 3, 2], [2, 4, 2], [3, 5, 2], [4, 6, 1], [5, 8, 1]],
};
export const START_SPELLS = 3; // vrăji trase din pachetul zonei 1 la începutul jocului
export const MAX_CAST = 6; // cel mult 6 cărți jucate într-o luptă
