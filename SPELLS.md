# Lupta cu vrăji (17 Dec)

Când îmblânzirea nu merge, cartea monstrului se întoarce pe fața **horror** și te lupți cu vrăjile din mână.

- Monstrul are **Putere** și **Mana**. Poți juca vrăji care costă în total **cel mult Mana lui** (maxim 6 cărți).
- Suma dmg-ului vrăjilor (cu multiplicatorii de element) trebuie să fie **mai mare** decât Puterea. Egal = câștigă monstrul.
- Câștigi = primești o vrajă nouă din pachetul zonei. Pierzi = -1 viață (Shield o oprește), apoi Leave sau Fight again.
- Vrăjile **nu se consumă**: după luptă se întorc în mână (de confirmat).
- Elementul monstrului se trage la întâmplare la fiecare luptă, din elementele zonei. Același lup poate fi Water acum și Fire data viitoare.
- Începi cu **3 vrăji** din pachetul zonei 1. Ai 5 locuri (+ bonusul Spell slots). Când cazi, pierzi jumătate din vrăji, la întâmplare.
- Bonusul legendar Damage (+1/+2/+3) se adaugă la dmg-ul total.

## Elemente

| Zona | Elemente |
|---|---|
| 1 | Fire, Grass, Water |
| 2 | + Air, Rock |
| 3 | + Light, Dark |

Dmg-ul vrăjii (rânduri) asupra monstrului (coloane). 2 = slăbiciune, ½ = rezistență, 1 = neutru.

| vraja \ monstru | Fire | Grass | Water | Air | Rock | Light | Dark |
|---|---|---|---|---|---|---|---|
| Fire  | 1 | **2** | ½ | **2** | ½ | ½ | 1 |
| Grass | ½ | 1 | **2** | ½ | 1 | ½ | ½ |
| Water | **2** | ½ | 1 | 1 | **2** | 1 | ½ |
| Air   | 1 | 1 | 1 | 1 | 1 | ½ | 1 |
| Rock  | 1 | 1 | 1 | 1 | 1 | 1 | ½ |
| Light | 1 | 1 | 1 | 1 | 1 | 1 | **2** |
| Dark  | 1 | 1 | 1 | 1 | 1 | **2** | 1 |

Ce nu ai spus și am ales eu: Air și Rock lovesc neutru Fire/Grass/Water; Light și Dark lovesc neutru tot ce nu e Light/Dark.

## Pachetele de vrăji

Pentru fiecare element al zonei:

| Cost mana | Zona 1 (dmg × copii) | Zona 2 | Zona 3 |
|---|---|---|---|
| 0 | 1 × 4 | 1 × 2 | 2 × 1 |
| 1 | 2 × 3 | 3 × 2 | 3 × 1 |
| 2 | 3 × 2 | 4 × 1 | 5 × 1 |
| 3 | 5 × 1 | 6 × 1 | 7 × 1 |
| **Total** | 30 cărți (3 × 10) | 30 (5 × 6) | 28 (7 × 4) |

## Monștri (Putere / Mana) și șansa de câștig

Șanse calculate (nu jucate), cu jocul cel mai bun din mână, element la întâmplare.
Mâna presupusă: zona 1 = 3 vrăji din zona 1; zona 2 = 2 din zona 1 + 3 din zona 2; zona 3 = 1 + 2 + 2 din zonele 1/2/3.
În paranteză: dacă intri în zonă doar cu vrăji din zona de dinainte.

| Zona 1 | P | M | Șansă |
|---|---|---|---|
| Fairy | 1 | 1 | 86% |
| Goat | 2 | 2 | 92% |
| Ember | 2 | 1 | 65% |
| Frogy | 2 | 1 | 65% |
| Elk | 3 | 3 | 92% |
| Dryad | 3 | 2 | 74% |
| Bear | 4 | 3 | 76% |
| Mushroom | 4 | 2 | 53% |
| Thief | 5 | 3 | 61% |
| Wolf | 6 | 3 | 43% |
| **Media** | | | **71%** |

| Zona 2 | P | M | Șansă |
|---|---|---|---|
| Frog | 5 | 2 | 82% (38%) |
| Dog | 6 | 2 | 68% (22%) |
| Fox | 7 | 3 | 85% (28%) |
| Lizard | 7 | 2 | 48% (10%) |
| Harpy | 8 | 3 | 71% (21%) |
| Spider | 8 | 4 | 87% (27%) |
| Gryphon | 9 | 4 | 74% (17%) |
| Skeleton | 9 | 3 | 56% (14%) |
| Pegasus | 10 | 4 | 61% (14%) |
| Troll | 11 | 4 | 51% (8%) |
| **Media** | | | **68%** |

| Zona 3 | P | M | Șansă |
|---|---|---|---|
| Bird | 8 | 3 | 71% (53%) |
| Imp | 9 | 3 | 57% (39%) |
| Moth | 9 | 4 | 81% (55%) |
| Medusa | 10 | 4 | 69% (47%) |
| Skull | 10 | 3 | 46% (32%) |
| Golem | 11 | 4 | 55% (33%) |
| Siren | 11 | 5 | 70% (46%) |
| Minotaur | 12 | 4 | 44% (29%) |
| Vampire | 12 | 5 | 60% (39%) |
| Dragon | 13 | 5 | 48% (30%) |
| **Media** | | | **60%** |

| Bossi | P | M | Șansă |
|---|---|---|---|
| Druid, Fairy | 14 | 5 | 39% |
| Nosferatu, Warrior | 15 | 5 | 32% |
| Werewolf, Witch | 16 | 5 | 24% |

Ca la zaruri: zona 1 mai ușoară, zonele 2 și 3 mai grele. Calculul e în `tools/spells_odds.py`.
