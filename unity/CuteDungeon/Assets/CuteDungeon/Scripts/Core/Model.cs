// Starea jocului (port al obiectelor S și P din src/game.js). Doar date, fără reguli.
using System.Collections.Generic;
using System.Linq;

namespace CuteDungeon.Core
{
    public readonly struct Pos : System.IEquatable<Pos>
    {
        public readonly int R, C;
        public Pos(int r, int c) { R = r; C = c; }
        public bool Equals(Pos o) => R == o.R && C == o.C;
        public override bool Equals(object o) => o is Pos p && Equals(p);
        public override int GetHashCode() => R * 1000 + C;
        public static bool operator ==(Pos a, Pos b) => a.Equals(b);
        public static bool operator !=(Pos a, Pos b) => !a.Equals(b);
        public Pos Step(int d) => new Pos(R + Dirs.DR[d], C + Dirs.DC[d]);
        public override string ToString() => R + "," + C;
    }

    public static class Dirs
    {
        // N E S V, ca DIRS din game.js
        public static readonly int[] DR = { -1, 0, 1, 0 };
        public static readonly int[] DC = { 0, 1, 0, -1 };
        public static int Opp(int d) => (d + 2) % 4;
    }

    public sealed class Spell
    {
        public string El; public int Cost, Dmg, Zone; public string Pic;
        public Spell Clone() => (Spell)MemberwiseClone();
        // Numele pozei din Resources/Spells (ca spellImg din game.js).
        public string Image => Pic == null ? null : (El == "dark" && Pic == "2" ? "dark_2" + "ab"[Zone % 2] : El + "_" + Pic);
        public override string ToString() => $"{Rules.Elements[El].Name} {Dmg} dmg, {Cost} mana";
    }

    public sealed class Pet
    {
        public string Key, Name; public int Zone;
    }

    public sealed class Bonus
    {
        public BonusType Type; public Rarity R; public int Val; public int Charges;
        public string Label => Rules.BonusInfos[Type].Name + (Val != 0 ? " +" + Val : "") + (Type == BonusType.Reroll ? " 1x" : "") + (Type == BonusType.Shield ? $" {Charges}x" : "");
    }

    public sealed class Monster
    {
        public string Key, Name; public int Power, Mana, Zone, Fixed, Dice; public string El; public bool Boss;
        public int Att, Fights; // încercări de tame / lupte cu vrăji
        public Monster Clone() => (Monster)MemberwiseClone();
        // Poza: Resources/Monsters/<key>_cute (tame) și <key>_horror (lupta cu vrăji). Bossii au o singură poză boss_<key>.
        public string CuteImage => Boss ? Key : Key + "_cute";
        public string HorrorImage => Boss ? Key : Key + "_horror";
    }

    public sealed class HandTile { public string Id; public int Rot; public int[] Roads => Rules.Rotate(Rules.Tile(Id).Roads, Rot); }

    public sealed class Cell
    {
        public string Id; public int Rot; public int[] Roads; public int Zone; public string Special; public int Owner;
        public bool Defeated;               // boss învins
        public int WildZone; public Monster Wild; public bool HasWild; // monstru sărit (Skip / End turn / Leave): rămâne pe placă
        public Monster Foe;                 // monstru care te-a bătut la vrăji: token pe hartă
        public MonsterDef BossMon;          // ce boss stă aici (ales prima dată când ajungi)
    }

    public enum PendingType { Monster, Chest, Heal, Boss, Foe }
    public sealed class Pending
    {
        public PendingType Type; public Pos K; public int Zone; public bool Walked; public Monster M; public Pos BossK; public string Where;
    }

    public sealed class DieRoll { public int[] Faces; public string Kind; public int Tier; public int Value; }
    public sealed class Roll { public List<DieRoll> Dice = new List<DieRoll>(); public int Fixed; public int Total; }

    public sealed class Stats
    {
        public int Tiles, Chests, Skips, Deaths, LifeLost, TameAtt, TameWin, TameFirst, Fights, FightWins, FightFirst;
        public int[,] TameZ = new int[4, 2];
        public int BossTurn = -1; // tura în care a ajuns prima dată la boss
    }

    public sealed class Player
    {
        public int Idx; public string ClassKey; public ClassDef Cls; public CharDef Ch; public bool Female; public string Name;
        public int Lives; public List<Pet> Pets = new List<Pet>(); public List<Bonus> Bonuses = new List<Bonus>();
        public int PetCap = Rules.BasePetSlots, BonusCap = Rules.BaseBonusSlots;
        public List<Spell> Spells = new List<Spell>(); public int Trophies;
        public Dictionary<int, List<HandTile>> Hands = new Dictionary<int, List<HandTile>> { { 1, new List<HandTile>() }, { 2, new List<HandTile>() }, { 3, new List<HandTile>() } };
        public int HandZone = 1, Selected, ZoneReached = 1;
        public int MovesLeft, StepsLeft, Cooldown;
        public Pos HeroPos, StartPos;
        public bool Retrace, WalkDone, DiscardUsed, FreeRotUsed, LeftTame, Done;
        public Pending Pending;
        public int Meet = -1; public Pending MeetMon; // alt jucător pe aceeași placă (-1 = nimeni)
        public int? PvpTurn;
        public RotateState Rotating;
        public bool Emergency;
        public string LastFoe;
        public Stats St = new Stats();
        public PowerDef Power => Rules.PowerOf(Ch?.Name);
        public List<HandTile> Hand => Hands[HandZone];
        public int Count(BonusType t) => Bonuses.Count(b => b.Type == t);
        public string Image => Female ? Ch.Female : Ch.Male;
    }
    public sealed class RotateState { public int Rot; public int[] Roads; public bool Free; }

    public sealed class TileDeck { public int Total; public List<string> Cards = new List<string>(); }
}
