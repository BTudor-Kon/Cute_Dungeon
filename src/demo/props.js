// DEMO TEST (28 Dec 2026): more small props for the forest (zone 1) and the snowy mountain (zone 2), so the tiles
// have more variety without getting more crowded. Same voxel API as vox.js.
import { H3, hx, norm } from './vox.js';

const R = {
  wood: ['#24170f', '#3d2818', '#5a3c22', '#7b552f', '#9c703f', '#bf8f55'].map(hx),
  roof: ['#1e1a14', '#3a2e1e', '#584428', '#765c34'].map(hx),
  stone: ['#2b2a35', '#45444f', '#625f69', '#827d84', '#a49ea0', '#c8c2bc'].map(hx),
  moss: ['#142a16', '#1e4220', '#2c5e2a', '#3e7a34', '#58983e'].map(hx),
  cap: ['#3a0a0a', '#7a1414', '#b82424', '#e04a3a', '#ff8a6a'].map(hx),
  dot: ['#c8c0b0', '#f0ece4', '#ffffff'].map(hx),
  stem: ['#8a8070', '#b8ae9a', '#dcd4c2'].map(hx),
  pumpkin: ['#4a1a04', '#8a3808', '#c85a10', '#f08420', '#ffb24a'].map(hx),
  leaf: ['#1a3a14', '#2a5a1e', '#3e7a2a', '#58983a'].map(hx),
  snow: ['#4b5675', '#6c7a9a', '#909fbf', '#b6c4dc', '#d8e3f0', '#f2f7fc', '#ffffff'].map(hx),
  ice: ['#3a5a80', '#5a80aa', '#7aa4cc', '#a4c8e8', '#d0e8fa', '#ffffff'].map(hx),
  bone: ['#5a564e', '#8a847a', '#b8b0a4', '#ddd6ca', '#f4f0e8'].map(hx),
  flame: ['#7a2a06', '#d8661a', '#ffa848', '#ffe0a0'].map(hx),
  coal: ['#08070b', '#121018', '#1d1a26', '#2c2838'].map(hx),
  red: ['#4a0c0c', '#8a1818', '#c42a24'].map(hx),
};
const ball = (a, cx, cy, cz, rx, ry, rz, ramp, s = 0, rough = 0.1, shell = 0.55, light = 0) => {
  for (let x = -rx; x <= rx; x += 0.7) for (let y = -ry; y <= ry; y += 0.7) for (let z = -rz; z <= rz; z += 0.7) {
    const d = (x * x) / (rx * rx) + (y * y) / (ry * ry) + (z * z) / (rz * rz);
    if (d > 1 || d < shell || cz + z < 0) continue;
    a.emit(cx + x, cy + y, cz + z, ramp, a.lit(norm([x / rx, y / ry, z / rz])) + light + (H3(x, y, z, s) - 0.5) * rough);
  }
};
const post = (a, x, y, z0, z1, ramp, v = 0.45, w = 0.7) => { for (let z = z0; z <= z1; z += 0.7) for (let u = 0; u <= w; u += 0.7) for (let t = 0; t <= w; t += 0.7) a.emit(x + u, y + t, z, ramp, v + (u ? 0 : -0.08)); };

