// DEMO TEST (27 Dec 2026): the "Demo Test" map. Same game as Random, but every placed tile gets a new ground
// drawn from its roads and pixel-voxel objects (trees, houses, crystals...) that pop out of it.
// Everything lives in src/demo/. To remove it: delete this folder and the lines marked "DEMO TEST" in game.js,
// modes.js and style.css.
//
// How it works (and why it stays fast with 200 tiles):
// - Each object type is drawn once as a small picture (a "sprite") and kept in a cache. A tile only reuses them.
// - Each tile's ground is drawn once, when it is placed, into a canvas that sits inside the map cell.
// - The objects are drawn on one canvas above the map. It is redrawn only when the map moves or something changes.
// - Modular: objects are placed from a field that looks at the neighbour tiles. Forest next to forest fills the
//   border with trees, so the tiles join into one small forest. Yards and farms share one fence around them.
import * as CAVE from './cave.js';
import * as PROPS from './props.js';
import { LURKERS, LURK_BY_NAME, LURK_SIZE, LURK_ANIM, LURK_CLASS, WATER_LURKER, EYE_RAMPS, ATLAS, ORIG_CUTE, CUTE_LIST, CUTE_WATER } from './lurk.js';
import * as V from './vox.js';

const T = 128; // one tile = 128 art pixels (8 m, a 2 m hero = 32 px)
const ISO_DEG = 45;
const P_ISO = Math.cos(ISO_DEG * Math.PI / 180);
const GK = 2; // ground canvas = 256 x 256
const { H3, fbm, hx, mix } = V;
const lerp3 = (a, b, t) => mix(a, b, Math.max(0, Math.min(1, t)));
const GC = { cyan: [60, 190, 255], pink: [220, 90, 255] };

const ZP = {
  1: { grass: ['#4a8a34', '#58993c', '#68a845', '#7fbc4c'], road: ['#cdb07a', '#a8885a'], clump: 0.16, flower: 0.07, pebble: 0.07, flowers: [[255, 255, 255], [255, 220, 80], [255, 140, 170], [190, 160, 255]] },
  2: { grass: ['#c9d6e6', '#d6e1ee', '#e3ebf5', '#f2f6fb'], road: ['#a8a2a4', '#8f8a8c'], clump: 0.05, flower: 0, pebble: 0.10, sparkle: 0.04 },
  3: { grass: ['#3a3058', '#433865', '#4d4172', '#5a4c84'], road: ['#8a8fa6', '#767b92'], clump: 0, flower: 0.05, pebble: 0.12, flowers: [[90, 220, 255], [230, 120, 255]] },
};
for (const z of [1, 2, 3]) { ZP[z].G = ZP[z].grass.map(hx); ZP[z].RD = ZP[z].road.map(hx); }

// ---- colours: small ground details only change lightness / saturation of the ground colour (no dark pixels) ----
const toHSL = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; };
const fromHSL = ([h, s, l]) => { const f = (n) => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; };
const shift = (C, dl, ds, to, tw) => { let [h, s, l] = toHSL(C); l = Math.min(0.96, l * (1 + dl)); s = Math.max(0, Math.min(1, s * (1 + ds))); let o = fromHSL([h, s, l]); if (to) o = lerp3(o, to, tw); return o; };

// ---- roads of one tile (roads = [N, E, S, W], already rotated) ----
function roadDist(roads, x, y, gx, gy) {
  let d = 1e9;
  const n = roads.reduce((a, b) => a + b, 0);
  if (n) d = Math.hypot(x - 64, y - 64) - (n === 1 ? 3 : 0);
  if (roads[0] && y <= 64) d = Math.min(d, Math.abs(x - 64 - 2.5 * Math.sin(gy / 14) * Math.sin(Math.PI * y / 64)));
  if (roads[2] && y >= 64) d = Math.min(d, Math.abs(x - 64 - 2.5 * Math.sin(gy / 14) * Math.sin(Math.PI * (128 - y) / 64)));
  if (roads[3] && x <= 64) d = Math.min(d, Math.abs(y - 64 - 2.5 * Math.sin(gx / 14) * Math.sin(Math.PI * x / 64)));
  if (roads[1] && x >= 64) d = Math.min(d, Math.abs(y - 64 - 2.5 * Math.sin(gx / 14) * Math.sin(Math.PI * (128 - x) / 64)));
  return d;
}
const roadAt = (roads, x, y) => roadDist(roads, x, y, 0, 0);

