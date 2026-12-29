// Cute Dungeon în Unity: interfață simplă (IMGUI), ca punct de pornire. Toată regula e în Scripts/Core (Engine).
// Nu ai nevoie de scenă: GameBootstrap creează singur obiectul la Play. Pozele vin din Resources/.
// Ce se vede: ecranul de start (hartă, mărime, jucători, personaje, boți), harta cu plăcile, panoul jucătorului,
// mâna de plăci și ferestrele (tame, lupta cu vrăji, cufăr, sloturi pline...). Animațiile din web nu sunt portate.
using System.Collections.Generic;
using System.Linq;
using CuteDungeon.Core;
using UnityEngine;

namespace CuteDungeon.Game
{
    public class CuteDungeonGame : MonoBehaviour
    {
        Engine e;
        readonly Dictionary<string, Texture2D> tex = new Dictionary<string, Texture2D>();
        readonly Bot bot = new Bot(true);
        bool[] isBot = { false, true, true, true };
        float botTimer;

        // ecranul de start
        int mapIdx = 1, players = 2; bool digital; StartKind start = StartKind.Middle;
        readonly string[] mapNames = { "Square", "Diamond", "Band", "Random" };
        readonly int[] pickChar = { 0, 2, 4, 1 };
        readonly bool[] female = { true, false, true, false };
        static readonly (string cls, string ch)[] AllChars = { ("A", "warrior"), ("A", "vampire"), ("B", "fairy"), ("B", "witch"), ("C", "druid"), ("C", "wolf") };

        // lupta cu vrăji: cărțile puse pe masă
        readonly List<int> played = new List<int>();
        readonly List<int> dropSel = new List<int>();
        int stealS = -1, stealM = -1, cutS = -1, cutM = -1;
        Vector2 logScroll;

        Texture2D T(string path)
        {
            if (path == null) return null;
            if (!tex.TryGetValue(path, out var t)) { t = Resources.Load<Texture2D>(path); tex[path] = t; }
            return t;
        }

        void Update()
        {
            if (e == null || e.Over && e.Prompt == null) return;
            int actor = e.Prompt != null && e.Prompt.Kind == PromptKind.Steal ? e.Prompt.Winner.Idx : e.Cur; // după PvP alege câștigătorul
            if (!isBot[actor]) return;
            botTimer += Time.deltaTime;
            if (botTimer < 0.35f) return; // botul face un pas la 0.35 s, ca să vezi ce face
            botTimer = 0;
            if (e.Prompt != null && e.Prompt.Kind == PromptKind.Victory) return;
            bot.Act(e);
        }

        void OnGUI()
        {
            GUI.DrawTexture(new Rect(0, 0, Screen.width, Screen.height), T("UI/background"), ScaleMode.ScaleAndCrop);
            if (e == null) { SelectScreen(); return; }
            Board(); Panel(); if (e.Prompt != null) PromptWindow();
        }

        // ---------------- Ecranul de start ----------------
        void SelectScreen()
        {
            GUILayout.BeginArea(new Rect(40, 40, 900, 640), GUI.skin.box);
            GUILayout.Label("CUTE DUNGEON  (Unity port of web v" + Rules.WebVersion + ")");
            GUILayout.Space(8);
            mapIdx = GUILayout.Toolbar(mapIdx, mapNames);
            if (mapIdx < 3) digital = GUILayout.Toolbar(digital ? 1 : 0, new[] { "Physical 13 x 13", "Digital 19 x 19" }) == 1;
            else start = (StartKind)GUILayout.Toolbar((int)start, new[] { "Middle of the side", "Corner", "Random" });
            GUILayout.Space(8);
            players = 1 + GUILayout.Toolbar(players - 1, new[] { "1 player", "2 players", "3 players", "4 players" });
            for (int i = 0; i < players; i++)
            {
                GUILayout.BeginHorizontal();
                GUILayout.Label("P" + (i + 1), GUILayout.Width(30));
                pickChar[i] = GUILayout.Toolbar(pickChar[i], AllChars.Select(c => c.cls + " " + c.ch).ToArray(), GUILayout.Width(560));
                female[i] = GUILayout.Toggle(female[i], "female", GUILayout.Width(80));
                isBot[i] = GUILayout.Toggle(isBot[i], "bot", GUILayout.Width(60));
                GUILayout.EndHorizontal();
            }
            GUILayout.Space(12);
            if (GUILayout.Button("Start", GUILayout.Height(40)))
            {
                var s = new GameSetup { Map = Modes.Ids[mapIdx], Digital = digital, Start = mapIdx == 3 ? start : StartKind.Middle };
                for (int i = 0; i < players; i++) { var c = AllChars[pickChar[i]]; s.Players.Add(new PlayerPick { ClassKey = c.cls, Character = c.ch, Female = female[i] }); }
                e = Engine.NewGame(s, new SystemRandom());
            }
            GUILayout.EndArea();
        }

