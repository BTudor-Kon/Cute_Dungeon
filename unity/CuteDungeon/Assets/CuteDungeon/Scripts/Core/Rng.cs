// Numerele la întâmplare. Mulberry32 e exact generatorul din src/modes.js (seededRand),
// deci același seed dă aceeași hartă Random ca în varianta web.
using System;
using System.Collections.Generic;

namespace CuteDungeon.Core
{
    public interface IRandom
    {
        double Next(); // [0, 1), ca Math.random()
    }

    public sealed class Mulberry32 : IRandom
    {
        uint a;
        public Mulberry32(uint seed) { a = seed; }
        public double Next()
        {
            unchecked
            {
                a += 0x6D2B79F5;
                uint t = a;
                t = (uint)((int)(t ^ (t >> 15)) * (int)(t | 1));
                t ^= t + (uint)((int)(t ^ (t >> 7)) * (int)(t | 61));
                return (t ^ (t >> 14)) / 4294967296.0;
            }
        }
    }

    public sealed class SystemRandom : IRandom
    {
        readonly Random r;
        public SystemRandom(int? seed = null) { r = seed.HasValue ? new Random(seed.Value) : new Random(); }
        public double Next() => r.NextDouble();
    }

    public static class RandomExt
    {
        // rand(a, b) din game.js: întreg între a și b, inclusiv.
        public static int Range(this IRandom r, int a, int b) => a + (int)Math.Floor(r.Next() * (b - a + 1));
        public static T Pick<T>(this IRandom r, IList<T> list) => list[(int)Math.Floor(r.Next() * list.Count)];
        // Același amestec ca shuffle() din game.js (Fisher-Yates de la coadă).
        public static List<T> Shuffle<T>(this IRandom r, List<T> list)
        {
            for (int i = list.Count - 1; i > 0; i--)
            {
                int j = r.Range(0, i);
                (list[i], list[j]) = (list[j], list[i]);
            }
            return list;
        }
        public static int NewSeed(this IRandom r) => (int)Math.Floor(r.Next() * 2147483648.0);
    }
}
