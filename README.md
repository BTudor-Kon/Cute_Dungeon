# Cute Dungeon

Prototip de joc de masă, jucat în browser. Stil pixel art, jucători ocazionali 16+, un fel de Carcassonne cu monștri.

Starea acum: **prototip jucabil în browser** (doar pe calculator, 1-4 jucători pe rând). Lupta e deocamdată simplă, vrăjile nu au încă efect.

## Cum joci prototipul

1. Deschide `index.html` printr-un server (de exemplu GitHub Pages). Dacă îl deschizi direct ca fișier, browserul îl blochează.
2. Alegi câți jucători sunt (1-4, la același calculator, pe rând), apoi fiecare își alege personajul (butoanele „Femeie” și „Bărbat” arată cele două fețe ale cărții).
3. Harta are 13 x 13 locuri, în cercuri: marginea e Pădurea (zona 1), apoi Muntele (zona 2), iar în centru Peștera (zona 3) cu **Dragonul**. Fiecare jucător pornește de la mijlocul unei laturi, în dreptul scaunului lui. Se joacă pe aceeași hartă.
4. În dreapta ai 3 plăci în mână. Apeși pe una, o rotești (tasta **R**, clic dreapta pe hartă sau butonul ⟳) și o pui pe un loc verde.
5. O placă se poate pune doar lângă alta, cu drumurile potrivite, și trebuie să lase măcar un drum deschis. Dacă harta se blochează, poți pune o placă lângă oricare alta.
6. După ce pui placa, explorezi ce e pe ea: monstru, comoară, fântână sau nimic.
7. Ca să ajungi la Dragon, pui o placă cu drum în fața lui (locul de sub el). Câștigă primul care îl învinge.
8. Vederi: „Masa” arată toată camera cu harta pe masă, „Zoom” arată harta mare. Treci de la una la alta cu butonul din stânga sus sau cu un clic pe hartă.

## Ce e provizoriu în prototip (de schimbat după ce hotărâm)

- **Lupta**: dacă monstrul nu se lasă îmblânzit, aruncați din nou zarurile, la fel ca la îmblânzire. Câștigi = primești o vrajă. Pierzi = pierzi 1 viață, apoi **pleci** sau **lupți din nou** (riști încă o viață).
- **Vrăjile** sunt doar un număr, nu fac nimic încă. **Spell energy** (5/5, albastru) e doar afișat, inactiv.
- **Bossul** (Dragonul): 4 fix + 5 zaruri, nu poate fi îmblânzit. Dacă pierzi, rămâne acolo și poți încerca din nou. E foarte greu pentru un personaj fără bonusuri.
- **Panou**: vieți, mutări (papuc), spell energy, zaruri (ex. `3x 111100`), până la **3 bonusuri**, până la **3 monștri îmblânziți** (fiecare dă +1 zar) și vrăji. Dacă nu mai ai loc, alegi ce lași în urmă.
- **Comorile** dau: 60% +1 viață maximă, 10% zar, 5% mutare, 5% daune (+1 în zona 1, +2 în zonele 2 și 3), 5% poțiune de revive (la 0 vieți te ridici cu viața plină), 5% un loc în plus (4 monștri și 4 bonusuri), 10% +1 spell energy. Procentele nu sunt hotărâte definitiv (am pus 60% la viață ca să iasă 100%).
- **Ce găsești pe o placă**: pe drumuri 45% monstru, 12% comoară, 4% fântână; la fundături 50% comoară, 35% monstru. Castelele vindecă, peștera din zona 2 are mereu comoară.
- **Zarurile peste 6**: fiecare zar în plus devine bonus fix (+1 în zona 2, +3 în zona 3).
- Plăcile trase sunt din cea mai înaltă zonă la care ai ajuns. Dacă o pui în altă zonă, primește desenul zonei aceleia.
- **Jucători multipli**: pe rând, la același calculator. Online (fiecare de pe calculatorul lui) nu se poate încă.

## Ce nu e hotărât încă

- Vrăjile și lupta: câte sloturi, cum funcționează cele 5 niveluri de cost, ce face fiecare vrajă.
- Puteri speciale pe personaj.
- Detalii despre recompensa exactă de la monștri și despre comori.
- Cum arată bossul final.

## Fișiere

- `index.html`: pagina jocului.
- `src/game.js`: jocul (harta, plăcile, monștrii, turele).
- `src/tiles.js`: plăcile (ce drumuri are fiecare) și monștrii pe zone.
- `src/rules.js`: regulile de mai sus ca date (clase, zaruri, zone), folosit de joc.
- `src/style.css`: cum arată.
- `tools/odds.py`: calculează șansele de îmblânzire.
- `assets/`: imaginile micșorate pentru web (originalele sunt pe calculatorul lui Tudor, în `Agent Hollow\Projects\Board Game`). S-au folosit plăcile din `tillings` (2.x, 4.x, 6.x), nu cele din `new Tiles`.
