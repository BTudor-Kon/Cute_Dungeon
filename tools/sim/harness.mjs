// Pornește jocul ADEVĂRAT (src/game.js, nemodificat ca reguli) în Node, fără ecran.
// jsdom ține locul paginii; nu se desenează nimic (__CD_HEADLESS), iar animațiile cu setTimeout
// rulează imediat. Math.random e înlocuit cu un generator cu sămânță: aceeași sămânță = aceeași partidă.
import { JSDOM } from 'jsdom';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

let seedState = 1;
export const reseed = (n) => { seedState = n >>> 0; };
// mulberry32
const rng = () => {
  seedState = (seedState + 0x6D2B79F5) >>> 0;
  let t = seedState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export async function loadGame({ headless = true } = {}) {
  Math.random = rng;
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/<script[^>]*><\/script>/g, '');
  const dom = new JSDOM(html, { url: 'http://localhost/', pretendToBeVisual: true });
  const w = dom.window;
  for (const k of ['window', 'document', 'navigator', 'localStorage', 'HTMLElement', 'Node', 'MutationObserver', 'getComputedStyle', 'innerWidth', 'innerHeight', 'location']) {
    Object.defineProperty(globalThis, k, { value: w[k], configurable: true, writable: true });
  }
  globalThis.addEventListener = w.addEventListener.bind(w);
  // Animațiile (zaruri care se rostogolesc, semnul de tură) rulează pe loc, în ordine.
  const queue = [];
  globalThis.setTimeout = (f) => { queue.push(f); return queue.length; };
  globalThis.clearTimeout = () => {};
  globalThis.setInterval = () => 0; // cronometrul de 15 secunde: botul apasă singur End turn
  globalThis.clearInterval = () => {};
  globalThis.requestAnimationFrame = (f) => queue.push(f);
  w.HTMLCanvasElement.prototype.getContext = () => ({ font: '', measureText: (t) => ({ width: String(t).length * 8 }) });
  globalThis.__CD_HEADLESS = headless;
  const events = [];
  globalThis.__cdTrack = (ev, d) => events.push({ ev, ...JSON.parse(JSON.stringify(d || {})) });
  await import(path.join(ROOT, 'src/game.js'));
  const { CLASSES } = await import(path.join(ROOT, 'src/rules.js'));
  const cd = w.__cd;
  const $ = (q) => document.querySelector(q);
  const $$ = (q) => [...document.querySelectorAll(q)];
  return {
    cd, w, CLASSES, events, $, $$,
    drain: () => { while (queue.length) queue.shift()(); },
    click: (e) => e.dispatchEvent(new w.MouseEvent('click', { bubbles: true })),
    modalOpen: () => !$('#modal').classList.contains('hidden'),
    buttons: () => $$('#modal-box .buttons button'),
  };
}
