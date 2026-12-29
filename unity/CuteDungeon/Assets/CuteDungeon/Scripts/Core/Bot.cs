// Botul (port din tools/sim/bots.mjs, nivelele Normal = smart și Expert). Joacă direct pe Engine, fără UI.
// Folosit de CoreSim (testul în consolă) și în Unity pentru locurile de bot.
using System;
using System.Collections.Generic;
using System.Linq;

namespace CuteDungeon.Core
{
    public sealed class Bot
    {
        public readonly bool Expert;
        public Bot(bool expert = true) { Expert = expert; }

        // Cea mai mare lovitură posibilă: cel mult cap cărți, cel mult mana.
        public static (double total, List<int> pick) BestCombo(List<Spell> spells, int mana, string el, int bonus, int cap)
        {
            int n = spells.Count; double best = bonus; var bestPick = new List<int>();
            for (int mask = 1; mask < (1 << n); mask++)
            {
                int cost = 0, cnt = 0; double dmg = 0;
                for (int i = 0; i < n; i++) if ((mask & (1 << i)) != 0) { cost += spells[i].Cost; dmg += spells[i].Dmg * Rules.ElementMult(spells[i].El, el); cnt++; }
                if (cost > mana || cnt > cap) continue;
                if (dmg + bonus > best || (Math.Abs(dmg + bonus - best) < 1e-9 && cnt < bestPick.Count))
                { best = dmg + bonus; bestPick = Enumerable.Range(0, n).Where(i => (mask & (1 << i)) != 0).ToList(); }
            }
            return (best, bestPick);
        }
        public static double WinChance(List<Spell> spells, int power, int mana, int zone, int bonus)
        {
            var els = Rules.ZoneElements[zone];
            return els.Count(el => BestCombo(spells, mana, el, bonus, int.MaxValue).total >= power) / (double)els.Length;
        }
        // Șansa exactă ca zarurile tale să bată monstrul.
        static Dictionary<int, double> SumDist(IEnumerable<int[]> faces)
        {
            var d = new Dictionary<int, double> { { 0, 1 } };
            foreach (var f in faces)
            {
                var n = new Dictionary<int, double>();
                foreach (var kv in d) foreach (var v in f) n[kv.Key + v] = (n.TryGetValue(kv.Key + v, out var x) ? x : 0) + kv.Value / f.Length;
                d = n;
            }
            return d;
        }
        public static double TameChance(Engine e, Player P, Monster m)
        {
            var me = SumDist(e.PlayerDice(P).Select(d => d.Faces)); var mo = SumDist(Enumerable.Range(0, m.Dice).Select(_ => Rules.MonsterDieFor(m.Zone)));
            int fx = e.DmgBonus(P); double w = 0;
            foreach (var a in me) foreach (var b in mo) if (a.Key + fx > b.Key + m.Fixed) w += a.Value * b.Value;
            return w;
        }
        static double SpellValue(Spell c) => c.Dmg - c.Cost * 0.35;
        static readonly Dictionary<BonusType, int> BonusRank = new Dictionary<BonusType, int> {
            { BonusType.Revive, 9 }, { BonusType.GoldDie, 8 }, { BonusType.Shield, 8 }, { BonusType.Dmg, 8 }, { BonusType.Die, 7 }, { BonusType.SpellSlot, 6 },
            { BonusType.Steps, 4 }, { BonusType.Move, 5 }, { BonusType.Reroll, 5 }, { BonusType.FullHp, 4 }, { BonusType.Hp, 3 }, { BonusType.Flat, 7 } };

        bool BossReady(Engine e, Player P)
        {
            double ch = WinChance(P.Spells, 16, 6, 3, e.DmgBonus(P));
            if (Expert) return P.Lives >= 2 || ch >= 0.2 || e.Turn > 60;
            return ch >= 0.34 || (P.Lives >= 3 && P.Spells.Count >= 5) || e.Turn > 100;
        }

