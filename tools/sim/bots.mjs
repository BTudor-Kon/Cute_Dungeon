// Boții: joacă la fel ca un om, apăsând butoanele pe care le arată jocul.
// simple = merge spre boss, pune cele mai scumpe vrăji, ia tot ce găsește, se luptă cu tot.
// smart  = alege cea mai bună combinație de vrăji (cu ×2 / ×½), păstrează vrăjile bune când e plin,
//          sare peste monștri când are 1 viață, bea poțiunea, se luptă cu bossul doar când are șanse.
import { elementMult, ZONE_ELEMENTS, monsterDieFor } from '../../src/rules.js';
import { TILES, rotate, MONSTERS } from '../../src/tiles.js';

const parse = (k) => k.split(',').map(Number);

// Cea mai mare lovitură posibilă cu vrăjile din mână: cel mult `cap` cărți (jocul lasă cât ai sloturi de vrăji), cel mult `mana`.
export function bestCombo(spells, mana, el, bonus = 0, cap = Infinity) {
  const n = spells.length;
  let best = { total: bonus, pick: [] };
  for (let mask = 1; mask < 1 << n; mask++) {
    let cost = 0, dmg = 0, cnt = 0;
    for (let i = 0; i < n; i++) if (mask & (1 << i)) { cost += spells[i].cost; dmg += spells[i].dmg * elementMult(spells[i].el, el); cnt++; }
    if (cost > mana || cnt > cap) continue;
    if (dmg + bonus > best.total || (dmg + bonus === best.total && cnt < best.pick.length)) {
      best = { total: dmg + bonus, pick: [...Array(n).keys()].filter((i) => mask & (1 << i)) };
    }
  }
  return best;
}

// Cât de des ar bate monstrul (power, mana) cu mâna asta, pe elementele zonei (element ales la întâmplare).
export function winChance(spells, m, zone, bonus = 0) {
  const els = ZONE_ELEMENTS[zone];
  return els.filter((el) => bestCombo(spells, m.mana, el, bonus).total >= m.power).length / els.length;
}

// 28 Dec: șansa exactă ca suma zarurilor tale să bată monstrul (fără zar aruncat, deci nu schimbă partida).
const sumDist = (faceLists) => faceLists.reduce((d, f) => {
  const n = new Map();
  for (const [s, p] of d) for (const v of f) n.set(s + v, (n.get(s + v) || 0) + p / f.length);
  return n;
}, new Map([[0, 1]]));
export function tameChance(myFaces, myFixed, m) {
  const me = sumDist(myFaces), mo = sumDist(Array.from({ length: m.dice }, () => monsterDieFor(m.zone)));
  let w = 0;
  for (const [a, pa] of me) for (const [b, pb] of mo) if (a + myFixed > b + m.fixed) w += pa * pb;
  return w;
}
const flatBonus = (P) => P.bonuses.filter((b) => b.type === 'dmg' || b.type === 'flat').reduce((a, b) => a + b.val, 0);
const meanDice = (list) => list.reduce((a, d) => a + d.faces.reduce((x, y) => x + y, 0) / d.faces.length, 0);

// Cât valorează o vrajă pentru botul deștept: dmg pe care îl aduce, puțin mai mult dacă e ieftină.
const spellValue = (c) => c.dmg - c.cost * 0.35;
const BONUS_RANK = { revive: 9, gdie: 8, shield: 8, dmg: 8, die: 7, spellslot: 6, steps: 4, move: 5, reroll: 5, fullhp: 4, hp: 3 };

