// O partidă jucată de boți. Merge la fel în Node (harness.mjs) și în browser (browser.mjs):
// G = { cd, CLASSES, events, $, $$, click, modalOpen, buttons, drain }.
export function playGame(G, bot, { g, map, size, start, players, classes = 'ABC', hero = 'all', pvp = false, maxTurns = 200 }) {
  const { cd, CLASSES, events } = G;
  const cycle = classes.split('');
  events.length = 0;
  G.pvp = pvp; // 28 Dec: boții Smart/Expert atacă alți jucători doar dacă e pornit
  const all = Object.entries(CLASSES).flatMap(([ck, c]) => c.characters.map((ch) => ({ ck, ch })));
  if (G.modalOpen()) G.$('#modal').classList.add('hidden');
  // Clasele se rotesc de la o partidă la alta, ca fiecare clasă să joace la fel de des.
  // hero = un personaj anume (toți boții îl joacă) sau 'all' (cele 6 personaje pe rând).
  const picks = Array.from({ length: players }, (_, i) => {
    if (hero !== 'all') { const f = all.find((x) => x.ch.name === hero); return { classKey: f.ck, ch: f.ch, gender: 'female', name: f.ch.label }; }
    const ck = cycle[(g + i) % cycle.length];
    const ch = CLASSES[ck].characters[(g + i) % 2];
    return { classKey: ck, ch, gender: 'female', name: ch.label };
  });
  cd.SEL.size = size;
  cd.startGame(picks, map, start);
  G.drain();
  let steps = 0, err = null;
  try {
    while (steps++ < 200000) {
      G.drain();
      const S = cd.state;
      if (S.over && !G.modalOpen()) break;
      if (S.turn > maxTurns) break;
      if (!bot.act(G)) break;
    }
    G.drain();
  } catch (e) { err = e.message; }
  const S = cd.state;
  return {
    won: !!S.over, turns: S.turn, steps, err,
    players: S.players.map((P) => ({ stuck: P.botStuck || 0, left: P.botLeft || 0, cls: P.classKey, char: P.ch.label, trophies: P.trophies, lives: P.lives, zone: P.zoneReached, spells: P.spells.length, pets: P.pets.length,
      bonuses: P.bonuses.map((b) => b.type), st: P.st ? { ...P.st, tameZ: undefined } : {} })),
    events: events.slice(),
  };
}