// ---- ground of one tile (drawn once) ----
function bakeGround(r, c, cell) {
  const z = cell.zone || 1, st = ZP[z], G = st.G, RD = st.RD, roads = cell.roads;
  const W = T * GK, cv = document.createElement('canvas');
  cv.width = W; cv.height = W;
  const g = cv.getContext('2d'), id = g.createImageData(W, W), D = id.data;
  const ox = c * T, oy = r * T, boss = cell.special === 'boss';
  for (let py = 0; py < W; py++) for (let px = 0; px < W; px++) {
    const x = px / GK, y = py / GK, X = Math.floor(x + ox), Y = Math.floor(y + oy), gx = x + ox, gy = y + oy;
    const n = fbm(gx / 40, gy / 40, 3 + z);
    let C = lerp3(G[0], G[3], n * 1.2 - 0.1);
    C = lerp3(C, G[1], Math.max(0, fbm(gx / 14, gy / 14, 8 + z) - 0.5));
    const cx8 = X >> 3, cy8 = Y >> 3;
    if (H3(cx8, cy8, 61 + z) < st.clump) { // grass in clumps, each clump leans its own way
      const bx = cx8 * 8 + 2 + Math.floor(H3(cx8, cy8, 62) * 4), by = cy8 * 8 + 5 + Math.floor(H3(cx8, cy8, 63) * 3), nb = 3 + Math.floor(H3(cx8, cy8, 64) * 3);
      const B = [[0, 0, 4], [-1, -0.6, 3], [1, 0.6, 3], [-1, -1, 2], [1, 1, 2]], lean = (H3(cx8, cy8, 66) - 0.5) * 1.1;
      for (let j = 0; j < nb; j++) { const [o, sl0, h0] = B[j], hh = h0 + Math.floor(H3(cx8, cy8, 70 + j) * 2), t = by - Y; if (t >= 0 && t < hh && X === bx + o + Math.round((sl0 + lean) * t)) { C = z === 2 ? shift(C, 0, 0.9, [150, 170, 120], 0.35) : shift(C, t >= hh - 1 ? 0.3 : 0.16, 0.08); break; } }
    }
    const fx = X >> 2, fy = Y >> 2;
    if (st.flower && H3(fx, fy, 31 + z) < st.flower) {
      const fcx = fx * 4 + 1 + Math.floor(H3(fx, fy, 35) * 2), fcy = fy * 4 + 1 + Math.floor(H3(fx, fy, 36) * 2), dd = Math.abs(X - fcx) + Math.abs(Y - fcy);
      const F = st.flowers[Math.floor(H3(fx, fy, 34) * st.flowers.length)];
      if (dd === 0) C = shift(C, 0.3, 0.2, z === 3 ? F : [255, 230, 120], 0.3); else if (dd === 1 && z === 1) C = shift(C, 0.3, -0.2, F, 0.3);
    }
    if (st.sparkle && H3(X, Y, 77) < st.sparkle * 0.3) C = shift(C, 0.06, 0.3, [220, 235, 255], 0.3);
    if (H3(cx8, cy8, 51 + z) < st.pebble) {
      const pcx = cx8 * 8 + 3, pcy = cy8 * 8 + 3, rr = z === 2 ? 1.3 : 1, dd = Math.hypot((X - pcx) / rr, (Y - pcy) * 1.3 / rr);
      if (z === 2) { if (dd < 1.7) C = shift(C, -0.22, -0.3, [150, 150, 165], 0.3); } else if (dd < 0.9) C = shift(C, 0.3, -0.45); else if (dd < 1.7) C = shift(C, 0.18, -0.35);
    }
    const d = roadDist(roads, x, y, gx, gy);
    if (d < 13) {
      let R0 = lerp3(RD[0], RD[1], fbm(gx / 7, gy / 7, 4));
      if (H3(X, Y, 41) < 0.06) R0 = shift(R0, 0.12, -0.3);
      if (z === 2 && fbm(gx / 9, gy / 9, 44) > 0.62) R0 = lerp3(R0, G[2], 0.5);
      C = d < 10 ? R0 : lerp3(R0, C, (d - 10) / 3);
    }
    if (boss) C = C.map((v) => v * 0.8);
    const i = (py * W + px) * 4;
    D[i] = C[0]; D[i + 1] = C[1]; D[i + 2] = C[2]; D[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  return cv;
}

// ---- object types: each key ("oak:3:85") makes one sprite, drawn once and reused ----
const AMB3 = 0.24;
// Fog monsters are drawn 1.6x bigger than their builder size (more voxels, so faces and eyes read),
// and the eye voxels go first so the body never paints over them.
const LURK_K = 1.6;
// Each monster has its own size (LURK_SIZE). Up to 2.5x it is built bigger (same small voxels);
// past that the built sprite is drawn bigger, since more spread would leave holes between the voxels.
const lurkBuildK = (name) => Math.max(0.6, Math.min(3.5, LURK_SIZE[name] || 1)); // 28 Dec: up to 3.5 (was 2.5), so big ones are baked at full size, not blown up
const lurkDrawK = (name) => (LURK_SIZE[name] || 1) / lurkBuildK(name);
// 27 Dec: every fog monster is baked as LURK_F pictures of a loop (walking legs, a slithering body, swaying tentacles,
// flapping wings...). The voxels are bent for each picture before they are baked, so the motion is real voxel motion.
const LURK_F = 10;
// 28 Dec: three loops per monster: w = its action (walking, slithering...), i = standing still (breathing, the head
// turning to look around), s = asleep (lying low, slow breathing, eyes shut). Number of pictures in each loop:
const LURK_FR = { w: LURK_F, i: 8, s: 6 };
function lurkBend(name, pts, glows, f, mode = 'w') {
  const o0 = LURK_ANIM[name] || { t: 'breathe', A: 0.05, P: 2 };
  const ph0 = (f / LURK_FR[mode]) * Math.PI * 2;
  const o = mode === 'w' ? o0 : { ...o0, t: mode === 'i' ? 'idle' : 'sleep' };
  let H = 1, cx = 0, cy = 0, mx = 1, my = 1, n = 0;
  for (const p of pts) { H = Math.max(H, p[2]); cx += p[0]; cy += p[1]; n++; }
  cx /= n || 1; cy /= n || 1;
  for (const p of pts) { mx = Math.max(mx, Math.abs(p[0] - cx)); my = Math.max(my, Math.abs(p[1] - cy)); }
  const ax = o.axis === 'x';
  const sn = Math.sin, cs = Math.cos, PI = Math.PI;
  const bend = (x, y, z) => {
    let lat = ax ? y - cy : x - cx, lon = ax ? x - cx : y - cy;
    const mLat = ax ? my : mx, mLon = ax ? mx : my;
    if (o.t === 'legs') {
      const LH = o.legH * H, A = o.A || Math.max(1.2, LH * 0.42);
      if (z < LH) {
        const w = 1 - z / LH;
        const odd = o.group ? (Math.floor(lat / 4) + Math.floor(lon / 5)) & 1 : o.arms ? lat > 0 : (lat > 0) !== (lon > 0);
        const ph = ph0 + (odd ? PI : 0);
        lon += A * sn(ph) * w; z += A * 0.5 * Math.max(0, cs(ph)) * w;
      } else {
        z += A * 0.12 * cs(ph0 * 2);
        lat += A * 0.06 * sn(ph0); // the body rolls a little from one foot to the other
        if (z > H * 0.75) lon += A * 0.14 * sn(ph0 - 0.9); // the head lags behind the body (secondary motion)
        if (o.arms && z > H * 0.4 && z < H * 0.88 && Math.abs(lat) > mLat * 0.5) lon -= A * 0.55 * sn(ph0 + (lat > 0 ? 0 : PI)) * Math.min(1, (Math.abs(lat) - mLat * 0.5) / (mLat * 0.3));
        if (o.wings && Math.abs(lat) > mLat * 0.4) z += 3 * sn(ph0 * 2) * (Math.abs(lat) - mLat * 0.4) / (mLat * 0.6);
      }
      if (o.tail && lon < -mLon * 0.45) lat += A * 0.7 * sn(ph0 + lon * 0.25) * Math.min(1, (-lon - mLon * 0.45) / (mLon * 0.4));
    } else if (o.t === 'spider') {
      const r = Math.hypot(lat, lon);
      if (r > o.body) {
        const k = Math.min(1, (r - o.body) / (Math.max(mLat, mLon) - o.body)), sec = Math.floor((Math.atan2(lon, lat) + PI) / (PI / 4));
        const ph = ph0 + (sec & 1 ? PI : 0);
        lon += o.A * sn(ph) * k; z += (z < H * 0.25 ? 3 : 1) * Math.max(0, cs(ph)) * k;
      } else z += 1.5 * cs(ph0 * 2);
    } else if (o.t === 'slither') {
      lat += o.A * sn(ph0 + lon * o.f) * (0.35 + 0.65 * Math.min(1, Math.abs(lon) / mLon + 0.3));
      z = Math.max(0, z + 0.6 * sn(ph0 + lon * o.f + 1.2) * (z > 1 ? 1 : 0));
    } else if (o.t === 'sway') {
      const z0 = (o.z0 || 0) * H, w = Math.max(0, (z - z0) / Math.max(1, H - z0));
      lat += o.A * sn(ph0 + z * 0.12) * w; lon += o.A * 0.5 * cs(ph0 + z * 0.12) * w;
      if (o.float) z += o.float * (1 + sn(ph0));
      if (o.spin) { const an = ph0 / 3, c = cs(an), s2 = sn(an); const l2 = lat * c - lon * s2; lon = lat * s2 + lon * c; lat = l2; } // the iele dance in a ring
    } else if (o.t === 'fly') {
      const d = Math.abs(lat);
      if (d > mLat * 0.3) z += o.A * sn(ph0) * (d - mLat * 0.3) / (mLat * 0.7);
      if (o.float) z += o.float * (1 + sn(ph0 + 1));
    } else if (o.t === 'idle') {
      // breathing, and the head turning slowly to one side and back (anticipation: it looks before it moves)
      const k = 0.022 * Math.sin(ph0);
      lat *= 1 + k * 0.6; lon *= 1 + k * 0.6; z *= 1 + k;
      if (z > H * 0.68) { const w = Math.min(1, (z - H * 0.68) / (H * 0.25)), an = 0.22 * Math.sin(ph0) * w, c = Math.cos(an), sn2 = Math.sin(an); const l2 = lat * c - lon * sn2; lon = lat * sn2 + lon * c; lat = l2; }
      if (o0.float) z += o0.float * 0.6 * (1 + Math.sin(ph0));
    } else if (o.t === 'sleep') {
      // lying low: legs folded under, body down and a little wider, slow deep breaths
      const LH = (o0.legH || 0.25) * H, k = 0.035 * Math.sin(ph0);
      z = z < LH ? z * 0.4 : LH * 0.4 + (z - LH) * 0.8;
      lat *= 1.08 + k; lon *= 1.04; z *= 1 + k * 0.8;
    } else if (o.t === 'breathe') {
      const k = o.A * sn(ph0);
      lat *= 1 + k; lon *= 1 + k; z *= 1 - k * 0.8;
      if (o.chomp && z > H * 0.55) z += 3.5 * Math.max(0, sn(ph0 * 2));
    }
    return ax ? [lon + cx, lat + cy, z] : [lat + cx, lon + cy, z];
  };
  for (const p of pts) { const [x, y, z] = bend(p[0], p[1], p[2]); p[0] = x; p[1] = y; p[2] = Math.max(0, z); }
  for (const g of glows) { const [x, y, z] = bend(g[0], g[1], g[2]); g[0] = x; g[1] = y; g[2] = z; }
}
const LURK_RAW = new Map();
function lurkBuild(a, name, s, f = 0, mode = 'w') {
  const k = LURK_K * lurkBuildK(name), eyesL = [], rest = [], eyeCells = new Set(), glows = [];
  const cell = (x, y, z) => `${Math.round(x * k / 3)},${Math.round(y * k / 3)},${Math.round(z * k / 3)}`;
  // 28 Dec: the shape is drawn once per monster and kept; each picture of the loop only bends a copy of it
  const ck = name + ':' + s;
  let raw = LURK_RAW.get(ck);
  if (!raw) {
    raw = { eyes: [], rest: [], glows: [] };
    LURK_BY_NAME[name]({
      lit: a.lit,
      emit: (x, y, z, ramp, v) => { (EYE_RAMPS.has(ramp) ? raw.eyes : raw.rest).push([x, y, z, ramp, v]); },
      glow: (x, y, z, r, col, str) => raw.glows.push([x, y, z, r, col, str]),
      noShadow: (f) => f(),
    }, s);
    LURK_RAW.set(ck, raw);
  }
  for (const p of raw.eyes) eyesL.push(p.slice());
  for (const p of raw.rest) rest.push(p.slice());
  for (const g of raw.glows) glows.push(g.slice());
  lurkBend(name, eyesL.concat(rest), glows, f, mode);
  for (const [x, y, z] of eyesL) eyeCells.add(cell(x, y, z));
  for (const [x, y, z, r, col, str] of glows) a.glow(x * k, y * k, z * k, r * k, col, str);
  for (const [x, y, z, r, v] of eyesL) a.emit(x * k, y * k, z * k, r, v);
  lurkSolid(a, rest.filter(([x, y, z]) => !eyeCells.has(cell(x, y, z))), k);
}
// 28 Dec: the monsters were loose clouds of points (holes, stripes, speckles). Now the points go into the same
// 3-unit grid the props use, holes are closed, and each cell is lit from the shape's own surface (like the props),
// keeping a part of the drawn colour so stripes, spots and markings stay.
function lurkSolid(a, pts, k) {
  if (!pts.length) return;
  // a dense box of cells (fast: plain arrays, no string keys)
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  const P = pts.map(([x, y, z, r, v]) => { const cx = Math.round(x * k / 3), cy = Math.round(y * k / 3), cz = Math.round(z * k / 3);
    if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy; if (cz < z0) z0 = cz; if (cz > z1) z1 = cz; return [cx, cy, cz, r, v]; });
  x0 -= 3; y0 -= 3; z0 -= 3; x1 += 3; y1 += 3; z1 += 3;
  const NX = x1 - x0 + 1, NY = y1 - y0 + 1, NZ = z1 - z0 + 1, N = NX * NY * NZ;
  const idx = (x, y, z) => ((z - z0) * NY + (y - y0)) * NX + (x - x0);
  const occ = new Uint8Array(N), CN = new Uint16Array(N), V = new Float32Array(N), C = new Uint16Array(N), RA = [], RI = new Map();
  for (const [cx, cy, cz, r, v] of P) {
    const i = idx(cx, cy, cz); let ri = RI.get(r); if (ri === undefined) { ri = RA.length; RA.push(r); RI.set(r, ri); }
    if (!occ[i]) { occ[i] = 1; C[i] = ri; } V[i] += v; CN[i]++;
  }
  for (let i = 0; i < N; i++) if (occ[i]) V[i] /= CN[i];
  // close holes: an empty cell between two full ones (along x, y, z or a diagonal) is filled, twice.
  // Only 1-cell gaps: wider ones are on purpose (between legs, wings). Only the full cells are walked (fast)
  const AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, -1, 0], [1, 0, 1], [0, 1, 1], [-1, 0, 1], [0, -1, 1]];
  const OFF = []; for (const [dx, dy, dz] of AX) for (const sg of [1, -1]) OFF.push((sg * dz * NY + sg * dy) * NX + sg * dx);
  let full = []; for (let i = 0; i < N; i++) if (occ[i]) full.push(i);
  const z0i = idx(x0, y0, 0); // cells below this index are under the ground
  for (let pass = 0; pass < 2; pass++) {
    const add = [];
    for (const i of full) for (const o of OFF) { const e = i + o, m = e + o; if (e >= z0i && e < N && m >= 0 && m < N && !occ[e] && occ[m]) add.push(e, i, m); }
    for (let j = 0; j < add.length; j += 3) { const e = add[j]; if (occ[e]) continue; occ[e] = 1; C[e] = C[add[j + 1]]; V[e] = (V[add[j + 1]] + V[add[j + 2]]) / 2; full.push(e); }
  }
  // neighbours used for the light: all within 1 cell, plus the 6 straight ones at 2 cells
  const NB = [];
  for (let dz = -2; dz <= 2; dz++) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const d2 = dx * dx + dy * dy + dz * dz, m = Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz));
    if (!d2 || (m === 2 && d2 !== 4)) continue;
    NB.push([dx, dy, dz, 1 / d2, (dz * NY + dy) * NX + dx, d2 <= 2]);
  }
  // light from the surface (like the props): the normal points away from the full cells around (radius 2),
  // and a part of the drawn colour stays (stripes, spots, markings), a little smoothed: no salt and pepper
  for (const i of full) {
    const x = x0 + (i % NX), y = y0 + (((i / NX) | 0) % NY), z = z0 + ((i / (NX * NY)) | 0);
    if (occ[i + 1] && occ[i - 1] && occ[i + NX] && occ[i - NX] && occ[i + NX * NY] && (z === 0 || occ[i - NX * NY])) continue; // hidden inside
    let nx = 0, ny = 0, nz = 0, sv = 0, sn = 0;
    for (const [dx, dy, dz, w, o0, near] of NB) { // 28 Dec: a fixed list of neighbours (was a 5x5x5 loop), about 3x faster
      const o = i + o0; if (!occ[o]) continue;
      nx -= dx * w; ny -= dy * w; nz -= dz * w;
      if (near && C[o] === C[i]) { sv += V[o]; sn++; }
    }
    if (z === 0) nz += 0.8; // the ground is not a neighbour
    const L = Math.hypot(nx, ny, nz), n = L < 0.3 ? [0, 0, 1] : [nx / L, ny / L, nz / L];
    const v0 = sn ? V[i] * 0.3 + (sv / sn) * 0.7 : V[i];
    a.emit(x * 3, y * 3, z * 3, RA[C[i]], a.lit(n) * 0.55 + v0 * 0.45 + 0.02);
  }
}
const BUILD = {
  lurk: (name, s, f, m) => (a) => lurkBuild(a, name, +s, +(f || 0), m || 'w'), // fog-of-war monsters (lurk.js), f = picture of the loop m
  oak: (s, sz) => (a) => V.oak(a, 0, 0, +s, sz / 100),
  fruit: (s, f) => (a) => V.fruitTree(a, 0, 0, +s, f === 'o' ? V.RAMP.amber : V.RAMP.flowerR),
  bush: (s, fl) => (a) => V.bush(a, 0, 0, +s, 0.9, fl === '1' ? V.RAMP.flowerR : fl === '2' ? V.RAMP.flowerY : null),
  rock: (s, R, snow) => (a) => V.rock(a, 0, 0, +s, +R, V.RAMP.stone, snow === '1'),
  crock: (s, R) => (a) => V.rock(a, 0, 0, +s, +R, V.RAMP.rockc, false, 1.1),
  coal: (s) => (a) => { for (let i = 0; i < 5; i++) V.rock(a, (H3(i, 1, +s) - 0.5) * 10, (H3(i, 2, +s) - 0.5) * 6, i + 40, 2 + H3(i, 3, +s) * 2, V.RAMP.coal); },
  pine: (s, sz) => (a) => V.pine(a, 0, 0, +s, sz / 100, true),
  cry: (s, col, sz) => (a) => V.crystalCluster(a, 0, 0, +s, sz / 100, V.RAMP[col], GC[col]),
  bigcry: (s, col) => (a) => V.bigCrystal(a, 0, 0, +s, V.RAMP[col], GC[col]),
  shroom: (s) => (a) => { const n = 3 + (+s % 2); for (let i = 0; i < n; i++) { const c = H3(i, +s, 3) < 0.6 ? 'teal' : 'amber'; V.mushroom(a, (H3(i, +s, 1) - 0.5) * 16, (H3(i, +s, 2) - 0.5) * 12, i * 7 + +s, 6 + H3(i, +s, 4) * 8, V.RAMP[c], c === 'teal' ? [60, 240, 200] : [255, 160, 60]); } },
  house: (s, snow, rf) => (a) => V.house(a, 0, 0, { w: 40, d: 30, h: 22, roof: 20, s: +s, logs: snow === '1', snowRoof: snow === '1', shutters: snow !== '1', roofR: [V.RAMP.roof, V.RAMP.roofB, V.RAMP.roofG, V.RAMP.thatch][+rf || 0], wallR: +s % 2 ? V.RAMP.wall2 : V.RAMP.wall }),
  hut: (s, snow) => (a) => V.hut(a, 0, 0, +s, snow === '1'),
  old: (s, snow) => (a) => V.oldHouse(a, 0, 0, +s, snow === '1'),
  well: () => (a) => V.well(a, 0, 0),
  barrel: () => (a) => V.barrel(a, 0, 0),
  barrels: (s) => (a) => { V.barrel(a, -4, 0); V.barrel(a, 5, 2); if (+s % 2) V.crate(a, 0, -8, 0, 8); },
  crate: (s) => (a) => { V.crate(a, 0, 0, 0, 9); if (+s % 2) V.crate(a, 9, 3, 0, 7); },
  hay: (s) => (a) => V.haystack(a, 0, 0, +s),
  wheat: (s) => (a) => V.wheatField(a, -17, -13, 34, 26, +s),
  wagon: (s) => (a) => V.wagon(a, 0, 0, +s),
  logs: (s, snow) => (a) => V.logPile(a, 0, 0, +s, snow === '1'),
  stump: (s) => (a) => V.stump(a, 0, 0, +s),
  sign: () => (a) => V.signpost(a, 0, 0),
  tent: (s) => (a) => V.tent(a, 0, 0, +s),
  bones: (s) => (a) => V.bones(a, 0, 0, +s),
  cart: (s) => (a) => V.cart(a, 0, 0, +s),
  post: (ax) => (a) => V.minePost(a, 0, 0, ax === '1'),
  // 27 Dec: more cave props (cave.js)
  miner: (s) => (a) => CAVE.deadMiner(a, 0, 0, +s),
  pick: (s) => (a) => CAVE.pickaxe(a, 0, 0, +s, H3(+s, 4, 4) * 3, 0),
  tcart: (s) => (a) => CAVE.tippedCart(a, 0, 0, +s),
  vein: (s, k) => (a) => CAVE.oreVein(a, 0, 0, +s, k),
  mcamp: (s) => (a) => CAVE.minersCamp(a, 0, 0, +s),
  cavein: (s) => (a) => CAVE.cavein(a, 0, 0, +s),
  // 28 Dec: more forest and mountain props (props.js)
  troita: (s, snow) => (a) => PROPS.troita(a, 0, 0, +s, snow === '1'),
  fring: (s) => (a) => PROPS.fairyRing(a, 0, 0, +s),
  flog: (s) => (a) => PROPS.fallenLog(a, 0, 0, +s),
  pumpk: (s) => (a) => PROPS.pumpkins(a, 0, 0, +s),
  menhir: (s, snow) => (a) => PROPS.menhirs(a, 0, 0, +s, snow === '1'),
  wbarrow: (s) => (a) => PROPS.wheelbarrow(a, 0, 0, +s),
  ispike: (s) => (a) => PROPS.iceSpikes(a, 0, 0, +s),
  elk: (s) => (a) => PROPS.elkSkull(a, 0, 0, +s),
  dfire: (s) => (a) => PROPS.deadFire(a, 0, 0, +s),
  bfence2: (s) => (a) => PROPS.buriedFence(a, 0, 0, +s),
  lantern: () => (a) => V.lantern(a, 0, 0, 24),
  tower: () => (a) => V.tower(a, 0, 0, { w: 24, h: 54 }),
  wall: (L, ax) => (a) => (ax === '1' ? V.stoneWall(a, 0, 0, 0, +L) : V.stoneWall(a, 0, 0, +L, 0)),
  birch: (s, sz) => (a) => V.birch(a, 0, 0, +s, sz / 100),
  dead: (s, snow) => (a) => V.deadTree(a, 0, 0, +s, snow === '1'),
  mill: (s) => (a) => V.windmill(a, 0, 0, +s),
  scare: () => (a) => V.scarecrow(a, 0, 0),
  hives: (s) => (a) => { V.beehive(a, -5, 0); V.beehive(a, 5, 3); if (+s % 2) V.beehive(a, 0, -6); },
  fire: (s) => (a) => V.campfire(a, 0, 0, +s),
  pond: (s) => (a) => V.pond(a, 0, 0, +s, 14, false),
  ice: (s) => (a) => V.pond(a, 0, 0, +s, 15, true),
  stall: (s) => (a) => V.stall(a, 0, 0, +s),
  rtower: (s) => (a) => V.ruinTower(a, 0, 0, +s),
  snowman: () => (a) => V.snowman(a, 0, 0),
  sled: () => (a) => V.sled(a, 0, 0),
  watch: (s, snow) => (a) => V.watchtower(a, 0, 0, +s, snow === '1'),
  cairn: (s, snow) => (a) => V.cairn(a, 0, 0, +s, snow === '1'),
  stal: (s, h) => (a) => { V.stalagmite(a, 0, 0, +s, +h); V.stalagmite(a, 6, 3, +s + 1, +h * 0.55); if (+s % 2) V.stalagmite(a, -5, 4, +s + 2, +h * 0.4); },
  gpool: (s) => (a) => V.glowPool(a, 0, 0, +s),
  skulls: (s) => (a) => V.skulls(a, 0, 0, +s),
  ore: (s, R, c) => (a) => V.oreRock(a, 0, 0, +s, +R, c === 'c' ? V.RAMP.cyan : V.RAMP.gold),
  gold: (s) => (a) => V.goldPile(a, 0, 0, +s),
  fence: (L, ax) => (a) => (ax === '1' ? V.fenceLine(a, 0, 0, 0, +L) : V.fenceLine(a, 0, 0, +L, 0)),
  bfence: (L, ax, s) => (a) => (ax === '1' ? V.brokenFence(a, 0, 0, 0, +L, +s) : V.brokenFence(a, 0, 0, +L, 0, +s)),
};
const DARK = new Set(['miner', 'pick', 'tcart', 'vein', 'mcamp', 'cavein', 'crock', 'coal', 'cry', 'bigcry', 'shroom', 'cart', 'post', 'bones', 'stal', 'gpool', 'skulls', 'ore', 'gold']);