// Nivele (24 Dec): simple = Basic, smart = Normal, expert = Expert (ca Normal, dar mai îndrăzneț la boss:
// îl atacă oricând are cel puțin 2 vieți, fiindcă o luptă pierdută costă doar o viață, iar fiecare încercare e o șansă la trofeu).
export const BOT_LEVELS = [['simple', 'Basic'], ['smart', 'Normal'], ['expert', 'Expert']];
export function makeBot(kind = 'simple') {
  const expert = kind === 'expert';
  const smart = kind === 'smart' || expert;
  return {
    kind,
    // Un singur pas. Întoarce false când nu mai are ce face (partida s-a terminat).
    act(G) {
      const { cd, $, $$, click, modalOpen, buttons } = G;
      const S = cd.state;
      const P = S.players[S.cur];
      if (modalOpen()) return this.modal(G, S, P);
      if (S.over) return false;
      // Free for all, tura 0: fiecare pune o săgeată (smart: mereu înainte, simple: la întâmplare).
      if (S.setup) {
        const kinds = smart ? ['forward', 'left', 'right'] : ['forward', 'left', 'right'].sort(() => Math.random() - 0.5);
        for (const kind of kinds) {
          cd.setKind(kind);
          const cells = cd.arrowCells();
          if (cells.length) { cd.placeArrow(cells[Math.floor(Math.random() * cells.length)]); return true; }
        }
        throw new Error('no arrow spot');
      }
      // Întâlnire cu alt jucător: în pace, afară de cazul când PvP e pornit la test (28 Dec):
      // Smart/Expert atacă doar dacă au zaruri mai bune în medie, cel puțin 2 vieți și voie să atace.
      if (P.meet != null) {
        const D = S.players[P.meet];
        if (smart && G.pvp && D && D.lives > 0 && P.lives >= 2 && cd.canAttack(P) && meanDice(cd.playerDice(P)) > meanDice(cd.playerDice(D)) + 0.5) {
          cd.pvpFight();
          if (P.meet == null) return true;
        }
        cd.comeInPeace();
        return true;
      }
      if (smart && P.lives === 1 && P.bonuses.some((b) => b.type === 'fullhp')) { cd.drinkPotion(); }
      if (P.pending) {
        const p = P.pending;
        if (smart && p.type === 'monster' && P.lives === 1 && !P.bonuses.some((b) => b.type === 'shield' || b.type === 'revive')) { cd.skipPending(); return true; }
        if (p.type === 'foe') { cd.skipPending(); return true; } // boții nu se întorc la monștrii lăsați
        if (smart && p.type === 'boss' && !S.mode.free && !this.bossReady(P, S)) { cd.skipPending(); return true; }
        cd.resolvePending();
        return true;
      }
      if (P.movesLeft > 0 && !P.rotating && S.mode.free) {
        // Bossul pe care stai (ai pierdut o dată): îl ataci din nou când ești gata.
        const here = S.board.get(P.heroPos);
        if (here && here.special === 'boss' && !here.defeated && (!smart || this.bossReady(P, S))) { cd.bossFight(P.heroPos); return true; }
        // Alegi din ce zonă tragi plăci.
        const z = this.freeZone(P, S);
        if (z !== P.handZone && !P.forced) { P.handZone = z; P.selected = 0; cd.fillHand(P); }
      }
      if (P.movesLeft > 0 && !P.rotating) {
        // Bossul de lângă tine (după ce ai pierdut o dată): îl ataci din nou.
        if (!S.mode.free && S.bossPos && !S.board.get(S.bossPos).defeated) {
          if (this.nextToBoss(S, P.heroPos) && (!smart || this.bossReady(P, S))) { cd.bossFight(S.bossPos); return true; }
        }
        if (this.walk(G, S, P)) return true;
        let best = this.bestPlacement(G, S, P);
        // O placă merge doar pe zona ei (21 Dec, toate modurile în afară de Free for all):
        // dacă nu încape nimic, încearcă mâinile celorlalte zone deschise.
        for (const z of [3, 2, 1]) {
          if (best || S.mode.free || z === P.handZone || z > P.zoneReached + 1) continue;
          const was = P.handZone; P.handZone = z; P.selected = 0; cd.fillHand(P);
          best = this.bestPlacement(G, S, P);
          if (!best) { P.handZone = was; P.selected = 0; }
        }
        if (best) {
          if (best.hz !== P.handZone) P.handZone = best.hz;
          P.selected = best.hi;
          P.hands[P.handZone][best.hi].rot = best.rot;
          cd.placeTile(best.r, best.c);
          return true;
        }
        // Blocat: arunci o placă (gratis o dată), rotești placa ta, sau te întorci la start.
        // Fairy (28 Dec): rotirea ei e gratis o dată pe tură, deci încearcă întâi rotirea.
        const fairyRot = P.ch && P.ch.name === 'fairy' && !P.freeRotUsed;
        if (!P.discardUsed && !fairyRot) { P.selected = 0; cd.discardSelected(); return true; }
        const cell = S.board.get(P.heroPos);
        // Rotirea plăcii tale doar dacă rămâne legată de drumul pe care ai venit (altfel te rupi de restul hărții).
        if (cell && (cell.owner === P.idx || fairyRot) && !cell.special) {
          // Alege rotirea care deschide un loc de pus ȘI păstrează cât mai multe legături cu vecinii.
          const [hr, hc] = parse(P.heroPos);
          const links = () => [[-1, 0], [0, 1], [1, 0], [0, -1]].filter(([dr, dc], d) => { const b = S.board.get(`${hr + dr},${hc + dc}`); return cell.roads[d] && b && b.roads[(d + 2) % 4]; }).length;
          cd.startRotate();
          let bestRot = -1, bestLinks = -1;
          for (let i = 1; i <= 3; i++) { cd.rotateHere(); if (cd.anyMovePossible(P) && links() > bestLinks) { bestLinks = links(); bestRot = i; } }
          cd.rotateHere(); // înapoi la poziția inițială (4 rotiri)
          for (let i = 0; i < bestRot; i++) cd.rotateHere();
          cd.finishRotate(bestRot > 0);
          if (bestRot > 0) { P.botRot = (P.botRot || 0) + 1; return true; }
        }
        if (!P.discardUsed) { P.selected = 0; cd.discardSelected(); return true; }
        // Înapoi la start doar dacă de acolo chiar poți pune ceva (altfel rămâi blocat pe start pentru totdeauna).
        if (P.heroPos !== P.startPos && this.bestPlacement(G, S, P, P.startPos)) { cd.backToStart(); return true; }
        // Blocat de tot: nimic din ce are un om pe ecran nu ajută. Botul folosește mutarea ascunsă „Old tile”
        // (înapoi pe o placă veche de-a ta cu loc liber) și o numărăm, ca să vedem cât de des s-ar bloca un om.
        // Dacă lângă tine mai e loc liber pe drumurile plăcii tale, arunci o placă (costă energie) și încerci iar.
        const hc = S.board.get(P.heroPos), [hr0, hc0] = parse(P.heroPos);
        const roomHere = hc && [[-1, 0], [0, 1], [1, 0], [0, -1]].some(([dr, dc], q) => hc.roads[q] && hr0 + dr >= 0 && hc0 + dc >= 0 && hr0 + dr < S.N && hc0 + dc < S.N && !S.board.has(`${hr0 + dr},${hc0 + dc}`));
        if (roomHere && P.movesLeft > 0) { P.selected = 0; cd.discardSelected(); return true; }
        // Poți merge pe drumuri (Move, până la 3 pași) până la o placă de unde poți pune ceva?
        if (P.stepsLeft > 0) {
          const keep = P.walkDone; P.walkDone = false;
          const reach = [...cd.walkTargets(P).keys()].filter((k) => !S.players.some((o) => o !== P && o.heroPos === k) && this.bestPlacement(G, S, P, k));
          P.walkDone = keep;
          if (reach.length) { P.walkDone = false; cd.walkTo(reach[Math.floor(Math.random() * reach.length)]); P.walkDone = true; return true; }
        }
        if (P.movesLeft <= 0) { cd.endTurnNow(); return true; } // a discarded the last energy: normal end of turn, not stuck
        if (!cd.fullyStuck(P)) { cd.endTurnNow(); return true; } // nu e blocat de tot: pierde tura, ca un om
        const old = cd.retraceTargets(P).filter((k) => this.bestPlacement(G, S, P, k));
        if (old.length) { P.botStuck = (P.botStuck || 0) + 1; cd.retraceTo(old[Math.floor(Math.random() * old.length)]); return true; }
      }
      cd.endTurnNow();
      return true;
    },

    bossReady(P, S) {
      const bonus = P.bonuses.filter((b) => b.type === 'dmg' || b.type === 'flat').reduce((a, b) => a + b.val, 0);
      const m = { power: 16, mana: 6 };
      if (expert) return P.lives >= 2 || winChance(P.spells, m, 3, bonus) >= 0.2 || S.turn > 60;
      return winChance(P.spells, m, 3, bonus) >= 0.34 || (P.lives >= 3 && P.spells.length >= 5) || S.turn > 100;
    },

    // Free for all: zona din care tragi plăci. simple = după tură; smart = cea mai grea zonă
    // în care bate în medie cel puțin jumătate din monștri cu vrăjile pe care le are.
    freeZone(P, S) {
      if (!smart) return S.turn < 12 ? 1 : S.turn < 30 ? 2 : 3;
      const bonus = P.bonuses.filter((b) => b.type === 'dmg' || b.type === 'flat').reduce((a, b) => a + b.val, 0);
      let z = 1;
      for (const zz of [2, 3]) {
        const ch = MONSTERS[zz].reduce((a, m) => a + winChance(P.spells, m, zz, bonus), 0) / MONSTERS[zz].length;
        if (ch >= 0.5 || (zz === 2 && S.turn > 25) || (zz === 3 && S.turn > 60)) z = zz;
      }
      return z;
    },

    target(S) {
      // 21 Dec: bossul are 4 drumuri, se atacă de pe orice placă lipită de el, deci țintim bossul însuși.
      if (S.bossPos) return parse(S.bossPos);
      return [S.N >> 1, S.N >> 1];
    },
    // Placa k e lipită de boss și are drum spre el (de acolo îl poți ataca).
    nextToBoss(S, k) {
      if (!S.bossPos) return false;
      const [br, bc] = parse(S.bossPos), [r, c] = parse(k), a = S.board.get(k);
      const d = [[-1, 0], [0, 1], [1, 0], [0, -1]].findIndex(([dr, dc]) => r + dr === br && c + dc === bc);
      return d >= 0 && !!a && !!a.roads[d];
    },

    // Cea mai bună placă de pus acum: cât mai aproape de boss.
    bestPlacement(G, S, P, heroPos = null) {
      const { cd } = G;
      const keep = P.heroPos;
      if (heroPos) P.heroPos = heroPos;
      const [br, bc] = this.target(S);
      // Dacă ești rupt de rețeaua de drumuri care duce la boss, țintește cea mai apropiată placă din ea.
      const live = !S.mode.free && S.bossPos && !S.board.get(S.bossPos).defeated;
      const rd = live ? this.roadDist(S) : new Map();
      const net = !rd.has(P.heroPos) && rd.size > 1 ? [...rd.keys()].map(parse) : null;
      const distTo = (r, c) => (S.mode.free ? -(Math.abs(r - br) + Math.abs(c - bc)) : net ? Math.min(...net.map(([a, b]) => Math.abs(a - r) + Math.abs(b - c))) : Math.abs(r - br) + Math.abs(c - bc));
      let best = null;
      // Regula de zonă (21 Dec): fiecare zonă are mâna ei, așa că ne uităm la mâinile tuturor zonelor deschise (ca un om care schimbă tabul).
      const zones = S.mode.free ? [P.handZone] : [1, 2, 3].filter((z) => z === P.handZone || (z <= P.zoneReached + 1 && (P.hands[z] || []).length));
      for (const hz of zones) (P.hands[hz] || []).forEach((h, hi) => {
        const r0 = h.rot;
        for (let rot = 0; rot < 4; rot++) {
          h.rot = rot;
          for (const k of cd.validCells(h, P)) {
            const [r, c] = parse(k);
            // Lângă boss pune doar o placă cu drum spre el (altfel îl zidește pe partea aceea).
            if (S.bossPos && !S.mode.free) {
              const q = [[-1, 0], [0, 1], [1, 0], [0, -1]].findIndex(([dr, dc]) => r + dr === br && c + dc === bc);
              if (q >= 0 && !rotate(TILES.find((t) => t.id === h.id).roads, rot)[q]) continue;
            }
            let d = distTo(r, c) + Math.random() * 0.5;
            if (S.mode.free) {
              // Free for all: alege placa cu cele mai multe drumuri care ies spre locuri libere (nu te închizi).
              const roads = rotate(TILES.find((t) => t.id === h.id).roads, rot);
              const open = [[-1, 0], [0, 1], [1, 0], [0, -1]].filter(([dr, dc], q) => roads[q] && r + dr >= 0 && c + dc >= 0 && r + dr < S.N && c + dc < S.N && !S.board.has(`${r + dr},${c + dc}`)).length;
              d = -open * 3 + Math.random();
            }
            if (!best || d < best.d) best = { d, hi, rot, r, c, hz };
          }
        }
        h.rot = r0;
      });
      P.heroPos = keep;
      return best;
    },

    // Distanța pe drumuri (prin plăcile legate) de la fiecare placă până la intrarea bossului.
    roadDist(S) {
      // Pornim din toate plăcile lipite de boss care au drum spre el (bossul are 4 intrări din 21 Dec).
      const [br, bc] = parse(S.bossPos);
      const D = [[-1, 0], [0, 1], [1, 0], [0, -1]];
      const dist = new Map();
      let front = D.map(([dr, dc]) => `${br + dr},${bc + dc}`).filter((k) => S.board.has(k) && this.nextToBoss(S, k));
      front.forEach((k) => dist.set(k, 0));
      while (front.length) {
        const next = [];
        for (const k of front) {
          const a = S.board.get(k); const [r, c] = parse(k);
          D.forEach(([dr, dc], d) => {
            const nk = `${r + dr},${c + dc}`; const b = S.board.get(nk);
            if (!a.roads[d] || !b || !b.roads[(d + 2) % 4] || dist.has(nk) || b.special === 'boss') return;
            dist.set(nk, dist.get(k) + 1); next.push(nk);
          });
        }
        front = next;
      }
      return dist;
    },

    // Mersul: dacă intrarea bossului e legată prin drumuri, mergi spre ea; altfel mergi pe placa
    // de unde poți pune mai aproape de boss.
    walk(G, S, P) {
      const { cd } = G;
      if (P.walkDone || S.mode.free) return false;
      const targets = cd.walkTargets(P);
      if (!targets.size) return false;
      const rd = S.bossPos && !S.board.get(S.bossPos).defeated ? this.roadDist(S) : new Map();
      if (rd.has(P.heroPos) && (!smart || this.bossReady(P, S))) {
        let bk = null, bd = rd.get(P.heroPos);
        for (const k of targets.keys()) if (rd.has(k) && rd.get(k) < bd && !S.players.some((o) => o !== P && o.heroPos === k)) { bd = rd.get(k); bk = k; }
        P.walkDone = true;
        if (bk) { cd.walkTo(bk); return true; }
        return false;
      }
      const here = this.bestPlacement(G, S, P);
      let bestK = null, bestD = here ? here.d : Infinity;
      for (const k of targets.keys()) {
        const cell = S.board.get(k);
        if (cell.special === 'boss') continue;
        if (S.players.some((o) => o !== P && o.heroPos === k)) continue;
        const [tr, tc] = this.target(S);
        if (k === `${tr},${tc}`) { bestK = k; break; }
        const b = this.bestPlacement(G, S, P, k);
        if (b && b.d < bestD - 1) { bestD = b.d; bestK = k; }
      }
      P.walkDone = true; // o singură hotărâre de mers pe tură (altfel ar putea merge încolo și încoace)
      if (!bestK) return false;
      cd.walkTo(bestK);
      return true;
    },

    modal(G, S, P) {
      const { $, $$, click, buttons } = G;
      const b = buttons();
      const L = b.map((x) => x.textContent);
      if (L.includes('See the result')) { click(b[0]); return false; }
      if (L.includes('New game')) return false;
      // Lupta cu vrăji.
      const atk = b.find((x) => x.textContent.includes('Attack'));
      if (atk) {
        const mana = +$('#modal-box .sf-mana b').textContent;
        const el = this.fightEl(G);
        let pick;
        if (smart && el) {
          const bonus = P.bonuses.filter((x) => x.type === 'dmg' || x.type === 'flat').reduce((a, x) => a + x.val, 0);
          pick = bestCombo(P.spells, mana, el, bonus).pick;
        } else {
          // simplu: cele mai mari dmg întâi, cât intră în mana
          pick = []; let used = 0;
          [...P.spells.keys()].sort((x, y) => P.spells[y].dmg - P.spells[x].dmg).forEach((i) => {
            if (pick.length < 6 && used + P.spells[i].cost <= mana) { pick.push(i); used += P.spells[i].cost; }
          });
        }
        for (const i of pick) { const e = $(`#modal-box .sf-hand [data-h="${i}"]`); if (e) click(e); }
        click(atk);
        return true;
      }
      // După o luptă pierdută: lupta e fără noroc (aceeași mână, același element), deci a doua oară iese la fel.
      if (L.includes('Leave')) { click(b[0]); return true; }
      // Mâna plină de vrăji sau monștri.
      if (L.includes("Don't take the new one") && $('#modal-box .drop-grid')) {
        if (smart && $('#modal-box .drop-grid.spell')) {
          const g = [...G.events].reverse().find((e) => e.ev === 'spell_gain');
          const mm = g && g.spell.match(/^(\w+) (\d+)m\/(\d+)d$/);
          const nw = mm && { el: mm[1], cost: +mm[2], dmg: +mm[3] };
          let worst = 0;
          P.spells.forEach((c, i) => { if (spellValue(c) < spellValue(P.spells[worst])) worst = i; });
          if (nw && spellValue(nw) > spellValue(P.spells[worst])) {
            click($$('#modal-box .pick')[worst]);
            click(b[1]);
            return true;
          }
        }
        click(b[0]);
        return true;
      }
      // Bonusuri pline (butoane „Drop: ...”).
      if (L.some((l) => l.startsWith('Drop: '))) {
        if (smart) {
          const nt = this.newBonusType($('#modal-box').textContent);
          let worst = 0;
          P.bonuses.forEach((x, i) => { if (BONUS_RANK[x.type] < BONUS_RANK[P.bonuses[worst].type]) worst = i; });
          if (nt && BONUS_RANK[nt] > BONUS_RANK[P.bonuses[worst].type]) { click(b[worst]); return true; }
        }
        click(b[b.length - 1]);
        return true;
      }
      // Druid (28 Dec): vede monstrul înainte de zar. Smart/Expert pleacă dacă șansa e sub 35% (monstrul rămâne pe placă);
      // Easy nu se gândește și încearcă mereu. (Înainte, orice bot apăsa primul buton, deci druidul pleca mereu.)
      const lv = b.find((x) => x.textContent.startsWith('Leave (Druid)'));
      if (lv) {
        const tm = b.find((x) => x.textContent === 'Tame');
        const m = S.meetM;
        const ch = m ? tameChance(G.cd.playerDice(P).map((d) => d.faces), flatBonus(P), m) : 1;
        if (smart && ch < 0.35) { P.botLeft = (P.botLeft || 0) + 1; click(lv); return true; }
        click(tm || b[b.length - 1]);
        return true;
      }
      // Reroll la îmblânzire: ambii boți îl folosesc.
      const nb = b.find((x) => !x.disabled) || b[0];
      if (!nb) throw new Error('modal without buttons: ' + $('#modal-box').textContent.slice(0, 120));
      click(nb);
      return true;
    },

    // Elementul monstrului din fereastra de luptă.
    // 29 Dec: din data-el (titlul a fost scos când a venit eticheta la hover, iar botul juca fără să știe elementul).
    fightEl(G) {
      const t = G.$('#modal-box .sf-el');
      return t ? t.dataset.el || null : null;
    },
    newBonusType(text) {
      const names = { 'Extra life': 'hp', 'Extra die': 'die', 'Golden die': 'gdie', 'Extra energy': 'move', '+2 Steps': 'steps', 'Full HP potion': 'fullhp', 'Spell slots': 'spellslot', 'Flat damage': 'flat', Damage: 'dmg', Revive: 'revive', 'Taming reroll': 'reroll', Shield: 'shield' };
      const m = text.match(/You get: .. ?([^.]+)\./);
      if (!m) return null;
      for (const [n, t] of Object.entries(names)) if (m[1].includes(n)) return t;
      return null;
    },
  };
}
