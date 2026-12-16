// Cele 3 moduri de joc. Motorul (src/game.js) e comun, aici sunt doar diferențele:
// forma hărții, zonele, locul de start și cum apar bossurile.

export const GRID_N = 13; // modurile 1 și 2: 13 x 13 locuri (65 cm)
export const MID = 6; // centrul hărții în modurile 1 și 2 (aici stă Dragonul)
export const FREE_N = 35; // modul 3: hartă mare cu pătrățele mici (pe masă se vede toată)
export const RAND_N = 24; // modul Random: 24 x 24 locuri (120 cm)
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

const BAND_COLS = { 1: [6], 2: [3, 9], 3: [2, 6, 10], 4: [1, 4, 8, 11] };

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


// ---------- Modul Random (24 x 24): zone aleatorii ----------
// Se face o hartă de „înălțime" cu dealuri și văi (zgomot neted). Cele mai joase 40% sunt zona 1, următoarele 35% zona 2,
// cele mai înalte 25% zona 3. Dragonul stă în cel mai înalt punct din apropierea centrului.
const R_MIDDLE = [
  { r: RAND_N - 1, c: RAND_N / 2, tile: '2.4', rot: 0 }, { r: 0, c: RAND_N / 2 - 1, tile: '2.4', rot: 0 },
  { r: RAND_N / 2, c: 0, tile: '2.4', rot: 1 }, { r: RAND_N / 2 - 1, c: RAND_N - 1, tile: '2.4', rot: 1 },
];
const R_CORNER = [
  { r: RAND_N - 1, c: 0, tile: '2.1', rot: 3 }, { r: 0, c: RAND_N - 1, tile: '2.1', rot: 1 },
  { r: 0, c: 0, tile: '2.1', rot: 0 }, { r: RAND_N - 1, c: RAND_N - 1, tile: '2.1', rot: 2 },
];
function heightNoise(N) {
  const h = Array.from({ length: N }, () => Array(N).fill(0));
  for (const [g, a] of [[3, 1], [6, 0.45], [12, 0.15]]) {
    const base = Array.from({ length: g + 1 }, () => Array.from({ length: g + 1 }, () => Math.random()));
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const y = (r / (N - 1)) * g, x = (c / (N - 1)) * g;
      const y0 = Math.min(Math.floor(y), g - 1), x0 = Math.min(Math.floor(x), g - 1);
      let fy = y - y0, fx = x - x0;
      fy = fy * fy * (3 - 2 * fy); fx = fx * fx * (3 - 2 * fx);
      h[r][c] += a * (base[y0][x0] * (1 - fy) * (1 - fx) + base[y0 + 1][x0] * fy * (1 - fx) + base[y0][x0 + 1] * (1 - fy) * fx + base[y0 + 1][x0 + 1] * fy * fx);
    }
  }
  return h;
}
// n jucători, startKind: 'middle' | 'corner' | 'random'. Întoarce { zones[r][c], starts: [{r,c,tile,rot}], boss: {r,c} }.
export function genRandomMap(n, startKind) {
  const N = RAND_N, ctr = (N - 1) / 2;
  const h = heightNoise(N);
  let starts = startKind === 'corner' ? R_CORNER.slice(0, n) : startKind === 'middle' ? R_MIDDLE.slice(0, n) : [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    h[r][c] += 0.9 * (1 - Math.hypot(r - ctr, c - ctr) / 17); // centrul tinde să fie mai înalt
    for (const s of starts) h[r][c] -= 1.5 * Math.max(0, 1 - Math.hypot(r - s.r, c - s.c) / 5); // vale în jurul fiecărui start
  }
  const sorted = h.flat().sort((a, b) => a - b);
  const t1 = sorted[Math.floor(0.40 * N * N)], t2 = sorted[Math.floor(0.75 * N * N)];
  const zones = h.map((row) => row.map((v) => (v <= t1 ? 1 : v <= t2 ? 2 : 3)));
  if (startKind === 'random') {
    const cand = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (zones[r][c] === 1) cand.push({ r, c });
    for (let minD = 8; minD >= 0 && starts.length < n; minD -= 2) {
      starts = [];
      const pool = cand.slice().sort(() => Math.random() - 0.5);
      for (const p of pool) {
        if (starts.every((s) => Math.hypot(s.r - p.r, s.c - p.c) >= minD)) starts.push({ ...p, tile: '2.3', rot: 0 });
        if (starts.length === n) break;
      }
    }
  }
  starts.forEach((s) => { zones[s.r][s.c] = 1; });
  let boss = { r: Math.round(ctr), c: Math.round(ctr) }, best = -1e9;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (Math.hypot(r - ctr, c - ctr) < 7 && r < N - 1 && h[r][c] > best) { best = h[r][c]; boss = { r, c }; }
  }
  zones[boss.r][boss.c] = 3;
  return { zones, starts, boss };
}

export const MODES = {
  rings: {
    id: 'rings', name: 'Square', short: 'Square',
    desc: '13 x 13 map, the zones are squares inside each other: the edge, then the middle, then the center with the Dragon. Start from the middle of each side.',
    N: GRID_N, free: false,
    zoneAt: (r, c) => { const k = Math.max(Math.abs(r - MID), Math.abs(c - MID)); return k >= 5 ? 1 : k >= 3 ? 2 : 3; },
    starts: MID_STARTS, bossAt: { r: MID, c: MID },
  },
  diamond: {
    id: 'diamond', name: 'Diamond', short: 'Diamond',
    desc: '13 x 13 map, start from the corners. The zones grow as a diamond toward the center, and the center (zone 3) is bigger. The Dragon is in the middle.',
    N: GRID_N, free: false,
    zoneAt: (r, c) => DIAMOND_ZONE[r][c],
    starts: CORNER_STARTS, bossAt: { r: MID, c: MID },
  },
  band: {
    id: 'band', name: 'Band', short: 'Band',
    desc: '13 x 13 map in 3 horizontal bands: the Forest at the bottom, the Mountain in the middle and the Cave at the top, with the Dragon at the top center. Everyone starts on the bottom row.',
    N: GRID_N, free: false,
    zoneAt: (r) => (r <= 4 ? 3 : r <= 8 ? 2 : 1),
    bossAt: { r: 0, c: MID },
    startsFor: (n) => BAND_COLS[n].map((c) => ({ r: GRID_N - 1, c, tile: '2.4', rot: 0 })),
  },
  random: {
    id: 'random', name: 'Random', short: 'Random',
    desc: '24 x 24 map (120 cm). The zones are random patches, different every game: the Forest (green) is the lowest ground, the Mountain (blue) in between and the Cave (purple) on the highest ground, where the Dragon waits. Choose how the players start.',
    N: RAND_N, free: false, random: true,
  },
  free: {
    id: 'free', name: 'Free for all', short: 'Free for all',
    desc: 'Open map that starts from a 3x3 square in the middle. In turn 0 each player places an arrow next to the square: that is where they start. Pick tiles from any zone. There are several bosses.',
    N: FREE_N, free: true,
  },
};
