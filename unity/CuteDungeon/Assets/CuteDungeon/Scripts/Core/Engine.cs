// Motorul jocului (port din src/game.js, versiunea web 1.41). Fără UnityEngine: îl poți rula și testa în consolă.
//
// Cum se folosește:
//   var e = Engine.NewGame(setup, new SystemRandom());
//   Dacă e.Prompt != null, jocul așteaptă un răspuns la o fereastră (Tame, lupta cu vrăji, cufăr...): vezi metodele de la "Ferestre".
//   Altfel jucătorul de la rând (e.Cur) face o acțiune: WalkTo, PlaceTile, Resolve/Skip, DropTile, EndTurn...
//   În web fiecare fereastră avea o funcție „next”. Aici Prompt.Next ține același lucru, iar metodele de răspuns o cheamă.
using System;
using System.Collections.Generic;
using System.Linq;

namespace CuteDungeon.Core
{
    public sealed class PlayerPick
    {
        public string ClassKey; public string Character; public bool Female; public string Name;
    }
    public sealed class GameSetup
    {
        public string Map = "diamond"; public bool Digital; public StartKind Start = StartKind.Middle; public int? Seed;
        public List<PlayerPick> Players = new List<PlayerPick>();
    }

    public enum PromptKind
    {
        Meet,         // întâlnești un monstru: Tame (Druid: și Leave)
        TameResult,   // rezultatul zarurilor: Continue (câștig) sau Fight / Reroll (pierdere)
        SpellFight,   // lupta cu vrăji: Attack(cărți)
        FightLost,    // ai pierdut lupta cu vrăji: Continue (= Leave)
        Reward,       // ai câștigat: alegi 1 din 3 (4 la Overkill) sau Skip
        Chest, Rest, Revive, Fell, BossBeaten, PvpResult, // doar Continue
        SpellsFull, MonstersFull, BonusesFull,            // nu mai ai loc
        Steal,        // după PvP: câștigătorul ia de la celălalt
        Victory,
    }

    public sealed class Prompt
    {
        public PromptKind Kind; public string Title, Text;
        public Monster M; public Pos BossK; public bool IsBoss;
        public Roll PlayerRoll, MonsterRoll; public bool Won; public bool CanReroll; public bool CanLeave;
        public List<Spell> Picks; public bool Overkill;
        public Spell NewSpell; public Pet NewPet; public Bonus NewBonus;
        public Player Winner, Loser; public bool Both; // Steal
        public double Dmg;
        internal Action Next; internal Action<List<int>> Drop; internal Action<int> Choose; internal bool Rerolled;
        internal Action<int, int, int, int> StealAct;
    }

    public sealed class GameEvent
    {
        public string Name; public int Player; public string Cls, Char; public int Zone, Turn, Lives;
        public bool Win, Boss; public int Attempt; public string Monster;
    }

    public sealed class Engine
    {
        public IRandom Rng;
        public MapLayout Map; public int N;
        public Dictionary<Pos, Cell> Board = new Dictionary<Pos, Cell>();
        public List<Player> Players = new List<Player>();
        public int Cur, Turn = 1; public bool Over;
        public Pos BossPos; public int BossNeed, BossesDefeated;
        public Dictionary<int, TileDeck> Decks = new Dictionary<int, TileDeck>();
        public Dictionary<int, List<Spell>> SpellDecks = new Dictionary<int, List<Spell>>();
        public List<int> Placings = new List<int>();
        public Prompt Prompt;
        public Monster MeetM; // monstrul din fereastra deschisă (boții Druid se uită la el)
        public readonly List<string> Log = new List<string>();
        public event Action<string> OnLog;
        public event Action<GameEvent> OnEvent;

        public Player CP => Players[Cur];

        // ---------- Start ----------
        public static Engine NewGame(GameSetup s, IRandom rng)
        {
            var e = new Engine { Rng = rng };
            e.Map = Modes.Build(s.Map, s.Players.Count, s.Digital, s.Start, rng, s.Seed);
            e.N = e.Map.N;
            e.BossNeed = Math.Max(1, s.Players.Count - 1); // câștigă jucători - 1 (19 Dec)
            for (int i = 0; i < s.Players.Count; i++)
            {
                var p = s.Players[i]; var cls = Rules.Classes[p.ClassKey];
                var ch = cls.Characters.First(c => c.Name == p.Character);
                var pl = new Player { Idx = i, ClassKey = p.ClassKey, Cls = cls, Ch = ch, Female = p.Female,
                    Name = (string.IsNullOrWhiteSpace(p.Name) ? ch.Label : p.Name.Trim()), Lives = cls.Lives, MovesLeft = cls.Moves };
                if (pl.Name.Length > 12) pl.Name = pl.Name.Substring(0, 12);
                pl.StepsLeft = pl.Power.Steps > 0 ? pl.Power.Steps : Rules.Steps;
                e.Players.Add(pl);
            }
            foreach (var z in new[] { 1, 2, 3 }) { int sz = e.Map.Decks[z]; e.Decks[z] = new TileDeck { Total = sz, Cards = e.BuildDeck(z, sz) }; }
            e.BossPos = new Pos(e.Map.BossR, e.Map.BossC);
            e.Board[e.BossPos] = new Cell { Id = "6.11", Rot = 0, Roads = new[] { 1, 1, 1, 1 }, Zone = 3, Special = "boss", Owner = -1 };
            for (int i = 0; i < e.Players.Count; i++)
            {
                var st = e.Map.Starts[i]; var t = Rules.Tile(st.Tile); var k = new Pos(st.R, st.C);
                e.Board[k] = new Cell { Id = t.Id, Rot = st.Rot, Roads = Rules.Rotate(t.Roads, st.Rot), Zone = 1, Owner = i };
                e.Players[i].HeroPos = k; e.Players[i].StartPos = k;
            }
            foreach (var P in e.Players) e.FillHand(P);
            foreach (var P in e.Players) for (int i = 0; i < Rules.StartSpells; i++) P.Spells.Add(e.DrawSpell(1));
            foreach (var P in e.Players) for (int i = 0; i < P.Power.StartPet; i++) { var b = rng.Pick(Rules.Monsters[1]); P.Pets.Add(new Pet { Key = b.Key, Name = b.Name, Zone = 1 }); }
            e.Say($"{e.Map.Name} map. {(e.Players.Count == 1 ? "You are " + e.Players[0].Name + "." : e.Players.Count + " players.")}");
            return e;
        }

