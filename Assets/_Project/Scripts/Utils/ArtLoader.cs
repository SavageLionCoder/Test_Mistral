using UnityEngine;

public static class ArtLoader
{
    public static Sprite Load(string spriteName)
    {
        var path = "Sprites/" + spriteName;
        var sprite = Resources.Load<Sprite>(path);
        if (sprite != null) return sprite;
        var tex = Resources.Load<Texture2D>(path);
        if (tex == null) return null;
        return Sprite.Create(tex, new Rect(0, 0, tex.width, tex.height), new Vector2(0.5f, 0.5f), 100f);
    }

    public static Sprite LoadOrProcedural(string spriteName, int w, int h, Color fallbackColor)
    {
        var s = Load(spriteName);
        return s != null ? s : ProceduralSprite.Create(w, h, fallbackColor);
    }

    public static float SpriteWorldWidth(Sprite s) => s.rect.width / s.pixelsPerUnit;

    public static float SpriteWorldHeight(Sprite s) => s.rect.height / s.pixelsPerUnit;

    public static void FitExact(SpriteRenderer sr, float worldW, float worldH)
    {
        var s = sr.sprite;
        if (s == null) return;
        sr.transform.localScale = new Vector3(worldW / SpriteWorldWidth(s), worldH / SpriteWorldHeight(s), 1f);
    }

    public static void FitHeight(SpriteRenderer sr, float worldH)
    {
        var s = sr.sprite;
        if (s == null) return;
        float k = worldH / SpriteWorldHeight(s);
        sr.transform.localScale = new Vector3(k, k, 1f);
    }

    public static void FitCover(SpriteRenderer sr, float worldW, float worldH)
    {
        var s = sr.sprite;
        if (s == null) return;
        float k = Mathf.Max(worldW / SpriteWorldWidth(s), worldH / SpriteWorldHeight(s));
        sr.transform.localScale = new Vector3(k, k, 1f);
    }
}