const ST = {
  on: false, cam: 'top', sun: true, fog: false,
  tiles: new Map(), // key -> { theme, ground, shadowCv, glowCv, objs, sig, ver }
  sprites: new Map(), // `${key}|${view}` -> baked sprite (or null while waiting)
  queue: [], // sprites / grounds waiting to be drawn
  cells: new Map(), cellEls: new Map(), // key -> cell position inside the board (layout px) / its element
  tokens: [], coins: new Map(), imgs: new Map(),
  S: null, board: null, cv: null, raf: 0, last: '', dirty: true,
};

function spriteKeyView(key, view) { return `${key}|${view}`; }
function getSprite(key, view) {
  const k = spriteKeyView(key, view);
  if (ST.sprites.has(k)) return ST.sprites.get(k);
  ST.sprites.set(k, undefined);
  ST.queue.push({ type: 'sprite', key, view });
  return undefined;
}
function bakeOne(job) {
  if (job.type === 'sprite') {
    const [kind, ...args] = job.key.split(':');
    const fn = BUILD[kind](...args);
    const sp = V.bakeSprite(fn, { P: job.view === 'iso' ? P_ISO : 1, amb: DARK.has(kind) ? AMB3 : 0.32, edge: kind === 'lurk' ? 0.25 : 1, fk: kind === 'lurk' ? 0.3 : 1 }); // monsters: soft cell edges, no grid on big bodies
    if (sp && sp.shadow) { // colour the shadow once: soft dark blue
      const g = sp.shadow.cv.getContext('2d'); g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgba(28, 34, 70, .42)'; g.fillRect(0, 0, sp.shadow.cv.width, sp.shadow.cv.height);
    }
    ST.sprites.set(spriteKeyView(job.key, job.view), sp);
    // the tiles that use it need their shadows / glows drawn again
    for (const t of ST.tiles.values()) if (t.objs && t.objs.some((o) => o.key === job.key)) { t.fxDirty = true; t.comp = {}; if (sp && sp.glows && sp.glows.length) lightNeighbours(t.k); }
  } else if (job.type === 'ground') {
    const t = ST.tiles.get(job.k);
    if (t && !t.ground) { t.ground = bakeGround(job.r, job.c, job.cell); t.fxDirty = true; }
  }
  ST.dirty = true;
}

// ---- themes: what kind of place a tile is. A new tile often copies a neighbour, so places grow together ----
const THEMES = {
  1: [['forest', 24], ['birches', 10], ['meadow', 16], ['farm', 12], ['yard', 14], ['ruin', 8], ['pond', 7], ['mill', 4], ['market', 3], ['campfire', 4]],
  2: [['pines', 38], ['rocks', 16], ['cabin', 16], ['camp', 10], ['frozen', 10], ['watch', 6], ['deadwood', 4]],
  3: [['crystals', 28], ['shrooms', 18], ['mine', 16], ['stalag', 12], ['pool', 7], ['rubble', 7], ['minecamp', 7], ['deadmine', 7]],
};
const FIELD = new Set(['forest', 'birches', 'pines', 'crystals', 'shrooms', 'stalag', 'deadwood']); // objects spread over a density field
const GROUP = new Set(['farm', 'yard', 'cabin', 'mine']); // share one fence / yard
const parseK = (k) => k.split(',').map(Number);
// the 8 tiles around k draw their ground light again (glows spill over the tile border)
function lightNeighbours(k) {
  const [r, c] = parseK(k);
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const n = (dr || dc) && ST.tiles.get(`${r + dr},${c + dc}`); if (n) { n.fxDirty = true; ST.fxPending = true; } }
}
const DIR4 = [[-1, 0], [0, 1], [1, 0], [0, -1]]; // N E S W

function themeFor(k, cell) {
  if (cell.special === 'heal') return 'castle';
  if (cell.special === 'chest') return 'treasure';
  if (cell.special === 'boss') return 'lair';
  const [r, c] = parseK(k), z = cell.zone || 1;
  const near = [];
  for (const [dr, dc] of DIR4) { const t = ST.tiles.get(`${r + dr},${c + dc}`); if (t && t.zone === z && (FIELD.has(t.theme) || GROUP.has(t.theme))) near.push(t.theme); }
  if (near.length && H3(r, c, 901) < 0.4) return near[Math.floor(H3(r, c, 902) * near.length)];
  const list = THEMES[z], tot = list.reduce((a, e) => a + e[1], 0);
  let x = H3(r, c, 903) * tot;
  for (const [name, w] of list) { x -= w; if (x <= 0) return name; }
  return list[0][0];
}