        // Un pas. false = partida s-a terminat.
        public bool Act(Engine e)
        {
            if (e.Prompt != null) return Answer(e);
            if (e.Over) return false;
            var P = e.CP;
            if (P.Meet >= 0) { e.ComeInPeace(); return true; }
            if (P.Lives == 1 && P.Bonuses.Any(b => b.Type == BonusType.FullHp)) e.DrinkPotion();
            if (P.Pending != null)
            {
                var p = P.Pending;
                if (p.Type == PendingType.Monster && P.Lives == 1 && !P.Bonuses.Any(b => b.Type == BonusType.Shield || b.Type == BonusType.Revive)) { e.Skip(); return true; }
                if (p.Type == PendingType.Foe) { e.Skip(); return true; }
                if (p.Type == PendingType.Boss && !BossReady(e, P)) { e.Skip(); return true; }
                e.Resolve(); return true;
            }
            if (P.MovesLeft > 0 && P.Rotating == null)
            {
                if (e.BossTarget(P) != null && BossReady(e, P)) { e.AttackBoss(); return true; }
                if (Walk(e, P)) return true;
                var best = BestPlacement(e, P);
                // O placă merge doar pe zona ei: dacă nu încape nimic, încearcă mâinile celorlalte zone deschise (umple tab-ul).
                foreach (int z in new[] { 3, 2, 1 })
                {
                    if (best != null || z == P.HandZone || !e.ZoneTabOpen(P, z)) continue;
                    int was = P.HandZone; e.SelectHandZone(z);
                    best = BestPlacement(e, P);
                    if (best == null) e.SelectHandZone(was);
                }
                if (best != null)
                {
                    e.SelectHandZone(best.Value.hz); e.SelectTile(best.Value.hi);
                    P.Hand[best.Value.hi].Rot = best.Value.rot;
                    if (e.PlaceTile(best.Value.at)) return true;
                }
                bool fairyRot = P.Power.FreeRotate && !P.FreeRotUsed;
                if (!P.DiscardUsed && !fairyRot) { e.SelectTile(0); e.DropTile(); return true; }
                var cell = e.Board[P.HeroPos];
                if ((cell.Owner == P.Idx || fairyRot) && cell.Special == null && e.StartRotate())
                {
                    int Links() { int n = 0; for (int d = 0; d < 4; d++) if (cell.Roads[d] == 1 && e.Board.TryGetValue(P.HeroPos.Step(d), out var b) && b.Roads[Dirs.Opp(d)] == 1) n++; return n; }
                    int bestRot = -1, bestLinks = -1;
                    for (int i = 1; i <= 3; i++) { e.RotateHere(); if (e.AnyMovePossible(P) && Links() > bestLinks) { bestLinks = Links(); bestRot = i; } }
                    e.RotateHere();
                    for (int i = 0; i < bestRot; i++) e.RotateHere();
                    e.FinishRotate(bestRot > 0);
                    if (bestRot > 0) return true;
                }
                if (!P.DiscardUsed) { e.SelectTile(0); e.DropTile(); return true; }
                if (P.HeroPos != P.StartPos && BestPlacement(e, P, P.StartPos) != null) { e.BackToStart(); return true; }
                if (P.StepsLeft > 0)
                {
                    bool keep = P.WalkDone; P.WalkDone = false;
                    var reach = e.WalkTargets(P).Keys.Where(k => !e.Players.Any(o => o != P && o.HeroPos == k) && BestPlacement(e, P, k) != null).ToList();
                    P.WalkDone = keep;
                    if (reach.Count > 0) { P.WalkDone = false; e.WalkTo(e.Rng.Pick(reach)); P.WalkDone = true; return true; }
                }
                if (!e.FullyStuck(P)) { e.EndTurn(); return true; }
                var old = e.RetraceTargets(P).Where(k => BestPlacement(e, P, k) != null).ToList();
                if (old.Count > 0 && e.RetraceTo(e.Rng.Pick(old))) return true;
            }
            e.EndTurn();
            return true;
        }

