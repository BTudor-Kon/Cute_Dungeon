// CoreSim: joacă partide cu boți pe motorul C# și scrie procentele, ca să le compari cu varianta web (tools/sim).
// dotnet run -c Release -- --map diamond --games 200 --players 2 [--digital] [--smart] [--seed 1] [--check]
using System;
using System.Collections.Generic;
using System.Linq;
using CuteDungeon.Core;

static class Program
{
    static int Main(string[] args)
    {
        string Arg(string k, string d) { int i = Array.IndexOf(args, k); return i >= 0 && i + 1 < args.Length ? args[i + 1] : d; }
        bool Has(string k) => args.Contains(k);
        if (Has("--check")) return Checks();
        string map = Arg("--map", "diamond"); int games = int.Parse(Arg("--games", "100")), np = int.Parse(Arg("--players", "2")), seed = int.Parse(Arg("--seed", "1"));
        var bot = new Bot(!Has("--smart"));
        int beaten = 0, turnsSum = 0, errors = 0; var reach = new List<int>();
        var tame = new int[4, 2]; var fightZ = new int[4, 2]; int bossTry = 0, bossWin = 0;
        var cls = new Dictionary<string, int[]>(); var bossF = new Dictionary<string, int[]>(); var bossT = new Dictionary<string, int[]>(); // players, fell at least once, falls
        var t0 = DateTime.Now;
        for (int g = 0; g < games; g++)
        {
            var rng = new SystemRandom(seed * 100003 + g);
            var setup = new GameSetup { Map = map, Digital = Has("--digital"), Start = StartKind.Middle };
            for (int i = 0; i < np; i++)
            {
                var ck = "ABC"[(g + i) % 3].ToString(); var cd = Rules.Classes[ck].Characters[(g / 3 + i) % 2];
                setup.Players.Add(new PlayerPick { ClassKey = ck, Character = cd.Name, Female = i % 2 == 0 });
            }
            var e = Engine.NewGame(setup, rng);
            var fell = new int[np];
            e.OnEvent += ev =>
            {
                if (ev.Name == "tame" && !ev.Boss && ev.Attempt == 1) { tame[ev.Zone, 0]++; if (ev.Win) tame[ev.Zone, 1]++; }
                if (ev.Name == "tame" && ev.Boss) { bossTry++; if (ev.Win) bossWin++; if (!bossT.ContainsKey(ev.Monster)) bossT[ev.Monster] = new int[2]; bossT[ev.Monster][0]++; if (ev.Win) bossT[ev.Monster][1]++; }
                if (ev.Name == "spell_fight" && !ev.Boss && ev.Attempt == 1) { fightZ[ev.Zone, 0]++; if (ev.Win) fightZ[ev.Zone, 1]++; }
                if (ev.Name == "spell_fight" && ev.Boss) { bossTry++; if (ev.Win) bossWin++; if (!bossF.ContainsKey(ev.Monster)) bossF[ev.Monster] = new int[2]; bossF[ev.Monster][0]++; if (ev.Win) bossF[ev.Monster][1]++; }
                if (ev.Name == "knocked_out") fell[ev.Player - 1]++;
            };
            try
            {
                int steps = 0;
                while (!e.Over && e.Turn <= 200 && steps++ < 200000) bot.Act(e);
                if (e.Over) { beaten++; turnsSum += e.Turn; var w = e.Players.FirstOrDefault(p => p.Trophies > 0); if (w != null && w.St.BossTurn > 0) reach.Add(w.St.BossTurn); }
            }
            catch (Exception ex) { errors++; if (errors <= 3) Console.WriteLine($"game {g}: {ex}"); }
            for (int i = 0; i < np; i++)
            {
                var k = e.Players[i].ClassKey + " " + e.Players[i].Ch.Label;
                if (!cls.ContainsKey(k)) cls[k] = new int[3];
                cls[k][0]++; if (fell[i] > 0) cls[k][1]++; cls[k][2] += fell[i];
            }
        }
        string Pc(int a, int b) => b == 0 ? "-" : $"{100.0 * a / b:0}%";
        Console.WriteLine($"Map {map}{(Has("--digital") ? " (digital)" : "")}, {np} players, bot {(bot.Expert ? "expert" : "smart")}, {games} games, {(DateTime.Now - t0).TotalSeconds:0.0} s, errors {errors}");
        Console.WriteLine($"Boss beaten (game over) in {Pc(beaten, games)} of games (max 200 turns). Average turns when beaten: {(beaten > 0 ? (double)turnsSum / beaten : 0):0.0}, winner first reached the boss on turn {(reach.Count > 0 ? reach.Average() : 0):0.0}");
        Console.WriteLine($"Taming, first try:      zone 1 {Pc(tame[1, 1], tame[1, 0])}, zone 2 {Pc(tame[2, 1], tame[2, 0])}, zone 3 {Pc(tame[3, 1], tame[3, 0])}");
        Console.WriteLine($"Spell fight, first try: zone 1 {Pc(fightZ[1, 1], fightZ[1, 0])}, zone 2 {Pc(fightZ[2, 1], fightZ[2, 0])}, zone 3 {Pc(fightZ[3, 1], fightZ[3, 0])}");
        Console.WriteLine($"Boss, every try (tame + spells): {Pc(bossWin, bossTry)} of {bossTry}");
        Console.WriteLine("Bosses, spell fight win (every try) | tame win:");
        foreach (var kv in bossF.OrderBy(x => x.Key)) Console.WriteLine($"  {kv.Key,-10} {Pc(kv.Value[1], kv.Value[0])} of {kv.Value[0]} | tame {(bossT.TryGetValue(kv.Key, out var bt) ? Pc(bt[1], bt[0]) + " of " + bt[0] : "-")}");
        Console.WriteLine("Fell at least once / average falls per game:");
        foreach (var kv in cls.OrderBy(x => x.Key)) Console.WriteLine($"  {kv.Key,-12} {Pc(kv.Value[1], kv.Value[0]),5}  {(double)kv.Value[2] / kv.Value[0]:0.00}  ({kv.Value[0]} players)");
        return errors > 0 ? 1 : 0;
    }

