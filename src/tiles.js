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
const mk = (list) => list.map(([key, name]) => ({ key, name }));
export const MONSTERS = {
  1: mk([['bear', 'Bear'], ['capra', 'Goat'], ['driad', 'Dryad'], ['elk', 'Elk'], ['ember', 'Ember'],
    ['fairy', 'Fairy'], ['frogy', 'Frogy'], ['mush', 'Mushroom'], ['thief', 'Thief'], ['wolf', 'Wolf']]),
  2: mk([['dog', 'Dog'], ['fox', 'Fox'], ['frog', 'Frog'], ['gryph', 'Gryphon'], ['harpy', 'Harpy'],
    ['lizard', 'Lizard'], ['pegasus', 'Pegasus'], ['skelet', 'Skeleton'], ['spider', 'Spider'], ['troll', 'Troll']]),
  3: mk([['bird', 'Bird'], ['dragon', 'Dragon'], ['golem', 'Golem'], ['imp', 'Imp'], ['medusa', 'Medusa'],
    ['minotaur', 'Minotaur'], ['moth', 'Moth'], ['siren', 'Siren'], ['skull', 'Skull'], ['vampire', 'Vampire']]),
};
// Bossii din ultima hartă: o singură imagine fiecare (aceeași la cute și horror).
export const BOSSES = mk([['druid', 'Druid'], ['fairy', 'Fairy'], ['nosferatu', 'Nosferatu'],
  ['warrior', 'Warrior'], ['werewolf', 'Werewolf'], ['witch', 'Witch']]).map((b) => ({ ...b, key: 'boss_' + b.key, boss: true, fixed: 4, dice: 5 }));
