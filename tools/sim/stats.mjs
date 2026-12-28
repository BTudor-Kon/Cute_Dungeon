// Cifrele de balans din partidele jucate de boți (aceleași în Node și în consola ~ din joc).
const MAP_NAMES = { rings: 'Square', diamond: 'Diamond', band: 'Band', random: 'Random', free: 'Free for all' };

export function summarize(games, o) {
  const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '-');
  const avg = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
  const inc = (m, k, win) => { const x = m[k] || (m[k] = [0, 0]); x[0]++; if (win) x[1]++; };
  const fightZ = {}, tameZ = {}, encZ = {}, mons = {}, bosses = {}, spellsPlayed = {}, bonusHeld = {}, cls = {}, hero = {};
  const H = (ch) => hero[ch] || (hero[ch] = { n: 0, trophy: 0, bossTurn: [], lost: [], deaths: [], zone: [], pets: [], spells: [], left: 0, pvpA: 0, pvpW: 0, tame: {}, fight: {} });
  for (const gm of games) {
    for (const e of gm.events) {
      if (e.ev === 'spell_fight') {
        if (e.boss) { inc(bosses, e.monster, e.win); continue; }
        if (e.try === 1) { inc(fightZ, e.zone, e.win); inc(mons, `z${e.zone} ${e.monster}`, e.win); if (e.char) inc(H(e.char).fight, e.zone, e.win); }
        for (const sp of String(e.spells || '').split(', ').filter(Boolean)) inc(spellsPlayed, sp, e.win);
      }
      if (e.ev === 'tame' && e.attempt === 1) { inc(tameZ, e.zone, e.win); if (e.char) inc(H(e.char).tame, e.zone, e.win); }
      if (e.ev === 'resolve' && e.what === 'monster') inc(encZ, e.zone, false);
      if ((e.ev === 'tame' && e.win) || (e.ev === 'spell_fight' && e.win && !e.boss && e.try === 1)) { const x = encZ[e.zone] || (encZ[e.zone] = [0, 0]); x[1]++; }
    }
    gm.players.forEach((p) => {
      const c = cls[p.cls] || (cls[p.cls] = { n: 0, trophies: 0, lost: [], deaths: [], zone: [] });
      c.n++; c.trophies += p.trophies > 0 ? 1 : 0; c.lost.push(p.st.lifeLost || 0); c.deaths.push(p.st.deaths || 0); c.zone.push(p.zone);
      new Set(p.bonuses).forEach((b) => inc(bonusHeld, b, p.trophies > 0));
      if (p.char) {
        const h = H(p.char), st = p.st || {};
        h.n++; if (p.trophies > 0) { h.trophy++; if (st.bossTurn != null) h.bossTurn.push(st.bossTurn); }
        h.lost.push(st.lifeLost || 0); h.deaths.push(st.deaths || 0); h.zone.push(p.zone); h.pets.push(p.pets || 0); h.spells.push(p.spells || 0);
        h.left += p.left || 0; h.pvpA += st.pvpAtt || 0; h.pvpW += st.pvpWon || 0;
      }
    });
  }
  const n = games.length;
  const finished = games.filter((g) => g.won);
  const out = [];
  out.push(`Map ${MAP_NAMES[o.map] || o.map} (${o.map === 'free' ? 'own map' : o.size}${o.map === 'random' ? ', start ' + o.start : ''}), ${o.players} player${o.players > 1 ? 's' : ''}, bot ${o.bot}${o.hero && o.hero !== 'all' ? ', hero ' + o.hero : ''}${o.pvp === 'on' ? ', PvP on' : ''}, ${n} games, ${o.secs.toFixed(1)} s`);
  out.push(`Boss beaten (game over) in ${pct(finished.length, n)} of games (max ${o.maxTurns} turns). Average turns when beaten: ${avg(finished.map((g) => g.turns)).toFixed(1)}`);
  const stuck = games.reduce((a, g) => a + g.players.reduce((x, p) => x + (p.stuck || 0), 0), 0);
  const stuckGames = games.filter((g) => g.players.some((p) => p.stuck)).length;
  out.push(`Completely stuck (the Old tile card shows up; the bot used it): ${stuck} times, in ${pct(stuckGames, n)} of games`);
  const errs = games.filter((g) => g.err).length;
  if (errs) out.push(`Errors in ${errs} games`);
  out.push('\nBy class (share of players with a boss trophy, lives lost, times knocked out, zone reached):');
  for (const [k, c] of Object.entries(cls).sort()) out.push(`  ${k}: trophy ${pct(c.trophies, c.n)}, lives lost ${avg(c.lost).toFixed(1)}, knocked out ${avg(c.deaths).toFixed(2)}, zone ${avg(c.zone).toFixed(2)}`);
  // 28 Dec: tabel pe personaje (puterile lor sunt jucate de boți).
  const ORDER = ['Warrior', 'Vampire', 'Fairy', 'Witch', 'Druid', 'Wolf'];
  const hs = ORDER.filter((k) => hero[k]);
  if (hs.length) {
    const col = (t) => String(t).padStart(8).slice(-8);
    const zp = (m, z) => { const x = m[z]; return x ? pct(x[1], x[0]) : '-'; };
    const rows = [
      ['Players', (h) => h.n], ['Trophy', (h) => pct(h.trophy, h.n)], ['Trophy turn', (h) => (h.bossTurn.length ? avg(h.bossTurn).toFixed(0) : '-')],
      ['Lives lost', (h) => avg(h.lost).toFixed(1)], ['Knocked out', (h) => avg(h.deaths).toFixed(2)], ['Zone reached', (h) => avg(h.zone).toFixed(2)],
      ['Pets at end', (h) => avg(h.pets).toFixed(1)], ['Spells at end', (h) => avg(h.spells).toFixed(1)],
      ['Tame z1', (h) => zp(h.tame, 1)], ['Tame z2', (h) => zp(h.tame, 2)], ['Tame z3', (h) => zp(h.tame, 3)],
      ['Spells z1', (h) => zp(h.fight, 1)], ['Spells z2', (h) => zp(h.fight, 2)], ['Spells z3', (h) => zp(h.fight, 3)],
    ];
    if (hs.includes('Druid')) rows.push(['Druid leaves', (h) => (h === hero.Druid ? (h.left / h.n).toFixed(1) : '-')]);
    if (o.pvp === 'on') rows.push(['PvP won', (h) => (h.pvpA ? `${h.pvpW}/${h.pvpA}` : '-')]);
    out.push('\nBy hero (Tame / Spells = first try win, per zone):');
    out.push(''.padEnd(13) + hs.map(col).join(''));
    for (const [lab, f] of rows) out.push(lab.padEnd(13) + hs.map((k) => col(f(hero[k]))).join(''));
  }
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
