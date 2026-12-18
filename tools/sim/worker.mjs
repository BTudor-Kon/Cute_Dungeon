// Un „muncitor”: joacă partidele de la --from la --to și trimite rezultatele înapoi la run.mjs.
// (Fiecare grup de partide rulează în proces separat: jsdom ține memorie de la o partidă la alta.)
import { loadGame, reseed } from './harness.mjs';
import { makeBot } from './bots.mjs';
import crypto from 'crypto';

const args = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((a) => { const [k, ...v] = a.trim().split(/\s+/); return [k, v.join(' ') || true]; }));
const MAP = args.map || 'rings', SIZE = args.size || 'physical', START = args.start || 'middle';
const NP = +(args.players || 1), BOT = args.bot || 'smart';
const SEED = +(args.seed || 1), MAX_TURNS = +(args.maxTurns || 200);
const CLASS_CYCLE = (args.classes || 'ABC').split('');

const G = await loadGame({ headless: !args.draw });
const { cd, CLASSES, events } = G;
const bot = makeBot(BOT);

const games = [];
const FROM = +args.from, TO = +args.to;
for (let g = FROM; g < TO; g++) {
  reseed(SEED * 100003 + g);
  events.length = 0;
  if (G.modalOpen()) G.$('#modal').classList.add('hidden');
  // Clasele se rotesc de la o partidă la alta, ca fiecare clasă să joace la fel de des.
  const picks = Array.from({ length: NP }, (_, i) => {
    const ck = CLASS_CYCLE[(g + i) % CLASS_CYCLE.length];
    const ch = CLASSES[ck].characters[(g + i) % 2];
    return { classKey: ck, ch, gender: 'female', name: ch.label };
  });
  cd.SEL.size = SIZE;
  cd.startGame(picks, MAP, START);
  G.drain();
  let steps = 0, err = null;
  try {
    while (steps++ < 200000) {
      G.drain();
      const S = cd.state;
      if (S.over && !G.modalOpen()) break;
      if (S.turn > MAX_TURNS) break;
      if (!bot.act(G)) break;
    }
    G.drain();
  } catch (e) { err = e.message; }
  const S = cd.state;
  games.push({
    seed: SEED * 100003 + g, won: !!S.over, turns: S.turn, steps, err,
    players: S.players.map((P) => ({ cls: P.classKey, trophies: P.trophies, lives: P.lives, zone: P.zoneReached, spells: P.spells.length, pets: P.pets.length,
      bonuses: P.bonuses.map((b) => b.type), st: P.st ? { ...P.st, tameZ: undefined } : {} })),
    events: events.slice(),
    hash: crypto.createHash('md5').update(JSON.stringify(events.map(({ duration_s, think_avg_s, think_max_s, ...e }) => e))).digest('hex').slice(0, 10),
  });
  if (err) console.error(`game ${g}: ${err}`);
}
process.send(games, () => process.exit(0));
