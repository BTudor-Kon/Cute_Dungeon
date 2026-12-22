// Plăcile din folderul "tillings". Zona 1 = fișierele 2.x (pădure), zona 2 = 4.x (munte cu zăpadă),
// zona 3 = 6.x (peșteră cu cristale).
// roads = [Nord, Est, Sud, Vest]: 1 dacă drumul iese pe latura aceea.
// special: 'heal' = castel unde te vindeci, 'chest' = peșteră cu comoară sigură, 'boss' = bârlogul bossului final.

export const TILES = [
  // Zona 1: pădure
  { id: '2.1', zone: 1, roads: [0, 1, 1, 0] },
  { id: '2.2', zone: 1, roads: [0, 0, 1, 1] },
  { id: '2.3', zone: 1, roads: [1, 1, 1, 1] },
  { id: '2.4', zone: 1, roads: [1, 0, 1, 0] },
  { id: '2.5', zone: 1, roads: [0, 0, 1, 0] },
  { id: '2.6', zone: 1, roads: [1, 1, 1, 0] },
  { id: '2.7', zone: 1, roads: [0, 1, 1, 1] },
  { id: '2.8', zone: 1, roads: [1, 1, 1, 1] },
  { id: '2.9', zone: 1, roads: [1, 1, 0, 0] },
  { id: '2.10', zone: 1, roads: [0, 0, 1, 0], special: 'heal' },
  // Zona 2: munte cu zăpadă
  { id: '4.1', zone: 2, roads: [1, 0, 1, 0] },
  { id: '4.2', zone: 2, roads: [0, 1, 1, 0] },
  { id: '4.3', zone: 2, roads: [1, 1, 1, 1] },
  { id: '4.4', zone: 2, roads: [1, 1, 1, 1] },
  { id: '4.5', zone: 2, roads: [1, 0, 1, 1] },
  { id: '4.6', zone: 2, roads: [1, 1, 1, 0] }, // 22 Dec: e un T (N, E, S), nu drum drept
  { id: '4.7', zone: 2, roads: [1, 1, 0, 1] },
  { id: '4.8', zone: 2, roads: [0, 1, 0, 1] },
  { id: '4.9', zone: 2, roads: [0, 0, 1, 0] },
  { id: '4.10', zone: 2, roads: [0, 0, 1, 0], special: 'chest' },
  { id: '4.11', zone: 2, roads: [0, 0, 1, 0], special: 'heal' },
  // Zona 3: peșteră cu cristale
  { id: '6.1', zone: 3, roads: [0, 1, 1, 0] },
  { id: '6.2', zone: 3, roads: [0, 1, 0, 1] },
  { id: '6.3', zone: 3, roads: [1, 1, 1, 1] },
  { id: '6.4', zone: 3, roads: [1, 1, 1, 1] },
  { id: '6.5', zone: 3, roads: [1, 1, 1, 0] },
  { id: '6.6', zone: 3, roads: [0, 1, 1, 1] },
  { id: '6.7', zone: 3, roads: [1, 0, 1, 0] },
  { id: '6.8', zone: 3, roads: [0, 1, 1, 1] },
  { id: '6.9', zone: 3, roads: [0, 0, 1, 0] },
  { id: '6.10', zone: 3, roads: [0, 0, 1, 0], special: 'boss' },
  // 21 Dec: bossul din mijloc (hărțile cu zone fixe) are 4 drumuri, se poate intra din orice parte.
  { id: '6.11', zone: 3, roads: [1, 1, 1, 1], special: 'boss' },
];

// Forma unei plăci, indiferent de rotație: 1 = fundătură, 2s = drept, 2c = curbă, 3 = T, 4 = cruce.
export function shapeOf(roads) {
  const n = roads.reduce((a, b) => a + b, 0);
  if (n === 2) return roads[0] === roads[2] ? '2s' : '2c';
  return String(n);
}

// Cât de des apare fiecare formă când tragi o placă (mai mare = mai des).
export const SHAPE_WEIGHTS = { '1': 1.6, '2s': 3, '2c': 4, '3': 3, '4': 1.4, heal: 0.5 };

// Rotație în sensul acelor de ceas, de r ori câte 90 de grade.
export function rotate(roads, r) {
  return [0, 1, 2, 3].map((i) => roads[(i - r + 4) % 4]);
}

// Monștrii pe zone (imaginile din assets/monsters, câte una drăguță și una horror).
// Fiecare monstru: [cheie, nume, Putere, Mana] pentru fața horror (lupta cu vrăji, 17 Dec).
// Elementul se trage la întâmplare din elementele zonei, la fiecare luptă.
// Șansele de câștig (calculate, nu jucate) sunt în SPELLS.md.
const mk = (list) => list.map(([key, name, power, mana]) => ({ key, name, power, mana }));
export const MONSTERS = {
  1: mk([['bear', 'Bear', 6, 3], ['capra', 'Goat', 4, 2], ['driad', 'Dryad', 4, 2], ['elk', 'Elk', 5, 3], ['ember', 'Ember', 2, 1],
    ['fairy', 'Fairy', 2, 1], ['frogy', 'Frogy', 4, 2], ['mush', 'Mushroom', 5, 2], ['thief', 'Thief', 6, 3], ['wolf', 'Wolf', 7, 3]]),
  2: mk([['dog', 'Dog', 7, 3], ['fox', 'Fox', 7, 3], ['frog', 'Frog', 8, 3], ['gryph', 'Gryphon', 11, 5], ['harpy', 'Harpy', 9, 4],
    ['lizard', 'Lizard', 9, 3], ['pegasus', 'Pegasus', 11, 5], ['skelet', 'Skeleton', 11, 4], ['spider', 'Spider', 11, 5], ['troll', 'Troll', 13, 5]]),
  3: mk([['bird', 'Bird', 10, 4], ['dragon', 'Dragon', 14, 6], ['golem', 'Golem', 13, 5], ['imp', 'Imp', 10, 4], ['medusa', 'Medusa', 12, 6],
    ['minotaur', 'Minotaur', 13, 5], ['moth', 'Moth', 11, 5], ['siren', 'Siren', 11, 6], ['skull', 'Skull', 11, 4], ['vampire', 'Vampire', 13, 6]]),
};
// Bossii din ultima hartă: o singură imagine fiecare (aceeași la cute și horror). Mana 6, Putere 15-17.
export const BOSSES = mk([['druid', 'Druid', 15, 6], ['fairy', 'Fairy', 15, 6], ['nosferatu', 'Nosferatu', 16, 6],
  ['warrior', 'Warrior', 16, 6], ['werewolf', 'Werewolf', 17, 6], ['witch', 'Witch', 17, 6]]).map((b) => ({ ...b, key: 'boss_' + b.key, boss: true, fixed: b.power - 13, dice: 4 })); // 22 Dec: flat la tame 2-4 după boss (Power 15 → 2, 16 → 3, 17 → 4)
// 21 Dec: tame la boss ~30% (medie pe toate 5 hărțile, boți): +1 fix și 4 zaruri de zona 3 (321100), era +4 și 5 (~4%). Lupta cu vrăji rămâne la fel.