        // ---------------- Harta ----------------
        Rect boardRect; float cs;
        void Board()
        {
            float size = Mathf.Min(Screen.height - 40, Screen.width - 460);
            cs = size / e.N; boardRect = new Rect(20, 20, cs * e.N, cs * e.N);
            var P = e.CP;
            var h = P.Hand.ElementAtOrDefault(P.Selected);
            var valid = h != null && e.CanPlace(P) ? new HashSet<Pos>(e.ValidCells(h)) : new HashSet<Pos>();
            var walk = e.WalkTargets(P);
            var bt = e.Prompt == null ? e.BossTarget(P) : null;
            Color[] zc = { Color.clear, new Color(.2f, .5f, .2f, .55f), new Color(.2f, .35f, .6f, .55f), new Color(.45f, .25f, .6f, .55f) };
            for (int r = 0; r < e.N; r++) for (int c = 0; c < e.N; c++)
            {
                var q = new Pos(r, c); var rc = new Rect(boardRect.x + c * cs, boardRect.y + r * cs, cs, cs);
                if (e.Board.TryGetValue(q, out var cell))
                {
                    DrawRotated(rc, T("Tiles/" + cell.Id), cell.Rot);
                    if (cell.Special == "boss" && !cell.Defeated) GUI.Label(rc, "BOSS");
                    if (cell.HasWild || cell.Foe != null) GUI.Label(new Rect(rc.x, rc.y + cs * .6f, cs, cs * .4f), cell.Foe != null ? cell.Foe.Name : "?");
                    bool canClick = isBot[e.Cur] ? false : (walk.ContainsKey(q) || (bt.HasValue && bt.Value == q));
                    if (canClick && GUI.Button(rc, walk.ContainsKey(q) ? walk[q].Count.ToString() : "Fight", GUIStyle.none)) { if (bt.HasValue && bt.Value == q) e.AttackBoss(); else e.WalkTo(q); }
                    if (canClick) GUI.Box(rc, "");
                }
                else
                {
                    var old = GUI.color; GUI.color = zc[e.Map.ZoneAt(r, c)]; GUI.DrawTexture(rc, Texture2D.whiteTexture); GUI.color = old;
                    if (valid.Contains(q) && !isBot[e.Cur] && GUI.Button(rc, "+")) e.PlaceTile(q);
                }
            }
            for (int i = 0; i < e.Players.Count; i++)
            {
                var p = e.Players[i]; var rc = new Rect(boardRect.x + p.HeroPos.C * cs + cs * .25f + i * 3, boardRect.y + p.HeroPos.R * cs + cs * .25f, cs * .5f, cs * .5f);
                GUI.DrawTexture(rc, T("Characters/" + p.Image), ScaleMode.ScaleAndCrop);
            }
        }
        void DrawRotated(Rect rc, Texture2D t, int rot)
        {
            if (t == null) { GUI.Box(rc, ""); return; }
            var m = GUI.matrix;
            GUIUtility.RotateAroundPivot(rot * 90f, rc.center);
            GUI.DrawTexture(rc, t);
            GUI.matrix = m;
        }

