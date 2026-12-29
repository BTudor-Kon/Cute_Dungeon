// Hărțile (port din src/modes.js): forma, zonele, locurile de start și bossul.
// Square (rings), Diamond, Band: Physical 13 x 13 sau Digital 19 x 19. Random: 24 x 24 cu seed.
// Free for all NU e portat încă (vezi PORTING.md): are turul 0 cu săgeți și bossi trași din pachet.
using System;
using System.Collections.Generic;
using System.Linq;

namespace CuteDungeon.Core
{
    public sealed class StartSpot
    {
        public int R, C; public string Tile; public int Rot;
        public StartSpot(int r, int c, string tile, int rot) { R = r; C = c; Tile = tile; Rot = rot; }
    }

    public enum StartKind { Middle, Corner, Random }

    public sealed class MapLayout
    {
        public string Id, Name;
        public int N;
        public int[,] Zones;               // zona fiecărui loc: 1 / 2 / 3
        public List<StartSpot> Starts;     // câte unul pentru fiecare jucător
        public int BossR, BossC;
        public Dictionary<int, int> Decks; // mărimea pachetelor de tiles pe zone
        public int ZoneAt(int r, int c) => Zones[r, c];
    }

    public static class Modes
    {
        public const int GridN = 13, DigitalN = 19, RandN = 24;
        public static readonly string[] Ids = { "rings", "diamond", "band", "random" };

        static List<StartSpot> MidStarts(int N) { int L = N - 1, M = L / 2; return new List<StartSpot> {
            new StartSpot(L, M, "2.4", 0), new StartSpot(0, M, "2.4", 0), new StartSpot(M, 0, "2.4", 1), new StartSpot(M, L, "2.4", 1) }; }
        static List<StartSpot> CornerStarts(int N) { int L = N - 1; return new List<StartSpot> {
            new StartSpot(L, 0, "2.1", 3), new StartSpot(0, L, "2.1", 1), new StartSpot(0, 0, "2.1", 0), new StartSpot(L, L, "2.1", 2) }; }
        static readonly Dictionary<int, int[]> BandCols = new Dictionary<int, int[]> {
            { 1, new[] { 6 } }, { 2, new[] { 3, 9 } }, { 3, new[] { 2, 6, 10 } }, { 4, new[] { 1, 4, 8, 11 } } };

        // Romb, varianta G: locurile ordonate după distanța de colț, primele 60/169 verde, până la 128/169 albastru.
        public static int[,] DiamondZones(int N)
        {
            var cells = new List<(int r, int c, int o)>();
            for (int r = 0; r < N; r++) for (int c = 0; c < N; c++)
            {
                int a = Math.Min(r, N - 1 - r), b = Math.Min(c, N - 1 - c);
                cells.Add((r, c, (a + b) * 100 - Math.Abs(a - b)));
            }
            var cnt = cells.GroupBy(x => x.o).ToDictionary(g => g.Key, g => g.Count());
            var cum = new Dictionary<int, int>(); int run = 0;
            foreach (var o in cnt.Keys.OrderBy(x => x)) { run += cnt[o]; cum[o] = run; }
            var t = new int[N, N];
            int g1 = (int)Math.Round(60.0 * N * N / 169, MidpointRounding.AwayFromZero), g2 = (int)Math.Round(128.0 * N * N / 169, MidpointRounding.AwayFromZero);
            foreach (var x in cells) { int v = cum[x.o]; t[x.r, x.c] = v <= g1 ? 1 : v <= g2 ? 2 : 3; }
            return t;
        }

        static Dictionary<int, int> DecksFor(int N, int[,] z)
        {
            if (N == GridN) return new Dictionary<int, int> { { 1, Rules.Decks[1].Size }, { 2, Rules.Decks[2].Size }, { 3, Rules.Decks[3].Size } };
            var c = new Dictionary<int, int> { { 1, 0 }, { 2, 0 }, { 3, 0 } };
            for (int r = 0; r < N; r++) for (int q = 0; q < N; q++) c[z[r, q]]++;
            int R5(int x) => (int)Math.Round(0.7 * x / 5, MidpointRounding.AwayFromZero) * 5;
            return new Dictionary<int, int> { { 1, R5(c[1]) }, { 2, R5(c[2]) }, { 3, R5(c[3]) } };
        }

        // id: rings / diamond / band / random. digital = 19 x 19 la hărțile Casual. seed doar la Random (null = la întâmplare).
        public static MapLayout Build(string id, int players, bool digital, StartKind start, IRandom rng, int? seed = null)
        {
            if (id == "random") return GenRandomMap(players, start, seed.HasValue ? (IRandom)new Mulberry32((uint)seed.Value) : rng);
            int N = digital ? DigitalN : GridN, M = (N - 1) / 2, W = (int)Math.Round(2.0 * N / 13, MidpointRounding.AwayFromZero);
            var z = new int[N, N];
            var L = new MapLayout { Id = id, N = N, Zones = z, BossR = M, BossC = M };
            if (id == "rings")
            {
                L.Name = "Square";
                for (int r = 0; r < N; r++) for (int c = 0; c < N; c++)
                { int k = Math.Max(Math.Abs(r - M), Math.Abs(c - M)); z[r, c] = k > M - W ? 1 : k > M - 2 * W ? 2 : 3; }
                L.Starts = MidStarts(N).Take(players).ToList();
            }
            else if (id == "diamond")
            {
                L.Name = "Diamond";
                var d = DiamondZones(N); Array.Copy(d, z, d.Length);
                L.Starts = CornerStarts(N).Take(players).ToList();
            }
            else if (id == "band")
            {
                L.Name = "Band";
                int b3 = (int)Math.Round(N * 5 / 13.0, MidpointRounding.AwayFromZero), b2 = (int)Math.Round(N * 9 / 13.0, MidpointRounding.AwayFromZero);
                for (int r = 0; r < N; r++) for (int c = 0; c < N; c++) z[r, c] = r < b3 ? 3 : r < b2 ? 2 : 1;
                L.BossR = 0;
                L.Starts = BandCols[players].Select(c => new StartSpot(N - 1, (int)Math.Round(c * (N - 1) / 12.0, MidpointRounding.AwayFromZero), "2.4", 0)).ToList();
            }
            else throw new ArgumentException("Unknown map " + id + " (Free for all is not ported yet)");
            L.Decks = DecksFor(N, z);
            return L;
        }

