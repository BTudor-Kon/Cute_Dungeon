// Cute Dungeon - regulile ca date (port din src/rules.js + src/tiles.js + partea de date din src/game.js, versiunea web 1.40).
// Codul din folderul Core NU folosește UnityEngine: se poate compila și testa și fără Unity (vezi unity/tools/CoreSim).
using System.Collections.Generic;
using System.Linq;

namespace CuteDungeon.Core
{
    public static class Rules
    {
        public const string WebVersion = "1.40";

        public const int HandSize = 3;            // plăci în mână
        public const int BasePetSlots = 3;        // locuri de monștri îmblânziți
        public const int BaseBonusSlots = 3;      // locuri de bonusuri (cărți din cufăr)
        public const int SpellSlots = 5;          // locuri de vrăji la început
        public const int Steps = 3;               // pași de mers pe tură
        public const int StartSpells = 3;         // vrăji trase din pachetul zonei 1 la început
        public const int EndTurnSeconds = 15;     // offline: tura se termină singură după ultima acțiune
        public const int ShieldCharges = 3;
        public const int DefeatCooldownTurns = 1;
        public const int DefeatSpellLossPercent = 50;
        public const int DefeatLivesAfter = 1;

        // Zarurile: cele 6 fețe.
        public static readonly int[] PetDieZone1 = { 1, 1, 1, 0, 0, 0 };
        public static readonly Dictionary<int, int[]> PetDice = new Dictionary<int, int[]>
        {
            { 1, new[] { 1, 1, 1, 0, 0, 0 } },
            { 2, new[] { 2, 1, 1, 1, 0, 0 } },
            { 3, new[] { 3, 2, 1, 1, 0, 0 } },
        };
        public static readonly int[] GoldDie = { 2, 2, 2, 1, 1, 1 };
        public static readonly int[] ChestDie = { 1, 1, 1, 0, 0, 0 };
        // Monștrii aruncă zarul zonei lor (același zar pe care îl primești când îi îmblânzești).
        public static int[] MonsterDieFor(int zone) => PetDice.TryGetValue(zone, out var d) ? d : PetDieZone1;

        public static readonly Dictionary<string, ClassDef> Classes = new Dictionary<string, ClassDef>
        {
            { "A", new ClassDef("A", 4, 1, new[] { new[] { 3, 2, 2, 1, 0, 0 } }, new[] {
                new CharDef("warrior", "Warrior", "warrior_05", "warrior_08"),
                new CharDef("vampire", "Vampire", "vampire_04", "vampire_05") }) },
            { "B", new ClassDef("B", 3, 1, new[] { new[] { 2, 1, 1, 1, 0, 0 }, new[] { 2, 1, 1, 1, 0, 0 } }, new[] {
                new CharDef("fairy", "Fairy", "fairy_01", "fairy_05"),
                new CharDef("witch", "Witch", "witch_06.6", "witch_09_wizzard") }) },
            { "C", new ClassDef("C", 2, 1, new[] { new[] { 1, 1, 1, 1, 0, 0 }, new[] { 1, 1, 1, 1, 0, 0 }, new[] { 1, 1, 1, 1, 0, 0 } }, new[] {
                new CharDef("druid", "Druid", "druid_02", "druid_05"),
                new CharDef("wolf", "Wolf", "wolf_3", "wolf_4_boy") }) },
        };

        // Puterile personajelor (27-28 Dec).
        public static readonly Dictionary<string, PowerDef> Powers = new Dictionary<string, PowerDef>
        {
            { "warrior", new PowerDef { Text = "Starts with 1 pet", StartPet = 1 } },
            { "vampire", new PowerDef { Text = "Win at 1-2 lives: +1 life", LastHeartHeal = 2 } },
            { "fairy", new PowerDef { Text = "Rotate here: free once per turn", FreeRotate = true } },
            { "witch", new PowerDef { Text = "+2 extra spell slots", SpellSlots = 7 } },
            { "druid", new PowerDef { Text = "1x free leave before taming", LeaveTame = true } },
            { "wolf", new PowerDef { Text = "+2 extra steps", Steps = 5 } },
        };
        public static PowerDef PowerOf(string charName) => Powers.TryGetValue(charName ?? "", out var p) ? p : new PowerDef();

