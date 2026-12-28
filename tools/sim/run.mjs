// Rulează multe partide cu boți și scoate cifrele de balans.
// Exemplu: node tools/sim/run.mjs --map diamond --players 2 --games 200 --bot smart
// Opțiuni: --map rings|diamond|band|random  --size physical|digital  --start middle|corner|random (doar Random)
//          --players 1-4  --games N  --bot simple|smart|expert (Easy / Smart / Expert)  --classes ABC (ce clase iau jucătorii, pe rând)
//          --hero all|warrior|vampire|fairy|witch|druid|wolf  --pvp (boții atacă alți jucători)
//          --seed N  --maxTurns N  --json fișier.json  --workers N
//          --workers N (câte procese în paralel, implicit 3)
import { fork } from 'child_process';
import { summarize } from './stats.mjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const argv = process.argv.slice(2);
const args = Object.fromEntries(argv.join(' ').split('--').filter(Boolean).map((a) => { const [k, ...v] = a.trim().split(/\s+/); return [k, v.join(' ') || true]; }));
const MAP = args.map || 'rings', SIZE = args.size || 'physical', START = args.start || 'middle';
const NP = +(args.players || 1), GAMES = +(args.games || 50), BOT = args.bot || 'smart';
const MAX_TURNS = +(args.maxTurns || 200), WORKERS = +(args.workers || 3), CHUNK = 8;

const WORKER = path.join(path.dirname(fileURLToPath(import.meta.url)), 'worker.mjs');
const t0 = Date.now();
const chunks = [];
for (let a = 0; a < GAMES; a += CHUNK) chunks.push([a, Math.min(GAMES, a + CHUNK)]);
const results = [];
const runChunk = ([a, b]) => new Promise((res, rej) => {
  const p = fork(WORKER, [...argv, '--from', String(a), '--to', String(b)], { execArgv: ['--expose-gc', '--max-old-space-size=1500'] });
  p.on('message', (m) => { results[a] = m; });
  p.on('exit', (code) => (results[a] ? res() : rej(new Error(`worker ${a}-${b} exited with ${code}`))));
});
await Promise.all(Array.from({ length: WORKERS }, async () => { while (chunks.length) await runChunk(chunks.shift()); }));
const games = results.filter(Boolean).flat();
const secs = (Date.now() - t0) / 1000;

console.log(summarize(games, { map: MAP, size: SIZE, start: START, players: NP, hero: args.hero || 'all', pvp: args.pvp ? 'on' : 'off', bot: BOT, maxTurns: MAX_TURNS, secs }));
if (args.hashes) console.log('\nGame fingerprints: ' + games.map((g) => g.hash).join(' '));
if (args.json) fs.writeFileSync(args.json, JSON.stringify({ args, games: games.map(({ events: _, ...g }) => g) }, null, 1));
