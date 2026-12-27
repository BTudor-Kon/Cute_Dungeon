// DEMO TEST (27 Dec 2026): monsters that lurk in the fog of war (Demo Test map only).
// They are only seen in the dark, outside what the hero can see: dark shapes with glowing eyes.
// Each builder draws one monster around (0, 0) with the same voxel API as vox.js (emit / lit / glow).
import { H3, hx, norm } from './vox.js';

const R = {
  fur: ['#1c120d', '#33211a', '#4d3324', '#6a4630', '#85593b', '#a3724b'].map(hx), // bear
  snake: ['#0e1f12', '#173320', '#22492b', '#2f6136', '#437c42', '#62995a'].map(hx),
  yeti: ['#5b6684', '#7d89a8', '#a2adc8', '#c5cfe2', '#e3e9f4', '#f8fbff'].map(hx),
  wolf: ['#24262f', '#3a3d4a', '#525665', '#6d7282', '#8d92a2', '#b1b5c3'].map(hx),
  wraith: ['#22304a', '#34496b', '#4c6890', '#6b8db5', '#94b6d8', '#c4dcf0'].map(hx),
  coal: ['#07060a', '#110f17', '#1b1824', '#282436', '#3a344c'].map(hx),
  rock: ['#1a1726', '#2a2540', '#3c3557', '#51486c', '#685d82', '#8277a0'].map(hx),
  worm: ['#2a1218', '#4a2028', '#6e323a', '#93474c', '#b46364', '#d38a86'].map(hx),
  slime: ['#06261c', '#0b4a33', '#12704b', '#1f9a62', '#3fc27e', '#86e8a8'].map(hx),
  cap: ['#2e0e0e', '#561a16', '#7e2a1f', '#a23e28', '#c25a36', '#de7f4c'].map(hx),
  stem: ['#3d3550', '#6a6084', '#9d93b5', '#cfc6e0', '#efe9f7'].map(hx),
  deer: ['#2a1a10', '#46301c', '#664628', '#865e36', '#a77a48'].map(hx),
  flowerW: ['#6a6a86', '#a3a3bd', '#d2d2e2', '#f2f2fa', '#ffffff'].map(hx),
  cloth: ['#2a1a2a', '#4a2a3a', '#6a3a4a', '#8a5060'].map(hx),
  iron: ['#15151c', '#2b2b36', '#454655', '#676a7a', '#9396a6'].map(hx),
  leaf: ['#0d1c14', '#15301f', '#1e452a', '#2a5c35'].map(hx),
  vine: ['#0a2c5a', '#1150a0', '#1d7fd6', '#43b4f5', '#9ee2ff', '#ffffff'].map(hx),
  cry: ['#0b1e3c', '#103f6e', '#1574a6', '#25aed5', '#5fdcf0', '#b5f6ff'].map(hx),
  // eyes: bright ramps, used with v close to 1
  eyeY: ['#5a2206', '#d8661a', '#ff9a48', '#ffd2a0'].map(hx), // Halloween orange (was bright yellow)
  eyeR: ['#801010', '#ff3a2a', '#ffb0a0', '#ffffff'].map(hx),
  eyeB: ['#103080', '#3aa0ff', '#b0e4ff', '#ffffff'].map(hx),
  eyeP: ['#501080', '#c050ff', '#f0c0ff', '#ffffff'].map(hx),
  eyeG: ['#106030', '#40ff90', '#c0ffd8', '#ffffff'].map(hx),
};
export const EYE_RAMPS = new Set();
const GLOW = { eyeY: [255, 120, 30], eyeR: [255, 60, 40], eyeB: [70, 170, 255], eyeP: [200, 90, 255], eyeG: [80, 255, 150] };

// round blob (only the outside shell), with a little noise so fur and rock look rough
function blob(a, cx, cy, cz, rx, ry, rz, ramp, s = 0, rough = 0.12, light = 0) {
  const st = 0.7;
  for (let x = -rx; x <= rx; x += st) for (let y = -ry; y <= ry; y += st) for (let z = -rz; z <= rz; z += st) {
    const d = (x * x) / (rx * rx) + (y * y) / (ry * ry) + (z * z) / (rz * rz);
    if (d > 1 || d < 0.62) continue;
    if (cz + z < 0) continue;
    const n = norm([x / rx, y / ry, z / rz]);
    a.emit(cx + x, cy + y, cz + z, ramp, a.lit(n) + light + (H3(x / 2, y / 2, z / 2, s) - 0.5) * rough);
  }
}
// a thin line of voxels (legs, tails, tendrils)
function line(a, x0, y0, z0, x1, y1, z1, ramp, v = 0.4, r = 0) {
  const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0) || 1;
  for (let u = 0; u <= L; u += 0.6) {
    const t = u / L, X = x0 + (x1 - x0) * t, Y = y0 + (y1 - y0) * t, Z = z0 + (z1 - z0) * t;
    a.emit(X, Y, Z, ramp, v);
    if (r) for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) a.emit(X + dx, Y + dy, Z, ramp, v - 0.08);
  }
}
// a pair of glowing eyes looking at the viewer (front = +y)
function eyes(a, x, y, z, gap, col, size = 1, str = 0.7) {
  for (const sx of [-1, 1]) eye(a, x + sx * gap, y, z, col, size, str);
}
function eye(a, x, y, z, col, size = 1, str = 0.7) {
  // one small voxel per eye (bigger eyes looked like yellow blocks floating in the air)
  a.emit(x, y, z, R[col], 0.3);
  a.glow(x, y, z, 3 + size * 2, GLOW[col], str * 0.5);
}

