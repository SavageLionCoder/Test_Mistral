using System.IO;
using UnityEditor;
using UnityEngine;

public static class FixSpriteImporters
{
    private const string SpritesDir = "Assets/_Project/Resources/Sprites";

    [MenuItem("LeConcierge/Fix Sprite Importers (Resources/Sprites)")]
    public static void Run()
    {
        if (!Directory.Exists(SpritesDir))
        {
            Debug.Log("Dossier absent (normal si aucun sprite déposé) : " + SpritesDir);
            return;
        }
        int fixedCount = 0;
        foreach (var file in Directory.GetFiles(SpritesDir, "*.png", SearchOption.AllDirectories))
        {
            var path = file.Replace('\\', '/');
            if (path.EndsWith(".meta")) continue;
            var importer = AssetImporter.GetAtPath(path) as TextureImporter;
            if (importer != null && importer.textureType != TextureImporterType.Sprite)
            {
                importer.textureType = TextureImporterType.Sprite;
                importer.spriteImportMode = SpriteImportMode.Single;
                importer.SaveAndReimport();
                fixedCount++;
            }
        }
        Debug.Log($"Importers corrigés en Sprite (2D and UI) : {fixedCount} fichier(s).");
    }
}
