using System.IO;
using UnityEditor;

public static class BuildScript
{
    [MenuItem("LeConcierge/Build Android APK")]
    public static void BuildAndroid()
    {
        Directory.CreateDirectory("Builds");
        var scenes = new[] { "Assets/_Project/Scenes/Game.unity" };
        BuildPipeline.BuildPlayer(scenes, "Builds/concierge.apk", BuildTarget.Android, BuildOptions.None);
    }
}
