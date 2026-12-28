// Boții în browser (butonul Bots din consola ~). Jocul pornește într-un iframe ascuns cu ?bots,
// unde nu se desenează nimic și nu se trimit statistici; partida ta din pagină nu e atinsă.
import { makeBot } from './bots.mjs';
import { playGame } from './play.mjs';
import { summarize } from './stats.mjs';
import { CLASSES } from '../../src/rules.js';

export async function runBots(o, onProgress, shouldStop = () => false) {
  const fr = document.createElement('iframe');
  fr.style.cssText = 'position:fixed;left:-3000px;top:0;width:1400px;height:900px;visibility:hidden';
  fr.src = new URL('../../index.html?bots=1', import.meta.url).href;
  document.body.appendChild(fr);
  await new Promise((res) => { fr.onload = res; });
  const w = fr.contentWindow;
  // așteptăm să existe window.__cd (game.js e modul, se încarcă după onload uneori)
  for (let i = 0; i < 100 && !w.__cd; i++) await new Promise((r) => setTimeout(r, 50));
  const queue = [];
  w.setTimeout = (f) => { queue.push(f); return queue.length; };
  w.setInterval = () => 0;
  w.clearInterval = () => {};
  w.requestAnimationFrame = (f) => queue.push(f);
  const events = [];
  w.__cdTrack = (ev, d) => events.push({ ev, ...JSON.parse(JSON.stringify(d || {})) });
  const d = w.document;
  const G = {
    cd: w.__cd, CLASSES, events,
    $: (q) => d.querySelector(q), $$: (q) => [...d.querySelectorAll(q)],
    click: (e) => e.dispatchEvent(new w.MouseEvent('click', { bubbles: true })),
    modalOpen: () => !d.getElementById('modal').classList.contains('hidden'),
    buttons: () => [...d.querySelectorAll('#modal-box .buttons button')],
    drain: () => { while (queue.length) queue.shift()(); },
  };
  const bot = makeBot(o.bot);
  const games = [];
  const t0 = Date.now();
  try {
    for (let g = 0; g < o.games && !shouldStop(); g++) {
      games.push(playGame(G, bot, { g, map: o.map, size: o.size, start: o.start || 'middle', players: o.players, hero: o.hero || 'all', pvp: o.pvp === 'on', maxTurns: o.turns || o.maxTurns || 200 }));
      onProgress(g + 1, o.games);
      await new Promise((r) => setTimeout(r, 0)); // lasă pagina să respire între partide
    }
  } finally {
    fr.remove();
  }
  return summarize(games, { ...o, start: o.start || 'middle', maxTurns: o.turns || o.maxTurns || 200, secs: (Date.now() - t0) / 1000 });
}