// ---------- Forest (zone 1) ----------
// little mushrooms with eyes
function eyeShrooms(a, s) {
  const spots = [[-12, -2, 9], [3, 3, 7], [14, -4, 11]];
  spots.forEach(([x, y, h], i) => {
    for (let z = 0; z < h; z += 0.6) for (let ang = 0; ang < 6.28; ang += 0.6) a.emit(x + Math.cos(ang) * 2.2, y + Math.sin(ang) * 2.2, z, R.stem, 0.35);
    const r = 5 + h * 0.2;
    for (let u = -r; u <= r; u += 0.6) for (let v = -r; v <= r; v += 0.6) { const d = Math.hypot(u, v) / r; if (d > 1) continue; a.emit(x + u, y + v, h + Math.sqrt(1 - d * d) * r * 0.55, R.cap, a.lit(norm([u / r, v / r, 1])) + (H3(u / 2 | 0, v / 2 | 0, s + i) > 0.8 ? 0.3 : 0)); }
    eyes(a, x, y + 2.6, h * 0.55, 1.9, 'eyeY', 0.6, 0.4);
  });
}
// blue eyes and blue threads that look like they are eating an animal (a deer lying on the ground)
function blueFeeder(a, s) {
  blob(a, 4, 6, 4, 11, 5, 4.5, R.deer, s); // the deer
  blob(a, 16, 7, 6, 3.5, 3, 3, R.deer, s + 1);
  for (const lx of [-3, 7]) line(a, lx, 9, 2, lx + 3, 14, 0.5, R.deer, 0.35);
  blob(a, -10, -4, 10, 8, 7, 10, R.coal, s + 2, 0.08); // the dark thing
  eyes(a, -10, 3, 15, 2.4, 'eyeB', 1.1, 0.8);
  eye(a, -10, 3.2, 10, 'eyeB', 0.8, 0.5);
  for (let i = 0; i < 9; i++) { // threads
    let x = -8 + (H3(s, i, 1) - 0.5) * 6, y = -2 + (H3(s, i, 2) - 0.5) * 4, z = 6 + H3(s, i, 3) * 8;
    const tx = -2 + H3(s, i, 4) * 20, ty = 4 + H3(s, i, 5) * 5;
    for (let t = 0; t <= 1; t += 0.04) {
      const X = x + (tx - x) * t, Y = y + (ty - y) * t, Z = z * (1 - t) + 4 * t + Math.sin(t * Math.PI) * 6 + Math.sin(t * 12 + i) * 1.2;
      a.emit(X, Y, Z, R.vine, 0.75 + Math.sin(t * 9 + i) * 0.15);
    }
  }
  a.glow(2, 4, 6, 30, [60, 160, 255], 0.45);
}
function bear(a, s) {
  blob(a, 0, 0, 12, 14, 9, 11, R.fur, s, 0.2);
  blob(a, 0, 9, 18, 6.5, 5.5, 6, R.fur, s + 1, 0.2); // head
  for (const sx of [-1, 1]) blob(a, sx * 4.6, 7.5, 24, 1.8, 1.4, 1.8, R.fur, s + 2); // ears
  blob(a, 0, 14, 16, 2.6, 2, 2, R.fur, s + 3, 0.1, 0.15); // nose
  for (const [lx, ly] of [[-8, -4], [8, -4], [-8, 5], [8, 5]]) blob(a, lx, ly, 3, 3.2, 3.2, 3.5, R.fur, s + 4);
  eyes(a, 0, 14.2, 20, 2.6, 'eyeY', 0.8, 0.55);
}
function snake(a, s) {
  for (let t = 0; t < 6.28 * 1.6; t += 0.08) { // coiled body
    const rr = 10 - t * 0.6, X = Math.cos(t) * rr, Y = Math.sin(t) * rr * 0.8, Z = 2 + t * 0.4;
    for (let ang = 0; ang < 6.28; ang += 0.9) a.emit(X + Math.cos(ang) * 1.8, Y, Z + Math.sin(ang) * 1.8, R.snake, a.lit([Math.cos(ang), 0, Math.sin(ang)]) + ((t * 5 | 0) % 3 ? 0 : 0.12));
  }
  for (let z = 6; z < 20; z += 0.6) for (let ang = 0; ang < 6.28; ang += 0.9) a.emit(Math.cos(ang) * 1.9, 2 + (z - 6) * 0.15, z + Math.sin(ang) * 0.5, R.snake, 0.4);
  blob(a, 0, 4.5, 21, 3.6, 4.2, 2.6, R.snake, s);
  eyes(a, 0, 8.4, 22, 1.8, 'eyeY', 0.7, 0.5);
  line(a, 0, 8.6, 20, 0, 11, 19.5, R.eyeR, 0.6);
}
// a bush full of eyes
function bushEyes(a, s) {
  for (let i = 0; i < 6; i++) { const ang = H3(s, i, 1) * 6.28, rr = H3(s, i, 2) * 8; blob(a, Math.cos(ang) * rr, Math.sin(ang) * rr * 0.7, 7 + H3(s, i, 3) * 4, 7, 6, 6, R.leaf, s + i, 0.2); }
  for (const [ex, ez] of [[-9, 6], [6, 13], [9, 5]]) eyes(a, ex, 9, ez, 1.9, 'eyeY', 0.6, 0.35);
}

// ---------- Snowy Mountain (zone 2) ----------
// a spider with very long legs, standing over the trees like a guard
function longSpider(a, s) {
  const bz = 76; // x1.6 when drawn: about 120, above the pines
  blob(a, 0, 0, bz, 6, 5, 4.5, R.wolf, s, 0.15);
  blob(a, 0, 6, bz - 1, 3.5, 3, 3, R.wolf, s + 1, 0.15);
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1, k = i % 4, ang = (-0.9 + k * 0.6);
    const kx = side * (12 + k * 1.5), ky = Math.sin(ang) * 15, kz = bz + 11 + H3(s, i, 1) * 4; // knee high above the body
    const fx = side * (24 + H3(s, i, 2) * 6), fy = Math.sin(ang) * 26;
    line(a, side * 4, (k - 1.5) * 2.5, bz, kx, ky, kz, R.wolf, 0.3, 0.8);
    line(a, kx, ky, kz, fx, fy, 0, R.wolf, 0.25, 0.6);
  }
  for (const [ex, ez] of [[-1.4, 1], [1.4, 1], [-2.6, -0.4], [2.6, -0.4], [0, 2]]) eye(a, ex * 0.8, 9, bz + ez * 0.8, 'eyeR', 0.55, 0.55);
}
function yeti(a, s) {
  blob(a, 0, 0, 16, 10, 8, 15, R.yeti, s, 0.22);
  blob(a, 0, 3, 32, 6.5, 6, 6, R.yeti, s + 1, 0.22);
  for (const sx of [-1, 1]) { blob(a, sx * 11, 3, 16, 3.5, 3.5, 10, R.yeti, s + 2, 0.2); blob(a, sx * 5, 0, 3, 4, 4, 4, R.yeti, s + 3); }
  blob(a, 0, 8.4, 31, 3.6, 0.8, 2.8, R.wraith, s + 4, 0.05);
  eyes(a, 0, 9.2, 33, 2.3, 'eyeB', 0.8, 0.6);
}
function iceWraith(a, s) {
  for (let z = 4; z < 34; z += 0.7) { // the robe floats above the ground and gets thinner at the bottom
    const t = (z - 4) / 30, r = 3 + Math.sin(t * Math.PI * 0.9) * 8;
    for (let ang = 0; ang < 6.28; ang += 0.5 / Math.max(1, r)) { const wav = z < 9 ? Math.sin(ang * 5 + s) * 2 : 0; a.emit(Math.cos(ang) * r, Math.sin(ang) * r * 0.8, z + wav, R.wraith, a.lit([Math.cos(ang), Math.sin(ang), 0.3]) + 0.1); }
  }
  blob(a, 0, 1, 36, 5.5, 5, 5, R.wraith, s, 0.05);
  blob(a, 0, 4.2, 36, 3.6, 1.2, 3.6, R.coal, s + 1, 0.02); // hood, dark inside
  eyes(a, 0, 5.6, 36.5, 1.6, 'eyeB', 0.7, 0.75);
  a.glow(0, 0, 20, 34, [120, 190, 255], 0.35);
}
function frostWolves(a, s) {
  for (let w = 0; w < 2; w++) {
    const x = w ? 12 : -10, y = w ? -4 : 3;
    blob(a, x, y, 9, 10, 4.5, 5, R.wolf, s + w, 0.2);
    blob(a, x + 1, y + 7, 12, 4, 4, 4, R.wolf, s + w + 3, 0.2);
    blob(a, x + 1, y + 11, 11, 2, 2.4, 1.8, R.wolf, s + w + 5);
    for (const ex of [-2.4, 2.4]) blob(a, x + 1 + ex, y + 6, 16.5, 1, 1, 2, R.wolf, s + w + 7);
    for (const [lx, ly] of [[-6, -2], [6, -2], [-6, 2], [6, 2]]) line(a, x + lx, y + ly, 6, x + lx, y + ly, 0, R.wolf, 0.35, 0.7);
    line(a, x - 10, y, 10, x - 16, y - 2, 6, R.wolf, 0.45, 0.8);
    eyes(a, x + 1, y + 10.5, 13.5, 1.8, 'eyeB', 0.6, 0.5);
  }
}

