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
  { id: '4.4', zone: 2, roads: [1, 0, 1, 1] },
  { id: '4.5', zone: 2, roads: [1, 0, 1, 1] },
  { id: '4.6', zone: 2, roads: [1, 0, 1, 0] },
  { id: '4.7', zone: 2, roads: [1, 1, 0, 1] },
  { id: '4.8', zone: 2, roads: [0, 0, 0, 1] },
  { id: '4.9', zone: 2, roads: [0, 0, 1, 0] },
  { id: '4.10', zone: 2, roads: [0, 0, 1, 0], special: 'chest' },
  { id: '4.11', zone: 2, roads: [0, 0, 1, 0], special: 'heal' },
  // Zona 3: peșteră cu cristale
  { id: '6.1', zone: 3, roads: [0, 1, 1, 0] },
  { id: '6.2', zone: 3, roads: [0, 1, 0, 1] },
  { id: '6.3', zone: 3, roads: [1, 1, 1, 1] },
  { id: '6.4', zone: 3, roads: [1, 0, 1, 1] },
  { id: '6.5', zone: 3, roads: [1, 1, 1, 0] },
  { id: '6.6', zone: 3, roads: [0, 1, 1, 1] },
  { id: '6.7', zone: 3, roads: [1, 0, 1, 0] },
  { id: '6.8', zone: 3, roads: [0, 1, 1, 1] },
  { id: '6.9', zone: 3, roads: [0, 0, 1, 0] },
  { id: '6.10', zone: 3, roads: [0, 0, 1, 0], special: 'boss' },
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
  1: mk([['bear', 'Bear', 4, 3], ['capra', 'Goat', 2, 2], ['driad', 'Dryad', 3, 2], ['elk', 'Elk', 3, 3], ['ember', 'Ember', 2, 1],
    ['fairy', 'Fairy', 1, 1], ['frogy', 'Frogy', 2, 1], ['mush', 'Mushroom', 4, 2], ['thief', 'Thief', 5, 3], ['wolf', 'Wolf', 6, 3]]),
  2: mk([['dog', 'Dog', 6, 2], ['fox', 'Fox', 8, 3], ['frog', 'Frog', 6, 2], ['gryph', 'Gryphon', 10, 4], ['harpy', 'Harpy', 8, 3],
    ['lizard', 'Lizard', 7, 2], ['pegasus', 'Pegasus', 10, 4], ['skelet', 'Skeleton', 9, 3], ['spider', 'Spider', 9, 4], ['troll', 'Troll', 11, 4]]),
  3: mk([['bird', 'Bird', 9, 3], ['dragon', 'Dragon', 13, 5], ['golem', 'Golem', 11, 4], ['imp', 'Imp', 9, 3], ['medusa', 'Medusa', 10, 4],
    ['minotaur', 'Minotaur', 12, 4], ['moth', 'Moth', 10, 4], ['siren', 'Siren', 11, 5], ['skull', 'Skull', 10, 3], ['vampire', 'Vampire', 12, 5]]),
};
// Bossii din ultima hartă: o singură imagine fiecare (aceeași la cute și horror). Mana 5, Putere 14-16.
export const BOSSES = mk([['druid', 'Druid', 14, 5], ['fairy', 'Fairy', 14, 5], ['nosferatu', 'Nosferatu', 15, 5],
  ['warrior', 'Warrior', 15, 5], ['werewolf', 'Werewolf', 16, 5], ['witch', 'Witch', 16, 5]]).map((b) => ({ ...b, key: 'boss_' + b.key, boss: true, fixed: 4, dice: 5 }));