        void Say(string s) { Log.Add(s); OnLog?.Invoke(s); }
        void Ev(string name, Player P, Action<GameEvent> fill = null)
        {
            if (OnEvent == null) return;
            var g = new GameEvent { Name = name, Player = P.Idx + 1, Cls = P.ClassKey, Char = P.Ch.Name, Turn = Turn, Lives = P.Lives,
                Zone = Board.TryGetValue(P.HeroPos, out var c) ? c.Zone : P.ZoneReached };
            fill?.Invoke(g); OnEvent(g);
        }

        // ---------- Valori derivate (ca în game.js) ----------
        public int MaxLives(Player P) => P.Cls.Lives + P.Count(BonusType.Hp);
        public int MovesPerTurn(Player P) => P.Cls.Moves + P.Count(BonusType.Move);
        public int BaseSlots(Player P) => P.Power.SpellSlots > 0 ? P.Power.SpellSlots : Rules.SpellSlots;
        public int BaseSteps(Player P) => P.Power.Steps > 0 ? P.Power.Steps : Rules.Steps;
        public int SpellCap(Player P) => BaseSlots(P) + P.Bonuses.Where(b => b.Type == BonusType.SpellSlot).Sum(b => b.Val);
        public int StepsPerTurn(Player P) => BaseSteps(P) + 2 * P.Count(BonusType.Steps);
        public int DmgBonus(Player P) => P.Bonuses.Where(b => b.Type == BonusType.Dmg || b.Type == BonusType.Flat).Sum(b => b.Val);
        public int ShieldLeft(Player P) { var b = P.Bonuses.FirstOrDefault(x => x.Type == BonusType.Shield); return b?.Charges ?? 0; }
        public bool CanAttack(Player P) => P.PvpTurn == null || Turn - P.PvpTurn.Value >= 2;
        public int ZoneOf(Pos p) => Map.ZoneAt(p.R, p.C);
        public bool InBounds(Pos p) => p.R >= 0 && p.C >= 0 && p.R < N && p.C < N;
        public bool IsFree(Pos p) => !Board.ContainsKey(p);
        public bool ZoneTabOpen(Player P, int z) => z <= P.ZoneReached + 1;
        bool Idle(Player P) => !Over && Prompt == null && P.Pending == null && P.Rotating == null && P.Meet < 0;
        public bool CanPlace(Player P) => Idle(P) && P.MovesLeft > 0;
        bool FreeRot(Player P) => P.Power.FreeRotate && !P.FreeRotUsed;

        // ---------- Tiles ----------
        List<string> BuildDeck(int z, int n)
        {
            var pool = Rules.Tiles.Where(t => t.Zone == z && t.Special != "boss").ToList();
            var shapeCount = new Dictionary<string, int>();
            foreach (var t in pool) { var s = Rules.ShapeOf(t.Roads); shapeCount[s] = shapeCount.TryGetValue(s, out var c) ? c + 1 : 1; }
            double W(TileDef t) => t.Special == "heal" ? Rules.ShapeWeights["heal"] : t.Special == "chest" ? 0.5 : Rules.ShapeWeights[Rules.ShapeOf(t.Roads)] / shapeCount[Rules.ShapeOf(t.Roads)];
            double total = pool.Sum(W);
            var deck = new List<string>();
            for (int i = 0; i < n; i++)
            {
                double x = Rng.Next() * total; TileDef got = pool[0];
                foreach (var t in pool) { x -= W(t); if (x <= 0) { got = t; break; } }
                deck.Add(got.Id);
            }
            return Rng.Shuffle(deck);
        }
        HandTile DrawTile(int z)
        {
            var d = Decks[z];
            if (d.Cards.Count == 0) { d.Cards = BuildDeck(z, d.Total); Say($"The {Rules.Decks[z].Name} deck was empty and got reshuffled."); }
            var id = d.Cards[d.Cards.Count - 1]; d.Cards.RemoveAt(d.Cards.Count - 1);
            return new HandTile { Id = id, Rot = Rng.Range(0, 3) };
        }
        public void FillHand(Player P) { var h = P.Hand; while (h.Count < Rules.HandSize) h.Add(DrawTile(P.HandZone)); }
        void SyncHandZone(Player P)
        {
            if (Board.TryGetValue(P.HeroPos, out var c) && c.Zone != 0 && c.Zone != P.HandZone) { P.HandZone = c.Zone; P.Selected = 0; }
            FillHand(P);
        }
        // Tab-ul de zonă de deasupra mâinii: poți alege zona ta sau următoarea.
        public bool SelectHandZone(int z)
        {
            var P = CP; if (!ZoneTabOpen(P, z)) return false;
            P.HandZone = z; P.Selected = 0; FillHand(P); return true;
        }
        public void SelectTile(int i) { var P = CP; if (i >= 0 && i < P.Hand.Count) P.Selected = i; }
        public void RotateHandTile(int dir = 1) { var P = CP; var h = P.Hand.ElementAtOrDefault(P.Selected); if (h != null) h.Rot = ((h.Rot + dir) % 4 + 4) % 4; }

        List<Pos> CandidateCells(Player P)
        {
            P.Emergency = false;
            var hero = Board[P.HeroPos]; var outp = new List<Pos>();
            for (int d = 0; d < 4; d++) { var q = P.HeroPos.Step(d); if (hero.Roads[d] == 1 && InBounds(q)) outp.Add(q); }
            if (outp.Any(IsFree) || RetraceTargets(P).Count > 0 || P.HeroPos != P.StartPos) return outp;
            // Blocat de tot: pui lângă orice placă a ta.
            var em = new HashSet<Pos>();
            foreach (var kv in Board) { if (kv.Value.Owner != P.Idx) continue; for (int d = 0; d < 4; d++) { var q = kv.Key.Step(d); if (InBounds(q) && IsFree(q)) em.Add(q); } }
            P.Emergency = true;
            return em.ToList();
        }
        bool HasLinkToHero(Player P, int[] roads, Pos q)
        {
            if (P.Emergency) return true;
            for (int d = 0; d < 4; d++) if (q.Step(d) == P.HeroPos) return roads[d] == 1;
            return false;
        }
        bool FitsFor(Player P, int[] roads, Pos q) => InBounds(q) && IsFree(q) && HasLinkToHero(P, roads, q);
        bool ZoneOk(string tileId, Pos q) => ZoneOf(q) == Rules.Tile(tileId).Zone; // 21 Dec: o placă doar pe zona ei
        public List<Pos> ValidCells(HandTile h, Player P = null)
        {
            P = P ?? CP; var roads = h.Roads;
            return CandidateCells(P).Where(q => FitsFor(P, roads, q) && ZoneOk(h.Id, q)).ToList();
        }
        public bool AnyMovePossible(Player P)
        {
            var cells = CandidateCells(P);
            bool FitsHand(List<HandTile> hd) => hd.Any(h => Enumerable.Range(0, 4).Any(rot => { var roads = Rules.Rotate(Rules.Tile(h.Id).Roads, rot); return cells.Any(q => FitsFor(P, roads, q) && ZoneOk(h.Id, q)); }));
            return new[] { 1, 2, 3 }.Any(z => ZoneTabOpen(P, z) && (P.Hands[z].Count > 0 ? FitsHand(P.Hands[z]) : cells.Any(q => ZoneOf(q) == z)));
        }
        // Desenul: aceeași formă de drum, poza zonei locului (pe hărțile cu zone fixe zona plăcii = zona locului).
        (string id, int rot, string special) ArtFor(HandTile h, int cellZone)
        {
            var t = Rules.Tile(h.Id); var roads = h.Roads;
            if (t.Zone == cellZone) return (t.Id, h.Rot, t.Special);
            var shape = Rules.ShapeOf(t.Roads);
            var cands = Rules.Tiles.Where(x => x.Zone == cellZone && x.Special != "boss" && Rules.ShapeOf(x.Roads) == shape && x.Special == t.Special).ToList();
            if (cands.Count == 0) cands = Rules.Tiles.Where(x => x.Zone == cellZone && Rules.ShapeOf(x.Roads) == shape && x.Special == null).ToList();
            var art = Rng.Pick(cands);
            for (int rot = 0; rot < 4; rot++) if (Rules.Rotate(art.Roads, rot).SequenceEqual(roads)) return (art.Id, rot, art.Special);
            return (t.Id, h.Rot, t.Special);
        }