// ---- layout: where the objects of one tile stand (cheap, no drawing) ----
const CORNERS = [[30, 30], [98, 30], [30, 98], [98, 98]];
function layoutTile(k, t) {
  const [r, c] = parseK(k), cell = t.cell, roads = cell.roads, z = t.zone, th = t.theme, snow = z === 2 ? '1' : '0';
  const objs = [];
  const room = (x, y, rad) => roadAt(roads, x, y) > 12 + rad && objs.every((o) => Math.hypot(o.x - x, o.y - y) > o.rad + rad);
  const add = (key, x, y, rad, sy = y) => { objs.push({ key, x, y, rad, sy }); };
  const h = (i, j = 0) => H3(r * 17 + i, c * 13 + j, 77);
  if (FIELD.has(th)) {
    // density from this tile and same-theme neighbours: borders between them fill up, so the tiles join
    const same = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const o = ST.tiles.get(`${r + dr},${c + dc}`); if (o && o.theme === th) same.push([(c + dc) * T + 64, (r + dr) * T + 64]); }
    const step = th === 'forest' ? 21 : th === 'pines' ? 23 : 25;
    for (let gy = 0; gy * step < T; gy++) for (let gx = 0; gx * step < T; gx++) {
      const GX = Math.floor((c * T) / step) + gx, GY = Math.floor((r * T) / step) + gy;
      const x = gx * step + 8 + (H3(GX, GY, 11) - 0.5) * 12, y = gy * step + 8 + (H3(GX, GY, 12) - 0.5) * 12;
      if (x < 3 || y < 3 || x > T - 3 || y > T - 3) continue;
      let D = 0;
      for (const [cx, cy] of same) D += Math.max(0, 1 - Math.hypot(c * T + x - cx, r * T + y - cy) / 112);
      if (D < 0.55 || H3(GX, GY, 13) > 0.12 + D * 0.42) continue;
      const s = Math.floor(H3(GX, GY, 14) * 6);
      const pick = H3(GX, GY, 15);
      if (th === 'forest') {
        const sz = D > 1.15 ? 100 : D > 0.8 ? 85 : 70;
        if (room(x, y, 9)) add(pick < 0.62 ? `oak:${s}:${sz}` : pick < 0.78 ? `birch:${s}:${sz}` : pick < 0.86 ? `fruit:${s}:${s % 2 ? 'r' : 'o'}` : pick < 0.95 ? `bush:${s}:${s % 3}` : `stump:${s}`, x, y, 9);
      } else if (th === 'birches') {
        if (room(x, y, 8)) add(pick < 0.75 ? `birch:${s}:${D > 0.9 ? 100 : 80}` : pick < 0.9 ? `bush:${s}:2` : `rock:${s}:5:0`, x, y, 8);
      } else if (th === 'deadwood') {
        if (room(x, y, 8)) add(pick < 0.55 ? `dead:${s}:1` : pick < 0.8 ? `pine:${s}:45` : `cairn:${s}:1`, x, y, 8);
      } else if (th === 'stalag') {
        if (room(x, y, 8)) add(pick < 0.7 ? `stal:${s}:${D > 0.9 ? 30 : 20}` : pick < 0.85 ? `ore:${s}:6:${s % 2 ? 'c' : 'g'}` : `cry:${s}:cyan:60`, x, y, 8);
      } else if (th === 'pines') {
        const sz = D > 1.15 ? 72 : D > 0.8 ? 60 : 48;
        if (room(x, y, 8)) add(pick < 0.8 ? `pine:${s}:${sz}` : pick < 0.88 ? `dead:${s}:1` : `rock:${s}:7:1`, x, y, 8);
      } else if (th === 'crystals') {
        const col = H3(GX, GY, 16) < 0.6 ? 'cyan' : 'pink';
        if (D > 1.2 && room(x, y, 12)) add(`bigcry:${s % 3}:${col}`, x, y, 12);
        else if (room(x, y, 9)) add(`cry:${s}:${col}:${D > 0.85 ? 100 : 75}`, x, y, 9);
      } else if (room(x, y, 9)) add(pick < 0.65 ? `shroom:${s}` : pick < 0.82 ? `crock:${s}:8` : `stal:${s}:18`, x, y, 9);
    }
  }
  const corners = [0, 1, 2, 3].sort((a, b) => h(a) - h(b)).map((i) => CORNERS[i]);
  const put = (key, rad, ci, dx = 0, dy = 0) => { const [x, y] = corners[ci % 4]; const X = x + dx, Y = y + dy; if (room(X, Y, rad)) add(key, X, Y, rad); };
  const s6 = Math.floor(h(9) * 6);
  // 27-28 Dec: one extra prop on some tiles, picked from a long list per zone, so tiles differ more without
  // getting more crowded (it takes the place of whatever stood in that corner)
  const EXTRA = {
    1: [`troita:${s6}:0`, `fring:${s6}`, `flog:${s6}`, `pumpk:${s6}`, `menhir:${s6}:0`, `wbarrow:${s6}`],
    2: [`troita:${s6}:1`, `ispike:${s6}`, `elk:${s6}`, `dfire:${s6}`, `bfence2:${s6}`, `menhir:${s6}:1`],
    3: [`miner:${s6}`, `vein:${s6}:${['ruby', 'emerald', 'gold'][s6 % 3]}`, `pick:${s6}`, `cavein:${s6}`],
  };
  if (EXTRA[z] && !['farm', 'pond', 'mill', 'market', 'yard', 'frozen', 'pool', 'lair', 'castle', 'treasure'].includes(th) && h(21) < (z === 3 ? 0.4 : 0.35)) {
    const list = EXTRA[z], key = list[Math.floor(h(22) * list.length) % list.length];
    for (let i = 0; i < 4; i++) {
      const [x, y] = CORNERS[(i + Math.floor(h(23) * 4)) % 4];
      if (roadAt(roads, x, y) > 26) { for (const o of objs.filter((o) => Math.hypot(o.x - x, o.y - y) < 16)) objs.splice(objs.indexOf(o), 1); add(key, x, y, 14); break; }
    }
  }
  if (th === 'meadow') {
    put(`bush:${s6}:1`, 8, 0); put(`bush:${(s6 + 1) % 6}:2`, 8, 1, -6, 4); put(`rock:${s6}:6:0`, 6, 2); put(`stump:${s6}`, 4, 3, 6, -4);
    if (h(5) < 0.5) put(`oak:${s6}:70`, 9, 3, -8, 6); else put(`bush:${s6}:0`, 8, 3, -8, 8);
  } else if (th === 'farm') {
    put(`wheat:${s6}`, 18, 0); put(`wheat:${(s6 + 2) % 6}`, 18, 1); put(`hay:${s6}`, 9, 2); put(h(11) < 0.5 ? 'scare' : `crate:${s6}`, 6, 3, -4, 0);
  } else if (th === 'pond') {
    const pc = corners[0]; if (roadAt(roads, pc[0], pc[1]) > 26) add(`pond:${s6}`, pc[0], pc[1], 20);
    put(`bush:${s6}:1`, 8, 1); put(`birch:${s6}:80`, 8, 2); put(`rock:${s6}:5:0`, 5, 3);
  } else if (th === 'mill') {
    put(`mill:${s6}`, 14, 0); put(`wheat:${s6}`, 18, 1); put(`hay:${s6}`, 9, 2); put('scare', 6, 3);
  } else if (th === 'market') {
    put(`stall:${s6}`, 14, 0); put(`stall:${(s6 + 1) % 6}`, 14, 1); put(`barrels:${s6}`, 7, 2); put(`crate:${s6}`, 6, 3); put('sign', 4, 3, 10, -8);
  } else if (th === 'campfire') {
    put(`fire:${s6}`, 9, 0); put(`tent:${s6}`, 12, 1); put(`logs:${s6}:0`, 10, 2); put(`stump:${s6}`, 4, 0, 14, 4); put(`oak:${s6}:75`, 9, 3);
  } else if (th === 'frozen') {
    const pc = corners[0]; if (roadAt(roads, pc[0], pc[1]) > 26) add(`ice:${s6}`, pc[0], pc[1], 20);
    put('snowman', 6, 1); put('sled', 9, 2); put(`pine:${s6}:50`, 8, 3);
  } else if (th === 'watch') {
    put(`watch:${s6}:1`, 12, 0); put(`cairn:${s6}:1`, 6, 1); put(`logs:${s6}:1`, 10, 2); put(`fire:${s6}`, 8, 3);
  } else if (th === 'pool') {
    const pc = corners[0]; if (roadAt(roads, pc[0], pc[1]) > 24) add(`gpool:${s6}`, pc[0], pc[1], 18);
    put(`shroom:${s6}`, 9, 1); put(`cry:${s6}:cyan:80`, 9, 2); put(`stal:${s6}:24`, 8, 3);
  } else if (th === 'yard') {
    const main = ['house', 'hut', 'old'][Math.floor(h(4) * 3)];
    put(`${main}:${s6}:0${main === 'house' ? ':' + Math.floor(h(8) * 4) : ''}`, 21, 0);
    if (h(10) < 0.4) put(`hives:${s6}`, 8, 3, 0, -14); put(`fruit:${s6}:${h(6) < 0.5 ? 'r' : 'o'}`, 10, 1, -4, 0); put(`fruit:${(s6 + 3) % 6}:r`, 10, 1, 10, 10);
    put(h(7) < 0.5 ? 'well' : `barrels:${s6}`, 8, 2); put(`hay:${s6}`, 8, 3);
  } else if (th === 'ruin') {
    if (h(12) < 0.5) put(`rtower:${s6}`, 16, 0); else put(`wagon:${s6}`, 16, 0);
    put(`crate:${s6}`, 6, 1); put(`rock:${s6}:7:0`, 6, 2); put(`bush:${s6}:0`, 8, 3);
    put(`bfence:44:0:${s6}`, 3, 1, -20, 14);
  } else if (th === 'rocks') {
    put(`rock:${s6}:13:1`, 13, 0); put(`rock:${(s6 + 1) % 6}:8:1`, 8, 1); put(`rock:${(s6 + 2) % 6}:6:1`, 6, 2); put(`pine:${s6}:55`, 8, 3);
  } else if (th === 'cabin') {
    put(`${h(4) < 0.6 ? 'house' : 'hut'}:${s6}:1`, 21, 0); put(`logs:${s6}:1`, 10, 1); put(`barrel`, 5, 2); put(`pine:${s6}:50`, 8, 3);
  } else if (th === 'camp') {
    put(`tent:${s6}`, 12, 0); put(`logs:${s6}:1`, 10, 1); put(`wagon:${s6}`, 16, 2); put(`rock:${s6}:7:1`, 7, 3);
  } else if (th === 'mine') {
    put(`cart:${s6}`, 13, 0); put(`coal:${s6}`, 8, 1); put(`lantern`, 4, 2); put(h(13) < 0.5 ? `vein:${s6}:${['ruby', 'emerald', 'gold'][s6 % 3]}` : `crate:${s6}`, 9, 3); put(`barrels:${s6}`, 7, 1, 12, 8);
    put(h(14) < 0.5 ? `pick:${s6}` : `miner:${s6}`, 9, 2, -14, 10);
  } else if (th === 'rubble') {
    put(`cavein:${s6}`, 14, 0); put(`ore:${(s6 + 1) % 6}:7:c`, 7, 1); put(`skulls:${s6}`, 8, 2); put(`cry:${s6}:pink:60`, 8, 3);
  } else if (th === 'minecamp') { // 27 Dec: the old miners' camp
    put(`mcamp:${s6}`, 15, 0); put(`vein:${s6}:${['ruby', 'emerald', 'gold'][s6 % 3]}`, 10, 1); put('lantern', 4, 2); put(`post:${s6 % 2}`, 11, 3);
  } else if (th === 'deadmine') { // 27 Dec: where the miners did not come back
    put(`miner:${s6}`, 15, 0); put(`tcart:${s6}`, 15, 1); put(`vein:${(s6 + 1) % 6}:${['emerald', 'ruby', 'gold'][s6 % 3]}`, 10, 2); put(`pick:${s6}`, 9, 3);
  } else if (th === 'castle') {
    put('tower', 13, 0); put(`house:${s6}:${snow}`, 21, 1); put('well', 8, 2); put(`barrels:${s6}`, 7, 3);
  } else if (th === 'treasure') {
    put(`crock:${s6}:13`, 13, 0); put(`gold:${s6}`, 8, 1); put(`crate:${s6}`, 6, 2); put('lantern', 4, 3);
  } else if (th === 'lair') {
    put(`bigcry:${s6 % 3}:pink`, 12, 0); put(`crock:${s6}:13`, 13, 1); put(`skulls:${s6}`, 8, 2); put(`bigcry:${(s6 + 1) % 3}:cyan`, 12, 3);
  }
  // shared fence around yards / farms / cabins / mines (no fence where the neighbour is the same place, a gap at roads)
  if (GROUP.has(th) && th !== 'mine') {
    const kind = th === 'cabin' ? 'fence' : 'fence';
    const edges = [[0, 5, 5, 123, 5], [1, 123, 5, 123, 123], [2, 5, 123, 123, 123], [3, 5, 5, 5, 123]];
    for (const [d, x0, y0, x1, y1] of edges) {
      const [dr, dc] = DIR4[d], nb = ST.tiles.get(`${r + dr},${c + dc}`);
      if (nb && nb.theme === th) continue;
      const vert = x0 === x1;
      const parts = roads[d] ? [[0, 44], [84, 118]] : [[0, 118]];
      for (const [u0, u1] of parts) {
        const L = u1 - u0;
        if (vert) add(`${kind}:${L}:1`, x0, y0 + u0, 2, y0 + u1); else add(`${kind}:${L}:0`, x0 + u0, y0, 2, y0);
      }
    }
  }
  return objs;
}

function tileSig(k, t) {
  const [r, c] = parseK(k);
  let s = t.theme;
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const o = ST.tiles.get(`${r + dr},${c + dc}`); s += o ? o.theme[0] + o.theme.length : '.'; }
  return s;
}