        // Zonele: fixed = [min,max] numărul fix al monstrului, monsterDice = [min,max] zaruri. Zona 3 are profile [fix, zaruri].
        public static readonly ZoneDef[] Zones =
        {
            new ZoneDef(1, 0, 1, 1, 2, null),
            new ZoneDef(2, 1, 2, 1, 3, null),
            new ZoneDef(3, 2, 3, 1, 1, new[] { new[] { 3, 1 }, new[] { 2, 1 }, new[] { 2, 2 }, new[] { 1, 2 }, new[] { 1, 3 } }),
        };
        public static readonly Dictionary<int, string> ZoneNames = new Dictionary<int, string> { { 1, "Forest" }, { 2, "Snowy Mountain" }, { 3, "Crystal Cave" } };

        // ---------- Elemente ----------
        public static readonly string[] AllElements = { "fire", "grass", "water", "air", "rock", "light", "dark" };
        public static readonly Dictionary<string, ElementDef> Elements = new Dictionary<string, ElementDef>
        {
            { "fire", new ElementDef("Fire", "#e5532b") }, { "grass", new ElementDef("Grass", "#3f9a3a") },
            { "water", new ElementDef("Water", "#2f7fd6") }, { "air", new ElementDef("Air", "#8fb7c9") },
            { "rock", new ElementDef("Rock", "#8a6d4d") }, { "light", new ElementDef("Light", "#e8b81c") },
            { "dark", new ElementDef("Dark", "#a45cc4") },
        };
        public static readonly Dictionary<int, string[]> ZoneElements = new Dictionary<int, string[]>
        {
            { 1, new[] { "fire", "grass", "water" } },
            { 2, new[] { "fire", "grass", "water", "air", "rock" } },
            { 3, new[] { "fire", "grass", "water", "air", "rock", "light", "dark" } },
        };
        static readonly HashSet<string> Strong = new HashSet<string> { "fire>grass", "grass>water", "water>fire", "fire>air", "water>rock", "rock>fire", "air>grass", "light>dark", "dark>light" };
        static readonly HashSet<string> Resist = new HashSet<string> { "fire>water", "grass>fire", "water>grass", "grass>air", "fire>rock" };
        // Cât dmg face o vrajă de elementul a unui monstru de elementul d: 2 = slăbiciune, 0.5 = rezistență, 1 = neutru.
        public static double ElementMult(string a, string d)
        {
            if (Strong.Contains(a + ">" + d)) return 2;
            if (Resist.Contains(a + ">" + d)) return 0.5;
            if (d == "dark") return (a == "dark" || a == "fire" || a == "air") ? 1 : 0.5;
            if (d == "light") return (a == "rock" || a == "light" || a == "water") ? 1 : 0.5;
            return 1;
        }

        // Pachetele de vrăji: pentru fiecare element al zonei [cost mana, dmg, copii].
        public static readonly Dictionary<int, int[][]> SpellDecks = new Dictionary<int, int[][]>
        {
            { 1, new[] { new[] { 0, 1, 4 }, new[] { 1, 2, 3 }, new[] { 2, 3, 2 }, new[] { 3, 4, 1 } } },
            { 2, new[] { new[] { 0, 1, 2 }, new[] { 1, 2, 3 }, new[] { 2, 3, 2 }, new[] { 3, 5, 2 }, new[] { 4, 6, 1 } } },
            { 3, new[] { new[] { 0, 1, 1 }, new[] { 1, 3, 2 }, new[] { 2, 4, 2 }, new[] { 3, 5, 2 }, new[] { 4, 6, 1 }, new[] { 5, 8, 1 } } },
        };
        // Poza cărții după (mana, dmg): assets/spells/<element>_<n>. Dark are două poze la 1 mana / 2 dmg (dark_2a, dark_2b).
        public static readonly Dictionary<string, string[]> SpellPics = new Dictionary<string, string[]>
        {
            { "0,1", new[] { "0", "1" } }, { "1,2", new[] { "2" } }, { "1,3", new[] { "3" } }, { "2,3", new[] { "4" } }, { "2,4", new[] { "5" } },
            { "3,4", new[] { "6" } }, { "3,5", new[] { "7" } }, { "4,6", new[] { "8", "9" } }, { "5,8", new[] { "10" } },
        };