        public bool PlaceTile(Pos q)
        {
            var P = CP;
            if (!CanPlace(P)) return false;
            var h = P.Hand.ElementAtOrDefault(P.Selected);
            if (h == null || !ValidCells(h).Contains(q)) return false;
            var roads = h.Roads; int zone = ZoneOf(q); var art = ArtFor(h, zone);
            Board[q] = new Cell { Id = art.id, Rot = art.rot, Roads = roads, Zone = zone, Special = art.special, Owner = P.Idx };
            P.HeroPos = q; P.Retrace = false; P.WalkDone = false;
            if (zone > P.ZoneReached) { P.ZoneReached = zone; Say($"You entered zone {zone}: {Rules.ZoneNames[zone]}! Monsters are stronger here."); }
            P.St.Tiles++;
            P.Hand.RemoveAt(P.Selected); P.Hand.Add(DrawTile(P.HandZone));
            P.Selected = Math.Min(P.Selected, P.Hand.Count - 1);
            SyncHandZone(P);
            Pending found = null;
            for (int d = 0; d < 4; d++) { var nk = q.Step(d); if (roads[d] == 1 && nk == BossPos && !Board[nk].Defeated) found = new Pending { Type = PendingType.Boss, BossK = nk }; }
            if (found == null) found = ContentOf(q, art.special);
            if (found == null) { Say("The tile is quiet. Nothing to find here."); AfterMove(); return true; }
            found.K = q; found.Zone = zone; P.Pending = found;
            Say(found.Type == PendingType.Monster ? "A monster is on this tile!" : found.Type == PendingType.Chest ? "There is a chest on this tile!" : found.Type == PendingType.Heal ? "You found a place to rest!" : "A boss is waiting!");
            return true;
        }
        // Ce găsești pe o placă nouă (16 Dec). null = nimic.
        Pending ContentOf(Pos k, string special)
        {
            if (special == "boss") return new Pending { Type = PendingType.Boss, BossK = k };
            if (special == "heal") return new Pending { Type = PendingType.Heal, Where = "a friendly castle" };
            if (special == "chest") return new Pending { Type = PendingType.Chest };
            bool deadEnd = Rules.ShapeOf(Board[k].Roads) == "1";
            double x = Rng.Next();
            if (deadEnd) return x < Rules.DeadEndMonster ? new Pending { Type = PendingType.Monster } : new Pending { Type = PendingType.Chest };
            if (x < Rules.TileMonster) return new Pending { Type = PendingType.Monster };
            if (x < Rules.TileMonster + Rules.TileChest) return new Pending { Type = PendingType.Chest };
            if (x < Rules.TileMonster + Rules.TileChest + Rules.TileAltar) return new Pending { Type = PendingType.Heal, Where = "a fountain of living water" };
            return null;
        }

        // ---------- Mersul ----------
        // Mergi până la StepsLeft plăci pe drumuri legate. Nu treci printr-un boss neînvins (dar poți merge pe el ca să-l lupți).
        public Dictionary<Pos, List<Pos>> WalkTargets(Player P = null)
        {
            P = P ?? CP; var outp = new Dictionary<Pos, List<Pos>>();
            if (!CanPlace(P) || P.StepsLeft <= 0 || (P.WalkDone && AnyMovePossible(P)) || P.Retrace || !Board.ContainsKey(P.HeroPos)) return outp;
            var prev = new Dictionary<Pos, Pos?> { { P.HeroPos, null } };
            var front = new List<Pos> { P.HeroPos };
            for (int dist = 1; dist <= P.StepsLeft && front.Count > 0; dist++)
            {
                var next = new List<Pos>();
                foreach (var k in front)
                {
                    var a = Board[k];
                    for (int d = 0; d < 4; d++)
                    {
                        var nk = k.Step(d);
                        if (a.Roads[d] != 1 || !Board.TryGetValue(nk, out var b) || b.Roads[Dirs.Opp(d)] != 1 || prev.ContainsKey(nk)) continue;
                        bool liveBoss = b.Special == "boss" && !b.Defeated;
                        prev[nk] = k;
                        if (!liveBoss) next.Add(nk);
                        var path = new List<Pos> { nk };
                        for (var x = k; x != P.HeroPos; x = prev[x].Value) path.Insert(0, x);
                        outp[nk] = path;
                    }
                }
                front = next;
            }
            return outp;
        }
        public bool WalkTo(Pos k)
        {
            var P = CP;
            if (!WalkTargets(P).TryGetValue(k, out var path)) return false;
            P.HeroPos = k; SyncHandZone(P); P.StepsLeft -= path.Count;
            Say($"You walked {path.Count} step{(path.Count > 1 ? "s" : "")}.");
            var other = Players.FirstOrDefault(o => o != P && !o.Done && o.HeroPos == k && o.Cooldown <= 0);
            P.Meet = other != null ? other.Idx : -1; P.MeetMon = null;
            var cell = Board[k];
            if (other == null && cell.Special == "boss" && !cell.Defeated) { P.Pending = new Pending { Type = PendingType.Boss, BossK = k, K = k, Walked = true }; Say("You came back to the boss!"); }
            if (other == null && cell.HasWild && cell.Foe == null) { P.Pending = new Pending { Type = PendingType.Monster, K = k, Zone = cell.WildZone, Walked = true, M = cell.Wild }; Say("You came back to the monster!"); }
            if (other == null && cell.Foe != null) { P.Pending = new Pending { Type = PendingType.Foe, K = k, Zone = cell.Foe.Zone, Walked = true }; Say($"You came back to {cell.Foe.Name}!"); }
            if (other != null && cell.Foe != null) P.MeetMon = new Pending { Type = PendingType.Foe, K = k, Zone = cell.Foe.Zone, Walked = true };
            else if (other != null && cell.HasWild) P.MeetMon = new Pending { Type = PendingType.Monster, K = k, Zone = cell.WildZone, Walked = true, M = cell.Wild };
            return true;
        }
        // „Next: Place a tile”: termini mersul (pașii rămași nu se pierd dacă după ce pui placa mai ai energy).
        public void FinishWalk() { CP.WalkDone = true; }

