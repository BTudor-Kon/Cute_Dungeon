# Statistici de joc (telemetrie, 18 Dec)

`src/telemetry.js` trimite evenimente anonime către un Google Sheet. Cât timp `ENDPOINT` e gol, nu se trimite nimic și nu apare niciun mesaj.

**Pornire:** lipește linkul `.../exec` în `ENDPOINT` (src/telemetry.js). Ghidul pentru Google e în `GHID-Google-Sheet.txt` (în folderul proiectului). Când schimbi balansul, schimbă și `VERSION`, ca să poți filtra în tabel.

**Nu se trimite:** numele scris pe carte, IP, date personale. Jucătorul vede un mesaj jos în stânga pe ecranul de start și poate opri trimiterea (se ține minte în browser). Dacă se folosește consola de admin (~) într-o partidă, partida nu mai trimite nimic.

Coloane fixe: Time, Version, Session (id partidă), Event, `visit` (id vizită în browser). Restul se adaugă singure.

| Eveniment | Detalii |
|---|---|
| game_start | mod, mărime, start, nr. jucători, clase, personaje, vrăjile de start, mărimea ecranului, click-urile din meniu |
| tame | jucător, clasă, personaj, zonă, monstru, zaruri monstru/jucător, totaluri, reușit, încercarea (1 = din prima) |
| spell_gain | vraja primită, câte ai, dacă mâna era plină |
| spell_fight | monstru/boss, element, Power, Mana, vrăjile jucate, dmg, câștigat, încercarea, scut |
| boss_reach | când ajungi la boss, câte plăci ai pus până atunci |
| chest | ce a ieșit și raritatea |
| skip | ce ai sărit (monstru, cutie etc.) |
| zone_change | ai trecut în altă zonă |
| pvp / pvp_peace | atac (cu totaluri, cine a câștigat) sau „Come in peace" |
| knocked_out / revive | cine te-a doborât, vrăji pierdute |
| game_end | win / quit / left, ture, durata în secunde, bossi, de câte ori s-a încheiat tura automat (cronometru), nr. de click-uri și lista butoanelor apăsate (pe context: menu / board / fight / popup) |
| player_end | rezumat pe jucător: vrăji ținute și folosite pe element + favorit, % îmblânzire pe zonă și din prima, lupte câștigate din prima, PvP vs pace, plăci puse, cutii, bossi, vieți pierdute, ture până la boss, cât gândește înainte de prima acțiune dintr-o tură (medie și maxim) |
| (în game_end) | `hover`: pe ce a ținut mouse-ul peste 0,8 s (cărți, panou, zaruri (i), pachete, roata de elemente etc.), cu număr, timp mediu și maxim; `reading`: cât timp a rămas deschisă fiecare fereastră (luptă, îmblânzire, cufăr, mesaje), adică cât a citit |
| (în player_end) | `low_*` și `high_*`: comportament după viețile rămase (low = jumătate din viețile maxime sau mai puțin). Număr de: resolve (a ales Fight/Explore), skip, again (Fight again), leave (a renunțat după pierdere), pvp (a atacat), peace (Come in peace) |
| spell_discard | a refuzat spell-ul primit după o luptă câștigată (Discard), cu elementul lui |
| choice | după o luptă pierdută: a ales `leave` (Try again a fost scos pe 18 Dec), cu viețile din acel moment |
| resolve | a ales să înfrunte ce era pe placă (Fight/Explore), cu viețile |
| drop | când mâna e plină: ce a luat și ce a aruncat (vrăji, bonusuri sau monștri) |
| visit_end | cât a stat în pagină, câte partide a început/terminat |
