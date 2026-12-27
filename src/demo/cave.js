// DEMO TEST (27 Dec 2026): more props for the crystal caves: dead miners, mining tools, ore, a camp of the old mine.
// Same voxel API as vox.js: a.emit(x, y, z, ramp, light), a.lit(normal), a.glow(x, y, z, radius, [r, g, b], strength).
import { H3, hx, norm } from './vox.js';

const R = {
  bone: ['#4e4a52', '#7d7882', '#aaa4ac', '#d2ccd0', '#eeeae8'].map(hx),
  wood: ['#24170f', '#3d2818', '#5a3c22', '#7b552f', '#9c703f'].map(hx),
  iron: ['#15151c', '#2b2b36', '#454655', '#676a7a', '#9396a6', '#c2c6d2'].map(hx),
  rock: ['#1a1726', '#2a2540', '#3c3557', '#51486c', '#685d82', '#8277a0'].map(hx),
  rope: ['#3a2a14', '#5e4422', '#866434', '#ad874c', '#d0ac6c'].map(hx),
  cloth: ['#1e1a2a', '#2e2840', '#433a58', '#5a4f72'].map(hx),
  red: ['#3a0808', '#6e1212', '#a81e1e', '#d83a2a', '#ff7a52'].map(hx),
  flame: ['#7a2a06', '#d8661a', '#ffa848', '#ffe0a0', '#ffffff'].map(hx),
  ruby: ['#2a0610', '#5c0c22', '#9a163a', '#d8325a', '#ff7a9a', '#ffd0dc'].map(hx),
  emerald: ['#04261a', '#0a4a30', '#127a4c', '#22b06a', '#62e09a', '#c4ffdc'].map(hx),
  gold: ['#3a2606', '#6e4a0a', '#a8760e', '#e0aa22', '#ffd65a', '#fff2b0'].map(hx),
  water: ['#0e1a2e', '#1a2e4a', '#2a4668'].map(hx),
};
const box = (a, x0, y0, z0, x1, y1, z1, ramp, v = 0.45, st = 0.7) => {
  for (let x = x0; x <= x1; x += st) for (let y = y0; y <= y1; y += st) for (let z = z0; z <= z1; z += st) {
    const edge = x - x0 < st || x1 - x < st || y - y0 < st || y1 - y < st || z - z0 < st || z1 - z < st;
    if (!edge) continue;
    const n = z1 - z < st ? [0, 0, 1] : x - x0 < st ? [-1, 0, 0] : x1 - x < st ? [1, 0, 0] : y - y0 < st ? [0, -1, 0] : [0, 1, 0];
    a.emit(x, y, z, ramp, a.lit(n) * 0.6 + v * 0.4);
  }
};
const line = (a, x0, y0, z0, x1, y1, z1, ramp, v = 0.45, r = 0) => {
  const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0) || 1;
  for (let u = 0; u <= L; u += 0.6) {
    const t = u / L, X = x0 + (x1 - x0) * t, Y = y0 + (y1 - y0) * t, Z = z0 + (z1 - z0) * t;
    a.emit(X, Y, Z, ramp, v);
    if (r) for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) a.emit(X + dx, Y + dy, Z, ramp, v - 0.1);
  }
};
const ball = (a, cx, cy, cz, r, ramp, s = 0, rough = 0.1, shell = 0.55) => {
  for (let x = -r; x <= r; x += 0.7) for (let y = -r; y <= r; y += 0.7) for (let z = -r; z <= r; z += 0.7) {
    const d = (x * x + y * y + z * z) / (r * r);
    if (d > 1 || d < shell || cz + z < 0) continue;
    a.emit(cx + x, cy + y, cz + z, ramp, a.lit(norm([x, y, z])) + (H3(x, y, z, s) - 0.5) * rough);
  }
};
// a skull: round top, dark eye holes, a jaw
// (the voxels are 3 units big, so the skull is built big enough for two dark eye holes and a jaw to read)
function skull(a, x, y, z, s, look = 0) {
  // eye holes first: the first voxel in a cell wins
  for (const sx of [-1, 1]) a.emit(x + sx * 1.6, y + 4.2 + look, z + 4.4, R.rock, 0);
  a.emit(x, y + 4.4 + look, z + 2.2, R.rock, 0.1); // nose
  ball(a, x, y, z + 4, 4.4, R.bone, s, 0.12, 0.3);
  for (let u = -2.4; u <= 2.4; u += 0.7) for (let w = 0; w <= 1.4; w += 0.7) a.emit(x + u, y + 3.6 + look, z + w, R.bone, 0.7); // jaw
}
// a dead miner: a whole skeleton lying on the ground, the helmet rolled away, the pickaxe still by the hand
export function deadMiner(a, x, y, s) {
  // drawn on the 3-unit voxel grid: one voxel wide bones with empty voxels between them, so it reads as a skeleton
  const fl = H3(s, 1, 1) < 0.5 ? -1 : 1, E = (u, v, z, v2 = 0.6) => a.emit(x + u * fl, y + v, z, R.bone, v2);
  const L = (u0, v0, u1, v1, z = 1) => { const n = Math.max(1, Math.round(Math.hypot(u1 - u0, v1 - v0) / 3)); for (let i = 0; i <= n; i++) E(u0 + (u1 - u0) * i / n, v0 + (v1 - v0) * i / n, z); };
  skull(a, x - 18 * fl, y, 0, s);
  L(-12, 0, 6, 0, 1.5); // spine
  for (const u of [-9, -3]) for (const sv of [-1, 1]) { E(u, sv * 3, 3, 0.75); E(u, sv * 6, 1.5, 0.55); E(u + 3 * fl * 0, sv * 6, 0, 0.5); } // ribs: arches over the spine
  E(-6, 0, 4, 0.8); E(-6, 3, 3.5, 0.7); E(-6, -3, 3.5, 0.7);
  for (const sv of [-1, 1]) { E(6, sv * 3, 1.5, 0.65); } // hips
  L(-12, -6, -6, -12); L(-6, -12, 0, -15); // one arm thrown out
  L(-12, 6, -3, 9); L(-3, 9, 3, 15); // the other arm reaching for the pickaxe
  for (const sv of [-1, 1]) { L(6, sv * 3, 15, sv * 6); L(15, sv * 6, 24, sv * (7 + H3(s, sv, 3) * 5)); } // legs, apart
  for (const sv of [-1, 1]) E(26, sv * (7 + H3(s, sv, 3) * 5), 1, 0.45);
  { const X = x - 26 * fl, Y = y - 9; helmet(a, X, Y, s); }
  { pickaxe(a, x + 6 * fl, y + 20, s, 0.25 * fl); }
}
function helmet(a, x, y, s) {
  for (let u = -3.4; u <= 3.4; u += 0.7) for (let v = -3.4; v <= 3.4; v += 0.7) { const d = Math.hypot(u, v) / 3.4; if (d > 1) continue; a.emit(x + u, y + v, Math.sqrt(1 - d * d) * 3, R.iron, a.lit([u / 3.4, v / 3.4, 0.6]) + 0.1); }
  for (let ang = 0; ang < 6.28; ang += 0.3) a.emit(x + Math.cos(ang) * 4.2, y + Math.sin(ang) * 4.2, 0.4, R.iron, 0.35); // brim
  a.emit(x, y + 3.2, 2.2, R.flame, 0.5); // the old lamp, almost out
  a.glow(x, y + 3.4, 2.2, 7, [255, 150, 60], 0.35);
}
// a pickaxe lying on the ground (or leaning, when lean > 0.6)
export function pickaxe(a, x, y, s, ang = 0, lean = 0) {
  const c = Math.cos(ang), sn = Math.sin(ang), P = (u, v, z) => [x + u * c - v * sn, y + u * sn + v * c, z];
  for (let u = -9; u <= 9; u += 0.6) { const z = 0.8 + (u + 9) * lean; const [X, Y, Z] = P(u, 0, z); a.emit(X, Y, Z, R.wood, 0.45 + (u % 3 < 0.6 ? -0.1 : 0)); }
  const hz = 0.8 + 18 * lean;
  for (let v = -6; v <= 6; v += 0.6) { const bend = (v * v) / 36 * 2; const [X, Y, Z] = P(9 - bend, v, hz + 0.6); a.emit(X, Y, Z, R.iron, 0.6 + Math.abs(v) / 20); const [X2, Y2, Z2] = P(9 - bend, v, hz + 1.3); if (Math.abs(v) < 4.5) a.emit(X2, Y2, Z2, R.iron, 0.8); }
}
function shovel(a, x, y, s, ang = 0) {
  const c = Math.cos(ang), sn = Math.sin(ang), P = (u, v) => [x + u * c - v * sn, y + u * sn + v * c];
  for (let u = -10; u <= 6; u += 0.6) { const [X, Y] = P(u, 0); a.emit(X, Y, 0.8, R.wood, 0.45); }
  for (let v = -1.4; v <= 1.4; v += 0.7) { const [X, Y] = P(-10.5, v); a.emit(X, Y, 1, R.wood, 0.55); } // grip
  for (let u = 6; u <= 12; u += 0.6) for (let v = -3; v <= 3; v += 0.6) { if (Math.abs(v) > 3 - (u - 6) * 0.15 + (u > 11 ? 1 : 0)) continue; const [X, Y] = P(u, v); a.emit(X, Y, 0.7, R.iron, 0.55 + v * 0.04); }
}
// a mine cart fallen on its side, its ore spilled on the ground
export function tippedCart(a, x, y, s) {
  // lying on its side: the bottom of the cart faces -y, the open top faces +y, where the ore came out
  for (let X = -11; X <= 11; X += 0.6) for (let Z = 0; Z <= 13; Z += 0.6) for (let Y = -2; Y <= 9; Y += 0.6) {
    const sideX = Math.abs(X) > 10.4, low = Z < 0.6, top = Z > 12.4, back = Y < -1.4;
    if (!sideX && !low && !top && !back) continue;
    const rim = Y > 8.4 || (sideX && (Z < 1.4 || Z > 11.6)) || ((top || low) && Math.abs(X) > 9.8);
    const plank = ((X + 11) % 4.4) < 0.6;
    a.emit(x + X, y + Y, Z, rim ? R.iron : R.wood, rim ? 0.62 : a.lit([sideX ? Math.sign(X) : 0, back ? -1 : 0, top ? 1 : 0]) * 0.7 + 0.15 + (plank ? -0.15 : 0));
  }
  for (const wx of [-7, 7]) for (let ang = 0; ang < 6.28; ang += 0.25) for (let r = 1; r < 3.6; r += 0.7) a.emit(x + wx + Math.cos(ang) * r, y - 3.2, 7 + Math.sin(ang) * r, R.iron, r > 2.8 ? 0.55 : 0.25); // wheels in the air
  for (let i = 0; i < 26; i++) { const X = x + (H3(s, i, 1) - 0.5) * 26, Y = y + 13 + H3(s, i, 2) * 10, r = 1 + H3(s, i, 3) * 1.6; ball(a, X, Y, r * 0.6, r, H3(s, i, 4) < 0.3 ? R.gold : R.rock, s + i, 0.2, 0); }
}
// rocks with veins of ore: ruby red, emerald green, gold
export function oreVein(a, x, y, s, kind) {
  const ore = R[kind] || R.ruby, gl = kind === 'emerald' ? [60, 230, 140] : kind === 'gold' ? [255, 200, 70] : [255, 70, 110];
  const rr = 7 + H3(s, 2, 2) * 3;
  for (let u = -rr; u <= rr; u += 0.7) for (let v = -rr * 0.8; v <= rr * 0.8; v += 0.7) for (let z = 0; z <= rr; z += 0.7) {
    const d = (u * u) / (rr * rr) + (v * v) / (rr * rr * 0.64) + (z * z) / (rr * rr * 0.9) + (H3(u / 2, v / 2, z / 2, s) - 0.5) * 0.25;
    if (d > 1 || d < 0.7) continue;
    const vein = Math.abs(Math.sin(u * 0.5 + z * 0.7 + H3(s, 1, 1) * 6) + Math.sin(v * 0.6 - z * 0.4)) < 0.35;
    a.emit(x + u, y + v, z, vein ? ore : R.rock, vein ? 0.75 + H3(u, v, z, s) * 0.25 : a.lit(norm([u, v, z])) * 0.9);
  }
  for (let i = 0; i < 3; i++) { // little crystals of ore growing out of it
    const ang = H3(s, i, 5) * 6.28, X = x + Math.cos(ang) * rr * 0.7, Y = y + Math.sin(ang) * rr * 0.5, h = 3 + H3(s, i, 6) * 3;
    for (let z = 0; z < h; z += 0.6) { const w = 1.2 * (1 - z / h); for (let u = -w; u <= w; u += 0.6) a.emit(X + u, Y, rr * 0.7 + z, ore, 0.7 + z / h * 0.3); }
  }
  a.glow(x, y, rr * 0.8, rr + 6, gl, 0.4);
}
// the old miners' camp: a rack of tools, a coil of rope, a crate of dynamite, a bucket, a lantern on the ground
export function minersCamp(a, x, y, s) {
  // tool rack against a post
  for (const px of [-8, 8]) for (let z = 0; z < 18; z += 0.7) a.emit(x + px, y - 6, z, R.wood, 0.42);
  for (let u = -8; u <= 8; u += 0.6) { a.emit(x + u, y - 6, 16, R.wood, 0.5); a.emit(x + u, y - 6, 5, R.wood, 0.4); }
  for (const [tx, kind] of [[-5, 'p'], [0, 's'], [5, 'p']]) {
    for (let z = 2; z < 17; z += 0.6) a.emit(x + tx, y - 5, z, R.wood, 0.5);
    if (kind === 'p') for (let u = -3.5; u <= 3.5; u += 0.6) a.emit(x + tx + u, y - 4.4, 16.6 - Math.abs(u) * 0.35, R.iron, 0.7);
    else for (let u = -1.6; u <= 1.6; u += 0.6) for (let z = 0; z < 4; z += 0.6) a.emit(x + tx + u, y - 4.4, 1 + z, R.iron, 0.6);
  }
  // rope coil
  for (let r = 2; r <= 4.4; r += 0.8) for (let ang = 0; ang < 6.28; ang += 0.12) a.emit(x - 9 + Math.cos(ang) * r, y + 6 + Math.sin(ang) * r, 0.7 + (r - 2) * 0.3, R.rope, 0.45 + Math.sin(ang * 3) * 0.1);
  // dynamite crate: a little open box with red sticks
  box(a, x + 2, y + 2, 0, x + 10, y + 9, 5, R.wood, 0.5);
  for (let i = 0; i < 5; i++) for (let u = 0; u < 6; u += 0.6) a.emit(x + 3.5 + u, y + 3.2 + i * 1.3, 5.6, R.red, 0.6 + (u > 5 ? 0.3 : 0));
  line(a, x + 9.5, y + 5.8, 6, x + 13, y + 9, 1, R.rope, 0.6); // fuse
  // bucket
  for (let ang = 0; ang < 6.28; ang += 0.3) for (let z = 0; z < 5; z += 0.7) a.emit(x + 12 + Math.cos(ang) * 2.6, y - 1 + Math.sin(ang) * 2.6, z, R.iron, a.lit([Math.cos(ang), Math.sin(ang), 0]) * 0.7 + 0.1);
  for (let u = -2; u <= 2; u += 0.7) for (let v = -2; v <= 2; v += 0.7) if (u * u + v * v < 4) a.emit(x + 12 + u, y - 1 + v, 3.6, R.water, 0.6);
  // lantern on the ground, still burning
  box(a, x - 3, y + 10, 0, x, y + 13, 4, R.iron, 0.4);
  a.emit(x - 1.5, y + 11.5, 2, R.flame, 0.95); a.emit(x - 1.5, y + 11.5, 2.7, R.flame, 0.85);
  a.glow(x - 1.5, y + 11.5, 3, 16, [255, 160, 70], 0.75);
}
// a support beam that broke, with a skull under the rocks
export function cavein(a, x, y, s) {
  for (let i = 0; i < 9; i++) { const X = x + (H3(s, i, 1) - 0.5) * 18, Y = y + (H3(s, i, 2) - 0.5) * 12, r = 2.4 + H3(s, i, 3) * 3.4; ball(a, X, Y, r * 0.55, r, R.rock, s + i, 0.25, 0.3); }
  line(a, x - 14, y - 4, 0, x + 6, y + 2, 9, R.wood, 0.45, 0.8); // the broken beam leaning on the rocks
  line(a, x + 8, y - 6, 0, x + 14, y - 3, 2, R.wood, 0.35, 0.6);
  skull(a, x + 10, y + 7, 0, s, 0.5);
  for (const sv of [-1, 1]) line(a, x + 6, y + 8 + sv, 0.6, x + 2, y + 10 + sv * 2, 0.6, R.bone, 0.5); // an arm under the rocks
}
