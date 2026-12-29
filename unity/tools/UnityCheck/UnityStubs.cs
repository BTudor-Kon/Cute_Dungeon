// Doar pentru verificare fără Unity: semnăturile din UnityEngine pe care le folosesc scripturile din Scripts/Game.
// Nu face nimic. În Unity se folosește UnityEngine adevărat (folderul ăsta nu e în Assets).
#pragma warning disable CS0626, CS0067, CS0649
namespace UnityEngine
{
    public class Object { public static T FindObjectOfType<T>() where T : Object => null; public static void DontDestroyOnLoad(Object o) { } }
    public class Component : Object { }
    public class Behaviour : Component { }
    public class MonoBehaviour : Behaviour { }
    public sealed class GameObject : Object { public GameObject(string name) { } public T AddComponent<T>() where T : Component => null; }
    public enum RuntimeInitializeLoadType { AfterSceneLoad, BeforeSceneLoad }
    [System.AttributeUsage(System.AttributeTargets.Method)] public sealed class RuntimeInitializeOnLoadMethodAttribute : System.Attribute { public RuntimeInitializeOnLoadMethodAttribute(RuntimeInitializeLoadType t) { } }
    public class Texture : Object { }
    public sealed class Texture2D : Texture { public static Texture2D whiteTexture => null; }
    public static class Resources { public static T Load<T>(string path) where T : Object => null; }
    public static class Time { public static float deltaTime => 0; }
    public static class Screen { public static int width => 0; public static int height => 0; }
    public static class Mathf { public static float Min(float a, float b) => a; public static int Max(int a, int b) => a; }
    public struct Vector2 { public float x, y; public Vector2(float x, float y) { this.x = x; this.y = y; } }
    public struct Rect { public float x, y, width, height; public Rect(float x, float y, float w, float h) { this.x = x; this.y = y; width = w; height = h; } public Vector2 center => default; }
    public struct Color { public float r, g, b, a; public Color(float r, float g, float b, float a) { this.r = r; this.g = g; this.b = b; this.a = a; } public static Color clear => default; }
    public struct Matrix4x4 { }
    public enum ScaleMode { StretchToFill, ScaleAndCrop, ScaleToFit }
    public class GUIStyle { public static GUIStyle none => null; }
    public class GUISkin { public GUIStyle box, window, button; }
    public sealed class GUILayoutOption { }
    public static class GUI
    {
        public static GUISkin skin; public static Color color; public static bool enabled; public static Matrix4x4 matrix;
        public static void DrawTexture(Rect r, Texture t) { } public static void DrawTexture(Rect r, Texture t, ScaleMode m) { }
        public static void Label(Rect r, string s) { } public static void Box(Rect r, string s) { }
        public static bool Button(Rect r, string s) => false; public static bool Button(Rect r, string s, GUIStyle st) => false;
    }
    public static class GUIUtility { public static void RotateAroundPivot(float angle, Vector2 pivot) { } }
    public static class GUILayout
    {
        public static void BeginArea(Rect r) { } public static void BeginArea(Rect r, GUIStyle s) { } public static void EndArea() { }
        public static void BeginHorizontal(params GUILayoutOption[] o) { } public static void EndHorizontal() { }
        public static void BeginVertical(params GUILayoutOption[] o) { } public static void EndVertical() { }
        public static Vector2 BeginScrollView(Vector2 v, params GUILayoutOption[] o) => v; public static void EndScrollView() { }
        public static void Label(string s, params GUILayoutOption[] o) { } public static void Space(float px) { }
        public static bool Button(string s, params GUILayoutOption[] o) => false;
        public static bool Toggle(bool v, string s, params GUILayoutOption[] o) => v; public static bool Toggle(bool v, string s, GUIStyle st, params GUILayoutOption[] o) => v;
        public static int Toolbar(int sel, string[] texts, params GUILayoutOption[] o) => sel;
        public static GUILayoutOption Width(float w) => null; public static GUILayoutOption Height(float h) => null;
    }
    public static class GUILayoutUtility { public static Rect GetRect(float w, float h, params GUILayoutOption[] o) => default; }
}
