# Cute Dungeon pentru Unity

Folderul ăsta e jocul Cute Dungeon (varianta web, v1.41) mutat în C#, gata de deschis în Unity.
E făcut o singură dată, la cerere. Când se schimbă jocul web, folderul **nu** se actualizează singur:
se actualizează doar când ceri asta.

## Ce e aici

```
unity/
  CuteDungeon/                      proiectul Unity (deschide FOLDERUL ĂSTA în Unity Hub)
    Assets/CuteDungeon/
      Scripts/Core/                 regulile jocului în C#, fără Unity (se pot testa în consolă)
        Data.cs                     toate numerele: clase, zaruri, monștri, bossi, vrăji, plăci, cufăr
        Rng.cs                      numerele la întâmplare (același generator ca harta Random din web)
        Modes.cs                    hărțile: Square, Diamond, Band (13x13 sau 19x19), Random 24x24
        Model.cs                    starea jocului: jucători, plăci, monștri, bonusuri
        Engine.cs                   motorul: ture, mers, pus plăci, tame, lupta cu vrăji, cufăr, boss, PvP
        Bot.cs                      botul Normal / Expert
      Scripts/Game/                 partea de Unity
        GameBootstrap.cs            pornește jocul singur la Play (nu trebuie scenă)
        CuteDungeonGame.cs          ecranul de start, harta, panoul, ferestrele (IMGUI, simplu)
      Resources/                    toate pozele (PNG) și sunetele
        Tiles/ Characters/ Monsters/ MonstersHD/ Spells/ Items/ UI/ Audio/
    Packages/manifest.json
    ProjectSettings/ProjectVersion.txt   (Unity 2022.3 LTS)
  tools/
    CoreSim/                        test în consolă: joacă partide cu boți pe motorul C#
    UnityCheck/                     verifică fără Unity că scripturile se compilează
  PORTING.md                        ghidul: cum e făcut, ce lipsește, cum continui
```

## Cum îl deschizi (pas cu pas)

1. Instalează **Unity Hub**, apoi din Hub instalează **Unity 2022.3 LTS** (orice 2022.3.x merge).
2. În Unity Hub apasă **Add** → **Add project from disk** și alege folderul `unity/CuteDungeon`.
3. Prima deschidere durează câteva minute (Unity importă pozele).
4. Apasă **Play** (triunghiul de sus). Jocul pornește singur: alegi harta, jucătorii, personajele, apoi Start.
5. Bifează **bot** la un jucător ca să joace calculatorul în locul lui.

Nu ai nevoie de nicio scenă: dacă Unity deschide o scenă goală, e normal, apasă Play.

## Ce merge și ce nu (încă)

Merge: toate regulile din web pentru hărțile Square, Diamond, Band și Random (cu seed), 1-4 jucători,
puterile personajelor, tame cu zaruri, Reroll, lupta cu vrăji cu elemente (x2 / x½), Overkill, recompensa 1 din 3 (4),
sloturi pline, cufărul cu toate cele 105 cărți, scutul (și în PvP), Revive, poțiunea, căderea (pierzi jumătate din vrăji, stai o tură),
bossul din mijloc cu 4 intrări, PvP cu luat 1 vrajă / 1 monstru, boți Normal și Expert.

Nu e portat: Free for all (tura 0 cu săgeți), Demo Test (voxel), tutorialul, online co-op, animațiile și efectele,
muzica și sunetele în joc (fișierele sunt în Resources/Audio, dar nu sunt legate), consola de admin, telemetria.
Interfața e IMGUI (butoane simple), făcută ca punct de pornire, nu ca joc final. Detalii în PORTING.md.

## Testul fără Unity

Ai nevoie de .NET 8 (`dotnet`):

```
cd unity/tools/CoreSim
dotnet run -c Release -- --check                     verifică hărțile și generatorul față de web
dotnet run -c Release -- --map diamond --games 200   200 de partide cu boți Expert, procente pe zone și clase
cd ../UnityCheck && dotnet build                     verifică scripturile Unity
```