        // ---------- Random 24 x 24 ----------
        static double[,] HeightNoise(int N, IRandom rnd)
        {
            var h = new double[N, N];
            foreach (var (g, a) in new[] { (3, 1.0), (6, 0.45), (12, 0.15) })
            {
                var bs = new double[g + 1, g + 1];
                for (int i = 0; i <= g; i++) for (int j = 0; j <= g; j++) bs[i, j] = rnd.Next(); // aceeași ordine ca în JS
                for (int r = 0; r < N; r++) for (int c = 0; c < N; c++)
                {
                    double y = (double)r / (N - 1) * g, x = (double)c / (N - 1) * g;
                    int y0 = Math.Min((int)Math.Floor(y), g - 1), x0 = Math.Min((int)Math.Floor(x), g - 1);
                    double fy = y - y0, fx = x - x0;
                    fy = fy * fy * (3 - 2 * fy); fx = fx * fx * (3 - 2 * fx);
                    h[r, c] += a * (bs[y0, x0] * (1 - fy) * (1 - fx) + bs[y0 + 1, x0] * fy * (1 - fx) + bs[y0, x0 + 1] * (1 - fy) * fx + bs[y0 + 1, x0 + 1] * fy * fx);
                }
            }
            return h;
        }

        public static MapLayout GenRandomMap(int n, StartKind kind, IRandom rnd)
        {
            int N = RandN; double ctr = (N - 1) / 2.0;
            var h = HeightNoise(N, rnd);
            var rMid = new List<StartSpot> { new StartSpot(N - 1, N / 2, "2.4", 0), new StartSpot(0, N / 2 - 1, "2.4", 0), new StartSpot(N / 2, 0, "2.4", 1), new StartSpot(N / 2 - 1, N - 1, "2.4", 1) };
            var rCor = new List<StartSpot> { new StartSpot(N - 1, 0, "2.1", 3), new StartSpot(0, N - 1, "2.1", 1), new StartSpot(0, 0, "2.1", 0), new StartSpot(N - 1, N - 1, "2.1", 2) };
            var starts = kind == StartKind.Corner ? rCor.Take(n).ToList() : kind == StartKind.Middle ? rMid.Take(n).ToList() : new List<StartSpot>();
            for (int r = 0; r < N; r++) for (int c = 0; c < N; c++)
            {
                h[r, c] += 0.9 * (1 - Hypot(r - ctr, c - ctr) / 17);
                foreach (var s in starts) h[r, c] -= 1.5 * Math.Max(0, 1 - Hypot(r - s.R, c - s.C) / 5);
            }
            var sorted = new List<double>(); for (int r = 0; r < N; r++) for (int c = 0; c < N; c++) sorted.Add(h[r, c]);
            sorted.Sort();
            double t1 = sorted[(int)Math.Floor(0.40 * N * N)], t2 = sorted[(int)Math.Floor(0.75 * N * N)];
            var z = new int[N, N];
            for (int r = 0; r < N; r++) for (int c = 0; c < N; c++) z[r, c] = h[r, c] <= t1 ? 1 : h[r, c] <= t2 ? 2 : 3;
            if (kind == StartKind.Random)
            {
                var cand = new List<(int r, int c)>();
                for (int r = 0; r < N; r++) for (int c = 0; c < N; c++) if (z[r, c] == 1) cand.Add((r, c));
                for (int minD = 8; minD >= 0 && starts.Count < n; minD -= 2)
                {
                    starts = new List<StartSpot>();
                    // JS: cand.map(p => [rnd(), p]).sort(...) - stabil după cheie
                    var pool = cand.Select(p => (k: rnd.Next(), p)).ToList().OrderBy(x => x.k).Select(x => x.p).ToList();
                    foreach (var p in pool)
                    {
                        if (starts.All(s => Hypot(s.R - p.r, s.C - p.c) >= minD)) starts.Add(new StartSpot(p.r, p.c, "2.3", 0));
                        if (starts.Count == n) break;
                    }
                }
            }
            foreach (var s in starts) z[s.R, s.C] = 1;
            int br = (int)Math.Round(ctr, MidpointRounding.AwayFromZero), bc = br; double best = -1e9;
            for (int r = 0; r < N; r++) for (int c = 0; c < N; c++)
                if (Hypot(r - ctr, c - ctr) < 7 && r < N - 1 && h[r, c] > best) { best = h[r, c]; br = r; bc = c; }
            z[br, bc] = 3;
            return new MapLayout { Id = "random", Name = "Random", N = N, Zones = z, Starts = starts, BossR = br, BossC = bc,
                Decks = new Dictionary<int, int> { { 1, 160 }, { 2, 140 }, { 3, 100 } } };
        }
        static double Hypot(double a, double b) => Math.Sqrt(a * a + b * b);
    }
}