// ground + glows (+ shadows) of one tile, made into two pictures (sun on / off) that the cell shows as an <img>.
// Pictures are much cheaper for the browser than hundreds of canvases on a tilted board.
function tileReady(t, view) { return t.objs && t.objs.every((o) => ST.sprites.get(spriteKeyView(o.key, view)) !== undefined); }
function drawTileFx(t) {
  if (!t.ground || !tileReady(t, 'iso')) return;
  t.fxDirty = false;
  const W = T * GK, cv = document.createElement('canvas'); cv.width = W; cv.height = W;
  const g = cv.getContext('2d');
  g.drawImage(t.ground, 0, 0);
  g.globalCompositeOperation = 'lighter';
  // 27 Dec: the glow of a crystal (or torch) near the edge also lights the tiles next to it, so it no longer stops at the tile border
  const [tr, tc] = parseK(t.k);
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
  const nt = dr || dc ? ST.tiles.get(`${tr + dr},${tc + dc}`) : t;
  if (!nt || !nt.objs) continue;
  for (const o of nt.objs) {
    const sp = ST.sprites.get(spriteKeyView(o.key, 'iso'));
    if (!sp) continue;
    for (const [gx, gy, , gr, col, gs] of sp.glows) {
      const cx = (o.x + gx + dc * T) * GK, cy = (o.y + gy + dr * T) * GK, rad = gr * 0.9 * GK;
      if (cx + rad < 0 || cy + rad < 0 || cx - rad > W || cy - rad > W) continue; // does not reach this tile
      const grd = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
      grd.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${0.45 * gs})`); grd.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
      g.fillStyle = grd; g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
  }
  }
  g.globalCompositeOperation = 'source-over';
  const ver = (t.fxVer = (t.fxVer || 0) + 1);
  const done = (key) => (blob) => {
    if (!blob || t.fxVer !== ver) return;
    if (t[key]) URL.revokeObjectURL(t[key]);
    t[key] = URL.createObjectURL(blob);
    setCellImg(t);
  };
  cv.toBlob(done('urlNs'));
  for (const o of t.objs) {
    const sp = ST.sprites.get(spriteKeyView(o.key, 'iso'));
    if (sp && sp.shadow) g.drawImage(sp.shadow.cv, (o.x + sp.shadow.x) * GK, (o.y + sp.shadow.y) * GK, sp.shadow.cv.width * GK, sp.shadow.cv.height * GK);
  }
  cv.toBlob(done('url'));
}
function setCellImg(t) {
  const el = t.k && ST.cellEls.get(t.k);
  if (!el) return;
  const url = ST.sun ? t.url || t.urlNs : t.urlNs || t.url;
  if (!url) return;
  const im = el.querySelector('img.tile:not(.ghost)');
  if (im && im.getAttribute('src') !== url) { im.src = url; im.style.transform = 'none'; im.classList.add('dg'); }
}

// all objects of one tile in one picture (per camera), so the layer above the map draws ~1 picture per tile
function tileComp(t, view) {
  t.comp = t.comp || {};
  if (t.comp[view]) return t.comp[view];
  if (!tileReady(t, view)) return null;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const list = t.objs.map((o) => ({ o, sp: ST.sprites.get(spriteKeyView(o.key, view)) })).filter((e) => e.sp);
  const P = view === 'iso' ? P_ISO : 1;
  for (const { o, sp } of list) { const X = o.x - sp.ox, Y = o.y * P - sp.oy; x0 = Math.min(x0, X); y0 = Math.min(y0, Y); x1 = Math.max(x1, X + sp.cv.width); y1 = Math.max(y1, Y + sp.cv.height); }
  if (!list.length) { t.comp[view] = { empty: true }; return t.comp[view]; }
  x0 = Math.floor(x0); y0 = Math.floor(y0);
  const cv = document.createElement('canvas'); cv.width = Math.ceil(x1 - x0) + 1; cv.height = Math.ceil(y1 - y0) + 1;
  const g = cv.getContext('2d');
  list.sort((a, b) => a.o.sy - b.o.sy);
  for (const { o, sp } of list) g.drawImage(sp.cv, Math.round(o.x - sp.ox - x0), Math.round(o.y * P - sp.oy - y0));
  t.comp[view] = { cv, x0, y0 };
  return t.comp[view];
}

// ---- coins (hero, monsters, chest, altar) ----
function img(src) {
  if (!ST.imgs.has(src)) { const i = new Image(); i.onload = () => { ST.coins.clear(); ST.dirty = true; }; i.src = src; ST.imgs.set(src, i); }
  return ST.imgs.get(src);
}
// the black parts of a symbol turned red (the white details stay white)
function redSymbol(im) {
  if (im.red) return im.red;
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
  const x = c.getContext('2d');
  x.drawImage(im, 0, 0);
  x.globalCompositeOperation = 'screen'; x.fillStyle = '#e8231b'; x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0);
  return (im.red = c);
}
function coinCanvas(tk) {
  const key = `${tk.kind}|${tk.src}|${tk.color}|${tk.boss ? 'b' : ''}`;
  if (ST.coins.has(key)) return ST.coins.get(key);
  const S = 96, cv = document.createElement('canvas'); cv.width = S; cv.height = S;
  const g = cv.getContext('2d'), col = tk.color || '#d9a441';
  g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, 7); g.fill();
  g.fillStyle = col; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 2, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 3, 3.5, 5.1); g.arc(S / 2, S / 2, S / 2 - 8, 5.1, 3.5, true); g.fill();
  g.save(); g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 11, 0, 7); g.clip();
  g.fillStyle = tk.kind === 'chest' ? '#46301e' : tk.kind === 'heal' ? '#24502e' : '#2b2118'; g.fillRect(0, 0, S, S);
  const im = tk.src ? img(tk.src) : null;
  if (im && im.complete && im.naturalWidth) {
    const w = im.naturalWidth, hgt = im.naturalHeight;
    if (tk.kind === 'hero') { const [cx, cy, sz] = tk.crop, side = sz * w; g.drawImage(im, cx * w - side / 2, cy * hgt - side / 2, side, side, 11, 11, S - 22, S - 22); }
    else if (tk.boss) g.drawImage(redSymbol(im), 16, 16, S - 32, S - 32); // 27 Dec: the boss symbol is red, not black
    else if (tk.kind === 'foe') { const side = Math.min(w, hgt); g.drawImage(im, (w - side) / 2, hgt * 0.04, side, side, 11, 11, S - 22, S - 22); }
    else g.drawImage(im, 16, 16, S - 32, S - 32);
  } else if (tk.kind === 'heal') {
    g.fillStyle = '#4cc066'; g.beginPath(); g.moveTo(48, 76); g.bezierCurveTo(14, 54, 18, 24, 36, 24); g.bezierCurveTo(44, 24, 48, 32, 48, 34); g.bezierCurveTo(48, 32, 52, 24, 60, 24); g.bezierCurveTo(78, 24, 82, 54, 48, 76); g.fill();
    g.fillStyle = '#fff'; g.fillRect(43, 34, 10, 26); g.fillRect(35, 42, 26, 10);
  } else if (tk.kind === 'trophy') { g.font = '48px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🏆', 48, 52); }
  g.restore();
  if (im && !(im.complete && im.naturalWidth) && tk.kind !== 'heal') return cv; // not cached until the picture loads
  ST.coins.set(key, cv);
  return cv;
}

// ---- drawing the objects canvas above the map ----
function ensureUI(wrap) {
  if (!ST.cv) { ST.cv = document.createElement('canvas'); ST.cv.id = 'demo-layer'; }
  if (!ST.cv.isConnected) wrap.append(ST.cv);
  // 27 Dec: the fog has its own canvas above the objects, so the glowing eyes can move without drawing all the objects again
  if (!ST.fcv) { ST.fcv = document.createElement('canvas'); ST.fcv.id = 'demo-fog'; }
  if (!ST.fcv.isConnected) wrap.append(ST.fcv);
}
const $id = (id) => document.getElementById(id);
// Fog of war on / off. Called by the View menu in game.js.
export function setFog(on) { on = !!on; if (ST.fog !== on) { ST.fog = on; ST.dirty = true; } }
// Sun on / off (shadows). Called by the View menu in game.js.
export function setSun(on) {
  on = !!on;
  if (ST.sun === on) return;
  ST.sun = on;
  for (const t of ST.tiles.values()) setCellImg(t);
}

const PROF = { frame: [], draw: 0 };
// the objects canvas is SLIDE_M px bigger than the map window on every side, so it can slide that far during a drag
const SLIDE_M = 200;
const geoOf = (wr, br) => `${wr.width}x${wr.height}|${br.width},${br.height}|${ST.cam}|${ST.ver}|${ST.fogShape}`;
function slide(wr, br, now) {
  const D = ST.drawn;
  if (!D || now - (ST.panT || 0) > 160 || D.geo !== geoOf(wr, br)) return false;
  const dx = Math.round(br.left - D.left), dy = Math.round(br.top - D.top);
  if (Math.abs(dx) > SLIDE_M - 20 || Math.abs(dy) > SLIDE_M - 20) return false;
  ST.cv.style.transform = dx || dy ? `translate(${dx}px, ${dy}px)` : '';
  ST.slid = [dx, dy];
  return true;
}
// game.js calls this right after it moves the map, so the objects move in the same screen frame
export function nudge() {
  if (!ST.on || !ST.board || !ST.cv) return;
  ST.panT = performance.now();
  const wrap = ST.board.parentNode;
  const wr = wrap.getBoundingClientRect();
  // 27 Dec: the fog (and the monsters in it) is drawn again in the same screen frame, so they never lag behind a fast drag
  if (slide(wr, ST.board.getBoundingClientRect(), ST.panT) && ST.fog) {
    const heroTk = ST.tokens.find((t) => t.kind === 'hero' && t.cur);
    if (heroTk) drawFogLayer(wr, heroTk, ST.lurks || [], ST.cam === 'iso' ? 'iso' : 'top', ST.panT, ST.slid);
  }
}
export function qlen() { return ST.queue.length; }
export function profReset() { PROF.frame.length = 0; }
export function prof() { const f = PROF.frame.slice(-30); return { avgFrame: f.reduce((a, b) => a + b, 0) / (f.length || 1), n: f.length }; }
function frame() {
  ST.raf = requestAnimationFrame(frame);
  const pf0 = performance.now();
  try { frame0(); } finally { const d = performance.now() - pf0; if (d > 0.5) PROF.frame.push(d); }
}
function frame0() {
  if (!ST.on || !ST.board || !ST.cv) return;
  // draw what is waiting (about 10 ms per frame, so the game never freezes)
  const t0 = performance.now();
  let did = false;
  let lurkDone = false;
  while (ST.queue.length && performance.now() - t0 < 8) {
    const j = ST.queue[0];
    if (j.type === 'sprite' && j.key.startsWith('lurk:')) { // 28 Dec: a fog monster picture takes a few ms: one per frame, so the fog never stutters
      if (lurkDone) { const k = ST.queue.findIndex((q) => !(q.type === 'sprite' && q.key.startsWith('lurk:'))); if (k < 0) break; bakeOne(ST.queue.splice(k, 1)[0]); did = true; continue; }
      lurkDone = true;
    }
    bakeOne(ST.queue.shift()); did = true;
  }
  if (did || ST.fxPending) {
    ST.fxPending = false;
    for (const t of ST.tiles.values()) if (t.fxDirty) { drawTileFx(t); if (t.fxDirty) ST.fxPending = true; }
  }
  const b = ST.board, wrap = b.parentNode, wr = wrap.getBoundingClientRect(), br = b.getBoundingClientRect();
  const now = performance.now();
  const anim = now - (ST.lastBorn || 0) < 900;
  const heroTk = ST.fog ? ST.tokens.find((t) => t.kind === 'hero' && t.cur) : null;
  const sig = `${wr.width}x${wr.height}|${br.left},${br.top},${br.width},${br.height}|${ST.cam}|${ST.ver}|${ST.fog}|${ST.fogShape}|${heroTk ? heroTk.k : ''}`;
  const fogTick = ST.fog && now - (ST.fogT || 0) > 66; // the monsters in the fog move slowly: ~15 pictures a second (28 Dec: was 30, half the work, less lag)
  const objs = anim || ST.dirty || sig !== ST.last;
  if (!objs && !fogTick) return;
  if (!objs) { drawFogLayer(wr, heroTk, ST.lurks || [], ST.cam === 'iso' ? 'iso' : 'top', now); return; } // only the fog moved
  // 27 Dec: while the map is being dragged, the objects picture is only slid along with the map (same screen frame,
  // nothing drawn again, so the voxels never lag behind the tiles). It is drawn again, sharp, when the drag stops.
  if (!anim && !ST.dirty && slide(wr, br, now)) { if (ST.fog) drawFogLayer(wr, heroTk, ST.lurks || [], ST.cam === 'iso' ? 'iso' : 'top', now, ST.slid); return; }
  ST.last = sig; ST.dirty = false;
  const cv = ST.cv, dpr = window.devicePixelRatio || 1, M = SLIDE_M;
  const cw = Math.round((wr.width + 2 * M) * dpr), chh = Math.round((wr.height + 2 * M) * dpr);
  if (cv.width !== cw || cv.height !== chh) { cv.width = cw; cv.height = chh; }
  cv.style.transform = ''; ST.slid = [0, 0];
  ST.drawn = { geo: geoOf(wr, br), left: br.left, top: br.top };
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, M * dpr, M * dpr); // the canvas is M px bigger on every side than the map window
  g.clearRect(-M, -M, wr.width + 2 * M, wr.height + 2 * M);
  const sx = br.width / b.offsetWidth, sy = br.height / b.offsetHeight;
  const view = ST.cam === 'iso' ? 'iso' : 'top';
  const items = [], lurks = [], cutes = [];
  for (const [k, t] of ST.tiles) {
    const pos = ST.cells.get(k);
    if (!pos || !t.objs) continue;
    const X = br.left - wr.left + (b.clientLeft + pos.x) * sx, Y = br.top - wr.top + (b.clientTop + pos.y) * sy;
    const ps = (pos.w * sx) / T, pv = (pos.w * sy) / T;
    if (X > wr.width + SLIDE_M || Y > wr.height + SLIDE_M + 100 || X + pos.w * sx < -SLIDE_M || Y + pos.w * sy < -SLIDE_M) continue;
    if (ST.fog && heroTk) {
      const lk = lurkerOf(k, t);
      if (lk) {
        const [hr, hc] = parseK(heroTk.k), dr = pos.r - hr, dc = parseK(k)[1] - hc;
        // monsters stay hidden inside the light, faint at its edge
        const circle = ST.fogShape === 'circle', d = circle ? Math.hypot(dr, dc) : Math.max(Math.abs(dr), Math.abs(dc));
        const show = circle ? d >= FOG_LURK : d >= 2, faint = circle ? d < FOG_LURK + 0.6 : d === 2;
        // 28 Dec: next to the light only small monsters; medium ones a ring further, large ones further still
        const cls = LURK_CLASS[lk.key.split(':')[1]] || 0, far = circle ? d - FOG_LURK : d - 2;
        if (show && far >= (cls === 2 ? (circle ? 1.8 : 2) : cls === 1 ? (circle ? 0.8 : 1) : 0)) lurks.push({ lk, x: X + lk.x * ps, y: Y + lk.y * pv, ps, d: pos.r * T + lk.y, a: faint ? 0.55 : 1 });
      }
      // 2 Jan: the cute ones, in the light: only on the tiles right around the hero (not his own tile)
      const ck = cuteOf(k, t);
      if (ck) {
        const [hr, hc] = parseK(heroTk.k), d = Math.max(Math.abs(pos.r - hr), Math.abs(parseK(k)[1] - hc));
        if (d === 1) cutes.push({ lk: ck, x: X + ck.x * ps, y: Y + ck.y * pv, ps, d: pos.r * T + ck.y, a: 1 });
      }
    }
    if (now - (t.lastBorn || 0) > 850) {
      const cp = tileComp(t, view);
      if (cp && !cp.empty) { items.push({ d: pos.r * T + 64, comp: cp, x: X, y: Y, ps }); continue; }
      if (cp) continue;
    }
    for (const o of t.objs) {
      const sp = getSprite(o.key, view);
      if (!sp) continue;
      items.push({ d: pos.r * T + o.sy, sp, x: X + o.x * ps, y: Y + o.y * pv, ps, born: o.born || 0 });
    }
  }
  // coins
  const byK = new Map();
  for (const tk of ST.tokens) { if (!byK.has(tk.k)) byK.set(tk.k, []); byK.get(tk.k).push(tk); }
  for (const [k, list] of byK) {
    const pos = ST.cells.get(k);
    if (!pos) continue;
    const X = br.left - wr.left + (b.clientLeft + pos.x) * sx, Y = br.top - wr.top + (b.clientTop + pos.y) * sy;
    const ps = (pos.w * sx) / T, pv = (pos.w * sy) / T;
    const heroes = list.filter((t) => t.kind === 'hero'), boss = list.filter((t) => t.boss), others = list.filter((t) => t.kind !== 'hero' && !t.boss);
    // 27 Dec: the boss coin is 1.4x bigger, in the middle of its tile, with a glow behind it
    boss.forEach((tk) => items.push({ d: pos.r * T + 64, coin: tk, x: X + 64 * ps, y: Y + 64 * pv + (view === 'iso' ? 38 : 10) * ps, ps, big: 1.4 }));
    heroes.forEach((tk, i) => { const ox = 62 + (i - (heroes.length - 1) / 2) * 26; items.push({ d: pos.r * T + 78 + i * 0.1, coin: tk, x: X + ox * ps, y: Y + 78 * pv, ps }); });
    others.forEach((tk, i) => { items.push({ d: pos.r * T + 56 + i * 0.1, coin: tk, x: X + (98 - i * 20) * ps, y: Y + (56 + i * 6) * pv, ps }); });
  }
  items.sort((a, b2) => a.d - b2.d);
  // 27 Dec: the coins (heroes, monsters, bosses, chests) are always drawn last, above every voxel object
  const ordered = items.filter((it) => !it.coin).concat(items.filter((it) => it.coin));
  for (const it of ordered) {
    if (it.coin) {
      const cvs = coinCanvas(it.coin), size = (it.coin.kind === 'hero' ? 44 : 38) * it.ps * (it.big || 1);
      g.imageSmoothingEnabled = true;
      if (it.big) { // boss glow: a warm soft light under the coin
        const cy = view === 'iso' ? it.y - size / 2 - size * 0.06 : it.y - 10 * it.ps, col = it.coin.kind === 'trophy' ? [255, 200, 70] : [255, 110, 40];
        g.globalCompositeOperation = 'lighter';
        for (const [k, a] of [[1.25, 0.9], [0.85, 0.8]]) { const rr = size * k; g.globalAlpha = a; g.drawImage(glowSprite(col), it.x - rr, cy - rr, rr * 2, rr * 2); }
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        g.save(); g.shadowColor = `rgb(${col})`; g.shadowBlur = size * 0.35; g.strokeStyle = `rgba(${col},.9)`; g.lineWidth = Math.max(2, size * 0.05);
        g.beginPath(); g.arc(it.x, cy, size / 2 + 1, 0, 7); g.stroke(); g.restore();
      }
      if (view === 'iso') {
        g.fillStyle = 'rgba(20,30,20,.35)'; g.beginPath(); g.ellipse(it.x, it.y, size * 0.42, size * 0.13, 0, 0, 7); g.fill();
        g.globalAlpha = 0.9; g.filter = 'brightness(0.5)'; g.drawImage(cvs, it.x - size / 2 + size * 0.07, it.y - size - size * 0.02, size, size); g.filter = 'none'; g.globalAlpha = 1;
        g.drawImage(cvs, it.x - size / 2, it.y - size - size * 0.06, size, size);
        if (it.coin.cur) { g.strokeStyle = '#fff4d0'; g.lineWidth = Math.max(1.5, size * 0.04); g.beginPath(); g.arc(it.x, it.y - size / 2 - size * 0.06, size / 2 + 1, 0, 7); g.stroke(); }
      } else {
        g.drawImage(cvs, it.x - size / 2, it.y - size / 2 - 10 * it.ps, size, size);
        if (it.coin.cur) { g.strokeStyle = '#fff4d0'; g.lineWidth = Math.max(1.5, size * 0.04); g.beginPath(); g.arc(it.x, it.y - 10 * it.ps, size / 2 + 1, 0, 7); g.stroke(); }
      }
      continue;
    }
    if (it.comp) {
      g.imageSmoothingEnabled = it.ps < 1;
      g.drawImage(it.comp.cv, Math.round(it.x + it.comp.x0 * it.ps), Math.round(it.y + it.comp.y0 * it.ps), it.comp.cv.width * it.ps, it.comp.cv.height * it.ps);
      continue;
    }
    const { sp, ps } = it;
    const age = now - it.born;
    let k = 1;
    if (age < 800) { const t = age / 800; k = t < 0.6 ? (t / 0.6) * 1.12 : 1.12 - (t - 0.6) / 0.4 * 0.12; }
    if (k <= 0.01) continue;
    g.imageSmoothingEnabled = ps < 1;
    const w = sp.cv.width * ps, h = sp.cv.height * ps;
    // pop: grows from the ground up (only the height is scaled)
    const top = it.y - sp.oy * ps * k;
    g.drawImage(sp.cv, Math.round(it.x - sp.ox * ps), top, w, h * k);
  }
  ST.lurks = lurks;
  ST.cutes = cutes.sort((a, b2) => a.lk.rank - b2.lk.rank).slice(0, CUTE_MAX); // at most 3 seen at a time (user)
  drawFogLayer(wr, heroTk, lurks, view, now);
}
// the fog canvas: same size as the objects canvas; empty (and not drawn again) while the fog is off
function drawFogLayer(wr, heroTk, lurks, view, now, off = ST.slid || [0, 0]) {
  const fc = ST.fcv;
  if (!fc) return;
  if (!ST.fog) { if (ST.fogDrawn) { fc.getContext('2d').clearRect(0, 0, fc.width, fc.height); ST.fogDrawn = false; } return; }
  ST.fogT = now; ST.fogDrawn = true;
  const dpr = window.devicePixelRatio || 1;
  if (fc.width !== Math.round(wr.width * dpr) || fc.height !== Math.round(wr.height * dpr)) { fc.width = Math.round(wr.width * dpr); fc.height = Math.round(wr.height * dpr); }
  const g = fc.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, wr.width, wr.height);
  drawFog(g, wr, heroTk, lurks, view, now, off);
}

// ---- fog of war (View menu > Light settings) ----
// The hero sees the 3 x 3 tiles around him (Square, the default) or a round light of about 2 tiles (Circle). After that a soft fade into a dark night.
// Some tiles in the dark have a monster: only a dim shape and its glowing eyes (they hide when you come close).
const FOG_R0 = 1.2, FOG_R1 = 3.4, FOG_LURK = 2.7; // light circle in tiles: clear up to R0, long soft fade to R1; monsters show from FOG_LURK
function lurkerOf(k, t) {
  if (t.lurk !== undefined) return t.lurk;
  const [r, c] = parseK(k), z = t.zone || 1, list = LURKERS[z] || LURKERS[1];
  t.lurk = null;
  if (!t.cell.special && ['pond', 'frozen', 'pool'].includes(t.theme) && V.H3(r, c, 76) < 0.7) { // 28 Dec: a siren waits by the water
    const seed = Math.floor(V.H3(r, c, 79) * 90) + 1;
    return (t.lurk = { key: `lurk:${WATER_LURKER}:${seed % 3}`, x: 40 + V.H3(r, c, 80) * 48, y: 52 + V.H3(r, c, 81) * 40, seed, z });
  }
  if (t.cell.special || V.H3(r, c, 77) > 0.15) return null; // about 1 tile in 7: 2-3 monsters in a 4 x 4 patch of dark
  const i = Math.floor(V.H3(r, c, 78) * list.length), seed = Math.floor(V.H3(r, c, 79) * 90) + 1;
  // 28 Dec: only 3 looks per monster kind (the seed still drives where it walks and when it sleeps), so far fewer pictures to bake
  t.lurk = { key: `lurk:${list[i][0]}:${seed % 3}`, x: 40 + V.H3(r, c, 80) * 48, y: 52 + V.H3(r, c, 81) * 40, seed, z };
  return t.lurk;
}
// 2 Jan (user): Original_Cute monsters live in the light next to the hero, rarer than the ones in the dark: about
// 1 tile in 5 around him has one, and never more than 3 show at once. Neris (a mermaid) only on water tiles.
const CUTE_MAX = 3, CUTE_P = 0.2;
function cuteOf(k, t) {
  if (t.cute !== undefined) return t.cute;
  const [r, c] = parseK(k), seed = Math.floor(V.H3(r, c, 85) * 90) + 1, rank = V.H3(r, c, 86);
  t.cute = null;
  if (t.cell.special) return null;
  const water = ['pond', 'frozen', 'pool'].includes(t.theme);
  if (water ? V.H3(r, c, 83) < 0.5 : V.H3(r, c, 83) < CUTE_P) {
    const name = water ? CUTE_WATER : CUTE_LIST[Math.floor(V.H3(r, c, 84) * CUTE_LIST.length)];
    t.cute = { name, x: 34 + V.H3(r, c, 87) * 60, y: 56 + V.H3(r, c, 88) * 44, seed, rank, z: t.zone || 1 };
  }
  return t.cute;
}
// 27 Dec: the fog is a dark overlay with a mask for the light: the night colour, then one ready-made light picture
// is cut out of it at the hero. The light picture (soft square or soft circle) is made once for each tile size, so the
// costly blur is not done again at every frame (that was the lag).
function lightMask(shape, cw, ch, dpr) {
  const key = `${shape}|${Math.round(cw)}|${Math.round(ch)}|${dpr}`;
  if (ST.mask && ST.mask.key === key) return ST.mask;
  let w, h, ox, oy;
  const c = document.createElement('canvas');
  if (shape !== 'circle') {
    const blur = Math.max(4, cw * 0.42), pad = blur * 2.6;
    w = cw * 3 + pad * 2; h = ch * 3 + pad * 2; ox = cw + pad; oy = ch + pad;
    c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
    const x = c.getContext('2d'); x.scale(dpr, dpr);
    x.filter = `blur(${blur}px)`; x.fillStyle = '#000';
    x.fillRect(pad - blur * 0.8, pad - blur * 0.8, cw * 3 + blur * 1.6, ch * 3 + blur * 1.6);
  } else {
    const R = cw * FOG_R1;
    w = R * 2; h = R * 2 * (ch / cw); ox = R - cw / 2; oy = R * (ch / cw) - ch / 2;
    c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
    const x = c.getContext('2d'); x.scale(dpr, dpr); x.translate(R, R * (ch / cw)); x.scale(1, ch / cw);
    const gr = x.createRadialGradient(0, 0, cw * FOG_R0, 0, 0, R);
    for (let i = 0; i <= 12; i++) { const t = i / 12, sm = 1 - t * t * (3 - 2 * t); gr.addColorStop(t, `rgba(0,0,0,${sm.toFixed(3)})`); } // smoothstep: no hard edge
    x.fillStyle = gr; x.beginPath(); x.arc(0, 0, R, 0, Math.PI * 2); x.fill();
  }
  ST.mask = { key, cv: c, w, h, ox, oy };
  return ST.mask;
}
// a monster in the dark, darkened once (not with a filter at every frame)
// 28 Dec: 30 % more blended into the map: less colour, and 30 % of the zone's own dark colour mixed in
const ZONE_TINT = { 1: 'rgb(16, 34, 24)', 2: 'rgb(44, 54, 80)', 3: 'rgb(36, 22, 56)' };
function darkBody(sp, z = 1, soft = 0) {
  const k = 'dark' + z + (soft ? 's' : '');
  if (sp[k]) return sp[k];
  const c = document.createElement('canvas'); c.width = sp.cv.width; c.height = sp.cv.height;
  const x = c.getContext('2d'); x.filter = soft ? 'contrast(0.75) brightness(0.22) saturate(0.27)' : 'brightness(0.32) saturate(0.18)'; x.drawImage(sp.cv, 0, 0);
  x.filter = 'none'; x.globalCompositeOperation = 'source-atop'; x.globalAlpha = soft ? 0.12 : 0.3; // soft (drawn ones): keep their own colour, only a hint of the zone tint x.fillStyle = ZONE_TINT[z] || ZONE_TINT[1]; x.fillRect(0, 0, c.width, c.height);
  return (sp[k] = c);
}
// a soft round glow of one colour, made once and then only scaled
const GLOWS = new Map();
function glowSprite(col) {
  const k = col.join(',');
  if (GLOWS.has(k)) return GLOWS.get(k);
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${k},1)`); gr.addColorStop(0.35, `rgba(${k},0.35)`); gr.addColorStop(1, `rgba(${k},0)`);
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  GLOWS.set(k, c);
  return c;
}
function drawFog(g, wr, heroTk, lurks, view, now, off = [0, 0]) {
  const W = wr.width, H = wr.height, dpr = window.devicePixelRatio || 1;
  // g is the fog's own canvas, already cleared: night first, then the light is cut out of it, then the monsters on top
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = 'rgba(5, 7, 22, 0.9)'; // night
  g.fillRect(0, 0, W, H);
  const el = heroTk && (ST.cellEls.get(heroTk.k) || ST.board.querySelector(`.cell[data-k="${heroTk.k}"]`));
  if (el) {
    const r = el.getBoundingClientRect(), X = r.left - wr.left, Y = r.top - wr.top;
    const m = lightMask(ST.fogShape === 'circle' ? 'circle' : 'square', r.width, r.height, dpr);
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(m.cv, X - m.ox, Y - m.oy, m.w, m.h);
    g.globalCompositeOperation = 'source-over';
  }
  // the monsters in the dark: a dim shape, then the eyes glowing on top (moved along while the map slides)
  g.save(); g.translate(off[0], off[1]);
  for (const C of (ST.cutes || []).slice().sort((a, b) => a.d - b.d)) drawCute(g, C, now);
  lurks.sort((a, b) => a.d - b.d);
  const P = view === 'iso' ? P_ISO : 1;
  for (const L of lurks) {
    const name = L.lk.key.split(':')[1], an = LURK_ANIM[name] || { P: 2 };
    if (ATLAS[name]) { drawAtlasLurk(g, L, name, an, now); continue; }
    const st = lurkState(an, L.lk.seed, now / 1000);
    // the picture of the loop for this moment; while a picture is not baked yet, the last one shown stays
    const n = LURK_FR[st.mode], per = st.mode === 'w' ? an.P : st.mode === 'i' ? 2.6 : 3.6;
    const fr = Math.floor(((now / 1000) / per + L.lk.seed * 0.137) * n) % n;
    let sp = getSprite(`${L.lk.key}:${fr}:${st.mode}`, view);
    if (sp) L.lk.sp = sp; else sp = L.lk.sp || getSprite(`${L.lk.key}:0:w`, view);
    if (!sp) continue;
    g.imageSmoothingEnabled = L.ps < 1;
    const Z = lurkDrawK(name), mv = lurkMove(name, L, st.walkT * 1000);
    const bx = L.x + mv.x, by = L.y + mv.y; // ground point after the move
    const dx = Math.round(bx - sp.ox * L.ps * Z), dw = sp.cv.width * L.ps * Z, dh = sp.cv.height * L.ps * Z;
    const dy = Math.round(by - sp.oy * L.ps * Z + mv.sink * dh);
    g.save();
    if (mv.flip) { g.translate(bx, 0); g.scale(-1, 1); g.translate(-bx, 0); } // walking the other way
    if (mv.sink > 0 || mv.dune) { // burrowing: only the part above the ground shows, with a mound of earth where it goes in
      if (mv.dune) {
        const rw = Math.max(6, dw * 0.16) * (0.6 + 0.4 * mv.dune), rh = rw * 0.38;
        g.globalAlpha = L.a * 0.9; g.fillStyle = 'rgb(16,13,22)'; g.beginPath(); g.ellipse(bx, by, rw, rh, 0, Math.PI, 0); g.fill();
        g.fillStyle = 'rgb(34,29,44)'; g.beginPath(); g.ellipse(bx, by - rh * 0.25, rw * 0.7, rh * 0.55, 0, Math.PI, 0); g.fill();
        g.globalAlpha = 1;
      }
      g.beginPath(); g.rect(-9999, -9999, 30000, 9999 + by); g.clip();
    }
    // the body keeps the colour of the dark around it: only a faint shape, the eyes do the rest
    g.globalAlpha = 0.85 * L.a;
    g.drawImage(darkBody(sp, L.lk.z), dx, dy, dw, dh);
    g.globalAlpha = 1;
    // the eyes: a slow pulse, now and then a sudden flare, and a quick blink every few seconds
    const t = now / 1000, bl = (t + L.lk.seed * 0.71) % 4.7;
    if (st.mode === 's') { // asleep: eyes shut, a few z's float up
      g.fillStyle = '#b8c8ff'; g.font = `bold ${Math.max(8, Math.round(9 * L.ps * 1.4))}px sans-serif`;
      for (let i = 0; i < 3; i++) { const p = ((t * 0.45 + i / 3 + L.lk.seed * 0.1) % 1); g.globalAlpha = L.a * 0.7 * Math.sin(p * Math.PI); g.fillText('z', dx + dw * 0.55 + p * 10 * L.ps + Math.sin(p * 6) * 3 * L.ps, dy - p * 26 * L.ps); }
      g.globalAlpha = 1;
    } else if (!(bl < 0.14)) {
      const flare = Math.max(0, Math.sin(t * 0.9 + L.lk.seed * 2.3)) ** 12 * 0.6;
      const pulse = 0.72 + 0.28 * Math.sin(now / 650 + L.lk.seed) + flare;
      g.globalCompositeOperation = 'lighter';
      for (const [x, y, z, r, col, str] of sp.glows) {
        const cx = bx + x * L.ps * Z, cy = by + (y * P - z) * L.ps * Z + mv.sink * dh, rr = Math.max(3, r * L.ps * 0.6) * (1 + flare);
        if (cy > by + 1 && (mv.sink > 0 || mv.dune)) continue; // eyes under the ground
        g.globalAlpha = Math.min(1, str * pulse * L.a * 0.45);
        g.drawImage(glowSprite(col), cx - rr, cy - rr, rr * 2, rr * 2);
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      // the eye pixels themselves stay bright in the dark
      g.globalAlpha = Math.min(1, L.a * pulse * 0.7);
      g.drawImage(sp.eyes || (sp.eyes = eyeLayer(sp)), dx, dy, dw, dh);
      g.globalAlpha = 1;
    }
    g.restore();
  }
  g.restore();
}
// 28 Dec: the owner's sprite-sheet monsters (lurk.js ATLAS). Same look in the dark as the voxel ones:
// the body darkened into the night (darkBody), the glowing pixels (eyes, flames) on top with a soft glow.
const ATL = new Map();
function atlasSheets(name) {
  if (ATL.has(name)) return ATL.get(name);
  const e = { body: new Image(), eyes: new Image(), ok: 0, frames: new Map() };
  e.body.onload = e.eyes.onload = () => { e.ok++; ST.dirty = true; };
  e.body.src = `assets/demo/lurk/${name}.webp`; e.eyes.src = `assets/demo/lurk/${name}_eyes.webp`;
  ATL.set(name, e);
  return e;
}
// one frame cut out of the sheet once: dark body, eye pixels, and a blurred glow of the eye pixels
function atlasFrame(name, i, z) {
  const A = ATLAS[name], e = atlasSheets(name);
  if (e.ok < 2) return null;
  const k = i + '|' + z;
  if (e.frames.has(k)) return e.frames.get(k);
  const sx = (i % A.cols) * A.fw, sy = Math.floor(i / A.cols) * A.fh;
  const cut = (img) => { const c = document.createElement('canvas'); c.width = A.fw; c.height = A.fh; c.getContext('2d').drawImage(img, sx, sy, A.fw, A.fh, 0, 0, A.fw, A.fh); return c; };
  // 30 Dec (user): the drawn ones stood out from the map: same colours, only darker and a bit less saturated (2 steps, the 2nd 20% more)
  // (darkBody soft), eyes and glow a little dimmer
  const raw = cut(e.body), eyes0 = cut(e.eyes), eyes = document.createElement('canvas'); eyes.width = A.fw; eyes.height = A.fh;
  { const ex = eyes.getContext('2d'); ex.filter = 'saturate(0.85) brightness(0.85)'; ex.drawImage(eyes0, 0, 0); ex.filter = 'none'; }
  // the drawn sheets are brighter than the voxel monsters: bring each one to the same mean brightness first
  const LUM = A.L || { aDrake: 56, aGhost: 115, aPumpkin: 79, aRiftmaw: 50, aSmallSpider: 71, aSpider: 55, aYeti: 107 }[name] || 60;
  const rx = raw.getContext('2d'), tmp = document.createElement('canvas'); tmp.width = A.fw; tmp.height = A.fh;
  tmp.getContext('2d').drawImage(raw, 0, 0); rx.clearRect(0, 0, A.fw, A.fh); rx.filter = `brightness(${Math.min(1, 62 / LUM).toFixed(2)})`; rx.drawImage(tmp, 0, 0); rx.filter = 'none';
  const pad = 12, glow = document.createElement('canvas'); glow.width = A.fw + pad * 2; glow.height = A.fh + pad * 2;
  const gx = glow.getContext('2d'); gx.filter = 'blur(5px)'; gx.drawImage(eyes, pad, pad); gx.drawImage(eyes, pad, pad);
  const f = { body: darkBody({ cv: raw }, z, 1), eyes, glow, pad };
  e.frames.set(k, f);
  return f;
}
// where each loop starts in the sheet: the loops follow each other in the order of A.n
const atlasBase = (A, mode) => { let b = 0; for (const m in A.n) { if (m === mode) return b; b += A.n[m]; } return 0; };
// 30 Dec: the Sandworm goes along under the ground (only the spikes and the sand show), comes out at the other end,
// stays up a while (and spits once), goes back in, and the next time it goes the other way.
function wormState(A, seed, t) {
  const C = 18 + (seed % 5) * 2, u = t + seed * 2.3, k = Math.floor(u / C), tt = u - k * C, dir = k % 2 ? -1 : 1;
  const tb = C * 0.42, te = tb + 1.2, td = C - 1.2, ts = (te + td) / 2 - 0.6, f5 = (x) => Math.max(0, Math.min(5, Math.floor(x * 5)));
  const loop = (m, x) => atlasBase(A, m) + Math.floor(x * 5) % A.n[m];
  let fr, x;
  if (tt < tb) { fr = loop('w', tt); x = -dir + 2 * dir * (tt / tb); }
  else { x = dir; fr = tt < te ? atlasBase(A, 'e') + f5(tt - tb) : tt >= td ? atlasBase(A, 'e') + 5 - f5(tt - td) : tt >= ts && tt < ts + 1.2 ? atlasBase(A, 'a') + f5(tt - ts) : loop('i', tt); }
  return { fr, x, flip: dir > 0, mode: 'w' };
}
function drawAtlasLurk(g, L, name, an, now) {
  const A = ATLAS[name], t = now / 1000;
  let fr, mode, mv, flip;
  if (A.worm) {
    const w = wormState(A, L.lk.seed, t);
    fr = w.fr; mode = w.mode; flip = w.flip; mv = { x: w.x * 20 * L.ps, y: 0 };
  } else {
    const st = A.n.s || A.n.i ? lurkState(an, L.lk.seed, t) : { mode: 'w', walkT: t };
    mode = A.n[st.mode] ? st.mode : st.mode === 's' && A.n.i ? 'i' : 'w'; // 2 Jan: the Original_Horror ones never sleep: idle / magic instead
    fr = atlasBase(A, mode) + Math.floor((t * 5 + L.lk.seed * 3.7) % A.n[mode]); // 5 pictures a second (28 Dec: was 10, too fast)
    mv = lurkMove(name, L, st.walkT * 1000);
    // the ones that walk left and right turn around at each end; the others look one way or the other
    flip = an.axis === 'x' ? mv.flip !== (A.face < 0) : (L.lk.seed & 1) === 1;
  }
  const f = atlasFrame(name, fr, L.lk.z) || L.lk.af;
  if (!f) return;
  L.lk.af = f;
  const k = (A.m * 16 * L.ps) / A.fh; // 16 art px = 1 m
  const bx = L.x + mv.x, by = L.y + mv.y;
  const dx = -A.ox * k, dy = -A.oy * k, dw = A.fw * k, dh = A.fh * k;
  g.save(); g.translate(Math.round(bx), Math.round(by)); if (flip) g.scale(-1, 1);
  g.imageSmoothingEnabled = k < 1;
  g.globalAlpha = 0.8 * L.a; g.drawImage(f.body, dx, dy, dw, dh);
  const bl = (t + L.lk.seed * 0.71) % 4.7;
  if (mode !== 's' && !(bl < 0.14)) {
    const flare = Math.max(0, Math.sin(t * 0.9 + L.lk.seed * 2.3)) ** 12 * 0.6;
    const pulse = (0.72 + 0.28 * Math.sin(now / 650 + L.lk.seed) + flare) * (A.gl || 1); // gl: own glow strength (Ghost 15% less, user 30 Dec)
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, L.a * pulse * 0.42);
    g.drawImage(f.glow, dx - f.pad * k, dy - f.pad * k, f.glow.width * k, f.glow.height * k);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, L.a * pulse * 0.6);
    g.drawImage(f.eyes, dx, dy, dw, dh);
  }
  // 2 Jan: the horse's head is its own layer: it drifts a little next to the body, on its own rhythm
  const hf = A.head && (atlasFrame(A.head, fr, L.lk.z) || L.lk.hf);
  if (hf) {
    L.lk.hf = hf;
    const hx = Math.sin(t * 0.7 + L.lk.seed) * 0.35 * 16 * L.ps, hy = Math.sin(t * 1.1 + L.lk.seed * 2) * 0.2 * 16 * L.ps;
    g.globalAlpha = 0.8 * L.a; g.drawImage(hf.body, dx + hx, dy + hy, dw, dh);
    if (mode !== 's' && !(bl < 0.14)) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, L.a * 0.4); g.drawImage(hf.glow, dx + hx - hf.pad * k, dy + hy - hf.pad * k, hf.glow.width * k, hf.glow.height * k); g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, L.a * 0.6); g.drawImage(hf.eyes, dx + hx, dy + hy, dw, dh); }
  }
  g.restore();
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}
// 2 Jan: an Original_Cute monster in the light: its own colours (only a touch less saturated, and darker in the
// purple cave zone so it sits in the ground), a soft shadow under it. Same walk / stop / nap day as the fog ones.
const CUTE_FX = { 1: 'saturate(0.9)', 2: 'saturate(0.88) brightness(0.97)', 3: 'saturate(0.85) brightness(0.86)' };
function cuteFrame(name, i, z) {
  const A = ORIG_CUTE[name];
  let e = ATL.get(name);
  if (!e) { e = { body: new Image(), ok: 0, frames: new Map() }; e.body.onload = () => { e.ok = 2; ST.dirty = true; }; e.body.src = `assets/demo/lurk/${name}.webp`; ATL.set(name, e); }
  if (e.ok < 2) return null;
  const key = i + '|' + z;
  if (e.frames.has(key)) return e.frames.get(key);
  const c = document.createElement('canvas'); c.width = A.fw; c.height = A.fh;
  const x = c.getContext('2d'); x.filter = CUTE_FX[z] || CUTE_FX[1];
  x.drawImage(e.body, (i % A.cols) * A.fw, Math.floor(i / A.cols) * A.fh, A.fw, A.fh, 0, 0, A.fw, A.fh);
  e.frames.set(key, c);
  return c;
}
function drawCute(g, C, now) {
  const name = C.lk.name, A = ORIG_CUTE[name], an = LURK_ANIM[name] || {}, t = now / 1000;
  if (!A) return;
  const st = lurkState(an, C.lk.seed, t), mode = A.n[st.mode] ? st.mode : 'w';
  const fr = atlasBase(A, mode) + Math.floor((t * 5 + C.lk.seed * 3.7) % A.n[mode]);
  const f = cuteFrame(name, fr, C.lk.z) || C.lk.cf;
  if (!f) return;
  C.lk.cf = f;
  const L = { lk: { seed: C.lk.seed }, ps: C.ps }, mv = lurkMove(name, L, st.walkT * 1000);
  const k = (A.m * 16 * C.ps) / A.fh, bx = C.x + mv.x, by = C.y + mv.y;
  g.save(); g.translate(Math.round(bx), Math.round(by)); if (mv.flip) g.scale(-1, 1);
  g.fillStyle = 'rgba(10, 16, 10, 0.28)'; g.beginPath(); g.ellipse(0, 0, A.fw * k * 0.3, A.fw * k * 0.09, 0, 0, 7); g.fill();
  g.imageSmoothingEnabled = k < 1;
  g.drawImage(f, -A.ox * k, -A.oy * k, A.fw * k, A.fh * k);
  g.restore();
}
// 28 Dec: each monster has its own day: it walks (or does its thing), stops and looks around, then falls asleep,
// and starts again. The ones that fly or float never sleep. walkT = the time spent walking, so a monster that
// stops stays where it stopped.
function lurkState(an, seed, t) {
  if (an.awake) return { mode: 'w', walkT: t };
  const C = 26 + (seed % 7) * 2, k = Math.floor((t + seed * 3.1) / C), p = ((t + seed * 3.1) % C) / C;
  const W = 0.45, I = 0.72, walkT = k * W * C + Math.min(p, W) * C;
  return { mode: p < W ? 'w' : p < I ? 'i' : 's', walkT };
}
// 27 Dec: on top of the baked loop (legs, wave, sway), some monsters also move around their tile:
// the ones standing sideways walk left and right (turning around at each end), worms and tentacles dig into the ground
// and come out again (a mound of earth shows where they are), the others stay about where they are.
const BURROW = new Set(['caveWorm', 'tentaclePit']);
function lurkMove(name, L, now) {
  const s = L.lk.seed, ps = L.ps, t = now / 1000, an = LURK_ANIM[name] || {};
  const out = { x: 0, y: 0, sink: 0, dune: 0, flip: false };
  if (BURROW.has(name)) {
    const P = 10, p = ((t + s * 0.37) % P) / P, ease = (u) => u * u * (3 - 2 * u);
    // 0-.18 comes out, .18-.55 up, .55-.73 goes in, .73-1 under (only the mound, which moves a little)
    out.sink = p < 0.18 ? 1 - ease(p / 0.18) : p < 0.55 ? 0 : p < 0.73 ? ease((p - 0.55) / 0.18) : 1;
    out.dune = p < 0.18 ? 1 - p / 0.18 * 0.5 : p < 0.55 ? 0.5 : p < 0.73 ? 0.5 + (p - 0.55) / 0.18 * 0.5 : 1;
    out.x = p > 0.73 ? Math.sin(((p - 0.73) / 0.27) * Math.PI) * 6 * ps : 0; // the mound travels while it is under
  } else if (an.axis === 'x') {
    // walks across its tile and back: speed matches the legs (about one body step per loop), a short pause at each end
    const range = 16, T = 2 * range / (an.t === 'slither' ? 5 : 7) + 3, p = ((t + s * 1.3) % T) / T;
    const go = (u) => Math.min(1, Math.max(0, u));
    const u = p < 0.5 ? go((p - 0.06) / 0.38) : 1 - go((p - 0.56) / 0.38);
    out.x = (u * 2 - 1) * range * ps;
    out.flip = p >= 0.5;
  } else if (an.t === 'legs' || an.t === 'spider') {
    out.y = Math.sin(t * 0.4 + s) * 3 * ps; out.x = Math.sin(t * 0.23 + s * 2) * 4 * ps;
  } else if (an.t === 'fly') out.x = Math.sin(t * 0.5 + s) * 6 * ps;
  return out;
}
// only the very bright pixels of a sprite (the eyes), so they can be drawn again above the dark shape
function eyeLayer(sp) {
  const c = document.createElement('canvas'); c.width = sp.cv.width; c.height = sp.cv.height;
  const g = c.getContext('2d'); g.drawImage(sp.cv, 0, 0);
  const id = g.getImageData(0, 0, c.width, c.height), d = id.data;
  const keep = new Set(); for (const r of EYE_RAMPS) for (const c of r) keep.add((c[0] << 16) | (c[1] << 8) | c[2]); // only the eye colours
  for (let i = 0; i < d.length; i += 4) if (!keep.has((d[i] << 16) | (d[i + 1] << 8) | d[i + 2])) d[i + 3] = 0;
  g.putImageData(id, 0, 0);
  return c;
}