        bool Answer(Engine e)
        {
            var pr = e.Prompt; var P = e.CP;
            switch (pr.Kind)
            {
                case PromptKind.Meet:
                    if (pr.CanLeave && TameChance(e, P, pr.M) < 0.35) { e.Leave(); return true; }
                    e.Tame(); return true;
                case PromptKind.TameResult:
                    if (pr.Won) { e.Continue(); return true; }
                    if (pr.CanReroll) { e.Reroll(); return true; }
                    e.StartFight(); return true;
                case PromptKind.SpellFight:
                    {
                        var (_, pick) = BestCombo(P.Spells, pr.M.Mana, pr.M.El, e.DmgBonus(P), Math.Max(1, e.SpellCap(P)));
                        e.Attack(pick); return true;
                    }
                case PromptKind.Reward:
                    {
                        int bi = 0; for (int i = 1; i < pr.Picks.Count; i++) if (SpellValue(pr.Picks[i]) > SpellValue(pr.Picks[bi])) bi = i;
                        e.ChooseReward(bi); return true;
                    }
                case PromptKind.SpellsFull:
                    {
                        int worst = 0; for (int i = 1; i < P.Spells.Count; i++) if (SpellValue(P.Spells[i]) < SpellValue(P.Spells[worst])) worst = i;
                        e.AnswerFull(SpellValue(pr.NewSpell) > SpellValue(P.Spells[worst]) ? new List<int> { worst } : null); return true;
                    }
                case PromptKind.MonstersFull:
                    {
                        int worst = 0; for (int i = 1; i < P.Pets.Count; i++) if (P.Pets[i].Zone < P.Pets[worst].Zone) worst = i;
                        e.AnswerFull(pr.NewPet.Zone > P.Pets[worst].Zone ? new List<int> { worst } : null); return true;
                    }
                case PromptKind.BonusesFull:
                    {
                        int worst = 0; for (int i = 1; i < P.Bonuses.Count; i++) if (BonusRank[P.Bonuses[i].Type] < BonusRank[P.Bonuses[worst].Type]) worst = i;
                        e.AnswerBonusFull(BonusRank[pr.NewBonus.Type] > BonusRank[P.Bonuses[worst].Type] ? worst : -1); return true;
                    }
                case PromptKind.Steal:
                    {
                        var W = pr.Winner; var L = pr.Loser;
                        int si = L.Spells.Count > 0 ? Enumerable.Range(0, L.Spells.Count).OrderByDescending(i => SpellValue(L.Spells[i])).First() : -1;
                        int mi = (pr.Both || si < 0) && L.Pets.Count > 0 ? Enumerable.Range(0, L.Pets.Count).OrderByDescending(i => L.Pets[i].Zone).First() : -1;
                        int cs = si >= 0 && W.Spells.Count >= e.SpellCap(W) ? Enumerable.Range(0, W.Spells.Count).OrderBy(i => SpellValue(W.Spells[i])).First() : -1;
                        int cm = mi >= 0 && W.Pets.Count >= W.PetCap ? Enumerable.Range(0, W.Pets.Count).OrderBy(i => W.Pets[i].Zone).First() : -1;
                        if (!e.Steal(si, mi, cs, cm)) e.Steal(-1, -1);
                        return true;
                    }
                case PromptKind.Victory: return false;
                default: e.Continue(); return true;
            }
        }

