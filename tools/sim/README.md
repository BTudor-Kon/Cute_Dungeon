# Boți de balans (tools/sim)

Boții joacă **jocul adevărat** (`src/game.js`), fără ecran, și apasă aceleași butoane ca un om.
Jocul din browser nu încarcă nimic de aici.

## Cum rulezi

```
cd tools/sim
npm install          # o singură dată (instalează jsdom)
cd ../..
node tools/sim/run.mjs --map diamond --players 2 --games 200 --bot smart
```

Opțiuni:

| opțiune | valori | implicit |
|---|---|---|
| `--map` | `rings` (Square), `diamond`, `band`, `random`, `free` | `rings` |
| `--size` | `physical` (13x13), `digital` (19x19) | `physical` |
| `--start` | `middle`, `corner`, `random` (doar la Random) | `middle` |
| `--players` | 1-4 | 1 |
| `--games` | câte partide | 50 |
| `--bot` | `simple` (Basic), `smart` (Normal), `expert` (Expert) | `smart` |
| `--classes` | ce clase joacă, pe rând (ex. `A`, `AC`) | `ABC` |
| `--seed` | sămânța | 1 |
| `--maxTurns` | partida se oprește aici dacă bossul nu e învins | 200 |
| `--hashes` | arată amprenta fiecărei partide | |
| `--draw` | desenează și tabla (lent, doar pentru verificare) | |
| `--json f.json` | salvează rezultatele brute | |

`--map free` = Free for all: botul pune săgeata la tura 0 și alege din ce zonă trage plăci. În consola ~ din joc: butonul 🤖 Bots.

## Cum funcționează

- `run.mjs` împarte partidele în grupuri de 8 și le joacă în procese separate (`worker.mjs`), 3 în paralel (`--workers`), apoi adună cifrele.

- `harness.mjs` pornește pagina în jsdom, setează `__CD_HEADLESS` (jocul sare peste desenat),
  rulează animațiile pe loc și înlocuiește `Math.random` cu un generator cu sămânță:
  aceeași sămânță = exact aceeași partidă.
- Cifrele vin din aceleași evenimente pe care jocul le trimite la statistici (`T(...)` în game.js),
  prin `globalThis.__cdTrack`.
- `bots.mjs`:
  - **simple**: merge spre boss, joacă vrăjile cu dmg mare cât îi ajunge mana, ia tot, se luptă cu tot.
  - **expert** (24 Dec): ca smart, dar atacă bossul oricând are cel puțin 2 vieți (sau șanse de 20%, sau după tura 60).
  - **smart**: alege cea mai bună combinație de vrăji (cu ×2 / ×½), păstrează vrăjile bune când e plin,
    păstrează bonusurile mai bune, sare peste monștri când are 1 viață, bea poțiunea,
    merge pe drumurile lui ca să pună mai aproape de boss, atacă bossul doar când are șanse (sau după tura 100).
  - Ambii: după o luptă pierdută aleg Leave (lupta cu vrăji nu are noroc, a doua încercare iese la fel).
  - PvP: mereu Come in peace (încă netestat).

## Dovada că jocul nu se schimbă

Aceleași partide cu desenat pornit și oprit dau aceleași amprente:

```
node tools/sim/run.mjs --map diamond --players 2 --games 3 --maxTurns 60 --hashes
node tools/sim/run.mjs --map diamond --players 2 --games 3 --maxTurns 60 --hashes --draw
```