// ---------- forest ----------
// a troita: a wooden wayside cross with a little roof, like at the edge of Romanian villages
export function troita(a, x, y, s, snow = false) {
  post(a, x, y, 0, 26, R.wood, 0.45, 1.4);
  for (let u = -7; u <= 7; u += 0.7) { a.emit(x + u, y, 19, R.wood, 0.5); a.emit(x + u, y + 0.7, 19.7, R.wood, 0.42); }
  for (let u = -5; u <= 5; u += 0.7) for (let v = -2.5; v <= 2.5; v += 0.7) a.emit(x + u * 0.2 + 0.7, y + v, 27.5 + (2.5 - Math.abs(v)) * 0.8, snow ? R.snow : R.roof, a.lit([0, Math.sign(v) * 0.6, 0.8]) + (snow ? 0.2 : 0));
  for (const u of [-6.5, 6.5]) for (let z = 17; z < 22; z += 0.7) a.emit(x + u, y + 0.4, z, R.wood, 0.55); // carved ends
  for (let i = 0; i < 4; i++) a.emit(x - 2 + i * 1.4, y + 2, 0.6, i % 2 ? R.cap : R.dot, 0.8); // a few flowers left at its foot
}
// a fairy ring: red mushrooms with white dots in a circle
export function fairyRing(a, x, y, s) {
  const n = 9;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * 6.28 + H3(s, i, 1) * 0.3, X = x + Math.cos(ang) * 10, Y = y + Math.sin(ang) * 7, h = 2.5 + H3(s, i, 2) * 2.5, r = 1.8 + H3(s, i, 3) * 1;
    for (let z = 0; z < h; z += 0.7) a.emit(X, Y, z, R.stem, 0.5);
    for (let u = -r; u <= r; u += 0.7) for (let v = -r; v <= r; v += 0.7) { const d = Math.hypot(u, v) / r; if (d > 1) continue; a.emit(X + u, Y + v, h + (1 - d) * 1.4, (H3(u * 2, v * 2, i, s) > 0.8) ? R.dot : R.cap, a.lit([u / r, v / r, 0.7]) + 0.15); }
  }
}
// a fallen log covered in moss
export function fallenLog(a, x, y, s) {
  const ang = H3(s, 1, 1) * 3.14, c = Math.cos(ang), sn = Math.sin(ang);
  for (let u = -14; u <= 14; u += 0.6) for (let t = 0; t < 6.28; t += 0.35) {
    const r = 3.2 + Math.sin(u * 0.4) * 0.3, X = x + u * c - Math.cos(t) * r * sn, Y = y + u * sn + Math.cos(t) * r * c, Z = r + Math.sin(t) * r;
    if (Z < 0) continue;
    const top = Math.sin(t) > 0.55 && H3(u, t * 3, s) > 0.35;
    a.emit(X, Y, Z, top ? R.moss : R.wood, a.lit([-Math.cos(t) * sn, Math.cos(t) * c, Math.sin(t)]) * 0.8 + 0.05);
  }
  for (const e of [-14, 14]) for (let rr = 0; rr < 3.2; rr += 0.7) for (let t = 0; t < 6.28; t += 0.5) a.emit(x + e * c - Math.cos(t) * rr * sn, y + e * sn + Math.cos(t) * rr * c, 3.2 + Math.sin(t) * rr, R.wood, 0.75 - rr * 0.05); // the light cut ends
}
// pumpkins in their leaves
export function pumpkins(a, x, y, s) {
  for (let i = 0; i < 4; i++) {
    const X = x + (H3(s, i, 1) - 0.5) * 16, Y = y + (H3(s, i, 2) - 0.5) * 12, r = 2.8 + H3(s, i, 3) * 2;
    for (let u = -r; u <= r; u += 0.7) for (let v = -r; v <= r; v += 0.7) for (let w = 0; w <= r * 1.5; w += 0.7) {
      const d = (u * u + v * v) / (r * r) + ((w - r * 0.75) ** 2) / (r * r * 0.56); if (d > 1 || d < 0.6) continue;
      const rib = Math.abs(Math.sin(Math.atan2(v, u) * 4)) < 0.25;
      a.emit(X + u, Y + v, w, R.pumpkin, a.lit(norm([u, v, w - r * 0.75])) + (rib ? -0.18 : 0.05));
    }
    for (let z = 0; z < 1.6; z += 0.7) a.emit(X, Y, r * 1.5 + z, R.leaf, 0.4);
    for (let j = 0; j < 3; j++) { const ang = H3(s, i, j + 5) * 6.28; for (let u = 0; u < 3; u += 0.7) a.emit(X + Math.cos(ang) * (r + u), Y + Math.sin(ang) * (r + u), 0.5, R.leaf, 0.45); }
  }
}
// old standing stones in a half circle
export function menhirs(a, x, y, s, snow = false) {
  for (let i = 0; i < 4; i++) {
    const ang = Math.PI * (0.1 + i * 0.27), X = x + Math.cos(ang) * 12, Y = y - Math.sin(ang) * 8, h = 9 + H3(s, i, 1) * 8, w = 2.2 + H3(s, i, 2);
    for (let z = 0; z < h; z += 0.7) { const ww = w * (1 - (z / h) * 0.35); for (let u = -ww; u <= ww; u += 0.7) for (let v = -ww * 0.7; v <= ww * 0.7; v += 0.7) { if (Math.abs(u) < ww - 0.7 && Math.abs(v) < ww * 0.7 - 0.7 && z < h - 0.7) continue; const top = z > h - 0.8; a.emit(X + u, Y + v, z, snow && top ? R.snow : top || H3(u, z, i, s) > 0.85 ? R.moss : R.stone, a.lit([Math.sign(u) * (Math.abs(u) >= ww - 0.7), Math.sign(v) * (Math.abs(v) >= ww * 0.7 - 0.7), top ? 1 : 0]) * 0.8 + 0.05); } }
  }
}
// a wheelbarrow left in the grass
export function wheelbarrow(a, x, y, s) {
  for (let u = -5; u <= 5; u += 0.7) for (let v = -4; v <= 4; v += 0.7) for (let z = 3; z <= 7; z += 0.7) { const wall = Math.abs(u) > 4.3 || Math.abs(v) > 3.3 || z < 3.7; if (!wall) continue; a.emit(x + u, y + v, z + u * 0.1, R.wood, a.lit([Math.sign(u) * (Math.abs(u) > 4.3), Math.sign(v) * (Math.abs(v) > 3.3), z < 3.7 ? -1 : 0]) * 0.7 + 0.2); }
  for (let t = 0; t < 6.28; t += 0.3) for (let r = 0.5; r < 2.8; r += 0.7) a.emit(x + 6, y + Math.cos(t) * r, 2.8 + Math.sin(t) * r, R.wood, r > 2.1 ? 0.5 : 0.3);
  for (const v of [-3, 3]) { for (let u = -12; u <= -5; u += 0.7) a.emit(x + u, y + v, 5 + (u + 5) * 0.25, R.wood, 0.45); for (let z = 0; z < 3.4; z += 0.7) a.emit(x - 4, y + v, z, R.wood, 0.35); }
}
// ---------- snowy mountain ----------
// spikes of ice coming out of the snow
export function iceSpikes(a, x, y, s) {
  for (let i = 0; i < 6; i++) {
    const X = x + (H3(s, i, 1) - 0.5) * 18, Y = y + (H3(s, i, 2) - 0.5) * 12, h = 6 + H3(s, i, 3) * 12, lean = (H3(s, i, 4) - 0.5) * 0.5;
    for (let z = 0; z < h; z += 0.6) { const r = 2.2 * (1 - z / h) + 0.3; for (let u = -r; u <= r; u += 0.6) for (let v = -r; v <= r; v += 0.6) if (u * u + v * v <= r * r) a.emit(X + u + z * lean, Y + v, z, R.ice, 0.55 + z / h * 0.35 + (u < 0 ? 0.08 : -0.05)); }
  }
  for (let u = -10; u <= 10; u += 0.7) for (let v = -6; v <= 6; v += 0.7) if ((u * u) / 100 + (v * v) / 36 < 1 && H3(u, v, s) > 0.4) a.emit(x + u, y + v, 0.5, R.snow, 0.7); // snow around them
}
// the skull and antlers of a big elk, half in the snow
export function elkSkull(a, x, y, s) {
  ball(a, x, y, 2.4, 3, 4.6, 2.4, R.bone, s, 0.1, 0.4, 0.1);
  for (const sx of [-1, 1]) a.emit(x + sx * 1.6, y + 2.4, 3.4, R.coal, 0);
  for (const sx of [-1, 1]) {
    let px = x + sx * 2.4, py = y - 1, pz = 3.6;
    for (const [dx, dy, dz] of [[4, -2, 3], [4, -1, 3], [3, 0, 2]]) { const nx = px + sx * dx, ny = py + dy, nz = pz + dz; for (let t = 0; t <= 1; t += 0.15) a.emit(px + (nx - px) * t, py + (ny - py) * t, pz + (nz - pz) * t, R.bone, 0.6); for (let t = 0; t <= 1; t += 0.25) a.emit(nx + sx * t * 1.4, ny + 1 + t * 1.6, nz + t * 2.6, R.bone, 0.65); px = nx; py = ny; pz = nz; }
  }
  for (let u = -8; u <= 8; u += 0.7) for (let v = -6; v <= 6; v += 0.7) if ((u * u) / 64 + (v * v) / 36 < 1 && H3(u, v, s, 3) > 0.45) a.emit(x + u, y + v, 0.6, R.snow, 0.75);
}
// a campfire that went out: black logs and stones in a ring, a little smoke-grey ash
export function deadFire(a, x, y, s) {
  for (let i = 0; i < 8; i++) { const ang = (i / 8) * 6.28; ball(a, x + Math.cos(ang) * 6, y + Math.sin(ang) * 4.6, 1.2, 1.8, 1.6, 1.6, R.stone, s + i, 0.2, 0.2); }
  for (let i = 0; i < 3; i++) { const ang = i * 2.1 + H3(s, i, 1); for (let u = -4; u <= 4; u += 0.6) a.emit(x + Math.cos(ang) * u, y + Math.sin(ang) * u * 0.8, 1.2 + (4 - Math.abs(u)) * 0.2, R.coal, 0.4); }
  a.emit(x, y, 1.6, R.flame, 0.3); a.glow(x, y, 1.6, 6, [255, 120, 50], 0.25); // one ember still glowing
  for (let u = -3; u <= 3; u += 0.7) for (let v = -2; v <= 2; v += 0.7) if (H3(u, v, s, 5) > 0.5) a.emit(x + u, y + v, 0.6, R.snow, 0.5);
}
// a fence half buried in a snow drift
export function buriedFence(a, x, y, s) {
  for (let u = -14; u <= 14; u += 4.6) { const h = 5 + H3(u, s, 1) * 3; for (let z = 0; z < h; z += 0.7) a.emit(x + u, y, z, R.wood, 0.42); a.emit(x + u, y, h, R.snow, 0.9); }
  for (let u = -14; u <= 14; u += 0.7) { a.emit(x + u, y + 0.7, 5, R.wood, 0.5); a.emit(x + u, y + 0.7, 5.7, R.snow, 0.85); }
  for (let u = -16; u <= 16; u += 0.7) for (let v = -3; v <= 5; v += 0.7) { const h = Math.max(0, 4 - Math.abs(u) * 0.15 - Math.abs(v - 1) * 0.6 + Math.sin(u * 0.3 + s) * 0.8); for (let z = 0; z < h; z += 0.7) a.emit(x + u, y + v, z, R.snow, a.lit([0, 0.3, 1]) + 0.25); }
}
