# Cute Dungeon

Prototip de joc de masă, jucat în browser. Stil pixel art, jucători ocazionali 16+, un fel de Carcassonne cu monștri.

Starea acum: **prototip jucabil în browser** (textele din joc sunt în engleză) (doar pe calculator, 1-4 jucători pe rând). Lupta cu vrăji are cărți provizorii (fără grafică), vezi [SPELLS.md](SPELLS.md).

## Cum joci prototipul

1. Deschide `index.html` printr-un server (de exemplu GitHub Pages). Dacă îl deschizi direct ca fișier, browserul îl blochează.
2. Alegi câți jucători sunt (1-4, la același calculator, pe rând), apoi fiecare își alege personajul (butoanele „Femeie” și „Bărbat” arată cele două fețe ale cărții).
3. Alegi **modul de joc** (aceeași motor, trei hărți):
   - **Pătrat**: 13 x 13, zone în pătrate concentrice (Pădure la margine, Munte, Peșteră în centru cu **Dragonul**). Fiecare pornește de la mijlocul unei laturi.
   - **Romb**: 13 x 13, pornești din cele 4 colțuri, zonele cresc spre centru (centrul zonei 3 e mai mare). Dragonul e în mijloc.
   - **Band** (16 Dec): 13 x 13, trei benzi orizontale: Pădure jos, Munte la mijloc, Peșteră sus, cu Dragonul sus la mijloc. Toți pornesc de pe rândul de jos.
   - **Random** (16 Dec): 24 x 24 (120 cm). Zonele sunt pete aleatorii, diferite la fiecare joc: cel mai jos = Pădure (40%), mijloc = Munte (35%), cel mai sus = Peșteră (25%), Dragonul în cel mai înalt punct de lângă centru. La început alegi startul: **Middle of the side**, **Corner** sau **Random** (fiecare pe un loc verde la întâmplare, la cel puțin 8 locuri unul de altul).
   - **Free for all** (fostul Liber cu săgeți): vezi mai jos.
   - **Free for all (Liber cu săgeți)**: hartă fără margini, pornește dintr-un pătrat 3x3 în mijloc cu 4 culori (galben jos, albastru stânga, verde sus, roșu dreapta). În **tura 0**, în sensul ceasului, fiecare trage 3 săgeți (înainte, stânga, dreapta), alege una pentru jucătorul următor și le aruncă pe celelalte. Săgeata arată de unde iese prima placă a acelui jucător. Tu decizi când treci la zona următoare (butonul din panou). Sunt **jucători + 1 bossuri** amestecate în plăcile din zona 3, iar jocul se termină când sunt învinși **jucători - 1** bossi (minim 1). Cine are un trofeu de boss câștigă (1-2 câștigători).
4. Ai 3 plăci în mână. Apeși pe una, o rotești (tasta **R**, clic dreapta pe hartă sau butonul ⟳) și o pui pe un loc verde.
5. **Regula peste tot**: pui placa doar lângă placa pe care stai, pe drumul ei, cu drumurile potrivite. Nu te teleportezi, nu pui pe drumul altui jucător, nu te atacă nimeni. Dacă nu mai ai loc, arunci o placă (trage alta) sau te întorci pe o placă veche de-a ta (consumă mutarea). Nu e limită de plăci: se trag din setul mare, iar limita e harta.
6. După ce pui placa, explorezi ce e pe ea: monstru, comoară, fântână sau nimic.
7. La modurile 1 și 2 câștigă primul care îl învinge pe Dragon (pui o placă cu drum spre el). La modul 3 vezi mai sus.
8. După mutare apare **Încheie tura** (în dreapta hărții) și un cronometru de 15 secunde, după care tura se încheie singură. Până atunci poți privi sau aranja inventarul.
9. Vederi: „Masa” arată toată camera cu harta pe masă, „Zoom” arată harta mare. Treci de la una la alta cu butonul din stânga sus sau cu un clic pe hartă.

## Schimbări 10 Dec

- Culorile jucătorilor sunt aceleași peste tot: P1 roșu, P2 albastru, P3 verde, P4 portocaliu (și în modul Free).
- **Free**: hartă 35 x 35 cu pătrățele mici (pe masă se vede toată, la zoom doar cât s-a extins).
- **Tura 0 (Free)**: fiecare jucător are 3 săgeți gri (Forward, Left, Right). Alege una și un loc lângă pătratul 3x3. Acolo pune prima placă, iar drumul ei trebuie să iasă în direcția săgeții.
- **Free**: deasupra plăcilor din mână sunt 3 tab-uri Zone 1 / 2 / 3. Fiecare zonă are mâna ei de 3 tiles, păstrată când schimbi.
- O placă nouă se leagă prin **cel puțin 1 drum** (de placa pe care stai), nu mai trebuie să se potrivească cu toți vecinii.
- **Opțiunile din dreapta** (mereu acolo, le folosești și când nu ești blocat): arunci placa aleasă (prima pe tură e gratis), te întorci la start (1 energie) sau rotești placa pe care stai (1 energie; orice placă, mai puțin piața din mijloc și bossul; fiecare apăsare = 90° în sensul acelor de ceas). **Blocat de tot**: apare și „Old tile” (mergi pe o placă veche de-a ta).
- **Pașii turei**, jos la mijloc: 1. Place a tile → 2. Fight / Explore (sau Skip) → 3. End turn (cu 15 secunde).
- Jos în dreapta: **3 pachete** (Forest 60, Mountain 40, Cave 30) cu câte cărți au rămas; teancul scade la fiecare 5%.
- **Tura 0 (regulă strânsă)**: fiecare pune săgeata pe cele 3 locuri de pe latura altui jucător (P1 roșu pune pe latura lui P4 portocaliu, P2 pe a lui P1, P3 pe a lui P2, P4 pe a lui P3). Prima placă a acelui jucător se pune în fața săgeții, în direcția în care arată (nu peste ea).
- La zoom, masa din fundal crește odată cu harta. Fereastra de luptă are mereu aceeași mărime.
- **Zoom** (butonul „Zoom in”): scroll = zoom in/out (sub cursor), tragi cu mouse-ul sau apeși săgețile de la tastatură ca să muți harta, „Fit all” o aduce înapoi pe tot ecranul.
- Lupta: imaginile nu se mai mișcă, zarurile stau lângă monstru și erou și se rostogolesc.