        // Bossul din mijloc are 4 drumuri: îl ataci de pe orice placă lipită care are drum spre el.
        public Pos? BossTarget(Player P = null)
        {
            P = P ?? CP; var boss = Board[BossPos]; if (boss.Defeated) return null;
            var cell = Board.TryGetValue(P.HeroPos, out var c) ? c : null;
            for (int d = 0; d < 4; d++) if (P.HeroPos.Step(d) == BossPos) return cell != null && cell.Roads[d] == 1 && boss.Roads[Dirs.Opp(d)] == 1 ? BossPos : (Pos?)null;
            return null;
        }
        public bool AttackBoss() { var P = CP; var bt = BossTarget(P); if (!CanPlace(P) || bt == null) return false; BossFight(bt.Value); return true; }

        public List<Pos> RetraceTargets(Player P)
        {
            var outp = new List<Pos>();
            foreach (var kv in Board)
            {
                if (kv.Value.Owner != P.Idx || kv.Key == P.HeroPos) continue;
                for (int d = 0; d < 4; d++) { var q = kv.Key.Step(d); if (kv.Value.Roads[d] == 1 && InBounds(q) && IsFree(q)) { outp.Add(kv.Key); break; } }
            }
            return outp;
        }
        bool HasRoomAt(Pos k) { if (!Board.TryGetValue(k, out var c)) return false; for (int d = 0; d < 4; d++) { var q = k.Step(d); if (c.Roads[d] == 1 && InBounds(q) && IsFree(q)) return true; } return false; }
        // „Old tile” apare doar când ești blocat de tot.
        public bool FullyStuck(Player P = null) { P = P ?? CP; return !HasRoomAt(P.HeroPos) && !HasRoomAt(P.StartPos) && !WalkTargets(P).Keys.Any(HasRoomAt); }
        public bool RetraceTo(Pos k)
        {
            var P = CP; if (!CanPlace(P) || !FullyStuck(P) || !RetraceTargets(P).Contains(k)) return false;
            P.HeroPos = k; SyncHandZone(P); P.Retrace = false; Say("You went back to an old tile."); AfterMove(); return true;
        }
        public bool BackToStart()
        {
            var P = CP; if (!CanPlace(P) || P.HeroPos == P.StartPos) return false;
            P.HeroPos = P.StartPos; SyncHandZone(P); P.Retrace = false; Say("You went back to your start."); AfterMove(); return true;
        }
        // Prima aruncare de placă pe tură e gratis, apoi costă 1 energy.
        public bool DropTile()
        {
            var P = CP; var h = P.Hand.ElementAtOrDefault(P.Selected);
            if (!CanPlace(P) || h == null) return false;
            if (P.DiscardUsed) { if (P.MovesLeft < 1) return false; P.MovesLeft--; }
            bool paid = P.DiscardUsed; P.DiscardUsed = true;
            P.Hand[P.Selected] = DrawTile(P.HandZone);
            Say(paid ? "You dropped a tile (1 energy) and drew a new one." : "You dropped a tile (free) and drew a new one.");
            return true;
        }

        // ---------- Rotirea plăcii pe care stai ----------
        public bool CanRotateHere(Player P = null)
        {
            P = P ?? CP; if (!Board.TryGetValue(P.HeroPos, out var c) || c.Special == "boss") return false;
            return Idle(P) && (P.MovesLeft > 0 || FreeRot(P)); // Fairy: gratis și cu 0 energie (29 Dec)
        }
        public bool StartRotate()
        {
            var P = CP; if (!CanRotateHere(P)) return false;
            var c = Board[P.HeroPos]; P.Rotating = new RotateState { Rot = c.Rot, Roads = (int[])c.Roads.Clone(), Free = FreeRot(P) }; return true;
        }
        public void RotateHere(int dir = 1)
        {
            var P = CP; if (P.Rotating == null) return; var c = Board[P.HeroPos];
            c.Rot = (c.Rot + dir + 4) % 4; c.Roads = Rules.Rotate(c.Roads, (dir + 4) % 4);
        }
        public void FinishRotate(bool ok)
        {
            var P = CP; if (P.Rotating == null) return;
            if (!ok) { var c = Board[P.HeroPos]; c.Rot = P.Rotating.Rot; c.Roads = P.Rotating.Roads; P.Rotating = null; return; }
            bool free = P.Rotating.Free; P.Rotating = null;
            if (free) { P.FreeRotUsed = true; Say("You rotated your tile (free)."); return; }
            Say("You rotated your tile."); AfterMove();
        }

        // ---------- Ce e pe placă: Resolve (Fight / Explore / Rest) sau Skip ----------
        public bool Resolve()
        {
            var P = CP; var p = P.Pending; if (p == null || Prompt != null) return false;
            switch (p.Type)
            {
                case PendingType.Monster:
                    var c = Board.TryGetValue(p.K, out var cc) ? cc : Board[P.HeroPos];
                    var m0 = c.HasWild ? c.Wild : null; c.HasWild = false; c.Wild = null;
                    MeetMonster(p.Zone, m0 ?? p.M); return true;
                case PendingType.Chest: OpenChest(p.Zone); return true;
                case PendingType.Heal: Heal(p.Where); return true;
                case PendingType.Boss: BossFight(p.BossK); return true;
                case PendingType.Foe: var f = Board[p.K].Foe; if (f != null) Fight(f); else P.Pending = null; return true;
            }
            return false;
        }
        public bool Skip()
        {
            var P = CP; if (P.Pending == null || Prompt != null) return false;
            P.St.Skips++; Say("You skipped it.");
            if (P.Pending.Type == PendingType.Monster) KeepWild(P.Pending);
            if (P.Pending.Walked) { P.Pending = null; return true; }
            AfterMove(); return true;
        }
        // Monstrul rămâne pe placă. Dacă l-ai văzut (M), rămâne același, cu același element (29 Dec).
        void KeepWild(Pending p) { if (Board.TryGetValue(p.K, out var c)) { c.HasWild = true; c.WildZone = p.Zone; c.Wild = p.M; } }