        // ---------- Plăci (tiles) ----------
        // roads = [N, E, S, V]: 1 dacă drumul iese pe latura aceea. special: heal = castel, chest = comoară sigură, boss.
        public static readonly TileDef[] Tiles =
        {
            new TileDef("2.1", 1, 0,1,1,0), new TileDef("2.2", 1, 0,0,1,1), new TileDef("2.3", 1, 1,1,1,1), new TileDef("2.4", 1, 1,0,1,0),
            new TileDef("2.5", 1, 0,0,1,0), new TileDef("2.6", 1, 1,1,1,0), new TileDef("2.7", 1, 0,1,1,1), new TileDef("2.8", 1, 1,1,1,1),
            new TileDef("2.9", 1, 1,1,0,0), new TileDef("2.10", 1, 0,0,1,0, "heal"),
            new TileDef("4.1", 2, 1,0,1,0), new TileDef("4.2", 2, 0,1,1,0), new TileDef("4.3", 2, 1,1,1,1), new TileDef("4.4", 2, 1,1,1,1),
            new TileDef("4.5", 2, 1,0,1,1), new TileDef("4.6", 2, 1,1,1,0), new TileDef("4.7", 2, 1,1,0,1), new TileDef("4.8", 2, 0,1,0,1),
            new TileDef("4.9", 2, 0,0,1,0), new TileDef("4.10", 2, 0,0,1,0, "chest"), new TileDef("4.11", 2, 0,0,1,0, "heal"),
            new TileDef("6.1", 3, 0,1,1,0), new TileDef("6.2", 3, 0,1,0,1), new TileDef("6.3", 3, 1,1,1,1), new TileDef("6.4", 3, 1,1,1,1),
            new TileDef("6.5", 3, 1,1,1,0), new TileDef("6.6", 3, 0,1,1,1), new TileDef("6.7", 3, 1,0,1,0), new TileDef("6.8", 3, 0,1,1,1),
            new TileDef("6.9", 3, 0,0,1,0), new TileDef("6.10", 3, 0,0,1,0, "boss"),
            new TileDef("6.11", 3, 1,1,1,1, "boss"), // bossul din mijloc al hărților cu zone fixe (4 drumuri)
        };
        static Dictionary<string, TileDef> tileById;
        public static TileDef Tile(string id)
        {
            if (tileById == null) tileById = Tiles.ToDictionary(t => t.Id);
            return tileById[id];
        }
        // Cât de des apare fiecare formă când tragi o placă.
        public static readonly Dictionary<string, double> ShapeWeights = new Dictionary<string, double>
        { { "1", 1.6 }, { "2s", 3 }, { "2c", 4 }, { "3", 3 }, { "4", 1.4 }, { "heal", 0.5 } };

        // Forma unei plăci, indiferent de rotație: 1 = fundătură, 2s = drept, 2c = curbă, 3 = T, 4 = cruce.
        public static string ShapeOf(int[] roads)
        {
            int n = roads.Sum();
            if (n == 2) return roads[0] == roads[2] ? "2s" : "2c";
            return n.ToString();
        }
        // Rotație în sensul acelor de ceas, de r ori câte 90 de grade.
        public static int[] Rotate(int[] roads, int r)
        {
            var o = new int[4];
            for (int i = 0; i < 4; i++) o[i] = roads[((i - r) % 4 + 4) % 4];
            return o;
        }

        // Pachetele de tiles (mărimea implicită; hărțile Digital și Random au altele, vezi Modes).
        public static readonly Dictionary<int, DeckDef> Decks = new Dictionary<int, DeckDef>
        {
            { 1, new DeckDef("Forest", 60, "2.3", "#3f7d33") },
            { 2, new DeckDef("Mountain", 40, "4.3", "#5b7fa8") },
            { 3, new DeckDef("Cave", 30, "6.3", "#6f4596") },
        };

