// O partidă jucată de boți. Merge la fel în Node (harness.mjs) și în browser (browser.mjs):
// G = { cd, CLASSES, events, $, $$, click, modalOpen, buttons, drain }.
export function playGame(G, bot, { g, map, size, start, players, classes = 'ABC', maxTurns = 200 }) {
  const { cd, CLASSES, events } = G;
  const cycle = classes.split('');
  events.length = 0;
  if (G.modalOpen()) G.$('#modal').classList.add('hidden');
  // Clasele se rotesc de la o partidă la alta, ca fiecare clasă să joace la fel de des.
  const picks = Array.from({ length: players }, (_, i) => {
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
    players: S.players.map((P) => ({ stuck: P.botStuck || 0, cls: P.classKey, trophies: P.trophies, lives: P.lives, zone: P.zoneReached, spells: P.spells.length, pets: P.pets.length,
      bonuses: P.bonuses.map((b) => b.type), st: P.st ? { ...P.st, tameZ: undefined } : {} })),
    events: events.slice(),
  };
}
