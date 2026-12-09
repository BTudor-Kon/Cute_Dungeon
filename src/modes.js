// Cele 3 moduri de joc. Motorul (src/game.js) e comun, aici sunt doar diferențele:
// forma hărții, zonele, locul de start și cum apar bossurile.

export const GRID_N = 13; // modurile 1 și 2: 13 x 13 locuri (65 cm)
export const MID = 6; // centrul hărții în modurile 1 și 2 (aici stă Dragonul)
export const FREE_N = 31; // modul 3: o hartă mare, dar vezi doar cât s-a extins
export const FREE_C = 15; // centrul hărții libere (pătratul 3x3 e între 14 și 16)

// Startul din modurile 1 și 2: placa de start și rotația ei, în ordinea jucătorilor.
const MID_STARTS = [
  { r: 12, c: 6, tile: '2.4', rot: 0 }, { r: 0, c: 6, tile: '2.4', rot: 0 },
  { r: 6, c: 0, tile: '2.4', rot: 1 }, { r: 6, c: 12, tile: '2.4', rot: 1 },
];
const CORNER_STARTS = [
  { r: 12, c: 0, tile: '2.1', rot: 3 }, { r: 0, c: 12, tile: '2.1', rot: 1 },
  { r: 0, c: 0, tile: '2.1', rot: 0 }, { r: 12, c: 12, tile: '2.1', rot: 2 },
];

// Modul 3: cele 4 laturi ale pătratului 3x3, în sensul ceasului. Jucătorii stau în ordinea asta.
// edge = cele 3 locuri de pe latură, de la stânga jucătorului spre dreapta lui (el privește spre centru).
// out = direcția „înainte” (drept afară din pătrat).
export const SIDES = [
  { name: 'galben', color: '#ffd23c', edge: [[16, 14], [16, 15], [16, 16]], out: [1, 0] },
  { name: 'albastru', color: '#4a8cff', edge: [[14, 14], [15, 14], [16, 14]], out: [0, -1] },
  { name: 'verde', color: '#5fd47a', edge: [[14, 16], [14, 15], [14, 14]], out: [-1, 0] },
  { name: 'roșu', color: '#f05050', edge: [[16, 16], [15, 16], [14, 16]], out: [0, 1] },
];
// Ce laturi se folosesc, după numărul de jucători (jucătorii stau față în față când sunt doi).
export const SIDE_ORDER = { 1: [0], 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };

export const MODES = {
  rings: {
    id: 'rings', name: 'Pătrat', short: 'Pătrat',
    desc: 'Harta 13 x 13, zonele sunt pătrate unul în altul: marginea, apoi mijlocul, apoi centrul cu Dragonul. Start de la mijlocul laturilor.',
    N: GRID_N, free: false,
    zoneAt: (r, c) => { const k = Math.max(Math.abs(r - MID), Math.abs(c - MID)); return k >= 5 ? 1 : k >= 3 ? 2 : 3; },
    starts: MID_STARTS,
  },
  diamond: {
    id: 'diamond', name: 'Romb din colțuri', short: 'Romb',
    desc: 'Harta 13 x 13, startul din colțuri. Zonele cresc în romb spre centru, iar centrul (zona 3) e mai mare. Dragonul e în mijloc.',
    N: GRID_N, free: false,
    zoneAt: (r, c) => { const k = Math.min(r, GRID_N - 1 - r) + Math.min(c, GRID_N - 1 - c); return k <= 3 ? 1 : k <= 7 ? 2 : 3; },
    starts: CORNER_STARTS,
  },
  free: {
    id: 'free', name: 'Liber cu săgeți', short: 'Liber',
    desc: 'Hartă fără margini, pornește dintr-un pătrat 3x3 în mijloc. Săgețile decid de unde începe fiecare. Treci singur la zona următoare. Sunt mai multe bossuri.',
    N: FREE_N, free: true,
  },
};
