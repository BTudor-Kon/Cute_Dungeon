// Cifrele de balans din partidele jucate de boți (aceleași în Node și în consola ~ din joc).
const MAP_NAMES = { rings: 'Square', diamond: 'Diamond', band: 'Band', random: 'Random', free: 'Free for all' };

export function summarize(games, o) {
  const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '-');
  const avg = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
  const inc = (m, k, win) => { const x = m[k] || (m[k] = [0, 0]); x[0]++; if (win) x[1]++; };
  const fightZ = {}, tameZ = {}, encZ = {}, mons = {}, bosses = {}, spellsPlayed = {}, bonusHeld = {}, cls = {};
  for (const gm of games) {
    for (const e of gm.events) {
      if (e.ev === 'spell_fight') {
        if (e.boss) { inc(bosses, e.monster, e.win); continue; }
        if (e.try === 1) { inc(fightZ, e.zone, e.win); inc(mons, `z${e.zone} ${e.monster}`, e.win); }
        for (const sp of String(e.spells || '').split(', ').filter(Boolean)) inc(spellsPlayed, sp, e.win);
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
  const n = games.length;
  const finished = games.filter((g) => g.won);
  const out = [];
  out.push(`Map ${MAP_NAMES[o.map] || o.map} (${o.map === 'free' ? 'own map' : o.size}${o.map === 'random' ? ', start ' + o.start : ''}), ${o.players} player${o.players > 1 ? 's' : ''}, bot ${o.bot}, ${n} games, ${o.secs.toFixed(1)} s`);
  out.push(`Boss beaten (game over) in ${pct(finished.length, n)} of games (max ${o.maxTurns} turns). Average turns when beaten: ${avg(finished.map((g) => g.turns)).toFixed(1)}`);
  const stuck = games.reduce((a, g) => a + g.players.reduce((x, p) => x + (p.stuck || 0), 0), 0);
  const stuckGames = games.filter((g) => g.players.some((p) => p.stuck)).length;
  out.push(`Completely stuck (a person would have no button to press; the bot used the hidden Old tile move): ${stuck} times, in ${pct(stuckGames, n)} of games`);
  const errs = games.filter((g) => g.err).length;
  if (errs) out.push(`Errors in ${errs} games`);
  out.push('\nBy class (share of players with a boss trophy, lives lost, times knocked out, zone reached):');
  for (const [k, c] of Object.entries(cls).sort()) out.push(`  ${k}: trophy ${pct(c.trophies, c.n)}, lives lost ${avg(c.lost).toFixed(1)}, knocked out ${avg(c.deaths).toFixed(2)}, zone ${avg(c.zone).toFixed(2)}`);
  out.push('\nBy zone (first try): spell fight win | taming win | monster beaten per encounter');
  for (const z of [1, 2, 3]) {
    const f = fightZ[z] || [0, 0], t = tameZ[z] || [0, 0], e = encZ[z] || [0, 0];
    out.push(`  Zone ${z}: fight ${pct(f[1], f[0])} (${f[0]} fights) | taming ${pct(t[1], t[0])} | beaten ${pct(e[1], e[0])}`);
  }
  out.push('\nBosses (every try):');
  for (const [k, v] of Object.entries(bosses).sort()) out.push(`  ${k}: ${pct(v[1], v[0])} of ${v[0]}`);
  out.push('\nMonsters, spell fight win on first try (target 30-75%); * = outside the target:');
  for (const [k, v] of Object.entries(mons).sort()) { const p = v[1] / v[0]; out.push(`  ${p < 0.3 || p > 0.75 ? '*' : ' '} ${k}: ${pct(v[1], v[0])} of ${v[0]}`); }
  out.push('\nSpells: how often the fight was won when this card was played:');
  for (const [k, v] of Object.entries(spellsPlayed).sort((a, b) => b[1][0] - a[1][0]).slice(0, 40)) out.push(`  ${k}: won ${pct(v[1], v[0])} of ${v[0]}`);
  out.push('\nBonuses held at the end: share of those players with a boss trophy:');
  for (const [k, v] of Object.entries(bonusHeld).sort((a, b) => b[1][0] - a[1][0])) out.push(`  ${k}: ${pct(v[1], v[0])} of ${v[0]} players`);
  return out.join('\n');
}
