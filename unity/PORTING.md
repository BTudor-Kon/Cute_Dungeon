# Ghid de portare: Cute Dungeon din web în Unity

Starea: port făcut pe 29 Dec 2026, după varianta web **v1.41** (PR 141).
Folderul nu se ține la zi cu fiecare schimbare din web. Se actualizează doar la cerere.

## 1. Cum e gândit

Web-ul are totul într-un singur fișier mare (`src/game.js`, ~3.800 de rânduri): reguli, desen, ferestre, sunete.
În Unity e despărțit în două:

| Strat | Unde | Ce face | Folosește Unity? |
|---|---|---|---|
| Core | `Scripts/Core` | regulile, starea, botul | **Nu** (se compilează și se testează în consolă) |
| Game | `Scripts/Game` | ce vezi și pe ce apeși | Da |

Regula de aur: **nicio regulă de joc în Scripts/Game**. Game doar citește `Engine` și cheamă metodele lui.
Așa poți schimba oricând interfața (IMGUI acum, UGUI sau UI Toolkit mai târziu) fără să atingi regulile.

### Ferestrele (Prompt)

În web, fiecare fereastră avea un callback „next” (ce se întâmplă după ce apeși). În C# e la fel:

- `engine.Prompt == null` → jucătorul de la rând face o acțiune pe hartă.
- `engine.Prompt != null` → jocul așteaptă răspunsul la fereastra aceea. `Prompt.Kind` spune care e.

| Prompt.Kind | Ce arăți | Răspuns |
|---|---|---|
| Meet | monstrul (fața cute), Tame | `Tame()`, Druid: `Leave()` |
| TameResult | zarurile tale vs monstru | câștig: `Continue()`; pierdere: `StartFight()` sau `Reroll()` |
| SpellFight | monstrul horror, Power, Mana, mâna | `Attack(listă de indici)` |
| Reward | 3 cărți (4 la Overkill) | `ChooseReward(i)` sau `ChooseReward(-1)` = Skip |
| FightLost | ai pierdut | `Continue()` (= Leave) |
| SpellsFull / MonstersFull | sloturi pline | `AnswerFull(ce arunci)` sau `AnswerFull(null)` = Skip |
| BonusesFull | bonusuri pline | `AnswerBonusFull(i)` sau `-1` |
| Steal | după PvP | `Steal(vraja, monstrul, ce tai la tine)` sau `Steal(-1, -1)` |
| Chest, Rest, Revive, Fell, BossBeaten, PvpResult | doar text | `Continue()` |
| Victory | clasamentul | (meniu nou) |

### Acțiunile pe hartă

`WalkTo(pos)`, `FinishWalk()`, `PlaceTile(pos)`, `SelectHandZone(z)`, `SelectTile(i)`, `RotateHandTile()`,
`Resolve()` (Fight / Explore / Rest), `Skip()`, `DropTile()`, `BackToStart()`, `StartRotate()` / `RotateHere()` / `FinishRotate(ok)`,
`RetraceTo(pos)` (Old tile), `AttackBoss()`, `ComeInPeace()`, `FightPlayer()`, `FightMonsterAtMeet()`, `DrinkPotion()`, `EndTurn()`.

Întrebări pentru UI: `ValidCells(placă)`, `WalkTargets()`, `BossTarget()`, `FullyStuck()`, `CanPlace()`, `CanRotateHere()`, `PlayerDice()`, `SpellCap()`.

Evenimente: `OnLog` (textul din jurnal) și `OnEvent` (tame, spell_fight, knocked_out, boss_beaten) pentru sunete, animații, statistici.

## 2. Ce corespunde cu ce (web → C#)

| web (`src/`) | C# |
|---|---|
| `rules.js`, `tiles.js` (date) | `Data.cs` (`Rules`) |
| `modes.js` (`seededRand`, `heightNoise`, `genRandomMap`, `diamondZones`) | `Modes.cs`, `Rng.cs` (`Mulberry32`) |
| `startGame`, `setupGridBoard` | `Engine.NewGame` |
| `buildDeck`, `drawTile`, `fillHand`, `syncHandZone` | la fel, în `Engine` |
| `candidateCells`, `validCells`, `anyMovePossible`, `artFor`, `placeTile`, `contentOf` | la fel |
| `walkTargets`, `walkTo`, `retraceTargets`, `retraceTo`, `backToStart`, `discardSelected` | `WalkTargets`, `WalkTo`, `RetraceTargets`, `RetraceTo`, `BackToStart`, `DropTile` |
| `startRotate`, `rotateHere`, `finishRotate` | la fel |
| `resolvePending`, `skipPending`, `endTurnNow`, `afterMove`, `nextPlayer` | `Resolve`, `Skip`, `EndTurn`, `AfterMove`, `NextPlayer` |
| `meetMonster`, `tame`, `fight`, `bossFight`, `bossBeaten` | `MeetMonster`, `DoTame`, `Fight` + `Attack`, `BossFight`, `BossBeaten` |
| `openChest`, `gainBonus`, `gainPet`, `gainSpell`, `drawSpell` | la fel |
| `knockedOut`, `defeat`, `downOther`, `loseSpells` | `KnockedOut`, `DownOther`, `LoseSpells` |
| `pvpFight`, `stealSpell` | `FightPlayer`, `StealFrom` + `Steal` |
| `tools/sim/bots.mjs` | `Bot.cs` |