        public void EndTurn()
        {
            if (Over || Prompt != null) return;
            var P = CP;
            if (P.Rotating != null) FinishRotate(false);
            P.MovesLeft = 0; P.Retrace = false;
            if (P.Pending != null && P.Pending.Type == PendingType.Monster) KeepWild(P.Pending);
            P.Pending = null; P.Meet = -1; P.MeetMon = null;
            NextPlayer();
        }
        void AfterMove()
        {
            if (Over) return;
            var P = CP; P.Pending = null; P.MovesLeft--;
            // web: la 0 energy pornește cronometrul de 15 s (aici UI-ul decide când cheamă EndTurn)
        }
        void NextPlayer()
        {
            int prev = Cur;
            for (int guard = 0; guard < 20; guard++)
            {
                Cur = (Cur + 1) % Players.Count;
                if (Cur == 0) Turn++;
                var P = CP;
                if (P.Done) continue;
                if (P.Cooldown > 0) { P.Cooldown--; Say($"{P.Name} rests and skips the turn."); continue; }
                P.MovesLeft = MovesPerTurn(P); P.StepsLeft = StepsPerTurn(P);
                P.WalkDone = false; P.DiscardUsed = false; P.FreeRotUsed = false; P.LeftTame = false;
                break;
            }
        }

        // ---------- PvP ----------
        public void ComeInPeace() { var P = CP; if (P.Meet < 0) return; Say($"You meet Player {P.Meet + 1} ({Players[P.Meet].Name}) in peace."); P.Meet = -1; P.MeetMon = null; }
        public void FightMonsterAtMeet() { var P = CP; if (P.MeetMon == null) return; P.Pending = P.MeetMon; P.Meet = -1; P.MeetMon = null; Resolve(); }
        public bool FightPlayer()
        {
            var A = CP; if (A.Meet < 0) return false; var D = Players[A.Meet];
            if (!CanAttack(A) || D.HeroPos != A.HeroPos) return false;
            A.Meet = -1; A.MeetMon = null; A.PvpTurn = Turn;
            Say($"Player {A.Idx + 1} attacks Player {D.Idx + 1}!");
            var a = RollFor(A); var d = RollFor(D); bool won = a.Total > d.Total; // egal = câștigă cel atacat
            var L = won ? D : A;
            int sh = L.Bonuses.FindIndex(b => b.Type == BonusType.Shield); // 29 Dec: Scutul apără și în PvP
            if (sh >= 0) { var sb = L.Bonuses[sh]; sb.Charges--; if (sb.Charges <= 0) RemoveBonus(L, sh); } else { L.Lives--; L.St.LifeLost++; }
            string hit = sh >= 0 ? (ShieldLeft(L) > 0 ? $"Shield took the hit ({ShieldLeft(L)}x left), no life lost." : "Shield took the last hit and broke, no life lost.") : null;
            string text = won ? $"You won ({a.Total} to {d.Total}). " + (hit != null ? D.Name + "'s " + hit : D.Name + " loses 1 life.")
                              : $"You lost ({a.Total} to {d.Total}). " + (hit != null ? "Your " + hit : "You lose 1 life.");
            Say(text);
            Prompt = new Prompt { Kind = PromptKind.PvpResult, Title = "Player fight", Text = text, PlayerRoll = a, MonsterRoll = d, Won = won, Winner = won ? A : D, Loser = L,
                Next = () => StealFrom(won ? A : D, L, !won, () =>
                {
                    if (L == A && A.Lives <= 0) { KnockedOut(); return; }
                    if (L == D && D.Lives <= 0) DownOther(D);
                    AfterMove();
                }) };
            return true;
        }
        // 26 Dec: atacatorul câștigă = ia 1 vrajă SAU 1 monstru; atacatorul pierde = cel atacat ia 1 monstru ȘI 1 vrajă.
        void StealFrom(Player W, Player L, bool both, Action done)
        {
            if (L.Spells.Count == 0 && L.Pets.Count == 0) { done(); return; }
            Prompt = new Prompt { Kind = PromptKind.Steal, Title = both ? "Take 1 spell and 1 monster" : "Take 1 spell or 1 monster", Winner = W, Loser = L, Both = both, Next = done };
            Prompt.StealAct = (si, mi, cutS, cutM) =>
            {
                Prompt = null;
                if (cutS >= 0) W.Spells.RemoveAt(cutS);
                if (cutM >= 0) W.Pets.RemoveAt(cutM);
                Spell c = si >= 0 ? L.Spells[si] : null; Pet m = mi >= 0 ? L.Pets[mi] : null;
                if (c != null) L.Spells.Remove(c); if (m != null) L.Pets.Remove(m);
                Say($"{W.Name} took {string.Join(" and ", new[] { c?.ToString(), m?.Name }.Where(x => x != null))} from {L.Name}.");
                Action pet = () => { if (m != null) GainPet(new Monster { Key = m.Key, Name = m.Name, Zone = m.Zone }, done, W); else done(); };
                if (c != null) GainSpell(W, c, pet); else pet();
            };
        }
        void DownOther(Player D)
        {
            int potion = D.Bonuses.FindIndex(b => b.Type == BonusType.Revive);
            if (potion >= 0) { D.Bonuses.RemoveAt(potion); D.Lives = 1; Say($"Player {D.Idx + 1}'s Revive got them up with 1 life."); return; }
            int lost = LoseSpells(D); D.St.Deaths++;
            Ev("knocked_out", D);
            D.Lives = Rules.DefeatLivesAfter; D.Cooldown = Rules.DefeatCooldownTurns;
            Say($"Player {D.Idx + 1} fell: loses {lost} spells and skips a turn.");
        }

