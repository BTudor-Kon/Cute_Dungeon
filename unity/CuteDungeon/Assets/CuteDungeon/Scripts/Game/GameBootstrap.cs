// Pornește jocul fără scenă pregătită: la Play se creează un GameObject cu CuteDungeonGame.
using UnityEngine;

namespace CuteDungeon.Game
{
    public static class GameBootstrap
    {
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Boot()
        {
            if (Object.FindObjectOfType<CuteDungeonGame>() != null) return;
            var go = new GameObject("Cute Dungeon");
            go.AddComponent<CuteDungeonGame>();
            Object.DontDestroyOnLoad(go);
        }
    }
}