// ---------- Crystal Cave (zone 3) ----------
function caveSpider(a, s) {
  blob(a, 0, -3, 7, 10, 9, 6, R.coal, s, 0.1);
  blob(a, 0, 8, 6, 6, 5, 4.5, R.coal, s + 1, 0.1);
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1, k = i % 4, ang = -0.9 + k * 0.6;
    const kx = side * 14, ky = Math.sin(ang) * 12 + 3, kz = 14;
    line(a, side * 4, (k - 1.5) * 3, 7, kx, ky, kz, R.coal, 0.35, 0.7);
    line(a, kx, ky, kz, side * 22, Math.sin(ang) * 20 + 3, 0, R.coal, 0.3, 0.6);
  }
  for (const [ex, ez, sz] of [[-2, 8, 0.9], [2, 8, 0.9], [-4, 6.6, 0.6], [4, 6.6, 0.6], [-1, 5.6, 0.5], [1, 5.6, 0.5]]) eye(a, ex, 12.6, ez, 'eyeP', sz, 0.5);
}
function crystalGolem(a, s) {
  blob(a, 0, 0, 18, 11, 8, 12, R.rock, s, 0.25);
  blob(a, 0, 4, 33, 6, 5, 5, R.rock, s + 1, 0.25);
  for (const sx of [-1, 1]) { blob(a, sx * 13, 3, 16, 4, 4, 9, R.rock, s + 2, 0.25); blob(a, sx * 6, 0, 4, 4.5, 4.5, 4.5, R.rock, s + 3, 0.2); }
  for (let i = 0; i < 5; i++) { const x = (H3(s, i, 1) - 0.5) * 16, y = -4 + H3(s, i, 2) * 4, h = 8 + H3(s, i, 3) * 10; for (let z = 0; z < h; z += 0.7) { const r = 2.2 * (1 - z / h) + 0.3; for (let ang = 0; ang < 6.28; ang += 0.8) a.emit(x + Math.cos(ang) * r, y + Math.sin(ang) * r, 26 + z, R.cry, 0.55 + z / h * 0.4); } }
  for (let u = -2.5; u <= 2.5; u += 0.6) for (let w = -2.5; w <= 2.5; w += 0.6) if (u * u + w * w < 6.5) a.emit(u, 8.2, 20 + w, R.cry, 0.95);
  a.glow(0, 8, 20, 18, [80, 220, 255], 0.55);
  eyes(a, 0, 9, 34, 2.2, 'eyeB', 0.75, 0.6);
}
function caveWorm(a, s) {
  for (let t = 0; t <= 1; t += 0.012) { // comes out of the ground and bends over
    const X = -14 + t * 22, Z = Math.sin(t * Math.PI * 0.85) * 30, Y = Math.sin(t * 4) * 2;
    const r = 6 - t * 1.5, ring = (t * 40 | 0) % 3 === 0;
    for (let ang = 0; ang < 6.28; ang += 0.5 / r) { const nx = Math.cos(ang), nz = Math.sin(ang); if (Z + nz * r < 0) continue; a.emit(X, Y + nx * r, Z + nz * r, R.worm, a.lit([0, nx, nz]) + (ring ? -0.12 : 0.04)); }
  }
  for (let u = -3; u <= 3; u += 0.6) for (let w = -3; w <= 3; w += 0.6) if (u * u + w * w < 9) a.emit(8.5, 1 + u, 14 + w, R.eyeR, 0.55 + (u * u + w * w < 3 ? 0.35 : 0)); // mouth
  a.glow(8.5, 1, 14, 16, [255, 80, 50], 0.5);
  for (const sx of [-1, 1]) eye(a, 6, 5.6 + sx * 0, 20 + sx * 0.01, 'eyeR', 0.6, 0.3);
}
function bats(a, s) {
  for (let i = 0; i < 4; i++) {
    const x = (H3(s, i, 1) - 0.5) * 28, y = (H3(s, i, 2) - 0.5) * 14, z = 22 + H3(s, i, 3) * 18, wf = H3(s, i, 4) > 0.5 ? 1 : 0.4;
    blob(a, x, y, z, 2.2, 2, 2.6, R.coal, s + i, 0.05);
    for (const sx of [-1, 1]) for (let u = 1; u < 9; u += 0.6) for (let w = 0; w < 4 - u * 0.35; w += 0.6) a.emit(x + sx * (2 + u), y, z + w * wf - u * 0.25 * (1 - wf) + Math.sin(u) * 0.6, R.coal, 0.3 + w * 0.04);
    eyes(a, x, y + 2, z + 0.8, 0.9, 'eyeR', 0.45, 0.35);
  }
}
function slime(a, s) {
  for (let x = -11; x <= 11; x += 0.7) for (let y = -8; y <= 8; y += 0.7) {
    const d = Math.hypot(x / 11, y / 8); if (d > 1) continue;
    const zt = Math.sqrt(1 - d * d) * 12 * (1 + (H3(x / 3 | 0, y / 3 | 0, s) - 0.5) * 0.15);
    for (let z = Math.max(0, zt - 2); z <= zt; z += 0.7) a.emit(x, y, z, R.slime, a.lit(norm([x / 11, y / 8, zt / 12])) + 0.15);
  }
  eyes(a, 0, 6.8, 8, 2.8, 'eyeG', 1.2, 0.55);
  a.glow(0, 0, 4, 26, [70, 230, 140], 0.4);
}