    // Verificări mici: generatorul Mulberry32 și zonele dau aceleași numere ca în JS.
    static int Checks()
    {
        int bad = 0;
        void Eq(string name, string got, string want) { bool ok = got == want; if (!ok) bad++; Console.WriteLine($"{(ok ? "OK  " : "FAIL")} {name}: {got}{(ok ? "" : "  (want " + want + ")")}"); }
        var r = new Mulberry32(12345);
        Eq("mulberry32(12345)", string.Join(" ", new[] { r.Next(), r.Next(), r.Next() }.Select(x => x.ToString("R", System.Globalization.CultureInfo.InvariantCulture))), "0.9797282677609473 0.3067522644996643 0.484205421525985");
        int Cnt(int[,] z, int v) { int n = 0; foreach (var x in z) if (x == v) n++; return n; }
        var d = Modes.DiamondZones(13); Eq("diamond 13 zones", $"{Cnt(d, 1)}/{Cnt(d, 2)}/{Cnt(d, 3)}", "60/68/41");
        var rm = Modes.GenRandomMap(2, StartKind.Middle, new Mulberry32(777));
        Eq("random seed 777", $"{Cnt(rm.Zones, 1)}/{Cnt(rm.Zones, 2)}/{Cnt(rm.Zones, 3)} boss {rm.BossR},{rm.BossC}", Environment.GetEnvironmentVariable("RAND777") ?? "?");
        var dg = Modes.Build("diamond", 2, true, StartKind.Middle, new SystemRandom(1)); Eq("diamond digital decks", $"{dg.Decks[1]}/{dg.Decks[2]}/{dg.Decks[3]}", "90/100/65");
        var sq = Modes.Build("rings", 2, true, StartKind.Middle, new SystemRandom(1)); Eq("square digital decks", $"{sq.Decks[1]}/{sq.Decks[2]}/{sq.Decks[3]}", "135/85/35");
        var bd = Modes.Build("band", 2, true, StartKind.Middle, new SystemRandom(1)); Eq("band digital decks", $"{bd.Decks[1]}/{bd.Decks[2]}/{bd.Decks[3]}", "80/80/95");
        return bad;
    }
}