        // ---------------- Panoul din dreapta ----------------
        void Panel()
        {
            var P = e.CP; bool human = !isBot[e.Cur];
            GUILayout.BeginArea(new Rect(Screen.width - 420, 20, 400, Screen.height - 40), GUI.skin.box);
            GUILayout.Label($"Turn {e.Turn} · Player {P.Idx + 1}: {P.Name} · Class {P.ClassKey}{(human ? "" : " (bot)")}");
            GUILayout.Label($"Lives {P.Lives}/{e.MaxLives(P)} · Energy {P.MovesLeft} · Steps {P.StepsLeft} · Dice {e.PlayerDice(P).Count} · Zone {P.ZoneReached}");
            GUILayout.Label($"Power: {P.Power.Text}");
            GUILayout.Label("Bonuses: " + string.Join(", ", P.Bonuses.Select(b => b.Label)));
            GUILayout.Label("Pets: " + string.Join(", ", P.Pets.Select(p => p.Name + " (z" + p.Zone + ")")));
            GUILayout.Label($"Spells {P.Spells.Count}/{e.SpellCap(P)}: " + string.Join(" | ", P.Spells.Select(s => s.ToString())));
            GUILayout.Space(6);
            if (human && e.Prompt == null && !e.Over)
            {
                GUILayout.BeginHorizontal();
                for (int z = 1; z <= 3; z++) { GUI.enabled = e.ZoneTabOpen(P, z); if (GUILayout.Toggle(P.HandZone == z, Rules.Decks[z].Name, GUI.skin.button)) e.SelectHandZone(z); }
                GUI.enabled = true; GUILayout.EndHorizontal();
                GUILayout.BeginHorizontal();
                for (int i = 0; i < P.Hand.Count; i++)
                {
                    var rc = GUILayoutUtility.GetRect(90, 90, GUILayout.Width(90), GUILayout.Height(90));
                    DrawRotated(rc, T("Tiles/" + P.Hand[i].Id), P.Hand[i].Rot);
                    if (i == P.Selected) GUI.Box(rc, "");
                    if (GUI.Button(rc, "", GUIStyle.none)) { if (P.Selected == i) e.RotateHandTile(1); else e.SelectTile(i); }
                }
                GUILayout.EndHorizontal();
                GUILayout.Label("Click a tile in your hand to pick it, click again to rotate.");
                if (P.Pending != null)
                {
                    GUILayout.BeginHorizontal();
                    if (GUILayout.Button(P.Pending.Type == PendingType.Chest ? "Explore" : P.Pending.Type == PendingType.Heal ? "Rest" : "Fight")) e.Resolve();
                    if (GUILayout.Button("Skip")) e.Skip();
                    GUILayout.EndHorizontal();
                }
                if (P.Meet >= 0)
                {
                    GUILayout.BeginHorizontal();
                    if (GUILayout.Button("Come in peace")) e.ComeInPeace();
                    GUI.enabled = e.CanAttack(P); if (GUILayout.Button("Fight player")) e.FightPlayer(); GUI.enabled = true;
                    if (P.MeetMon != null && GUILayout.Button("Fight monster")) e.FightMonsterAtMeet();
                    GUILayout.EndHorizontal();
                }
                if (P.Rotating != null)
                {
                    GUILayout.BeginHorizontal();
                    if (GUILayout.Button("Rotate")) e.RotateHere(1);
                    if (GUILayout.Button("Done")) e.FinishRotate(true);
                    if (GUILayout.Button("Cancel")) e.FinishRotate(false);
                    GUILayout.EndHorizontal();
                }
                else
                {
                    GUILayout.BeginHorizontal();
                    if (GUILayout.Button(P.DiscardUsed ? "Drop tile (1)" : "Drop tile (free)")) e.DropTile();
                    if (GUILayout.Button("Back to start (1)")) e.BackToStart();
                    if (GUILayout.Button(P.Power.FreeRotate && !P.FreeRotUsed ? "Rotate here (free)" : "Rotate here (1)")) e.StartRotate();
                    GUILayout.EndHorizontal();
                    if (e.CanPlace(P) && e.FullyStuck(P)) GUILayout.Label("Completely stuck: click an old tile of yours (Old tile).");
                    GUILayout.BeginHorizontal();
                    if (!P.WalkDone && e.WalkTargets(P).Count > 0 && GUILayout.Button("Next: Place a tile")) e.FinishWalk();
                    if (P.Bonuses.Any(b => b.Type == BonusType.FullHp) && GUILayout.Button("Drink potion")) e.DrinkPotion();
                    if (GUILayout.Button("End turn")) e.EndTurn();
                    GUILayout.EndHorizontal();
                }
            }
            GUILayout.Space(6);
            logScroll = GUILayout.BeginScrollView(logScroll);
            foreach (var l in e.Log.Skip(System.Math.Max(0, e.Log.Count - 40)).Reverse()) GUILayout.Label(l);
            GUILayout.EndScrollView();
            if (GUILayout.Button("Back to menu")) e = null;
            GUILayout.EndArea();
        }

