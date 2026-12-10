// Cele 3 moduri de joc. Motorul (src/game.js) e comun, aici sunt doar diferențele:
// forma hărții, zonele, locul de start și cum apar bossurile.

export const GRID_N = 13; // modurile 1 și 2: 13 x 13 locuri (65 cm)
export const MID = 6; // centrul hărții în modurile 1 și 2 (aici stă Dragonul)
export const FREE_N = 35; // modul 3: hartă mare cu pătrățele mici (pe masă se vede toată)
export const FREE_C = 17; // centrul hărții libere (pătratul 3x3 e între 16 și 18)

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
const a = FREE_C - 1, b = FREE_C, z = FREE_C + 1;
export const SIDES = [
  { name: 'bottom', edge: [[z, a], [z, b], [z, z]], out: [1, 0] },
  { name: 'left', edge: [[a, a], [b, a], [z, a]], out: [0, -1] },
  { name: 'top', edge: [[a, z], [a, b], [a, a]], out: [-1, 0] },
  { name: 'right', edge: [[z, z], [b, z], [a, z]], out: [0, 1] },
];
// Ce laturi se folosesc, după numărul de jucători (jucătorii stau față în față când sunt doi).
export const SIDE_ORDER = { 1: [0], 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };

// Romb (varianta G, 10 Dec): colțuri verzi, inel albastru, centru mov (60 / 68 / 41 pătrățele).
// Pătrățelele se ordonează după distanța de colț (k), apoi pe axele laterale întâi; primele 60 = verde, până la 128 = albastru.
const DIAMOND_ZONE = (() => {
  const N = GRID_N, cells = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const a = Math.min(r, N - 1 - r), b = Math.min(c, N - 1 - c);
    cells.push({ r, c, k: a + b, d: Math.abs(a - b) });
  }
  const order = [...new Set(cells.map((x) => x.k * 100 - x.d))].sort((x, y) => x - y);
  const cnt = new Map(); cells.forEach((x) => cnt.set(x.k * 100 - x.d, (cnt.get(x.k * 100 - x.d) || 0) + 1));
  const cum = new Map(); let run = 0; order.forEach((o) => { run += cnt.get(o); cum.set(o, run); });
  const t = Array.from({ length: N }, () => Array(N).fill(3));
  cells.forEach((x) => { const v = cum.get(x.k * 100 - x.d); t[x.r][x.c] = v <= 60 ? 1 : v <= 128 ? 2 : 3; });
  return t;
})();

export const MODES = {
  rings: {
    id: 'rings', name: 'Square', short: 'Square',
    desc: '13 x 13 map, the zones are squares inside each other: the edge, then the middle, then the center with the Dragon. Start from the middle of each side.',
    N: GRID_N, free: false,
    zoneAt: (r, c) => { const k = Math.max(Math.abs(r - MID), Math.abs(c - MID)); return k >= 5 ? 1 : k >= 3 ? 2 : 3; },
    starts: MID_STARTS,
  },
  diamond: {
    id: 'diamond', name: 'Diamond', short: 'Diamond',
    desc: '13 x 13 map, start from the corners. The zones grow as a diamond toward the center, and the center (zone 3) is bigger. The Dragon is in the middle.',
    N: GRID_N, free: false,
    zoneAt: (r, c) => DIAMOND_ZONE[r][c],
    starts: CORNER_STARTS,
  },
  free: {
    id: 'free', name: 'Free', short: 'Free',
    desc: 'Open map that starts from a 3x3 square in the middle. In turn 0 each player places an arrow next to the square: that is where they start. Pick tiles from any zone. There are several bosses.',
    N: FREE_N, free: true,
  },
};
