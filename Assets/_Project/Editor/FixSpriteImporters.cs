using System.Collections.Generic;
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
        var files = new List<string>();
        foreach (var pattern in new[] { "*.png", "*.jpg", "*.jpeg" })
            files.AddRange(Directory.GetFiles(SpritesDir, pattern, SearchOption.AllDirectories));
        foreach (var file in files)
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