// ---------- the scarier ones (27 Dec, second batch) ----------
// tall thin shadow with long arms and claws (forest)
function shadowStalker(a, s) {
  for (const sx of [-1, 1]) line(a, sx * 2.5, 0, 0, sx * 2.2, 0, 26, R.coal, 0.3, 0.9); // legs
  blob(a, 0, 0, 33, 4.5, 3, 9, R.coal, s, 0.1); // body
  blob(a, 0, 1, 46, 3.6, 3.4, 4.4, R.coal, s + 1, 0.08); // head
  for (const sx of [-1, 1]) { // long arms down to the ground, claws
    line(a, sx * 4.5, 0, 40, sx * 9, 3, 22, R.coal, 0.3, 0.7);
    line(a, sx * 9, 3, 22, sx * 11, 6, 6, R.coal, 0.3, 0.6);
    for (const c of [-1.5, 0, 1.5]) line(a, sx * 11, 6, 6, sx * (12 + c * 0.5), 8.5 + c, 1, R.wolf, 0.35);
  }
  eyes(a, 0, 4.6, 47, 1.3, 'eyeR', 0.6, 0.6);
}
// hunched werewolf (forest)
function werewolf(a, s) {
  blob(a, 0, -2, 16, 8, 6, 11, R.wolf, s, 0.25);
  blob(a, 0, 5, 25, 5.5, 6, 5, R.wolf, s + 1, 0.25); // head forward
  blob(a, 0, 11, 23, 2.8, 3.5, 2.2, R.wolf, s + 2); // snout
  for (const sx of [-1, 1]) { blob(a, sx * 3.5, 4, 31, 1.2, 1, 2.6, R.wolf, s + 3); line(a, sx * 7, 2, 22, sx * 10, 8, 6, R.wolf, 0.3, 0.9); line(a, sx * 4, -2, 8, sx * 5, -1, 0, R.wolf, 0.3, 1); }
  line(a, -1.5, 13.8, 22, -1.5, 14, 20.5, R.flowerW, 0.7); line(a, 1.5, 13.8, 22, 1.5, 14, 20.5, R.flowerW, 0.7); // fangs
  eyes(a, 0, 10.4, 26.5, 2.2, 'eyeY', 0.6, 0.6);
}
// skeletal wendigo with antlers (mountain)
function wendigo(a, s) {
  for (const sx of [-1, 1]) line(a, sx * 3, 0, 0, sx * 2.5, 0, 24, R.yeti, 0.5, 0.8);
  for (let z = 24; z < 42; z += 2.4) for (let u = -5; u <= 5; u += 0.6) a.emit(u, 0.5, z, R.yeti, 0.45 + (Math.abs(u) < 1 ? 0.15 : 0)); // ribs
  blob(a, 0, 2, 47, 3.8, 4.2, 4.6, R.yeti, s, 0.1, 0.1); // skull
  for (const sx of [-1, 1]) {
    line(a, sx * 2, 1, 50, sx * 8, 0, 62, R.deer, 0.45, 0.5); line(a, sx * 6, 0, 58, sx * 12, 1, 60, R.deer, 0.45); line(a, sx * 8, 0, 62, sx * 9, 2, 69, R.deer, 0.45);
    line(a, sx * 5, 0, 41, sx * 8, 3, 24, R.yeti, 0.45, 0.6); line(a, sx * 8, 3, 24, sx * 9, 6, 12, R.yeti, 0.45, 0.5);
  }
  eyes(a, 0, 6.2, 48, 1.5, 'eyeR', 0.6, 0.7);
}
// tentacles coming out of a black pit, with many eyes (cave)
function tentaclePit(a, s) {
  a.noShadow(() => { for (let u = -14; u <= 14; u += 0.7) for (let v = -9; v <= 9; v += 0.7) if ((u * u) / 196 + (v * v) / 81 < 1) a.emit(u, v, 0.3, R.coal, 0.05); });
  for (let i = 0; i < 6; i++) {
    const ang = i / 6 * 6.28 + H3(s, i, 1), bx = Math.cos(ang) * 7, by = Math.sin(ang) * 4.5, h = 18 + H3(s, i, 2) * 16, bend = (H3(s, i, 3) - 0.5) * 16;
    for (let z = 0; z < h; z += 0.6) { const t = z / h, r = 2.6 * (1 - t) + 0.5, X = bx + bend * t * t, Y = by + Math.sin(t * 5 + i) * 2; for (let q = 0; q < 6.28; q += 0.9) a.emit(X + Math.cos(q) * r, Y + Math.sin(q) * r, z, R.worm, 0.3 + (Math.sin(q) > 0 ? 0.1 : 0)); }
  }
  for (const [ex, ez] of [[-5, 4], [0, 7], [5, 3], [-2, 11], [3, 13]]) eye(a, ex, 5, ez, 'eyeP', 0.8, 0.45);
}


// ---------- third batch (27 Dec) ----------
// a pack of dark wolves (forest)
function darkWolves(a, s) {
  for (let w = 0; w < 3; w++) {
    const x = [-14, 2, 15][w], y = [4, -4, 5][w];
    blob(a, x, y, 8, 9, 4, 4.5, R.coal, s + w, 0.15);
    blob(a, x + 1, y + 6, 11, 3.6, 3.6, 3.6, R.coal, s + w + 3, 0.15);
    blob(a, x + 1, y + 9.5, 10, 1.8, 2.2, 1.6, R.coal, s + w + 5);
    for (const ex of [-2, 2]) blob(a, x + 1 + ex, y + 5, 15, 0.9, 0.9, 1.8, R.coal, s + w + 7);
    for (const [lx, ly] of [[-5, -2], [5, -2], [-5, 2], [5, 2]]) line(a, x + lx, y + ly, 5, x + lx, y + ly, 0, R.coal, 0.3, 0.6);
    eyes(a, x + 1, y + 9.4, 12.5, 1.5, 'eyeY', 0.5, 0.5);
  }
}
// a huge toad with a wide mouth (forest)
function toad(a, s) {
  blob(a, 0, 0, 9, 13, 10, 9, R.snake, s, 0.25);
  for (const sx of [-1, 1]) { blob(a, sx * 6, 6, 16, 3, 3, 3, R.snake, s + 1); blob(a, sx * 12, 5, 3, 4, 5, 3, R.snake, s + 2); }
  for (let u = -9; u <= 9; u += 0.6) a.emit(u, 9.6, 8 - Math.abs(u) * 0.12, R.coal, 0.1); // the mouth line
  eyes(a, 0, 8.8, 17, 6, 'eyeY', 0.6, 0.5);
}
// a mountain troll with a club
function troll(a, s) {
  for (const sx of [-1, 1]) blob(a, sx * 5, 0, 6, 4, 4, 7, R.wolf, s + 1, 0.25);
  blob(a, 0, 0, 22, 12, 9, 11, R.wolf, s, 0.3);
  blob(a, 0, 5, 34, 5, 5, 5, R.wolf, s + 2, 0.3);
  blob(a, -13, 2, 20, 4, 4, 10, R.wolf, s + 3, 0.25);
  blob(a, 13, 4, 16, 4, 4, 10, R.wolf, s + 4, 0.25);
  line(a, 15, 7, 8, 20, 10, 30, R.deer, 0.35, 1.2); blob(a, 20, 10, 31, 3.5, 3.5, 4.5, R.deer, s + 5, 0.2); // club
  eyes(a, 0, 9.6, 35, 1.8, 'eyeR', 0.6, 0.5);
}
// a ghoul, bent forward, long arms (cave)
function ghoul(a, s) {
  for (const sx of [-1, 1]) line(a, sx * 3, -2, 0, sx * 3, -1, 13, R.yeti, 0.25, 0.8);
  blob(a, 0, 1, 19, 6, 5, 7, R.yeti, s, 0.15, -0.2);
  blob(a, 0, 7, 24, 3.6, 3.6, 3.6, R.yeti, s + 1, 0.1, -0.2);
  for (const sx of [-1, 1]) { line(a, sx * 6, 3, 22, sx * 9, 8, 10, R.yeti, 0.25, 0.6); line(a, sx * 9, 8, 10, sx * 10, 11, 2, R.yeti, 0.25, 0.5); }
  eyes(a, 0, 10.4, 25, 1.4, 'eyeG', 0.5, 0.5);
}
// a chest that is alive: teeth and an eye (cave)
function mimic(a, s) {
  for (let u = -9; u <= 9; u += 0.7) for (let v = -6; v <= 6; v += 0.7) for (let z = 0; z <= 9; z += 0.7) {
    const edge = Math.abs(u) > 8.3 || Math.abs(v) > 5.3 || z < 0.7 || z > 8.3; if (!edge) continue;
    a.emit(u, v, z, R.deer, a.lit([u / 9, v / 6, 0.3]) + ((u + 9) % 6 < 0.8 ? -0.15 : 0));
  }
  for (let u = -9; u <= 9; u += 0.7) for (let v = -6; v <= 6; v += 0.7) a.emit(u, v - 4, 16 + v * 0.6, R.deer, 0.5); // open lid
  for (let u = -8; u <= 8; u += 2.4) { a.emit(u, 6.4, 9.6, R.flowerW, 0.8); a.emit(u + 1.2, 6.4, 12, R.flowerW, 0.8); } // teeth
  eye(a, 0, 3, 12.5, 'eyeR', 1, 0.6);
}