        // ---------- Bonusuri și cufăr ----------
        void ApplyGain(Player P, Bonus b)
        {
            if (b.Type == BonusType.Hp) P.Lives = Math.Min(P.Lives + 1, MaxLives(P));
            if (b.Type == BonusType.Move) P.MovesLeft++;
            if (b.Type == BonusType.Steps) P.StepsLeft += 2; // 29 Dec: se simte din tura în care îl iei
        }
        public void RemoveBonus(Player P, int i)
        {
            P.Bonuses.RemoveAt(i);
            P.Lives = Math.Min(P.Lives, MaxLives(P));
            P.MovesLeft = Math.Min(P.MovesLeft, MovesPerTurn(P));
            P.StepsLeft = Math.Min(P.StepsLeft, StepsPerTurn(P));
        }
        public bool DrinkPotion()
        {
            var P = CP; int i = P.Bonuses.FindIndex(b => b.Type == BonusType.FullHp);
            if (i < 0 || Prompt != null || P.Lives >= MaxLives(P)) return false;
            P.Bonuses.RemoveAt(i); P.Lives = MaxLives(P); Say($"You drank the potion: {P.Lives} lives."); return true;
        }
        void GainBonus(Bonus b, Action next)
        {
            var P = CP;
            void Put() { P.Bonuses.Add(b); ApplyGain(P, b); Say("Bonus: " + b.Label + "."); }
            if (P.Bonuses.Count < P.BonusCap) { Put(); next(); return; }
            Prompt = new Prompt { Kind = PromptKind.BonusesFull, Title = "Bonuses full", NewBonus = b,
                Choose = (i) => { Prompt = null; if (i >= 0) { RemoveBonus(P, i); Put(); } else Say("You left the new bonus."); next(); } };
        }
        void GainPet(Monster m, Action next, Player P = null)
        {
            P = P ?? CP; var pet = new Pet { Key = m.Key, Name = m.Name, Zone = m.Zone == 0 ? 1 : m.Zone };
            if (P.Pets.Count < P.PetCap) { P.Pets.Add(pet); next(); return; }
            Prompt = new Prompt { Kind = PromptKind.MonstersFull, Title = "Monsters full", NewPet = pet,
                Drop = (sel) => { Prompt = null; if (sel != null && sel.Count > 0) { P.Pets = P.Pets.Where((_, i) => !sel.Contains(i)).ToList(); P.Pets.Add(pet); } else Say($"You let {m.Name} go."); next(); } };
        }
        void OpenChest(int zone)
        {
            var P = CP; double x = Rng.Next() * Rules.ChestTable.Sum(e => e.W);
            var entry = Rules.ChestTable[0];
            foreach (var en in Rules.ChestTable) { x -= en.W; if (x < 0) { entry = en; break; } }
            var b = new Bonus { Type = entry.Type, R = entry.R };
            P.St.Chests++;
            if (b.Type == BonusType.Dmg || b.Type == BonusType.SpellSlot) b.Val = zone;
            if (b.Type == BonusType.Shield) b.Charges = Rules.ShieldCharges;
            if (b.Type == BonusType.Flat) b.Val = 1;
            Prompt = new Prompt { Kind = PromptKind.Chest, Title = "Chest!", NewBonus = b, Text = $"{b.Label}: {Rules.BonusInfos[b.Type].Text}.",
                Next = () => GainBonus(b, AfterMove) };
        }
        void Heal(string where)
        {
            var P = CP; P.Lives = MaxLives(P);
            Prompt = new Prompt { Kind = PromptKind.Rest, Title = "You rest", Text = $"You found {where}. You have {P.Lives} lives again.", Next = AfterMove };
        }

        // ---------- Zaruri ----------
        public List<DieRoll> PlayerDice(Player P)
        {
            var list = P.Cls.Dice.Select(f => new DieRoll { Faces = f, Kind = "class" }).ToList();
            foreach (var p in P.Pets) list.Add(new DieRoll { Faces = Rules.PetDice[p.Zone == 0 ? 1 : p.Zone], Kind = "pet", Tier = p.Zone });
            for (int i = 0; i < P.Count(BonusType.Die); i++) list.Add(new DieRoll { Faces = Rules.PetDieZone1, Kind = "pet", Tier = 1 });
            for (int i = 0; i < P.Count(BonusType.GoldDie); i++) list.Add(new DieRoll { Faces = Rules.GoldDie, Kind = "pet", Tier = 4 });
            return list;
        }
        public Roll RollFor(Player P)
        {
            var r = new Roll { Fixed = DmgBonus(P) };
            foreach (var d in PlayerDice(P)) { d.Value = Rng.Pick(d.Faces); r.Dice.Add(d); }
            r.Total = r.Dice.Sum(d => d.Value) + r.Fixed; return r;
        }
        public Roll RollMonster(Monster m)
        {
            var face = Rules.MonsterDieFor(m.Zone); var r = new Roll { Fixed = m.Fixed };
            for (int i = 0; i < m.Dice; i++) r.Dice.Add(new DieRoll { Faces = face, Kind = "monster", Value = Rng.Pick(face) });
            r.Total = r.Dice.Sum(d => d.Value) + m.Fixed; return r;
        }

        // ---------- Monștri ----------
        public Monster MakeMonster(int zone)
        {
            var z = Rules.Zones[zone - 1]; var b = Rng.Pick(Rules.Monsters[zone]);
            var m = new Monster { Key = b.Key, Name = b.Name, Power = b.Power, Mana = b.Mana, Zone = zone };
            int dice = Rng.Range(z.DiceMin, z.DiceMax);
            if (z.Profiles != null) { var pr = Rng.Pick(z.Profiles); m.Fixed = pr[0]; m.Dice = pr[1]; return m; }
            m.Fixed = Rng.Range(z.FixedMin, z.FixedMax); m.Dice = dice; return m;
        }
        void MeetMonster(int zone, Monster m0)
        {
            var P = CP; var m = m0 ?? MakeMonster(zone);
            // 29 Dec: odată văzut, monstrul are elementul fixat și rămâne același dacă pleci și te întorci.
            if (m.El == null) m.El = Rng.Pick(Rules.ZoneElements[m.Zone]);
            if (P.Pending != null && P.Pending.Type == PendingType.Monster) P.Pending.M = m;
            MeetM = m;
            Say($"You met {m.Name} (zone {zone}).");
            Prompt = new Prompt { Kind = PromptKind.Meet, M = m, Title = m.Name, Text = "Try to tame it. If you succeed, it becomes your pet.", CanLeave = P.Power.LeaveTame && !P.LeftTame };
        }
        void VampHeal(Player P)
        {
            if (P.Power.LastHeartHeal == 0 || P.Lives > P.Power.LastHeartHeal || P.Lives >= MaxLives(P)) return;
            P.Lives++; Say($"{P.Name} drinks: +1 life ({P.Lives}).");
        }
        void DoTame(Monster m, Pos bk, bool rerolled)
        {
            var P = CP; var p = RollFor(P); var mo = RollMonster(m); bool won = p.Total > mo.Total; // egal = monstrul
            m.Att++;
            if (!m.Boss) { P.St.TameAtt++; P.St.TameZ[m.Zone, 0]++; if (won) { P.St.TameWin++; P.St.TameZ[m.Zone, 1]++; if (m.Att == 1) P.St.TameFirst++; } }
            Ev("tame", P, g => { g.Win = won; g.Boss = m.Boss; g.Attempt = m.Att; g.Monster = m.Name; g.Zone = m.Zone; });
            if (won) VampHeal(P);
            var pr = new Prompt { Kind = PromptKind.TameResult, M = m, BossK = bk, IsBoss = m.Boss, PlayerRoll = p, MonsterRoll = mo, Won = won, Rerolled = rerolled };
            Prompt = pr;
            if (won && m.Boss) { Say($"You tamed the boss {m.Name} ({p.Total} to {mo.Total})!"); BossBeaten(m, bk); return; }
            if (won)
            {
                var sp = DrawSpell(m.Zone); pr.NewSpell = sp;
                pr.Text = $"Tamed! {m.Name} is your pet. Gained: +1 die and 1 spell ({sp}).";
                Say($"{m.Name} was tamed ({p.Total} to {mo.Total}). +1 die, +1 spell ({sp}).");
                pr.Next = () => GainPet(m, () => GainSpell(P, sp, AfterMove));
            }
            else
            {
                pr.Text = $"It did not listen ({p.Total} to {mo.Total}). It gets angry, you must fight!";
                Say($"{m.Name} could not be tamed. Fight!");
                pr.CanReroll = !rerolled && P.Bonuses.Any(b => b.Type == BonusType.Reroll);
            }
        }