// ---- called by game.js after every board render (Demo Test map only) ----
export function decorate(b, S, tokens, rerender) {
  ST.on = true; ST.S = S; ST.board = b; ST.tokens = tokens || []; ST.rerender = rerender;
  ST.cam = S.cam === 'iso' ? 'iso' : 'top'; // the 45° tilt itself is set by game.js (View menu, every map)
  if (ST.game !== S) { ST.game = S; ST.tiles.clear(); ST.ver = 0; }
  const wrap = b.parentNode;
  wrap.classList.add('demo');
  b.classList.add('demo');
  ensureUI(wrap);
  setSun(S.sun !== false);
  setFog(!!S.fog);
  if (ST.fogShape !== (S.fogShape === 'circle' ? 'circle' : 'square')) { ST.fogShape = S.fogShape === 'circle' ? 'circle' : 'square'; ST.dirty = true; }
  b.classList.toggle('demo-iso', ST.cam === 'iso');
  // new tiles: pick a theme, queue the ground; then lay out objects of every tile whose neighbours changed
  const now = performance.now();
  let changed = false;
  for (const [k, cell] of S.board) {
    if (!cell || cell.special === 'plaza' || ST.tiles.has(k)) continue;
    const [r, c] = parseK(k);
    const t = { k, cell, zone: cell.zone || 1, theme: null, objs: null, sig: '', born: now, first: true };
    t.theme = themeFor(k, cell);
    ST.tiles.set(k, t);
    ST.queue.unshift({ type: 'ground', k, r, c, cell });
    changed = true;
  }
  for (const [k, t] of ST.tiles) {
    if (!S.board.has(k)) { ST.tiles.delete(k); changed = true; continue; }
    const sig = tileSig(k, t);
    if (sig === t.sig) continue;
    const old = new Set((t.objs || []).map((o) => `${o.key}@${o.x.toFixed(1)},${o.y.toFixed(1)}`));
    const oldBorn = new Map((t.objs || []).map((o) => [`${o.key}@${o.x.toFixed(1)},${o.y.toFixed(1)}`, o.born]));
    t.objs = layoutTile(k, t);
    for (const o of t.objs) { const id = `${o.key}@${o.x.toFixed(1)},${o.y.toFixed(1)}`; o.born = old.has(id) ? oldBorn.get(id) : (t.first ? now + Math.random() * 250 : now); }
    t.lastBorn = Math.max(...t.objs.map((o) => o.born), 0); ST.lastBorn = Math.max(ST.lastBorn || 0, t.lastBorn);
    t.first = false; t.sig = sig; t.fxDirty = true; t.comp = {}; changed = true; lightNeighbours(k);
    for (const o of t.objs) { if (ST.cam === 'top') getSprite(o.key, 'top'); getSprite(o.key, 'iso'); } // iso sprites also give the shadows
  }
  if (changed) ST.ver = (ST.ver || 0) + 1;
  // where each cell sits inside the board (layout pixels, before the 45° tilt)
  ST.cells.clear(); ST.cellEls.clear();
  const sz = S.curSz;
  for (const el of b.querySelectorAll('.cell[data-k]')) {
    const k = el.dataset.k;
    const t = ST.tiles.get(k);
    if (!t) continue;
    const [r, c] = parseK(k);
    ST.cells.set(k, { x: c * sz, y: r * sz, w: sz, r });
    ST.cellEls.set(k, el);
    setCellImg(t);
  }
  ST.dirty = true;
  if (!ST.raf) ST.raf = requestAnimationFrame(frame);
}

