// Rulează multe partide cu boți și scoate cifrele de balans.
// Exemplu: node tools/sim/run.mjs --map diamond --players 2 --games 200 --bot smart
// Opțiuni: --map rings|diamond|band|random  --size physical|digital  --start middle|corner|random (doar Random)
//          --players 1-4  --games N  --bot simple|smart  --classes ABC (ce clase iau jucătorii, pe rând)
//          --seed N  --maxTurns N  --json fișier.json  --workers N
//          --workers N (câte procese în paralel, implicit 3)
import { fork } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const argv = process.argv.slice(2);
const args = Object.fromEntries(argv.join(' ').split('--').filter(Boolean).map((a) => { const [k, ...v] = a.trim().split(/\s+/); return [k, v.join(' ') || true]; }));
const MAP = args.map || 'rings', SIZE = args.size || 'physical', START = args.start || 'middle';
const NP = +(args.players || 1), GAMES = +(args.games || 50), BOT = args.bot || 'smart';
const MAX_TURNS = +(args.maxTurns || 200), WORKERS = +(args.workers || 3), CHUNK = 8;
if (MAP === 'free') { console.error('Free for all is not supported by the bots yet (turn 0 arrows).'); process.exit(1); }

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

// ---------- Cifrele ----------
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '-');
const avg = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
const inc = (o, k, win) => { const x = o[k] || (o[k] = [0, 0]); x[0]++; if (win) x[1]++; };
const fightZ = {}, tameZ = {}, encZ = {}, mons = {}, bosses = {}, spellsPlayed = {}, bonusHeld = {};
const cls = {};
for (const gm of games) {
  for (const e of gm.events) {
    if (e.ev === 'spell_fight') {
      if (e.boss) { inc(bosses, e.monster, e.win); continue; }
      if (e.try === 1) { inc(fightZ, e.zone, e.win); inc(mons, `z${e.zone} ${e.monster}`, e.win); }
      for (const sp of String(e.spells || '').split(', ').filter(Boolean)) inc(spellsPlayed, `z? ${sp}`.replace('z? ', ''), e.win);
    }
    if (e.ev === 'tame' && e.attempt === 1) inc(tameZ, e.zone, e.win);
    if (e.ev === 'resolve' && e.what === 'monster') inc(encZ, e.zone, false);
    if ((e.ev === 'tame' && e.win) || (e.ev === 'spell_fight' && e.win && !e.boss && e.try === 1)) { const x = encZ[e.zone] || (encZ[e.zone] = [0, 0]); x[1]++; }
  }
  gm.players.forEach((p) => {
    const c = cls[p.cls] || (cls[p.cls] = { n: 0, trophies: 0, lost: [], deaths: [], zone: [] });
    c.n++; c.trophies += p.trophies > 0 ? 1 : 0; c.lost.push(p.st.lifeLost || 0); c.deaths.push(p.st.deaths || 0); c.zone.push(p.zone);
    new Set(p.bonuses).forEach((b) => inc(bonusHeld, b, p.trophies > 0));
  });
}
const finished = games.filter((g) => g.won);
const out = [];
out.push(`Map ${MAP} (${SIZE}${MAP === 'random' ? ', start ' + START : ''}), ${NP} player${NP > 1 ? 's' : ''}, bot ${BOT}, ${GAMES} games, ${secs.toFixed(1)} s`);
out.push(`Boss beaten (game over) in ${pct(finished.length, GAMES)} of games (max ${MAX_TURNS} turns). Average turns when beaten: ${avg(finished.map((g) => g.turns)).toFixed(1)}`);
const errs = games.filter((g) => g.err).length;
if (errs) out.push(`Errors in ${errs} games`);
out.push('\nBy class (share of players with a boss trophy, lives lost, times knocked out, zone reached):');
for (const [k, c] of Object.entries(cls).sort()) out.push(`  ${k}: trophy ${pct(c.trophies, c.n)}, lives lost ${avg(c.lost).toFixed(1)}, knocked out ${avg(c.deaths).toFixed(2)}, zone ${avg(c.zone).toFixed(2)}`);
out.push('\nBy zone (first try): spell fight win | taming win | monster beaten per encounter');
for (const z of [1, 2, 3]) out.push(`  Zone ${z}: fight ${pct((fightZ[z] || [0, 0])[1], (fightZ[z] || [0, 0])[0])} (${(fightZ[z] || [0])[0]} fights) | taming ${pct((tameZ[z] || [0, 0])[1], (tameZ[z] || [0, 0])[0])} | beaten ${pct((encZ[z] || [0, 0])[1], (encZ[z] || [0, 0])[0])}`);
out.push('\nBosses (every try):');
for (const [k, v] of Object.entries(bosses).sort()) out.push(`  ${k}: ${pct(v[1], v[0])} of ${v[0]}`);
out.push('\nMonsters, spell fight win on first try (target 30-75%); * = outside the target:');
for (const [k, v] of Object.entries(mons).sort()) { const p = v[1] / v[0]; out.push(`  ${p < 0.3 || p > 0.75 ? '*' : ' '} ${k}: ${pct(v[1], v[0])} of ${v[0]}`); }
out.push('\nSpells: how often the fight was won when this card was played:');
for (const [k, v] of Object.entries(spellsPlayed).sort((a, b) => b[1][0] - a[1][0]).slice(0, 40)) out.push(`  ${k}: won ${pct(v[1], v[0])} of ${v[0]}`);
out.push('\nBonuses held at the end: share of those players with a boss trophy:');
for (const [k, v] of Object.entries(bonusHeld).sort((a, b) => b[1][0] - a[1][0])) out.push(`  ${k}: ${pct(v[1], v[0])} of ${v[0]} players`);
console.log(out.join('\n'));
if (args.hashes) console.log('\nGame fingerprints: ' + games.map((g) => g.hash).join(' '));
if (args.json) fs.writeFileSync(args.json, JSON.stringify({ args, games: games.map(({ events: _, ...g }) => g) }, null, 1));
