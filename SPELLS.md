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
| Fire | 1 | **2** | ½ | **2** | ½ | ½ | 1 |
| Grass | ½ | 1 | **2** | ½ | 1 | ½ | ½ |
| Water | **2** | ½ | 1 | 1 | **2** | 1 | ½ |
| Air | 1 | **2** | 1 | 1 | 1 | ½ | 1 |
| Rock | **2** | 1 | 1 | 1 | 1 | 1 | ½ |
| Light | 1 | 1 | 1 | 1 | 1 | 1 | **2** |
| Dark | 1 | 1 | 1 | 1 | 1 | **2** | 1 |

Rock dă 2x la Fire, Air dă 2x la Grass (17 Dec). Restul ales de mine: Air și Rock lovesc neutru celelalte; Light și Dark lovesc neutru tot ce nu e Light/Dark.

## Pachetele de vrăji

Pentru fiecare element al zonei:

| Cost mana | Zona 1 (dmg × copii) | Zona 2 | Zona 3 |
|---|---|---|---|
| 0 | 1 × 4 | 1 × 3 | 2 × 2 |
| 1 | 2 × 3 | 3 × 3 | 3 × 3 |
| 2 | 3 × 2 | 4 × 1 | 5 × 2 |
| 3 | 5 × 1 | 6 × 1 | 7 × 1 |
| **Pe element** | 10 | 8 | 8 |
| **Total** | 30 cărți (3 × 10) | 40 (5 × 8) | 56 (7 × 8) |

Minim 8 cărți din fiecare element în fiecare zonă = 2 pe jucător la 4 jucători.

## Monștri (Putere / Mana) și șansa de câștig

Șanse calculate (nu jucate), cu jocul cel mai bun din mână, element la întâmplare.
Mâna presupusă: zona 1 = 3 vrăji din zona 1; zona 2 = 2 din zona 1 + 3 din zona 2; zona 3 = 1 + 2 + 2 din zonele 1/2/3.
În paranteză: dacă intri în zonă doar cu vrăji din zona de dinainte.

| Zona 1 | P | M | Șansă |
|---|---|---|---|
| Fairy | 1 | 1 | 86% |
| Goat | 2 | 2 | 92% |
| Ember | 2 | 1 | 66% |
| Frogy | 2 | 1 | 65% |
| Elk | 3 | 3 | 92% |
| Dryad | 3 | 2 | 74% |
| Bear | 4 | 3 | 75% |
| Mushroom | 4 | 2 | 54% |
| Thief | 5 | 3 | 61% |
| Wolf | 6 | 3 | 44% |
| **Media** | | | **71%** |

| Zona 2 | P | M | Șansă |
|---|---|---|---|
| Dog | 6 | 2 | 74% (22%) |
| Frog | 6 | 2 | 74% (22%) |
| Lizard | 7 | 2 | 58% (9%) |
| Fox | 8 | 3 | 74% (20%) |
| Harpy | 8 | 3 | 75% (20%) |
| Spider | 9 | 4 | 78% (20%) |
| Skeleton | 9 | 3 | 62% (16%) |
| Gryphon | 10 | 4 | 66% (14%) |
| Pegasus | 10 | 4 | 66% (13%) |
| Troll | 11 | 4 | 57% (8%) |
| **Media** | | | **68%** |

| Zona 3 | P | M | Șansă |
|---|---|---|---|
| Bird | 9 | 3 | 63% (47%) |
| Imp | 9 | 3 | 64% (47%) |
| Medusa | 10 | 4 | 70% (49%) |
| Moth | 10 | 4 | 69% (48%) |
| Skull | 10 | 3 | 53% (37%) |
| Siren | 11 | 5 | 70% (46%) |
| Golem | 11 | 4 | 58% (40%) |
| Vampire | 12 | 5 | 61% (38%) |
| Minotaur | 12 | 4 | 48% (32%) |
| Dragon | 13 | 5 | 50% (33%) |
| **Media** | | | **61%** |

| Bossi | P | M | Șansă |
|---|---|---|---|
| Druid, Fairy | 14 | 5 | 43% |
| Nosferatu, Warrior | 15 | 5 | 34% |
| Werewolf, Witch | 16 | 5 | 27% |

Ca la zaruri: zona 1 mai ușoară, zonele 2 și 3 mai grele. Calculul e în `tools/spells_odds.py`.
