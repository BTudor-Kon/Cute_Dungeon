// Cute Dungeon: regulile ca date. Fetele zarurilor sunt cele 6 valori de pe zar.
// Regulile complete (in romana) sunt in README.md.

export const PET_DIE = [1, 1, 1, 0, 0, 0]; // zarul primit de la un animal imblanzit
export const MONSTER_DIE = [1, 1, 1, 0, 0, 0];
export const MAX_PLAYER_DICE = 6; // peste 6 zaruri devine bonus fix
export const HAND_SIZE = 3; // plăci in mana
export const TILE_CM = 5; // marimea fizica a unei placi
export const MAP_CM = 65; // marimea fizica a hartii

// Imaginile sunt in assets/characters/ (micsorate pentru web).
// Clase: A / B / C. Fiecare personaj e o carte cu doua fete (femeie / barbat).
export const CLASSES = {
  A: {
    lives: 4, moves: 1,
    dice: [[3, 2, 1, 1, 0, 0]], // 1 zar
    characters: [
      { name: 'warrior', label: 'Războinic', female: 'warrior_05.jpg', male: 'warrior_08.jpg' },
      { name: 'vampire', label: 'Vampir', female: 'vampire_04.jpg', male: 'vampire_05.jpg' },
    ],
  },
  B: {
    lives: 3, moves: 1,
    dice: [[2, 1, 1, 1, 0, 0], [2, 1, 1, 1, 0, 0]], // 2 zaruri
    characters: [
      { name: 'fairy', label: 'Zână', female: 'fairy_01.jpg', male: 'fairy_05.jpg' },
      { name: 'witch', label: 'Vrăjitoare', female: 'witch_06.6.jpg', male: 'witch_09_wizzard.jpg' },
    ],
  },
  C: {
    lives: 2, moves: 1,
    dice: [[1, 1, 1, 1, 0, 0], [1, 1, 1, 1, 0, 0], [1, 1, 1, 1, 0, 0]], // 3 zaruri
    characters: [
      { name: 'druid', label: 'Druid', female: 'druid_02.jpg', male: 'druid_05.jpg' },
      { name: 'wolf', label: 'Lup', female: 'wolf_3.jpg', male: 'wolf_4_boy.jpg' },
    ],
  },
};

// Zone (regiuni). fixed = numarul fix al monstrului, monsterDice = [min, max] zaruri.
// playerBonus = bonus fix al jucatorului pentru zarurile peste plafon.
export const ZONES = [
  { id: 1, fixed: 0, monsterDice: [1, 3], rareExtra: 4, playerBonus: 0 },
  { id: 2, fixed: 2, monsterDice: [1, 4], playerBonus: 1 },
  { id: 3, fixed: 4, monsterDice: [2, 5], playerBonus: 3 },
];

export const DEFEAT = { cooldownTurns: 1, spellLossPercent: 50, livesAfter: 1 };

const roll = (die) => die[Math.floor(Math.random() * die.length)];
const rollAll = (dice) => dice.reduce((sum, d) => sum + roll(d), 0);

// Incercare de imblanzire: castiga jucatorul doar daca totalul lui e MAI MARE (egalitate = pierde).
export function tameAttempt({ playerDice, playerBonus = 0, monsterFixed, monsterDiceCount }) {
  const monsterDice = Array.from({ length: monsterDiceCount }, () => MONSTER_DIE);
  const player = rollAll(playerDice) + playerBonus;
  const monster = monsterFixed + rollAll(monsterDice);
  return { player, monster, tamed: player > monster };
}
