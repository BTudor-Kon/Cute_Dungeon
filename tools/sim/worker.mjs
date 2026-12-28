// Un „muncitor”: joacă partidele de la --from la --to și trimite rezultatele înapoi la run.mjs.
// (Fiecare grup de partide rulează în proces separat: jsdom ține memorie de la o partidă la alta.)
import { loadGame, reseed } from './harness.mjs';
import { makeBot } from './bots.mjs';
import { playGame } from './play.mjs';
import crypto from 'crypto';

const args = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((a) => { const [k, ...v] = a.trim().split(/\s+/); return [k, v.join(' ') || true]; }));
const MAP = args.map || 'rings', SIZE = args.size || 'physical', START = args.start || 'middle';
const NP = +(args.players || 1), BOT = args.bot || 'smart';
const SEED = +(args.seed || 1), MAX_TURNS = +(args.maxTurns || 200);

const G = await loadGame({ headless: !args.draw });
const bot = makeBot(BOT);

const games = [];
const FROM = +args.from, TO = +args.to;
for (let g = FROM; g < TO; g++) {
  reseed(SEED * 100003 + g);
  const r = playGame(G, bot, { g, map: MAP, size: SIZE, start: START, players: NP, classes: args.classes || 'ABC', hero: args.hero || 'all', pvp: !!args.pvp, maxTurns: MAX_TURNS });
  r.seed = SEED * 100003 + g;
  r.hash = crypto.createHash('md5').update(JSON.stringify(r.events.map(({ duration_s, think_avg_s, think_max_s, ...e }) => e))).digest('hex').slice(0, 10);
  games.push(r);
  if (r.err) console.error(`game ${g}: ${r.err}`);
}
process.send(games, () => process.exit(0));