        // ---------- Vrăji ----------
        public Spell DrawSpell(int zone)
        {
            if (!SpellDecks.TryGetValue(zone, out var d) || d.Count == 0)
            {
                d = new List<Spell>();
                foreach (var el in Rules.ZoneElements[zone]) foreach (var s in Rules.SpellDecks[zone]) for (int i = 0; i < s[2]; i++)
                {
                    var pics = Rules.SpellPics.TryGetValue(s[0] + "," + s[1], out var l) ? l : null;
                    d.Add(new Spell { El = el, Cost = s[0], Dmg = s[1], Zone = zone, Pic = pics?[(i + zone) % pics.Length] });
                }
                SpellDecks[zone] = Rng.Shuffle(d);
            }
            var c = d[d.Count - 1]; d.RemoveAt(d.Count - 1); return c.Clone();
        }
        void GainSpell(Player P, Spell c, Action next)
        {
            if (P.Spells.Count < SpellCap(P)) { P.Spells.Add(c); next(); return; }
            Prompt = new Prompt { Kind = PromptKind.SpellsFull, Title = "Spells full", NewSpell = c,
                Drop = (sel) => { Prompt = null; if (sel != null && sel.Count > 0) { P.Spells = P.Spells.Where((_, i) => !sel.Contains(i)).ToList(); P.Spells.Add(c); } else Say("You left the new spell."); next(); } };
        }
        int LoseSpells(Player P)
        {
            int lost = (int)Math.Floor(P.Spells.Count * Rules.DefeatSpellLossPercent / 100.0);
            Rng.Shuffle(P.Spells); P.Spells.RemoveRange(0, lost); return lost;
        }
        public double CardsDamage(Player P, IList<int> cards, Monster m) => cards.Sum(i => P.Spells[i].Dmg * Rules.ElementMult(P.Spells[i].El, m.El)) + DmgBonus(P);
        void Fight(Monster m, Pos? bk = null)
        {
            if (m.El == null) m.El = Rng.Pick(Rules.ZoneElements[m.Zone]);
            Prompt = new Prompt { Kind = PromptKind.SpellFight, M = m, IsBoss = m.Boss, BossK = bk ?? default, Title = "Zone " + m.Zone,
                Text = $"Deal at least {m.Power} damage with at most {m.Mana} mana." };
        }

        // ---------- Boss ----------
        void BossFight(Pos bk)
        {
            var cell = Board[bk];
            if (cell.BossMon == null) cell.BossMon = Rng.Pick(Rules.Bosses);
            var b = cell.BossMon;
            var m = new Monster { Key = b.Key, Name = b.Name, Power = b.Power, Mana = b.Mana, Boss = true, Fixed = b.Fixed, Dice = b.Dice, Zone = 3 };
            Say("You reached a boss!");
            if (CP.St.BossTurn < 0) CP.St.BossTurn = Turn;
            MeetM = m;
            Prompt = new Prompt { Kind = PromptKind.Meet, M = m, IsBoss = true, BossK = bk, Title = m.Name, Text = "Try to tame the boss with your dice. If it fails, you fight it with spells." };
        }
        void BossBeaten(Monster m, Pos bk)
        {
            var P = CP; P.Trophies++; BossesDefeated++; P.Done = true;
            if (BossesDefeated >= BossNeed) Board[bk].Defeated = true;
            Placings.Add(P.Idx);
            Ev("boss_beaten", P, g => { g.Monster = m.Name; });
            Say($"Boss defeated! ({BossesDefeated}/{BossNeed}). Trophy for Player {P.Idx + 1}.");
            var pr = Prompt ?? new Prompt(); pr.Kind = PromptKind.BossBeaten; pr.M = m; pr.Won = true; Prompt = pr;
            if (BossesDefeated >= BossNeed)
            {
                pr.Text = $"You defeated the {m.Name}! The game is over."; Over = true;
                pr.Next = () => { Prompt = new Prompt { Kind = PromptKind.Victory, Title = "Victory", Text = $"Bosses defeated: {BossesDefeated}, in {Turn} turns." }; };
            }
            else
            {
                pr.Text = $"You defeated the {m.Name}! You won a place and stop playing. {BossNeed - BossesDefeated} more to go.";
                pr.Next = () => { P.Pending = null; EndTurn(); };
            }
        }
        void KnockedOut()
        {
            var P = CP; int potion = P.Bonuses.FindIndex(b => b.Type == BonusType.Revive);
            if (potion >= 0)
            {
                P.Bonuses.RemoveAt(potion); P.Lives = 1; Say("Revive: you got up with 1 life.");
                Prompt = new Prompt { Kind = PromptKind.Revive, Title = "Revive!", Text = "You get up with 1 life, lose nothing and do not skip a turn.", Next = AfterMove };
                return;
            }
            int lost = LoseSpells(P); P.St.Deaths++;
            Ev("knocked_out", P, g => { g.Monster = P.LastFoe; });
            P.Lives = Rules.DefeatLivesAfter; P.Cooldown = Rules.DefeatCooldownTurns; P.Pending = null;
            Say($"Out of lives. You lose {lost} spells, skip a turn and come back with 1 life.");
            Prompt = new Prompt { Kind = PromptKind.Fell, Title = "You fell!", Text = $"It is not game over. You lose {lost} of your spells, skip a turn and come back with 1 life.",
                Next = () => { P.MovesLeft = 0; NextPlayer(); } };
        }