Ce **nu** e portat din `game.js`: desenul hărții și al ferestrelor, efectele (`fx.js`), sunetele (`music.js`), tutorialul (`tutorial.js`),
online (`online.js`), Demo Test (`src/demo/`), consola de admin, telemetria, turul 0 de la Free for all.

## 3. Verificarea

`unity/tools/CoreSim`:

- `--check`: generatorul Mulberry32 dă exact aceleași numere ca în web, harta Random cu seed 777 iese la fel
  (zone 231/202/143, boss la 15,10), Diamond 13x13 are 60/68/41 locuri pe zone, pachetele Digital 90/100/65, 135/85/35, 80/80/95. Toate OK.
- 200 de partide pe fiecare hartă, 2 jucători, boți Expert, 0 erori (29 Dec):

| Hartă | Boss bătut | Ture până la final | Tame z1/z2/z3 | Vrăji z1/z2/z3 |
|---|---|---|---|---|
| Square | 95% | 32 | 80 / 51 / 40% | 73 / 58 / 38% |
| Diamond | 97% | 34 | 75 / 57 / 54% | 74 / 64 / 48% |
| Band | 97% | 50 | 79 / 60 / 64% | 76 / 62 / 48% |
| Random | 94% | 73 | 87 / 77 / 69% | 73 / 61 / 49% |

(prima încercare, fără bossi). Procentele de tame și vrăji sunt aproape de cele din web.
Botul C# termină partidele mai repede decât botul web (Diamond: ~34 ture față de ~46). Botul web se blochează mai des
(cartea Old tile apare de ~2 ori pe partidă) și pierde mai mult timp lângă boss. Regulile sunt aceleași; diferența e în cum
aleg boții drumul, nu în joc.

Cât portam, am găsit un bug în botul web: nu vedea elementul monstrului în lupta cu vrăji (citea un `title` care nu mai există)
și juca cărțile cele mai mari fără să țină cont de x2 / x½. E reparat în PR 141 (`fightEl` citește `data-el`).

## 4. Cum continui (ordinea pe care o recomand)

1. **Interfața adevărată**: înlocuiește IMGUI cu UGUI (Canvas) sau UI Toolkit. Harta = un `GameObject` pe loc cu `SpriteRenderer`
   (pozele din `Resources/Tiles`, rotite cu `transform.rotation`). Regula „mărimi fixe, nimic nu sare” din `CLAUDE.md` se aplică și aici.
2. **Sunetele**: `OnEvent` → `AudioSource.PlayOneShot`. Numele fișierelor sunt aceleași ca în web (`dice`, `tame_win`, `chest_rare`, `fire3`...).
   Toate sunt deja la aceeași tărie (-18 LUFS). Muzica: `Resources/Audio/The_Wandering_Dorian`, 3% volum la început.
3. **Animațiile**: zarurile (VS mare, două mese, zarurile ard), efectele vrăjilor pe niveluri 1-4, tăietura pe inimă la 700 ms și sunetul la 730 ms.
   Timpii exacți sunt în `src/fx.js` și în notele din `game.js`.
4. **Free for all**: pătratul 3x3 din mijloc (`setupFreeBoard`), săgețile din tura 0 (`placeArrow`, `arrowCells`), bossi trași din pachet
   (`refillBossBag`, jucători + 2 bossi), fără regula de zonă la plăci.
5. **Online**: în web e host-authoritative (PeerJS). În Unity: Netcode for GameObjects + Relay, hostul ține `Engine`, ceilalți trimit doar acțiuni.
   Motorul e făcut pentru asta: o acțiune = un apel de metodă.

## 5. Capcane știute

- Hărțile Random trebuie să folosească **același seed** pentru desenul mic și pentru joc (`Modes.Build(..., seed)`).
- `P.Meet` e -1 când nu e nimeni pe placă. În web a fost un bug cu jucătorul 0 (Player 1) luat drept „nimeni”.
- Elementul monstrului se alege când îl vezi prima dată și rămâne același dacă pleci și te întorci (29 Dec).
- Fairy își rotește placa gratis și cu 0 energie, o dată pe tură. Celelalte personaje plătesc 1 energie.
- Scutul (3 bariere) apără și la lupta cu vrăji și la PvP.
- Cartea +2 Steps se simte din tura în care o iei; dacă o arunci, pașii scad pe loc.
- Pachetele de plăci se refac singure când se termină (aceeași mărime).