        // ---------- Monștri ----------
        // [cheie, nume, Putere, Mana] pentru fața horror (lupta cu vrăji). Elementul se trage la fiecare luptă.
        public static readonly Dictionary<int, MonsterDef[]> Monsters = new Dictionary<int, MonsterDef[]>
        {
            { 1, new[] { M("bear","Bear",6,3), M("capra","Goat",4,2), M("driad","Dryad",4,2), M("elk","Elk",5,3), M("ember","Ember",2,1),
                M("fairy","Fairy",2,1), M("frogy","Frogy",4,2), M("mush","Mushroom",5,2), M("thief","Thief",6,3), M("wolf","Wolf",7,3) } },
            { 2, new[] { M("dog","Dog",7,3), M("fox","Fox",7,3), M("frog","Frog",8,3), M("gryph","Gryphon",11,5), M("harpy","Harpy",9,4),
                M("lizard","Lizard",9,3), M("pegasus","Pegasus",11,5), M("skelet","Skeleton",11,4), M("spider","Spider",11,5), M("troll","Troll",13,5) } },
            { 3, new[] { M("bird","Bird",10,4), M("dragon","Dragon",14,6), M("golem","Golem",13,5), M("imp","Imp",10,4), M("medusa","Medusa",12,6),
                M("minotaur","Minotaur",13,5), M("moth","Moth",11,5), M("siren","Siren",11,6), M("skull","Skull",11,4), M("vampire","Vampire",13,6) } },
        };
        // Bossii: tame cu fix = Putere - 13 (2-4) și 4 zaruri de zona 3; apoi lupta cu vrăji (Mana 6).
        public static readonly MonsterDef[] Bosses =
        {
            B("druid","Druid",15), B("fairy","Fairy",15), B("nosferatu","Nosferatu",16), B("warrior","Warrior",16), B("werewolf","Werewolf",17), B("witch","Witch",17),
        };
        // Fața „cute” a bossului = cartea personajului cu același nume.
        public static readonly Dictionary<string, string> BossCute = new Dictionary<string, string>
        { { "boss_druid", "druid" }, { "boss_fairy", "fairy" }, { "boss_nosferatu", "vampire" }, { "boss_warrior", "warrior" }, { "boss_werewolf", "wolf" }, { "boss_witch", "witch" } };
        static MonsterDef M(string k, string n, int p, int m) => new MonsterDef { Key = k, Name = n, Power = p, Mana = m };
        static MonsterDef B(string k, string n, int p) => new MonsterDef { Key = "boss_" + k, Name = n, Power = p, Mana = 6, Boss = true, Fixed = p - 13, Dice = 4 };

        // ---------- Cufărul: 105 cărți (pachetul fizic) ----------
        public static readonly ChestEntry[] ChestTable =
        {
            new ChestEntry(59, BonusType.Hp, Rarity.Common),
            new ChestEntry(9, BonusType.Die, Rarity.Rare), new ChestEntry(9, BonusType.SpellSlot, Rarity.Rare),
            new ChestEntry(5, BonusType.Move, Rarity.Epic), new ChestEntry(5, BonusType.FullHp, Rarity.Epic), new ChestEntry(5, BonusType.Steps, Rarity.Epic),
            new ChestEntry(3, BonusType.Flat, Rarity.Epic),
            new ChestEntry(2, BonusType.Revive, Rarity.Legendary), new ChestEntry(2, BonusType.Dmg, Rarity.Legendary),
            new ChestEntry(2, BonusType.Reroll, Rarity.Legendary), new ChestEntry(2, BonusType.Shield, Rarity.Legendary),
            new ChestEntry(2, BonusType.GoldDie, Rarity.Legendary),
        };
        public static readonly Dictionary<BonusType, BonusInfo> BonusInfos = new Dictionary<BonusType, BonusInfo>
        {
            { BonusType.Hp, new BonusInfo("Extra life", "+1 max life") },
            { BonusType.Die, new BonusInfo("Extra die", "+1 die 1 1 1 0 0 0") },
            { BonusType.GoldDie, new BonusInfo("Golden die", "+1 golden die 2 2 2 1 1 1") },
            { BonusType.Move, new BonusInfo("Extra energy", "+1 energy per turn") },
            { BonusType.Steps, new BonusInfo("+2 Steps", "+2 steps every turn while you keep it") },
            { BonusType.FullHp, new BonusInfo("Full HP potion", "press Drink any time to heal to full life, then the card is discarded") },
            { BonusType.SpellSlot, new BonusInfo("Spell slots", "extra spell slots while you keep it (+1 zone 1, +2 zone 2, +3 zone 3)") },
            { BonusType.Dmg, new BonusInfo("Damage", "bonus on every roll (+1 zone 1, +2 zone 2, +3 zone 3)") },
            { BonusType.Revive, new BonusInfo("Revive", "when you lose all lives you get up with 1 life and do not skip a turn (used once)") },
            { BonusType.Reroll, new BonusInfo("Taming reroll", "when taming fails, roll all dice again once (every tame, the card stays)") },
            { BonusType.Flat, new BonusInfo("Flat damage", "+1 on every roll and spell fight, in every zone") },
            { BonusType.Shield, new BonusInfo("Shield", "blocks the next 3 fights you lose: no life lost (3x, each block uses 1)") },
        };