        // ======================= Ferestre: răspunsurile =======================
        // Continue: Chest, Rest, Revive, Fell, BossBeaten, PvpResult, TameResult câștigat, FightLost (= Leave).
        public bool Continue()
        {
            var pr = Prompt; if (pr == null || pr.Next == null) return false;
            if (pr.Kind == PromptKind.TameResult && !pr.Won) return false;
            Prompt = null; pr.Next(); return true;
        }
        public bool Tame() { var pr = Prompt; if (pr?.Kind != PromptKind.Meet) return false; DoTame(pr.M, pr.BossK, false); return true; }
        // Druid: pleacă înainte de zar, o dată pe tură; monstrul rămâne pe placă.
        public bool Leave()
        {
            var P = CP; var pr = Prompt; if (pr?.Kind != PromptKind.Meet || !pr.CanLeave) return false;
            P.LeftTame = true; Prompt = null;
            var c = Board[P.HeroPos]; c.HasWild = true; c.WildZone = pr.M.Zone; c.Wild = pr.M;
            Say($"You left {pr.M.Name}. It stays on the tile.");
            if (P.Pending != null && P.Pending.Walked) P.Pending = null; else AfterMove();
            return true;
        }
        public bool Reroll() { var pr = Prompt; if (pr?.Kind != PromptKind.TameResult || pr.Won || !pr.CanReroll) return false; Say("Taming reroll used."); DoTame(pr.M, pr.BossK, true); return true; }
        public bool StartFight() { var pr = Prompt; if (pr?.Kind != PromptKind.TameResult || pr.Won) return false; Fight(pr.M, pr.IsBoss ? pr.BossK : (Pos?)null); return true; }

        // Lupta cu vrăji: cards = indicii vrăjilor din mână. Cel mult SpellCap cărți și Mana monstrului. Egal = câștigi.
        public bool Attack(IList<int> cards)
        {
            var pr = Prompt; var P = CP; if (pr?.Kind != PromptKind.SpellFight) return false;
            var m = pr.M; cards = cards.Distinct().ToList();
            if (cards.Any(i => i < 0 || i >= P.Spells.Count) || cards.Count > Math.Max(1, SpellCap(P)) || cards.Sum(i => P.Spells[i].Cost) > m.Mana) return false;
            double t = CardsDamage(P, cards, m); bool win = t >= m.Power, overkill = m.Power > 0 && t >= 2 * m.Power;
            m.Fights++; P.St.Fights++;
            Ev("spell_fight", P, g => { g.Win = win; g.Boss = m.Boss; g.Attempt = m.Fights; g.Monster = m.Name; g.Zone = m.Zone; });
            pr.Dmg = t;
            if (win)
            {
                P.St.FightWins++; if (m.Fights == 1) P.St.FightFirst++;
                VampHeal(P);
                if (m.Boss) { BossBeaten(m, pr.BossK); return true; }
                if (Board.TryGetValue(P.HeroPos, out var c)) c.Foe = null;
                var picks = new List<Spell> { DrawSpell(m.Zone), DrawSpell(m.Zone), DrawSpell(m.Zone) };
                if (overkill) picks.Add(DrawSpell(m.Zone));
                Say($"You won ({Fmt(t)} to {m.Power})!");
                Prompt = new Prompt { Kind = PromptKind.Reward, M = m, Picks = picks, Overkill = overkill, Dmg = t, Title = "Choose 1 card",
                    Choose = (i) =>
                    {
                        Prompt = null;
                        for (int k = 0; k < picks.Count; k++) if (k != i) SpellDecks[m.Zone].Insert(0, picks[k].Clone()); // cele nealese merg sub pachet
                        if (i < 0) { Say($"You took none of the {picks.Count} spells."); AfterMove(); return; }
                        GainSpell(P, picks[i], AfterMove);
                    } };
                return true;
            }
            int sh = P.Bonuses.FindIndex(b => b.Type == BonusType.Shield);
            if (sh >= 0) { var sb = P.Bonuses[sh]; sb.Charges--; if (sb.Charges <= 0) RemoveBonus(P, sh); } else { P.Lives--; P.St.LifeLost++; }
            P.LastFoe = m.Name;
            if (!m.Boss && Board.TryGetValue(P.HeroPos, out var cell)) cell.Foe = m; // monstrul rămâne pe placă (token)
            var text = $"Not enough ({Fmt(t)} to {m.Power}). " + (sh >= 0 ? (ShieldLeft(P) > 0 ? $"Your Shield took the hit: no life lost ({ShieldLeft(P)}x left)." : "Your Shield took the last hit and broke. No life lost.") : "-1 life.");
            Say(text);
            Prompt = new Prompt { Kind = PromptKind.FightLost, M = m, Dmg = t, Text = text, Next = P.Lives <= 0 ? (Action)KnockedOut : AfterMove };
            return true;
        }
        public bool ChooseReward(int i) { var pr = Prompt; if (pr?.Kind != PromptKind.Reward || i >= pr.Picks.Count) return false; pr.Choose(i); return true; }
        // Spells full / Monsters full: drop = ce arunci (null sau gol = nu iei cartea nouă).
        public bool AnswerFull(List<int> drop) { var pr = Prompt; if (pr == null || (pr.Kind != PromptKind.SpellsFull && pr.Kind != PromptKind.MonstersFull)) return false; pr.Drop(drop); return true; }
        // Bonuses full: indicele bonusului pe care îl arunci, -1 = nu iei bonusul nou.
        public bool AnswerBonusFull(int drop) { var pr = Prompt; if (pr?.Kind != PromptKind.BonusesFull) return false; pr.Choose(drop); return true; }
        // Steal: spell / pet = ce iei de la celălalt (-1 = nimic), cutSpell / cutPet = ce arunci de-al tău când ai slotul plin. Totul -1 = Skip.
        public bool Steal(int spell, int pet, int cutSpell = -1, int cutPet = -1)
        {
            var pr = Prompt; if (pr?.Kind != PromptKind.Steal) return false;
            var W = pr.Winner;
            if (spell < 0 && pet < 0) { Prompt = null; Say($"{W.Name} took nothing."); pr.Next(); return true; }
            if (!pr.Both && spell >= 0 && pet >= 0) return false;
            bool fullS = W.Spells.Count >= SpellCap(W), fullM = W.Pets.Count >= W.PetCap;
            if (spell >= 0 && fullS && cutSpell < 0) return false;
            if (pet >= 0 && fullM && cutPet < 0) return false;
            pr.StealAct(spell, pet, spell >= 0 && fullS ? cutSpell : -1, pet >= 0 && fullM ? cutPet : -1);
            return true;
        }

        static string Fmt(double x) => Math.Abs(x - Math.Round(x)) < 1e-9 ? ((int)Math.Round(x)).ToString() : x.ToString("0.0", System.Globalization.CultureInfo.InvariantCulture);
    }
}
