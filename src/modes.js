// Cele 3 moduri de joc. Motorul (src/game.js) e comun, aici sunt doar diferențele:
// forma hărții, zonele, locul de start și cum apar bossurile.

export const GRID_N = 13; // modurile 1 și 2: 13 x 13 locuri (65 cm)
export const MID = 6; // centrul hărții în modurile 1 și 2 (aici stă Dragonul)
export const FREE_N = 35; // modul 3: hartă mare cu pătrățele mici (pe masă se vede toată)
export const RAND_N = 24; // modul Random: 24 x 24 locuri (120 cm)
export const FREE_C = 17; // centrul hărții libere (pătratul 3x3 e între 16 și 18)

// Startul din modurile 1 și 2: placa de start și rotația ei, în ordinea jucătorilor (pentru o hartă N x N, N impar).
const midStarts = (N) => { const L = N - 1, M = L / 2; return [
  { r: L, c: M, tile: '2.4', rot: 0 }, { r: 0, c: M, tile: '2.4', rot: 0 },
  { r: M, c: 0, tile: '2.4', rot: 1 }, { r: M, c: L, tile: '2.4', rot: 1 },
]; };
const cornerStarts = (N) => { const L = N - 1; return [
  { r: L, c: 0, tile: '2.1', rot: 3 }, { r: 0, c: L, tile: '2.1', rot: 1 },
  { r: 0, c: 0, tile: '2.1', rot: 0 }, { r: L, c: L, tile: '2.1', rot: 2 },
]; };