## Ce e provizoriu în prototip (de schimbat după ce hotărâm)

- **Lupta** (17 Dec): dacă monstrul nu se lasă îmblânzit, se întoarce pe fața horror și te lupți cu **vrăjile** din mână (Putere, Mana, elemente). Totul în [SPELLS.md](SPELLS.md). Cărțile de vrăji sunt provizorii: simbolul elementului, dmg-ul și costul de mana.
- **Bossul** (Dragonul): 4 fix + 5 zaruri, nu poate fi îmblânzit. Dacă pierzi, rămâne acolo și poți încerca din nou. E foarte greu pentru un personaj fără bonusuri.
- **Panou**: vieți, energy, zaruri (ex. `3x 111100`), până la **3 bonusuri**, până la **3 monștri îmblânziți** (fiecare dă +1 zar) și vrăji. Dacă nu mai ai loc, alegi ce lași în urmă.
- **Comorile** (pachet de 105 cărți; fișa are 3 locuri de bonus și 3 de monștri, fixe, fără extra sloturi): **comun** 59 +1 viață maximă; **rar** 9 zar, 9 Spell slots (+1 / +2 / +3 locuri de vrajă în zona 1 / 2 / 3); **epic** 5 mutare, 5 poțiune full HP (stă într-un slot; apeși Drink când vrei, te vindecă complet și cartea se aruncă), 3 +1 flat, 5 +2 Steps (5 pași pe tură); **legendar** câte 2 din: Revive (revii cu 1 viață, fără tură pierdută), Daune +1/+2/+3 (zona 1/2/3), Taming reroll (2 reluări ale zarurilor la îmblânzire), Shield (prima luptă pierdută nu costă o viață).
- **Ce găsești pe o placă** (16 Dec): pe drumuri 69% monstru, 16% comoară, 3% fântână, 12% nimic; la fundături 55% monstru, 45% comoară (risc/recompensă). Media: ~67% monstru, ~20% comoară, ~3% fântână, ~10% nimic. Castelele vindecă, peștera din zona 2 are mereu comoară.
- **Zarurile nu au maxim**: arunci toate zarurile pe care le ai.
- **Dmg flat** vine doar din cărți: **Damage** (legendară, +1 / +2 / +3 după zona cufărului) și **+1 flat** (epică, 3 cărți în pachet, +1 în toate zonele). Se adună.
- Plăcile trase sunt din cea mai înaltă zonă la care ai ajuns. Dacă o pui în altă zonă, primește desenul zonei aceleia.
- **Jucători multipli**: pe rând, la același calculator. Online (fiecare de pe calculatorul lui) nu se poate încă.

## Ce nu e hotărât încă

- Vrăjile și lupta: câte sloturi, cum funcționează cele 5 niveluri de cost, ce face fiecare vrajă.
- Puteri speciale pe personaj.
- Detalii despre recompensa exactă de la monștri și despre comori.
- Cum arată bossul final.

## Fișiere

- `index.html`: pagina jocului.
- `src/game.js`: jocul (harta, plăcile, monștrii, turele), comun pentru cele 3 moduri.
- `src/modes.js`: cele 3 moduri (mărimea hărții, zonele, punctele de start, laturile din modul liber).
- `src/tiles.js`: plăcile (ce drumuri are fiecare) și monștrii pe zone.
- `src/rules.js`: regulile de mai sus ca date (clase, zaruri, zone), folosit de joc.
- `src/style.css`: cum arată.
- `tools/odds.py`: calculează șansele de îmblânzire.
- `assets/`: imaginile micșorate pentru web (originalele sunt pe calculatorul lui Tudor, în `Agent Hollow\Projects\Board Game`). S-au folosit plăcile din `tillings` (2.x, 4.x, 6.x), nu cele din `new Tiles`.

### Romb + hover (10 Dec, seara)
- Harta Diamond: zonele noi (varianta G): verde 60 / albastru 68 / mov 41 pătrățele.
- Animația cu săgeată + fața personajului apare și la prima mutare (toate modurile).
- Cu un tile ales, toate locurile libere din jurul tile-ului tău sunt colorate: verde = intră, roșu = nu intră. Pe hover vezi tile-ul, iar rotița mouse-ului îl rotește (devine verde când intră).

## Online co-op (22 Dec)
- Menu on the left: **Online co-op** opens a room and shows a link (`?room=CODE`). Send it to the other players.
- The host (P1) picks the number of players, the map, and presses Start. Seats above the chosen number are locked.
- Each guest picks their own hero on their own computer. The map and players are greyed out for guests.
- The game runs in the host's browser. Guests see a live copy of the host's screen and can click only on their own turn.
- Connection: PeerJS (`src/vendor/peerjs.min.js`, MIT). The free PeerJS server only introduces the browsers; after that they talk directly (WebRTC). If the host closes the page, the game ends.
- Local test on one PC: open `?net=bc` in two tabs of the same browser (BroadcastChannel instead of PeerJS).