        // ---------------- Ferestrele ----------------
        void PromptWindow()
        {
            var pr = e.Prompt; var P = e.CP; bool human = !isBot[e.Cur] || (pr.Kind == PromptKind.Steal && !isBot[pr.Winner.Idx]);
            var area = new Rect(Screen.width / 2f - 420, 60, 840, Screen.height - 120);
            GUILayout.BeginArea(area, GUI.skin.window);
            GUILayout.Label(pr.Title ?? pr.Kind.ToString());
            if (pr.M != null)
            {
                GUILayout.BeginHorizontal();
                bool horror = pr.Kind == PromptKind.SpellFight || pr.Kind == PromptKind.FightLost || pr.Kind == PromptKind.Reward;
                var img = horror ? T("MonstersHD/" + pr.M.HorrorImage) ?? T("Monsters/" + pr.M.HorrorImage) : T("Monsters/" + pr.M.CuteImage);
                var rc = GUILayoutUtility.GetRect(200, 266, GUILayout.Width(200), GUILayout.Height(266)); if (img != null) GUI.DrawTexture(rc, img, ScaleMode.ScaleToFit);
                GUILayout.BeginVertical();
                GUILayout.Label($"{pr.M.Name} · zone {pr.M.Zone}" + (pr.M.El != null ? " · " + Rules.Elements[pr.M.El].Name : ""));
                GUILayout.Label(horror ? $"Power {pr.M.Power} · Mana {pr.M.Mana}" : $"Dice {pr.M.Dice} + fixed {pr.M.Fixed}");
                if (pr.PlayerRoll != null) GUILayout.Label($"You {pr.PlayerRoll.Total}  vs  {pr.MonsterRoll.Total}");
                GUILayout.EndVertical();
                GUILayout.EndHorizontal();
            }
            if (!string.IsNullOrEmpty(pr.Text)) GUILayout.Label(pr.Text);
            if (!human) { GUILayout.Label("(bot is choosing...)"); GUILayout.EndArea(); return; }
            switch (pr.Kind)
            {
                case PromptKind.Meet:
                    if (pr.CanLeave && GUILayout.Button("Leave (Druid)")) e.Leave();
                    if (GUILayout.Button("Tame")) e.Tame();
                    break;
                case PromptKind.TameResult:
                    if (pr.Won) { if (GUILayout.Button("Continue")) e.Continue(); }
                    else { if (pr.CanReroll && GUILayout.Button("Reroll (1x)")) e.Reroll(); if (GUILayout.Button("Fight!")) e.StartFight(); }
                    break;
                case PromptKind.SpellFight:
                    {
                        int mana = played.Sum(i => P.Spells[i].Cost);
                        GUILayout.Label($"Played: {string.Join(" + ", played.Select(i => P.Spells[i].ToString()))}  =  {e.CardsDamage(P, played, pr.M):0.#} dmg   (mana {mana}/{pr.M.Mana})");
                        SpellRow(P.Spells, i =>
                        {
                            if (played.Contains(i)) played.Remove(i);
                            else if (mana + P.Spells[i].Cost <= pr.M.Mana && played.Count < Mathf.Max(1, e.SpellCap(P))) played.Add(i);
                        }, played);
                        if (GUILayout.Button("Attack")) { var c = played.ToList(); played.Clear(); e.Attack(c); }
                        break;
                    }
                case PromptKind.Reward:
                    GUILayout.Label("Choose 1 card" + (pr.Overkill ? " (Overkill: 4 cards)" : ""));
                    SpellRow(pr.Picks, i => e.ChooseReward(i), null);
                    if (GUILayout.Button("Skip")) e.ChooseReward(-1);
                    break;
                case PromptKind.SpellsFull:
                case PromptKind.MonstersFull:
                    {
                        bool sp = pr.Kind == PromptKind.SpellsFull;
                        GUILayout.Label("New: " + (sp ? pr.NewSpell.ToString() : pr.NewPet.Name) + ". Cut the ones you drop, then Take.");
                        if (sp) SpellRow(P.Spells, i => { if (!dropSel.Remove(i)) dropSel.Add(i); }, dropSel);
                        else { GUILayout.BeginHorizontal(); for (int i = 0; i < P.Pets.Count; i++) if (GUILayout.Toggle(dropSel.Contains(i), P.Pets[i].Name, GUI.skin.button) != dropSel.Contains(i)) { if (!dropSel.Remove(i)) dropSel.Add(i); } GUILayout.EndHorizontal(); }
                        GUILayout.BeginHorizontal();
                        if (GUILayout.Button("Skip")) { dropSel.Clear(); e.AnswerFull(null); }
                        GUI.enabled = dropSel.Count > 0; if (GUILayout.Button("Take")) { var d = dropSel.ToList(); dropSel.Clear(); e.AnswerFull(d); } GUI.enabled = true;
                        GUILayout.EndHorizontal();
                        break;
                    }
                case PromptKind.BonusesFull:
                    GUILayout.Label("New bonus: " + pr.NewBonus.Label + ". Drop one of yours:");
                    for (int i = 0; i < P.Bonuses.Count; i++) if (GUILayout.Button("Drop: " + P.Bonuses[i].Label)) e.AnswerBonusFull(i);
                    if (GUILayout.Button("Don't take it")) e.AnswerBonusFull(-1);
                    break;
                case PromptKind.Steal:
                    {
                        var W = pr.Winner; var L = pr.Loser;
                        GUILayout.Label($"{L.Name}'s spells:"); SpellRow(L.Spells, i => { stealS = stealS == i ? -1 : i; if (!pr.Both) stealM = -1; }, new List<int> { stealS });
                        GUILayout.Label($"{L.Name}'s monsters:"); GUILayout.BeginHorizontal();
                        for (int i = 0; i < L.Pets.Count; i++) if (GUILayout.Toggle(stealM == i, L.Pets[i].Name, GUI.skin.button) != (stealM == i)) { stealM = stealM == i ? -1 : i; if (!pr.Both) stealS = -1; }
                        GUILayout.EndHorizontal();
                        if (stealS >= 0 && W.Spells.Count >= e.SpellCap(W)) { GUILayout.Label("Your spells are full, cut one:"); SpellRow(W.Spells, i => cutS = cutS == i ? -1 : i, new List<int> { cutS }); }
                        if (stealM >= 0 && W.Pets.Count >= W.PetCap) { GUILayout.Label("Your monsters are full, cut one:"); GUILayout.BeginHorizontal(); for (int i = 0; i < W.Pets.Count; i++) if (GUILayout.Toggle(cutM == i, W.Pets[i].Name, GUI.skin.button) != (cutM == i)) cutM = cutM == i ? -1 : i; GUILayout.EndHorizontal(); }
                        GUILayout.BeginHorizontal();
                        if (GUILayout.Button("Skip")) { e.Steal(-1, -1); stealS = stealM = cutS = cutM = -1; }
                        if (GUILayout.Button("Take") && e.Steal(stealS, stealM, cutS, cutM)) stealS = stealM = cutS = cutM = -1;
                        GUILayout.EndHorizontal();
                        break;
                    }
                case PromptKind.Victory:
                    GUILayout.Label(string.Join("\n", e.Placings.Select((p, i) => $"{i + 1}. Player {p + 1}: {e.Players[p].Name}")));
                    if (GUILayout.Button("New game")) e = null;
                    break;
                default:
                    if (GUILayout.Button(pr.Kind == PromptKind.FightLost ? "Leave" : "Continue")) e.Continue();
                    break;
            }
            GUILayout.EndArea();
        }

        void SpellRow(List<Spell> list, System.Action<int> click, List<int> marked)
        {
            GUILayout.BeginHorizontal();
            for (int i = 0; i < list.Count; i++)
            {
                var rc = GUILayoutUtility.GetRect(80, 120, GUILayout.Width(80), GUILayout.Height(120));
                var t = T("Spells/" + list[i].Image);
                if (t != null) GUI.DrawTexture(rc, t, ScaleMode.ScaleToFit); else GUI.Box(rc, list[i].ToString());
                if (marked != null && marked.Contains(i)) GUI.Box(rc, "✔");
                if (GUI.Button(rc, "", GUIStyle.none)) click(i);
            }
            GUILayout.EndHorizontal();
        }
    }
}