// ---------- fourth batch (27 Dec): monsters from folklore ----------
// an old tree with a face (forest)
function evilTree(a, s) {
  // a dead, twisted tree: black bark, a hollow screaming face, claw branches and finger roots
  for (let z = 0; z < 34; z += 0.7) {
    const bend = Math.sin(z * 0.12 + s) * 2.5, r = 5.5 - z * 0.08 + (z < 5 ? (5 - z) * 0.5 : 0);
    for (let ang = 0; ang < 6.28; ang += 0.4 / r) {
      const nx = Math.cos(ang), ny = Math.sin(ang), groove = Math.sin(ang * 7 + z * 0.3) > 0.6 ? -0.15 : 0;
      if (ny > 0.55 && z > 13 && z < 25 && Math.abs(nx) < 0.45) continue; // the hollow mouth
      a.emit(bend + nx * r, ny * r, z, R.coal, a.lit([nx, ny, 0]) + groove + 0.05);
    }
  }
  for (let z = 13; z < 25; z += 0.7) for (let u = -2.2; u <= 2.2; u += 0.7) a.emit(Math.sin(z * 0.12 + s) * 2.5 + u, 2.5, z, R.coal, 0.0); // dark inside of the mouth
  for (let i = 0; i < 6; i++) { // claw branches
    const ang = i * 1.05 + H3(s, i, 1), L = 10 + H3(s, i, 2) * 9, z0 = 24 + i * 1.6;
    const ex = Math.cos(ang) * L, ey = Math.sin(ang) * L * 0.6, ez = z0 + 6 + H3(s, i, 3) * 8;
    tail(a, 0, 0, z0, [[ex * 0.5, ey * 0.5, z0 + 4], [ex, ey, ez], [ex * 1.15, ey * 1.15, ez - 4]], R.coal, 0.9);
    for (const f of [-1, 1]) line(a, ex, ey, ez, ex + f * 2.5, ey + 1, ez + 3, R.coal, 0.3);
  }
  for (let i = 0; i < 6; i++) { const ang = i * 1.05 + 0.4; tail(a, Math.cos(ang) * 4, Math.sin(ang) * 4, 2, [[Math.cos(ang) * 9, Math.sin(ang) * 7, 1], [Math.cos(ang) * 13, Math.sin(ang) * 9, 0]], R.coal, 0.9); } // finger roots
  eyes(a, Math.sin(27 * 0.12 + s) * 2.5, 5.2, 27, 2, 'eyeR', 0.5, 0.6);
}
function giantBoar(a, s) {
  blob(a, 0, 0, 9, 13, 7, 7, R.fur, s, 0.25);
  blob(a, 0, 9, 9, 5, 5, 5, R.fur, s + 1, 0.25);
  for (let z = 10; z < 15; z += 0.6) a.emit(0, -3 + (z - 10) * 0.2, z + 2, R.coal, 0.2); // bristles
  for (const sx of [-1, 1]) { line(a, sx * 2.5, 13, 7, sx * 4.5, 15, 11, R.flowerW, 0.8); for (const ly of [-4, 5]) line(a, sx * 5, ly, 4, sx * 5, ly, 0, R.fur, 0.3, 0.8); }
  eyes(a, 0, 12.5, 11, 2.2, 'eyeR', 0.5, 0.5);
}
// strigoi: a pale figure floating in a dark cloak (Romanian folklore)
function strigoi(a, s) {
  for (let z = 5; z < 30; z += 0.7) { const t = (z - 5) / 25, r = 7 - t * 3.5; for (let ang = 0; ang < 6.28; ang += 0.5 / r) { const nx = Math.cos(ang), ny = Math.sin(ang); a.emit(nx * r, ny * r * 0.8, z + (z < 8 ? Math.sin(ang * 6) * 1.5 : 0), R.coal, a.lit([nx, ny, 0.2]) + 0.1); } }
  blob(a, 0, 1, 33, 3.6, 3.4, 4, R.yeti, s, 0.05, -0.15); // pale face
  for (const sx of [-1, 1]) line(a, sx * 5, 2, 26, sx * 9, 6, 20, R.yeti, 0.35, 0.5); // pale hands
  line(a, -0.8, 4.4, 30.5, -0.8, 4.6, 29, R.flowerW, 0.8); line(a, 0.8, 4.4, 30.5, 0.8, 4.6, 29, R.flowerW, 0.8); // fangs
  eyes(a, 0, 4.2, 34, 1.4, 'eyeR', 0.5, 0.6);
}
function goblins(a, s) {
  for (let g = 0; g < 3; g++) {
    const x = [-12, 0, 12][g], y = [2, -3, 3][g];
    for (const sx of [-1, 1]) line(a, x + sx * 1.6, y, 0, x + sx * 1.6, y, 6, R.snake, 0.3, 0.6);
    blob(a, x, y, 9, 3.4, 2.6, 3.6, R.cloth || R.deer, s + g, 0.2);
    blob(a, x, y + 1, 15, 3, 2.8, 3, R.snake, s + g + 3, 0.15);
    for (const sx of [-1, 1]) line(a, x + sx * 2.5, y + 1, 16, x + sx * 6, y + 0.5, 18, R.snake, 0.4, 0.4); // long ears
    line(a, x + 4, y + 1, 9, x + 6, y + 2, 17, R.iron || R.wolf, 0.6); // spear
    eyes(a, x, y + 3.6, 15.5, 1.1, 'eyeY', 0.4, 0.4);
  }
}
// harpy: half bird, sits on a rock (mountain)
function harpy(a, s) {
  blob(a, 0, 0, 4, 9, 7, 4, R.wolf, s, 0.3); // rock
  blob(a, 0, 0, 13, 3.6, 3, 5, R.yeti, s + 1, 0.2, -0.15);
  blob(a, 0, 1, 20, 2.8, 2.6, 3, R.yeti, s + 2, 0.1, -0.15);
  for (const sx of [-1, 1]) for (let u = 1; u < 13; u += 0.6) for (let w = 0; w < 8 - u * 0.5; w += 0.7) a.emit(sx * (3 + u), -1, 12 + w + u * 0.55, R.wraith, 0.3 + w * 0.03); // wings up
  for (let z = 15; z < 23; z += 0.7) a.emit((H3(z, s, 1) - 0.5) * 4, -2.5, z, R.coal, 0.2); // hair
  eyes(a, 0, 3.6, 21, 1.1, 'eyeY', 0.4, 0.5);
}
function iceGolem(a, s) {
  for (const sx of [-1, 1]) blob(a, sx * 5, 0, 6, 4, 4, 7, R.wraith, s, 0.3, 0.05);
  blob(a, 0, 0, 22, 11, 8, 10, R.wraith, s + 1, 0.35, 0.05);
  blob(a, 0, 3, 34, 5, 4.5, 4.5, R.wraith, s + 2, 0.3, 0.05);
  for (const sx of [-1, 1]) blob(a, sx * 13, 2, 18, 4, 4, 11, R.wraith, s + 3, 0.3, 0.05);
  for (let i = 0; i < 6; i++) { const x = (H3(s, i, 1) - 0.5) * 18, h = 5 + H3(s, i, 2) * 7; for (let z = 0; z < h; z += 0.7) a.emit(x, -4, 30 + z, R.yeti, 0.6 + z / h * 0.3); }
  eyes(a, 0, 7.6, 35, 2, 'eyeB', 0.5, 0.55);
}
// banshee: a pale floating woman with long hair
function banshee(a, s) {
  for (let z = 6; z < 30; z += 0.7) { const t = (z - 6) / 24, r = 6.5 - t * 3; for (let ang = 0; ang < 6.28; ang += 0.5 / r) { const nx = Math.cos(ang), ny = Math.sin(ang); a.emit(nx * r, ny * r * 0.8, z + (z < 10 ? Math.sin(ang * 5 + s) * 2 : 0), R.wraith, a.lit([nx, ny, 0.2]) + 0.15); } }
  blob(a, 0, 1, 33, 3.4, 3.2, 3.8, R.yeti, s, 0.05, 0.05);
  for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.9; line(a, x, -2, 36, x * 1.6, -4, 16 + H3(s, i, 1) * 6, R.yeti, 0.55); } // long hair
  for (let u = -1.2; u <= 1.2; u += 0.6) a.emit(u, 4.2, 30.5, R.coal, 0.05); // open mouth
  eyes(a, 0, 4.2, 33.5, 1.3, 'eyeB', 0.5, 0.65);
}
function snowSerpent(a, s) {
  for (let t = 0; t < 6.28 * 2; t += 0.07) { const rr = 14 - t * 0.7, X = Math.cos(t) * rr, Y = Math.sin(t) * rr * 0.8, Z = 3 + t * 0.6; for (let ang = 0; ang < 6.28; ang += 0.7) a.emit(X + Math.cos(ang) * 3, Y, Z + Math.sin(ang) * 3, R.yeti, a.lit([Math.cos(ang), 0, Math.sin(ang)]) + ((t * 4 | 0) % 2 ? 0 : -0.1)); }
  for (let z = 12; z < 30; z += 0.6) for (let ang = 0; ang < 6.28; ang += 0.8) a.emit(Math.cos(ang) * 2.8, 3 + (z - 12) * 0.2, z + Math.sin(ang) * 0.6, R.yeti, 0.5);
  blob(a, 0, 7, 31, 4.5, 5.5, 3.4, R.yeti, s, 0.1);
  eyes(a, 0, 12, 32, 2.4, 'eyeB', 0.5, 0.55);
}
// gargoyle: a winged stone beast on a pillar (cave)
function gargoyle(a, s) {
  for (let z = 0; z < 14; z += 0.7) for (let u = -5; u <= 5; u += 0.7) { a.emit(u, 5, z, R.rock, 0.45); a.emit(u, -5, z, R.rock, 0.3); a.emit(5, u, z, R.rock, 0.25); a.emit(-5, u, z, R.rock, 0.5); }
  blob(a, 0, 0, 20, 4.5, 4, 5.5, R.rock, s, 0.3);
  blob(a, 0, 3, 27, 3.2, 3.2, 3, R.rock, s + 1, 0.3);
  for (const sx of [-1, 1]) { for (let u = 1; u < 11; u += 0.6) for (let w = 0; w < 9 - u * 0.6; w += 0.7) a.emit(sx * (3 + u), -3, 20 + w + u * 0.3, R.rock, 0.25 + w * 0.03); line(a, sx * 1.5, 2, 29, sx * 3, 1, 33, R.rock, 0.5); } // wings + horns
  eyes(a, 0, 6, 27.5, 1.3, 'eyeR', 0.5, 0.55);
}
function scorpion(a, s) {
  blob(a, 0, 0, 5, 7, 10, 4, R.coal, s, 0.15);
  for (let t = 0; t <= 1; t += 0.03) { const Y = -9 - Math.sin(t * 2.4) * 8, Z = 5 + Math.sin(t * Math.PI * 0.9) * 22; blob(a, 0, Y, Z, 2.2 - t, 2.2 - t, 2.2 - t, R.coal, s + 2, 0.05); }
  line(a, 0, -4, 24, 0, 1, 22, R.eyeR, 0.3); // the glowing sting
  for (const sx of [-1, 1]) { line(a, sx * 6, 6, 5, sx * 10, 13, 6, R.coal, 0.3, 0.8); blob(a, sx * 10, 15, 6, 2.6, 3, 2, R.coal, s + 3); for (let k = 0; k < 3; k++) line(a, sx * 6, -3 + k * 3.5, 4, sx * 12, -4 + k * 4, 0, R.coal, 0.3, 0.5); }
  eyes(a, 0, 9.4, 7, 1.1, 'eyeR', 0.4, 0.4);
}
function ratSwarm(a, s) {
  for (let i = 0; i < 9; i++) {
    const x = (H3(s, i, 1) - 0.5) * 30, y = (H3(s, i, 2) - 0.5) * 18;
    blob(a, x, y, 2.4, 3.6, 2, 2.2, R.coal, s + i, 0.1);
    line(a, x - 3.6, y, 1, x - 8, y + (H3(s, i, 3) - 0.5) * 4, 0.5, R.worm, 0.4);
    eye(a, x + 3.4, y + 1.4, 3.4, 'eyeR', 0.3, 0.3);
  }
}
function skeletonKnight(a, s) {
  for (const sx of [-1, 1]) line(a, sx * 2.5, 0, 0, sx * 2.5, 0, 14, R.yeti, 0.45, 0.6);
  blob(a, 0, 0, 20, 5.5, 4, 6.5, R.iron || R.wolf, s, 0.15); // old armour
  blob(a, 0, 1, 30, 3.4, 3.4, 3.8, R.yeti, s + 1, 0.05);
  for (const sx of [-1, 1]) line(a, sx * 5.5, 0, 24, sx * 7, 3, 14, R.yeti, 0.45, 0.5);
  line(a, 7, 4, 14, 8, 6, 34, R.wolf, 0.7, 0.4); for (let u = -2.5; u <= 2.5; u += 0.6) a.emit(7 + u, 5, 17, R.wolf, 0.6); // sword
  for (let u = -4; u <= 4; u += 0.7) for (let w = 12; w <= 24; w += 0.7) if (u * u / 16 + (w - 18) * (w - 18) / 36 < 1) a.emit(-8, 2 + u * 0.3, w, R.deer, 0.4); // shield
  eyes(a, 0, 4.2, 30.5, 1.3, 'eyeB', 0.5, 0.6);
}


