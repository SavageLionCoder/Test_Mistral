using System.IO;
using UnityEngine;

public static class SaveSystem
{
    [System.Serializable]
    public class SaveData
    {
        public int money;
        public int reputation;
        public int suspicion;
        public int day;
        public int questsResolved;
        public string buildingId;
    }

    private static string SavePath => Path.Combine(Application.persistentDataPath, "save.json");

    public static void Save(SaveData data)
    {
        File.WriteAllText(SavePath, JsonUtility.ToJson(data, true));
    }

    public static SaveData Load()
    {
        if (!File.Exists(SavePath)) return null;
        try
        {
            return JsonUtility.FromJson<SaveData>(File.ReadAllText(SavePath));
        }
        catch
        {
            return null;
        }
    }

    public static void Clear()
    {
        if (File.Exists(SavePath)) File.Delete(SavePath);
    }
}
