# Cute Dungeon

Prototip de joc de masă, jucat în browser. Stil pixel art, jucători ocazionali 16+, un fel de Carcassonne cu monștri.

Starea acum: **prototip jucabil în browser** (doar pe calculator, 1 jucător). Lupta e deocamdată simplă, vrăjile nu au încă efect.

## Cum joci prototipul

1. Deschide `index.html` printr-un server (de exemplu GitHub Pages). Dacă îl deschizi direct ca fișier, browserul îl blochează.
2. Alegi personajul (butonul „Întoarce” arată cealaltă față a cărții).
3. În dreapta ai 3 plăci în mână. Apeși pe una, o rotești (tasta **R**, clic dreapta pe hartă sau butonul ⟳) și o pui pe un loc verde de pe hartă.
4. O placă se poate pune doar lângă alta, cu drumurile potrivite, și trebuie să lase măcar un drum deschis (ca harta să nu se blocheze).
5. După ce pui placa, explorezi ce e pe ea: monstru, comoară, fântână sau nimic.
6. Harta are 13 x 13 locuri: jos Pădurea (zona 1), la mijloc Muntele (zona 2), sus Peștera (zona 3). După 5 plăci puse în Peșteră tragi bârlogul Dragonului. Îl învingi și ai câștigat.

## Ideea

- Pui plăci pătrate pe o hartă cu grid, explorezi, găsești comori sau monștri.
- Un monstru poate fi **îmblânzit**. Dacă reușești, devine animalul tău și îți dă un zar în plus. Dacă nu reușești, te lupți cu el.
- Harta are 3 regiuni (3 niveluri de avansare, cele 3 tipuri de teren din folderul `tillings`). La început regiunile sunt foarte estompate (greyed out), iar ca să treci de la una la alta pui plăci și avansezi pe hartă.
- O partidă ar trebui să dureze 10-20 de minute.

## Reguli de bază

- Harta e un pătrat de ~65x65 cm (în varianta fizică), o placă are ~5 cm. În browser: grid pătrat.
- Prototip pentru **1 jucător**.
- Jucătorul ține **3 plăci în mână** și alege una (ca să nu rămână blocat). Dacă nu poate pune nicio placă, aruncă una și trage alta. Plăcile cu "block" sunt foarte rare.
- **O mutare = pui o placă și explorezi ce e pe ea** (luptă cu monstru, deschizi comoară etc.).
- Mutări pe tură: 1 pentru toate clasele, până primești bonusuri.

## Clase și personaje

Fiecare personaj e o carte cu două fețe, femeie sau bărbat (întorci cartea).

| Clasă | Vieți | Mutări | Zaruri de start | Personaje (femeie / bărbat) |
|---|---|---|---|---|
| A | 4 | 1 | 1 zar `3 2 1 1 0 0` | Războinic (warrior 05 / warrior 08), Vampir (vampire 04 / vampire 05) |
| B | 3 | 1 | 2 zaruri `2 1 1 1 0 0` | Zână (fairy 01 / fairy 05), Vrăjitoare (witch 06.6 / witch 09 wizzard) |
| C | 2 | 1 | 3 zaruri `1 1 1 1 0 0` | Druid (druid 02 / druid 05), Lup (wolf 3 / wolf 4 boy) |

## Îmblânzirea

Jucătorul și monstrul aruncă zaruri. **Câștigă cine are totalul mai mare. La egalitate câștigă monstrul.**

- **Jucătorul** arată cu zarurile clasei lui. Fiecare animal îmblânzit dă **+1 zar** `1 1 1 0 0 0`, dar **maximum 6 zaruri în total**. Ce ar fi peste 6 devine **bonus fix**: +1 în zona 2, +3 în zona 3.
- **Monstrul** are un **număr fix** plus zaruri `1 1 1 0 0 0` (fețele zarului se citesc ca valori de pe cele 6 fețe).

| Zona | Număr fix al monstrului | Zaruri ale monstrului |
|---|---|---|
| 1 | 0 | 1-3 (4 rar) |
| 2 | 2 | 1-4 |
| 3 | 4 | 2-5 |

Șanse calculate (nu testate în joc): zona 1 între ~40% și 97%, zona 2 între ~50% și 85%, zona 3 între ~40% și 76%. Scriptul `tools/odds.py` le recalculează.

Dacă **reușești**: monstrul devine animalul tău, primești un zar în plus și o vrajă la întâmplare.
Dacă **nu reușești**: întorci cartea și te lupți cu el cu vrăjile tale. Dacă îl învingi, primești o vrajă.

## Vieți, înfrângere, câștig

- Dacă pierzi toate viețile **nu e game over**: ratezi **1 tură** (cooldown), pierzi **50% din vrăji** și revii cu **1 viață**, dacă nu găsești o fântână cu heal.
- **Câștigi** dacă treci prin cele 3 regiuni și învingi bossul din ultima.

## Comori

Comorile dau bonusuri permanente (câte unul din: o luptă în plus, energie, zar, daune brute, viață).

## Ce e provizoriu în prototip (de schimbat după ce hotărâm)

- **Lupta**: dacă monstrul nu se lasă îmblânzit, aruncați din nou zarurile, la fel ca la îmblânzire. Câștigi = primești o vrajă. Pierzi = pierzi 1 viață.
- **Vrăjile** sunt doar un număr, nu fac nimic încă.
- **Bossul** (Dragonul): 4 fix + 5 zaruri, nu poate fi îmblânzit. Dacă pierzi, rămâne pe hartă și îl poți ataca din nou (apeși pe el).
- **Comorile** dau la întâmplare: +1 viață, +1 zar, +1 daune (la fiecare aruncare), +1 energie (o mutare în plus pe tură, maximum 2) sau o luptă în plus (repeți o luptă pierdută).
- **Ce găsești pe o placă**: pe drumuri 45% monstru, 12% comoară, 4% fântână; la fundături 50% comoară, 35% monstru. Castelele vindecă, peștera din zona 2 are mereu comoară.
- **Zarurile peste 6**: fiecare zar în plus devine bonus fix (+1 în zona 2, +3 în zona 3).
- Plăcile trase sunt din cea mai înaltă zonă la care ai ajuns. Dacă o pui în altă zonă, primește desenul zonei aceleia.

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