        // Distanța pe drumuri de la fiecare placă până la boss (bossul are 4 intrări).
        Dictionary<Pos, int> RoadDist(Engine e)
        {
            var dist = new Dictionary<Pos, int>(); var front = new List<Pos>();
            for (int d = 0; d < 4; d++) { var k = e.BossPos.Step(d); if (e.Board.TryGetValue(k, out var a) && a.Roads[Dirs.Opp(d)] == 1) { dist[k] = 0; front.Add(k); } }
            while (front.Count > 0)
            {
                var next = new List<Pos>();
                foreach (var k in front)
                {
                    var a = e.Board[k];
                    for (int d = 0; d < 4; d++)
                    {
                        var nk = k.Step(d);
                        if (a.Roads[d] != 1 || !e.Board.TryGetValue(nk, out var b) || b.Roads[Dirs.Opp(d)] != 1 || dist.ContainsKey(nk) || b.Special == "boss") continue;
                        dist[nk] = dist[k] + 1; next.Add(nk);
                    }
                }
                front = next;
            }
            return dist;
        }

        (double d, int hi, int rot, Pos at, int hz)? BestPlacement(Engine e, Player P, Pos? heroPos = null)
        {
            var keep = P.HeroPos; if (heroPos.HasValue) P.HeroPos = heroPos.Value;
            var boss = e.BossPos; bool live = !e.Board[boss].Defeated;
            var rd = live ? RoadDist(e) : new Dictionary<Pos, int>();
            var net = !rd.ContainsKey(P.HeroPos) && rd.Count > 1 ? rd.Keys.ToList() : null;
            double DistTo(Pos q) => net != null ? net.Min(a => Math.Abs(a.R - q.R) + Math.Abs(a.C - q.C)) : Math.Abs(q.R - boss.R) + Math.Abs(q.C - boss.C);
            (double d, int hi, int rot, Pos at, int hz)? best = null;
            foreach (int hz in new[] { 1, 2, 3 }.Where(z => z == P.HandZone || (e.ZoneTabOpen(P, z) && P.Hands[z].Count > 0)))
            {
                var hand = P.Hands[hz];
                for (int hi = 0; hi < hand.Count; hi++)
                {
                    var h = hand[hi]; int r0 = h.Rot;
                    for (int rot = 0; rot < 4; rot++)
                    {
                        h.Rot = rot;
                        foreach (var q in e.ValidCells(h, P))
                        {
                            int side = -1; for (int d = 0; d < 4; d++) if (q.Step(d) == boss) side = d;
                            if (side >= 0 && h.Roads[side] != 1) continue; // nu zidi bossul
                            double dd = DistTo(q) + e.Rng.Next() * 0.5;
                            if (best == null || dd < best.Value.d) best = (dd, hi, rot, q, hz);
                        }
                    }
                    h.Rot = r0;
                }
            }
            P.HeroPos = keep;
            return best;
        }

        bool Walk(Engine e, Player P)
        {
            if (P.WalkDone) return false;
            var targets = e.WalkTargets(P);
            if (targets.Count == 0) return false;
            var rd = !e.Board[e.BossPos].Defeated ? RoadDist(e) : new Dictionary<Pos, int>();
            if (rd.ContainsKey(P.HeroPos) && BossReady(e, P))
            {
                Pos? bk = null; int bd = rd[P.HeroPos];
                foreach (var k in targets.Keys) if (rd.TryGetValue(k, out var x) && x < bd && !e.Players.Any(o => o != P && o.HeroPos == k)) { bd = x; bk = k; }
                P.WalkDone = true;
                if (bk != null) { e.WalkTo(bk.Value); return true; }
                return false;
            }
            var here = BestPlacement(e, P);
            Pos? bestK = null; double bestD = here?.d ?? double.PositiveInfinity;
            foreach (var k in targets.Keys)
            {
                if (e.Board[k].Special == "boss") continue;
                if (e.Players.Any(o => o != P && o.HeroPos == k)) continue;
                var b = BestPlacement(e, P, k);
                if (b != null && b.Value.d < bestD - 1) { bestD = b.Value.d; bestK = k; }
            }
            P.WalkDone = true;
            if (bestK == null) return false;
            e.WalkTo(bestK.Value);
            return true;
        }
    }
}
