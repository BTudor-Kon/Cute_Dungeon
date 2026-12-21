// Muzică de fundal (20 Dec): The Wandering Dorian, în buclă. 21 Dec: volum 3% la început (cheie nouă, ca toți să pornească de la 3%).
// Iconiță fixă sus-stânga: clic = mute, hover = bară de volum. Browserul pornește sunetul abia după prima atingere.
const KEY = 'cd_music_v2';
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
let vol = typeof saved.vol === 'number' ? saved.vol : 0.03;
let muted = !!saved.muted;

const audio = new Audio('assets/audio/The_Wandering_Dorian.mp3');
audio.loop = true;

const box = document.createElement('div');
box.id = 'music-box';
box.innerHTML = `<button id="music-btn" type="button" aria-label="Music volume"></button>
  <div id="music-bar"><input id="music-range" type="range" min="0" max="100" step="1" aria-label="Volume"><span id="music-pct"></span></div>`;
document.body.appendChild(box);
const btn = box.querySelector('#music-btn'), range = box.querySelector('#music-range'), pct = box.querySelector('#music-pct');

const ICON = (level) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h4l5 4v-13l-5 4z" fill="currentColor"/>${
  level === 0 ? '<path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>' : level === 1 ? '<path d="M16.5 9.5a3.5 3.5 0 0 1 0 5"/>' : '<path d="M16.5 9.5a3.5 3.5 0 0 1 0 5"/><path d="M19 7a7 7 0 0 1 0 10"/>'}</svg>`;

function apply() {
  audio.volume = muted ? 0 : vol;
  const eff = muted ? 0 : vol;
  btn.innerHTML = ICON(eff === 0 ? 0 : eff < 0.5 ? 1 : 2);
  range.value = Math.round(eff * 100);
  pct.textContent = `${Math.round(eff * 100)}%`;
  try { localStorage.setItem(KEY, JSON.stringify({ vol, muted })); } catch (e) { /* ignorăm */ }
}
function start() { if (audio.paused) audio.play().catch(() => {}); }

btn.onclick = () => { muted = !muted; if (!muted && vol === 0) vol = 0.03; apply(); start(); };
range.oninput = () => { vol = range.value / 100; muted = vol === 0; apply(); start(); };

// Prima atingere a paginii pornește muzica (regula browserului: fără sunet înainte de un clic).
const unlock = () => { start(); removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock); };
addEventListener('pointerdown', unlock);
addEventListener('keydown', unlock);
apply();
start();
