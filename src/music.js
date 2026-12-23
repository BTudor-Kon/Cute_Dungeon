// Sunet (20 Dec muzica, 22 Dec meniu + SFX): Master, Music și SFX, fiecare cu volumul lui.
// Iconița fixă din stânga sus deschide un mini meniu (la hover sau la clic) cu cele 3 bare; dispare la 0,3 s după ce pleacă mouse-ul.
// Fereastra Settings (din meniul din stânga) are aceleași 3 bare. Browserul pornește sunetul abia după prima atingere.
const KEY = 'cd_audio_v1';
// Boții (jsdom sau iframe-ul ?bots) nu scot niciun sunet.
const QUIET = !!globalThis.__CD_HEADLESS || new URLSearchParams(location.search).has('bots');
const OLD = (() => { try { return JSON.parse(localStorage.getItem('cd_music_v2')) || {}; } catch (e) { return {}; } })();
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
const V = {
  master: typeof saved.master === 'number' ? saved.master : 0.8,
  music: typeof saved.music === 'number' ? saved.music : (typeof OLD.vol === 'number' ? OLD.vol : 0.03),
  sfx: typeof saved.sfx === 'number' ? saved.sfx : 0.6,
  back: saved.back || 0.8, // volumul Master de dinainte de mute
};

// În simulatorul de boți (jsdom) nu există Audio: folosim un obiect gol, care nu face nimic.
const AudioK = typeof Audio === 'function' ? Audio : class { constructor() { this.paused = true; } play() { return Promise.resolve(); } pause() {} cloneNode() { return new AudioK(); } };
const audio = new AudioK('assets/audio/The_Wandering_Dorian.mp3');
audio.loop = true;

// ---------- SFX: toate fișierele au fost aduse la aceeași tărie (-18 LUFS), deci volumul e același pentru toate ----------
const SFX_NAMES = ['tile', 'dice', 'claw', 'heart', 'shield', 'boss', 'cut',
  'chest_common', 'chest_rare', 'chest_epic', 'chest_legendary', 'tame_lost', 'tame_win', 'fireworks',
  ...['fire', 'water', 'grass', 'air', 'rock', 'light', 'dark'].flatMap((el) => [1, 2, 3, 4].map((l) => el + l))];
const pool = {};
function sfxAudio(name) {
  if (!pool[name]) { const a = new AudioK(`assets/audio/sfx/${name}.mp3`); a.preload = 'auto'; pool[name] = [a]; }
  const free = pool[name].find((a) => a.paused || a.ended);
  if (free) return free;
  const a = pool[name][0].cloneNode(); pool[name].push(a); return a;
}
// Pornește un sunet. Întoarce un obiect cu fade(ms) ca să-l poți stinge încet (ex. boss).
export function sfx(name) {
  if (globalThis.__cdSfxHook) globalThis.__cdSfxHook(name); // co-op online: gazda trimite sunetul și invitaților
  if (QUIET) return { fade() {} };
  const vol = V.master * V.sfx;
  if (!SFX_NAMES.includes(name) || vol <= 0) return { fade() {} };
  const a = sfxAudio(name);
  a.volume = vol; a.currentTime = 0;
  a.play().catch(() => {});
  return {
    fade(ms = 1500) {
      const v0 = a.volume, t0 = performance.now();
      const id = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / ms); a.volume = v0 * (1 - k); if (k >= 1) { clearInterval(id); a.pause(); } }, 40);
    },
  };
}
// Încarcă fișierele din timp, ca primul sunet să nu întârzie.
if (!QUIET) setTimeout(() => SFX_NAMES.forEach((n) => sfxAudio(n)), 1500);

// ---------- Barele de volum (aceleași în mini meniu și în Settings) ----------
const ROWS = [['master', 'Master'], ['music', 'Music'], ['sfx', 'Sound effects']];
const rowsHtml = () => ROWS.map(([k, label]) => `<label class="vol-row" data-k="${k}"><span class="vr-l">${label}</span>
  <input type="range" min="0" max="100" step="1" aria-label="${label}"><span class="vr-p"></span></label>`).join('');
const views = [];
function wire(root) {
  root.querySelectorAll('.vol-row').forEach((row) => {
    const k = row.dataset.k, inp = row.querySelector('input');
    inp.oninput = () => { V[k] = inp.value / 100; apply(); start(); };
  });
  views.push(root);
}

const box = document.createElement('div');
box.id = 'music-box';
box.innerHTML = `<button id="music-btn" type="button" aria-label="Sound"></button><div id="music-bar">${rowsHtml()}</div>`;
document.body.appendChild(box);
const btn = box.querySelector('#music-btn');
wire(box.querySelector('#music-bar'));

const ICON = (level) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h4l5 4v-13l-5 4z" fill="currentColor"/>${
  level === 0 ? '<path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>' : level === 1 ? '<path d="M16.5 9.5a3.5 3.5 0 0 1 0 5"/>' : '<path d="M16.5 9.5a3.5 3.5 0 0 1 0 5"/><path d="M19 7a7 7 0 0 1 0 10"/>'}</svg>`;

function apply() {
  audio.volume = Math.min(1, V.master * V.music);
  btn.innerHTML = ICON(V.master === 0 ? 0 : V.master < 0.5 ? 1 : 2);
  views.forEach((root) => root.querySelectorAll('.vol-row').forEach((row) => {
    const k = row.dataset.k;
    row.querySelector('input').value = Math.round(V[k] * 100);
    row.querySelector('.vr-p').textContent = `${Math.round(V[k] * 100)}%`;
  }));
  try { localStorage.setItem(KEY, JSON.stringify(V)); } catch (e) { /* ignorăm */ }
}
function start() { if (audio.paused && !QUIET) audio.play().catch(() => {}); }

// Clic pe iconiță = mute (cu X pe iconiță), alt clic = sunetul de dinainte. Mini meniul se deschide la hover.
btn.onclick = (e) => {
  e.stopPropagation();
  if (V.master > 0) { V.back = V.master; V.master = 0; } else V.master = V.back || 0.8;
  btn.blur(); // altfel focusul ține meniul deschis
  apply(); start();
};

// Fereastra Settings: mărime fixă, aceleași bare.
export function openSettings() {
  let w = document.getElementById('settings-win');
  if (!w) {
    w = document.createElement('div');
    w.id = 'settings-win';
    w.innerHTML = `<div class="sw-box"><h3>Settings</h3><div class="sw-rows">${rowsHtml()}</div><button class="sw-close" type="button">Close</button></div>`;
    document.body.appendChild(w);
    wire(w);
    w.querySelector('.sw-close').onclick = () => w.classList.add('hidden');
    w.onclick = (e) => { if (e.target === w) w.classList.add('hidden'); };
  }
  w.classList.remove('hidden');
  apply();
}

// 24 Dec: Teaser-ul oprește muzica cât rulează clipul, apoi o pornește la loc.
let held = false;
globalThis.__cdMusicPause = () => { if (!audio.paused) { held = true; audio.pause(); } };
globalThis.__cdMusicResume = () => { if (held) { held = false; start(); } };

const unlock = () => { start(); removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock); };
addEventListener('pointerdown', unlock);
addEventListener('keydown', unlock);
apply();
start();