        // Ce găsești pe o placă nouă (procente 16 Dec). Fundătură: 55% monstru, 45% cufăr.
        public const double TileMonster = 0.69, TileChest = 0.16, TileAltar = 0.03; // restul 12% gol
        public const double DeadEndMonster = 0.55;
    }

    // ---------- Tipurile de date ----------
    public sealed class ClassDef
    {
        public readonly string Key; public readonly int Lives; public readonly int Moves; public readonly int[][] Dice; public readonly CharDef[] Characters;
        public ClassDef(string key, int lives, int moves, int[][] dice, CharDef[] chars) { Key = key; Lives = lives; Moves = moves; Dice = dice; Characters = chars; }
    }
    public sealed class CharDef
    {
        public readonly string Name, Label, Female, Male; // Female / Male = numele pozei din Resources/Characters (fără extensie)
        public CharDef(string name, string label, string female, string male) { Name = name; Label = label; Female = female; Male = male; }
    }
    public sealed class PowerDef
    {
        public string Text = "";
        public int StartPet; public int LastHeartHeal; public bool FreeRotate; public int SpellSlots; public bool LeaveTame; public int Steps;
    }
    public sealed class ZoneDef
    {
        public readonly int Id, FixedMin, FixedMax, DiceMin, DiceMax; public readonly int[][] Profiles;
        public ZoneDef(int id, int fmin, int fmax, int dmin, int dmax, int[][] profiles) { Id = id; FixedMin = fmin; FixedMax = fmax; DiceMin = dmin; DiceMax = dmax; Profiles = profiles; }
    }
    public sealed class ElementDef
    {
        public readonly string Name, Color;
        public ElementDef(string name, string color) { Name = name; Color = color; }
    }
    public sealed class TileDef
    {
        public readonly string Id; public readonly int Zone; public readonly int[] Roads; public readonly string Special;
        public TileDef(string id, int zone, int n, int e, int s, int w, string special = null) { Id = id; Zone = zone; Roads = new[] { n, e, s, w }; Special = special; }
    }
    public sealed class DeckDef
    {
        public readonly string Name; public readonly int Size; public readonly string Art; public readonly string Color;
        public DeckDef(string name, int size, string art, string color) { Name = name; Size = size; Art = art; Color = color; }
    }
    public sealed class MonsterDef
    {
        public string Key, Name; public int Power, Mana; public bool Boss; public int Fixed, Dice;
    }
    public enum BonusType { Hp, Die, GoldDie, Move, Steps, FullHp, SpellSlot, Dmg, Revive, Reroll, Flat, Shield }
    public enum Rarity { Common, Rare, Epic, Legendary }
    public sealed class ChestEntry
    {
        public readonly double W; public readonly BonusType Type; public readonly Rarity R;
        public ChestEntry(double w, BonusType t, Rarity r) { W = w; Type = t; R = r; }
    }
    public sealed class BonusInfo
    {
        public readonly string Name, Text;
        public BonusInfo(string name, string text) { Name = name; Text = text; }
    }
}