// Any other map: hide the Demo Test layer and buttons.
export function off() {
  if (!ST.on) return;
  ST.on = false;
  const wrap = document.getElementById('board-wrap');
  wrap.classList.remove('demo');
  for (const id of ['demo-layer', 'demo-fog']) { const e = $id(id); if (e) e.remove(); }
  const b = document.getElementById('board');
  if (b) b.classList.remove('demo', 'demo-iso');
}

// For tests: how much is cached and waiting.
export function stats() { return { tiles: ST.tiles.size, sprites: ST.sprites.size, queue: ST.queue.length }; }
export const __lurkFn = (n, s, f = 0, m = 'w') => (a) => lurkBuild(a, n, s, f, m); // for the test sheet
// for tests: put a given fog monster on a tile
// for tests: put a given cute monster on a tile (it shows when the tile is next to the hero)
export const __setCute = (k, name, seed = 7) => { const t = ST.tiles.get(k); if (t) { t.cute = { name, x: 64, y: 90, seed, rank: 0, z: t.zone || 1 }; ST.dirty = true; } };
export const __setLurk = (k, name, seed = 7) => { const t = ST.tiles.get(k); if (t) { t.lurk = { key: `lurk:${name}:${seed % 3}`, x: 64, y: 96, seed, z: t.zone || 1 }; ST.dirty = true; } };