// Coloanele de start la Band (pe harta de 13), întinse proporțional pe hărți mai mari.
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
// Pe hărți mai mari se păstrează aceleași proporții (60/169 verde, 128/169 verde+albastru).
const diamondZones = (N) => {
  const cells = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const a = Math.min(r, N - 1 - r), b = Math.min(c, N - 1 - c);
    cells.push({ r, c, k: a + b, d: Math.abs(a - b) });
  }
  const order = [...new Set(cells.map((x) => x.k * 100 - x.d))].sort((x, y) => x - y);
  const cnt = new Map(); cells.forEach((x) => cnt.set(x.k * 100 - x.d, (cnt.get(x.k * 100 - x.d) || 0) + 1));
  const cum = new Map(); let run = 0; order.forEach((o) => { run += cnt.get(o); cum.set(o, run); });
  const t = Array.from({ length: N }, () => Array(N).fill(3));
  cells.forEach((x) => { const v = cum.get(x.k * 100 - x.d); t[x.r][x.c] = v <= Math.round(60 * N * N / 169) ? 1 : v <= Math.round(128 * N * N / 169) ? 2 : 3; });
  return t;
};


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
// 24 Dec: harta Random are un seed: același seed = aceeași hartă (desenul mic de la start = harta din joc).
export function seededRand(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const newSeed = () => Math.floor(Math.random() * 2 ** 31);
function heightNoise(N, rnd = Math.random) {
  const h = Array.from({ length: N }, () => Array(N).fill(0));
  for (const [g, a] of [[3, 1], [6, 0.45], [12, 0.15]]) {
    const base = Array.from({ length: g + 1 }, () => Array.from({ length: g + 1 }, () => rnd()));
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
export function genRandomMap(n, startKind, seed = null) {
  const rnd = seed == null ? Math.random : seededRand(seed);
  const N = RAND_N, ctr = (N - 1) / 2;
  const h = heightNoise(N, rnd);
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
      const pool = cand.map((p) => [rnd(), p]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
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

// Hărțile Casual (Square, Diamond, Band) pentru o mărime N (impar). Physical = 13 (65 cm pe masă), Digital = mai mare.
export const DIGITAL_N = 19; // fiecare zonă iese cam de 2 ori mai mare decât pe 13 x 13
function casualModes(N) {
  // W = lățimea unui inel la Square (2 pe 13, 3 pe 19)
  const M = (N - 1) / 2, W = Math.round(2 * N / 13), size = N === GRID_N ? '13 x 13 map (65 cm)' : `${N} x ${N} map`;
  const DZ = diamondZones(N);
  const b3 = Math.round(N * 5 / 13), b2 = Math.round(N * 9 / 13); // Band: rândurile de sus = Peșteră, apoi Munte
  // Pachetele de tiles: pe 13 x 13 rămân 60 / 40 / 30 (130). Pe hărți mai mari: cam 70% din pătrățelele fiecărei zone, rotunjit la 5.
  const decksFor = (zoneAt) => {
    if (N === GRID_N) return undefined;
    const c = { 1: 0, 2: 0, 3: 0 };
    for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) c[zoneAt(r, q)]++;
    const r5 = (x) => Math.round((0.7 * x) / 5) * 5;
    return { 1: r5(c[1]), 2: r5(c[2]), 3: r5(c[3]) };
  };
  const zRings = (r, c) => { const k = Math.max(Math.abs(r - M), Math.abs(c - M)); return k > M - W ? 1 : k > M - 2 * W ? 2 : 3; };
  const zDiamond = (r, c) => DZ[r][c];
  const zBand = (r) => (r < b3 ? 3 : r < b2 ? 2 : 1);
  return {
    rings: {
      id: 'rings', name: 'Square', short: 'Square', casual: true,
      desc: `${size}, the zones are squares inside each other: the edge, then the middle, then the center with the Dragon. Start from the middle of each side.`,
      N, free: false,
      zoneAt: zRings, decks: decksFor(zRings),
      starts: midStarts(N), bossAt: { r: M, c: M },
    },
    diamond: {
      id: 'diamond', name: 'Diamond', short: 'Diamond', casual: true,
      desc: `${size}, start from the corners. The zones grow as a diamond toward the center, and the center (zone 3) is bigger. The Dragon is in the middle.`,
      N, free: false,
      zoneAt: zDiamond, decks: decksFor(zDiamond),
      starts: cornerStarts(N), bossAt: { r: M, c: M },
    },
    band: {
      id: 'band', name: 'Band', short: 'Band', casual: true,
      desc: `${size} in 3 horizontal bands: the Forest at the bottom, the Mountain in the middle and the Cave at the top, with the Dragon at the top center. Everyone starts on the bottom row.`,
      N, free: false,
      zoneAt: zBand, decks: decksFor(zBand),
      bossAt: { r: 0, c: M },
      startsFor: (n) => BAND_COLS[n].map((c) => ({ r: N - 1, c: Math.round(c * (N - 1) / 12), tile: '2.4', rot: 0 })),
    },
  };
}
// Varianta Digital a hărților Casual (aceleași id-uri, hartă mai mare).
export const DIGITAL_MODES = casualModes(DIGITAL_N);

export const MODES = {
  ...casualModes(GRID_N),
  random: {
    id: 'random', name: 'Random', short: 'Random',
    desc: '24 x 24 map (120 cm). The zones are random patches, different every game: the Forest (green) is the lowest ground, the Mountain (blue) in between and the Cave (purple) on the highest ground, where the Dragon waits. Choose how the players start.',
    N: RAND_N, free: false, random: true,
    decks: { 1: 160, 2: 140, 3: 100 }, // cam 70% din pătrățelele fiecărei zone
  },
  // DEMO TEST (27 Dec 2026): same as Random, plus the new pixel-voxel look (src/demo/). Delete this entry to remove it.
  demo: {
    id: 'demo', name: 'Demo Test', short: 'Demo Test',
    desc: 'Test of the new look: the Random map (24 x 24), but every tile you place grows its own trees, houses, snow or crystals. Switch the camera between top view and 45°, and turn the sun (shadows) on or off.',
    N: RAND_N, free: false, random: true, demo: true,
    decks: { 1: 160, 2: 140, 3: 100 },
  },
  free: {
    id: 'free', name: 'Free for all', short: 'Free for all',
    desc: 'Open map that starts from a 3x3 square in the middle. In turn 0 each player places an arrow next to the square: that is where they start. Pick tiles from any zone. There are several bosses.',
    N: FREE_N, free: true,
  },
};
