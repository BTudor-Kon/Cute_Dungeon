// Statistici anonime de joc (18 Dec), ca să echilibrăm jocul pe date reale.
// Trimit evenimente către un Google Sheet (Apps Script). Dacă ENDPOINT e gol, nu se trimite nimic și nu apare niciun mesaj.
// Nu trimit: numele scris pe carte, IP, nimic personal. Jucătorul poate opri trimiterea oricând (buton jos în stânga).
export const ENDPOINT = 'https://script.google.com/macros/s/AKfycbzRvazfYI0abfHcUIT_Vak4nflXFVvBpZiGJm0RnQgpq3uogueuR4RpinXXBoMAyB6c_A/exec'; // linkul .../exec de la Google
import { APP_VERSION, LAST_UPDATE } from './version.js';
export const VERSION = '2026-12-18'; // schimbă-l când schimbi balansul, ca să poți filtra datele în tabel

const KEY = 'cd_stats';
const rid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const visit = rid();
const t0 = Date.now();
let queue = [];
let timer = null;
export let gameId = rid();
export const newGameId = () => { gameId = rid(); return gameId; };
export const enabled = () => !!ENDPOINT && localStorage.getItem(KEY) !== 'off';
export const setEnabled = (on) => { localStorage.setItem(KEY, on ? 'on' : 'off'); if (!on) queue = []; };
export const visitSeconds = () => Math.round((Date.now() - t0) / 1000);

// Valorile trebuie să fie simple (text, număr, da/nu); listele se unesc cu virgulă.
function flat(d) {
  const o = {};
  for (const [k, v] of Object.entries(d || {})) {
    if (v === undefined || v === null) continue;
    o[k] = Array.isArray(v) ? v.join(', ') : typeof v === 'boolean' ? (v ? 1 : 0) : typeof v === 'number' ? Math.round(v * 100) / 100 : String(v);
  }
  return o;
}

export function track(event, data) {
  if (!enabled()) return;
  queue.push({ version: VERSION, session: gameId, event, data: { visit, ...flat(data) } });
  if (!timer) timer = setTimeout(flush, 4000);
}

export function flush(unloading = false) {
  clearTimeout(timer); timer = null;
  if (!queue.length || !ENDPOINT) { queue = []; return; }
  const body = JSON.stringify(queue);
  queue = [];
  try {
    if (unloading && navigator.sendBeacon) navigator.sendBeacon(ENDPOINT, body);
    else fetch(ENDPOINT, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body, keepalive: true }).catch(() => {});
  } catch (e) { /* statisticile nu trebuie să strice jocul */ }
}

// Mesajul de informare + butonul de oprire: mărime fixă, jos în stânga, vizibil doar dacă ENDPOINT e setat.
export function mountNotice() {
  if (!ENDPOINT) return;
  const box = document.createElement('div');
  box.id = 'stats-note';
  document.body.appendChild(box);
  const draw = () => {
    const on = enabled();
    box.innerHTML = `<div class="sn-v">Version ${APP_VERSION} · Last update: ${LAST_UPDATE}</div><div class="sn-r"><span class="sn-t">${on ? 'This game sends anonymous play statistics to help balance it. No names, no personal data.' : 'Statistics are off. Nothing is sent.'}</span>`
      + `<button class="sn-b">${on ? 'Turn off' : 'Turn on'}</button></div>`;
    box.querySelector('button').onclick = () => { setEnabled(!enabled()); draw(); };
  };
  draw();
}