// ---------- fifth batch (27 Dec): four-legged beasts and big ground snakes ----------
// these are built head toward +y, then turned to stand sideways so the four legs show
function side(fn, dir = 1) {
  return (a, s) => fn({
    emit: (x, y, z, r, v) => a.emit(y * dir, -x * dir, z, r, v),
    glow: (x, y, z, ...rest) => a.glow(y * dir, -x * dir, z, ...rest),
    lit: (n) => a.lit([n[1] * dir, -n[0] * dir, n[2]]),
  }, s);
}
// body along y (head at +y). legs: [x, y] pairs, from hip height down to the ground
function quad(a, s, o) {
  const { x = 0, y = 0, z, len, w, h, ramp, legs = 0.6, spread = 0 } = o;
  blob(a, x, y, z, w, len, h, ramp, s, 0.2);
  for (const [lx, ly] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const hx = x + lx * w * 0.6, hy = y + ly * len * 0.6;
    line(a, hx, hy, z - h * 0.3, hx + lx * spread, hy + ly * 1, 0, ramp, 0.3, legs);
  }
}
function tail(a, x, y, z, pts, ramp, r = 1.2) {
  let px = x, py = y, pz = z;
  for (const [nx, ny, nz] of pts) { line(a, px, py, pz, nx, ny, nz, ramp, 0.3, r); px = nx; py = ny; pz = nz; r *= 0.75; }
}
// skinwalker: a starved, too-long creature on four bony legs with a pale skull face
function skinwalker(a, s) {
  blob(a, 0, 0, 17, 3.6, 9, 3.4, R.coal, s, 0.25);
  for (let i = -6; i <= 6; i += 2) a.emit((H3(s, i, 1) - 0.5) * 2, i, 20.6, R.yeti, 0.15); // spine bumps
  for (const [lx, ly] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const hx = lx * 2.6, hy = ly * 6;
    line(a, hx, hy, 15, hx + lx * 3.5, hy + ly * 2, 9, R.coal, 0.3, 0.5); // bent upper leg
    line(a, hx + lx * 3.5, hy + ly * 2, 9, hx + lx * 3, hy + ly * 3.5, 0, R.coal, 0.3, 0.4);
  }
  line(a, 0, 8, 18, 0, 13, 22, R.coal, 0.3, 0.8); // long neck
  blob(a, 0, 15, 22, 2.4, 3.6, 2.2, R.yeti, s + 1, 0.05, -0.2); // skull
  for (const sx of [-1, 1]) tail(a, sx * 1.2, 14, 24, [[sx * 4, 12, 29], [sx * 6, 13, 32]], R.yeti, 0.5); // little antlers
  eyes(a, 0, 17.4, 22.6, 1.1, 'eyeY', 0.4, 0.45);
}
function giantLizard(a, s) {
  blob(a, 0, 0, 5, 5, 11, 3.6, R.snake, s, 0.2);
  blob(a, 0, 13, 5, 3.4, 4.5, 2.6, R.snake, s + 1, 0.15);
  for (const [lx, ly] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { line(a, lx * 4, ly * 6, 5, lx * 9, ly * 7, 3, R.snake, 0.3, 0.6); line(a, lx * 9, ly * 7, 3, lx * 9.5, ly * 8, 0, R.snake, 0.3, 0.5); }
  tail(a, 0, -10, 4, [[3, -17, 2], [-2, -23, 1], [2, -28, 0.6]], R.snake, 2.2);
  for (let i = -8; i <= 10; i += 1.4) a.emit(0, i, 9 + Math.sin(i) * 0.3, R.coal, 0.2); // dark ridge
  eyes(a, 0, 15.5, 7, 2.4, 'eyeY', 0.4, 0.45);
}
// a huge serpent sliding over the ground in an S
function groundSerpent(a, s) {
  for (let t = 0; t <= 1; t += 0.008) {
    const Y = -24 + t * 44, X = Math.sin(t * 9) * 9 * (1 - t * 0.4), r = 3.2 - Math.abs(t - 0.55) * 2.2;
    for (let ang = 0; ang < 6.28; ang += 0.6) { const c = Math.cos(ang), sn = Math.sin(ang); a.emit(X + c * r, Y, r + sn * r, R.snake, a.lit([c, 0, sn]) + ((t * 60 | 0) % 3 ? 0 : -0.12)); }
  }
  blob(a, Math.sin(9) * 5.4, 22, 4.5, 3.6, 4.6, 2.6, R.snake, s, 0.1);
  eyes(a, Math.sin(9) * 5.4, 25, 6, 2, 'eyeY', 0.4, 0.5);
}
// griffin: lion body, eagle head and big wings
function griffin(a, s) {
  quad(a, s, { z: 10, len: 9, w: 5, h: 5, ramp: R.deer, legs: 0.8 });
  blob(a, 0, 9, 16, 3.6, 3.6, 4.5, R.yeti, s + 1, 0.15, -0.1); // feathered chest
  blob(a, 0, 11, 22, 3, 3.4, 3, R.yeti, s + 2, 0.1, -0.1);
  line(a, 0, 14, 22, 0, 16.5, 20, R.eyeY, 0.1, 0.5); // beak (dark)
  for (const sx of [-1, 1]) for (let u = 0; u < 16; u += 0.6) for (let w = 0; w < 11 - u * 0.5; w += 0.7) a.emit(sx * (4 + w * 0.15), 4 - u * 0.9 - w * 0.5, 15 + u * 0.9 + w * 0.4, R.wraith, 0.25 + w * 0.03 + (sx > 0 ? 0.1 : 0)); // wings raised up and back
  tail(a, 0, -9, 10, [[0, -14, 12], [1, -17, 16]], R.deer, 0.8);
  eyes(a, 0, 13.6, 23.5, 1.4, 'eyeY', 0.4, 0.5);
}
// chimera: a lion with a goat head on its back and a snake for a tail
function chimera(a, s) {
  quad(a, s, { z: 9, len: 9, w: 5.5, h: 5, ramp: R.fur, legs: 0.8 });
  blob(a, 0, 10, 14, 5, 4, 5, R.coal, s + 1, 0.3); // dark mane
  blob(a, 0, 12, 14, 3, 3, 3, R.fur, s + 2, 0.15);
  eyes(a, 0, 14.8, 15, 1.5, 'eyeY', 0.4, 0.5);
  line(a, 0, 1, 13, 0, 3, 20, R.wolf, 0.3, 0.8); blob(a, 0, 4, 21, 2, 2.8, 2, R.wolf, s + 3, 0.1); // goat neck + head
  for (const sx of [-1, 1]) tail(a, sx, 3, 23, [[sx * 3, 1, 26], [sx * 4, 3, 28]], R.flowerW, 0.4); // goat horns
  eyes(a, 0, 6.6, 21.4, 1, 'eyeR', 0.3, 0.4);
  tail(a, 0, -9, 9, [[0, -15, 12], [3, -18, 17], [1, -16, 21]], R.snake, 1.2);
  blob(a, 1, -15, 22, 1.6, 2.2, 1.4, R.snake, s + 4); eye(a, 1, -13, 22.6, 'eyeY', 0.3, 0.35);
}
// hydra: a heavy body with five long necks (cave)
function hydra(a, s) {
  blob(a, 0, -2, 8, 10, 9, 7, R.snake, s, 0.25);
  for (const [lx, ly] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) line(a, lx * 7, ly * 5, 4, lx * 8, ly * 6, 0, R.snake, 0.3, 1.2);
  tail(a, 0, -10, 6, [[2, -17, 3], [-2, -22, 1]], R.snake, 2);
  for (let n = 0; n < 5; n++) {
    const ang = -1 + n * 0.5, hx = Math.sin(ang) * 15, hy = 4 + Math.cos(ang) * 4, hz = 26 + (n % 2 ? 4 : 0) + (n === 2 ? 7 : 0);
    tail(a, Math.sin(ang) * 4, 3, 12, [[hx * 0.5, hy - 1, hz - 9], [hx, hy, hz]], R.snake, 1.8);
    blob(a, hx, hy + 2, hz, 1.8, 3, 1.6, R.snake, s + n);
    eyes(a, hx, hy + 3.4, hz + 0.9, 0.9, 'eyeY', 0.3, 0.4);
  }
}
// basilisk: a crowned king lizard with a stone-grey hide
function basilisk(a, s) {
  blob(a, 0, 0, 6, 5.5, 10, 4, R.rock, s, 0.2);
  blob(a, 0, 12, 8, 3.4, 4.5, 3, R.rock, s + 1, 0.15);
  for (const [lx, ly] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { line(a, lx * 4.5, ly * 5.5, 6, lx * 9, ly * 6.5, 3, R.rock, 0.3, 0.7); line(a, lx * 9, ly * 6.5, 3, lx * 9.5, ly * 7.5, 0, R.rock, 0.3, 0.6); }
  tail(a, 0, -9, 5, [[-3, -16, 3], [2, -22, 1.5], [-1, -27, 1]], R.rock, 2.2);
  for (let i = -2; i <= 2; i++) line(a, i * 1.1, 11, 11, i * 1.4, 10.5, 14 + (2 - Math.abs(i)) * 1.5, R.cry, 0.3); // crystal crown
  for (let i = -8; i <= 8; i += 2) line(a, 0, i, 10, 0, i, 12.5, R.rock, 0.5); // spines
  eyes(a, 0, 15.4, 9.4, 2, 'eyeG', 0.4, 0.5);
}

// zone -> list of [name, builder]
for (const k of ['eyeY', 'eyeR', 'eyeB', 'eyeP', 'eyeG']) EYE_RAMPS.add(R[k]);
export const LURKERS = {
  1: [['eyeShrooms', eyeShrooms], ['blueFeeder', blueFeeder], ['bear', bear], ['snake', snake], ['shadowStalker', shadowStalker], ['werewolf', werewolf], ['darkWolves', darkWolves], ['toad', toad], ['evilTree', evilTree], ['giantBoar', giantBoar], ['strigoi', strigoi], ['goblins', goblins], ['skinwalker', side(skinwalker)], ['giantLizard', side(giantLizard)], ['groundSerpent', side(groundSerpent)]],
  2: [['longSpider', longSpider], ['yeti', yeti], ['iceWraith', iceWraith], ['frostWolves', frostWolves], ['wendigo', wendigo], ['troll', troll], ['harpy', harpy], ['iceGolem', iceGolem], ['banshee', banshee], ['snowSerpent', snowSerpent], ['griffin', side(griffin)], ['chimera', side(chimera)]],
  3: [['crystalGolem', crystalGolem], ['caveWorm', caveWorm], ['bats', bats], ['slime', slime], ['tentaclePit', tentaclePit], ['ghoul', ghoul], ['mimic', mimic], ['gargoyle', gargoyle], ['scorpion', scorpion], ['ratSwarm', ratSwarm], ['skeletonKnight', skeletonKnight], ['hydra', hydra], ['basilisk', side(basilisk)]],
};
export const LURK_BY_NAME = Object.fromEntries(Object.values(LURKERS).flat());

// How big each monster is, as a factor of its builder size (1 = about its builder height x 0.1 m).
// Small ones 1.5-3 m, big ones 10 m, giants up to 20 m (the long-legged spider), next to an 8 m tile.
export const LURK_SIZE = {
  eyeShrooms: 0.45, blueFeeder: 1.4, bear: 1.1, snake: 0.9, shadowStalker: 2, werewolf: 0.95, darkWolves: 0.9, toad: 1,
  evilTree: 3.3, giantBoar: 1.15, strigoi: 0.7, goblins: 0.8, skinwalker: 1.25, giantLizard: 1.3, groundSerpent: 3,
  longSpider: 2.2, yeti: 1.05, iceWraith: 1.5, frostWolves: 0.85, wendigo: 1.45, troll: 1.8, harpy: 0.95, iceGolem: 2.5,
  banshee: 0.85, snowSerpent: 3.5, griffin: 1.75, chimera: 1.5,
  crystalGolem: 2.1, caveWorm: 3.4, bats: 0.75, slime: 1, tentaclePit: 2, ghoul: 0.9, mimic: 0.75, gargoyle: 1.2,
  scorpion: 1.7, ratSwarm: 0.8, skeletonKnight: 0.75, hydra: 4.2, basilisk: 1.8,
};

// 27 Dec: how each monster moves (demo.js bakes 8 pictures of the loop, bending the voxels).
// legs: the voxels under legH (part of the height) swing along the walk axis like walking legs, the body bobs.
//   axis 'x' = the monster stands sideways (it walks left and right across the tile, turning around), 'y' = it faces you.
//   group: several small creatures (the legs alternate in stripes instead of left / right of one body).
// spider: the long legs step one after the other. slither: a wave runs along the body. sway: the top sways more than the base.
// fly: the parts far from the middle flap up and down. breathe: the body swells a little.
export const LURK_ANIM = {
  eyeShrooms: { t: 'sway', A: 1.4, z0: 0.2, P: 3.2 },
  blueFeeder: { t: 'legs', axis: 'x', legH: 0.35, P: 1.4 },
  bear: { t: 'legs', axis: 'y', legH: 0.25, P: 1.3 },
  snake: { t: 'sway', A: 2.2, z0: 0.25, P: 2.6 },
  shadowStalker: { t: 'legs', axis: 'y', legH: 0.5, A: 3, P: 1.8, arms: 1 },
  werewolf: { t: 'legs', axis: 'y', legH: 0.4, P: 1.2, arms: 1 },
  darkWolves: { t: 'legs', axis: 'y', legH: 0.35, group: 1, P: 0.9 },
  toad: { t: 'breathe', A: 0.08, P: 1.6 },
  evilTree: { t: 'sway', A: 2.6, z0: 0.3, P: 4 },
  giantBoar: { t: 'legs', axis: 'y', legH: 0.3, P: 1 },
  strigoi: { t: 'sway', A: 1.6, z0: 0, P: 2.4, float: 1.5 },
  goblins: { t: 'legs', axis: 'y', legH: 0.4, group: 1, P: 0.8 },
  skinwalker: { t: 'legs', axis: 'x', legH: 0.6, A: 2.6, P: 1.5 },
  giantLizard: { t: 'legs', axis: 'x', legH: 0.55, A: 2.4, P: 1, tail: 1 },
  groundSerpent: { t: 'slither', axis: 'x', A: 3, f: 0.18, P: 2.2 },
  longSpider: { t: 'spider', body: 8, A: 5, P: 2.4 },
  yeti: { t: 'legs', axis: 'y', legH: 0.3, P: 1.5, arms: 1 },
  iceWraith: { t: 'sway', A: 2, z0: 0, P: 3, float: 3 },
  frostWolves: { t: 'legs', axis: 'y', legH: 0.35, group: 1, P: 0.9 },
  wendigo: { t: 'legs', axis: 'y', legH: 0.45, P: 1.7, arms: 1 },
  troll: { t: 'legs', axis: 'y', legH: 0.3, P: 1.6, arms: 1 },
  harpy: { t: 'fly', A: 5, P: 0.7, float: 3 },
  iceGolem: { t: 'legs', axis: 'y', legH: 0.3, P: 2, arms: 1 },
  banshee: { t: 'sway', A: 2.2, z0: 0, P: 2.6, float: 2.5 },
  snowSerpent: { t: 'slither', axis: 'y', A: 3, f: 0.16, P: 2.6 },
  griffin: { t: 'legs', axis: 'x', legH: 0.35, P: 1.2, wings: 1 },
  chimera: { t: 'legs', axis: 'x', legH: 0.35, P: 1.1, tail: 1 },
  crystalGolem: { t: 'legs', axis: 'y', legH: 0.3, P: 2, arms: 1 },
  caveWorm: { t: 'sway', A: 3, z0: 0, P: 2.2 },
  bats: { t: 'fly', A: 4, P: 0.45, float: 4 },
  slime: { t: 'breathe', A: 0.12, P: 1.8 },
  tentaclePit: { t: 'sway', A: 3, z0: 0.15, P: 2.6 },
  ghoul: { t: 'legs', axis: 'y', legH: 0.4, P: 1.3, arms: 1 },
  mimic: { t: 'breathe', A: 0.1, P: 1.2, chomp: 1 },
  gargoyle: { t: 'fly', A: 3, P: 1.2 },
  scorpion: { t: 'legs', axis: 'y', legH: 0.25, P: 0.8, tail: 1 },
  ratSwarm: { t: 'legs', axis: 'y', legH: 0.5, group: 1, A: 1.5, P: 0.5 },
  skeletonKnight: { t: 'legs', axis: 'y', legH: 0.4, P: 1.4, arms: 1 },
  hydra: { t: 'sway', A: 3, z0: 0.3, P: 2.8, legs: 1 },
  basilisk: { t: 'legs', axis: 'x', legH: 0.4, P: 1.1, tail: 1 },
};
