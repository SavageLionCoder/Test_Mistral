using UnityEngine;

public static class ProceduralSprite
{
    private static Texture2D whiteTexture;

    public static Texture2D WhiteTexture
    {
        get
        {
            if (whiteTexture == null)
            {
                whiteTexture = new Texture2D(4, 4);
                var px = new Color[16];
                for (int i = 0; i < px.Length; i++) px[i] = Color.white;
                whiteTexture.SetPixels(px);
                whiteTexture.Apply();
            }
            return whiteTexture;
        }
    }

    public static Sprite Create(int width, int height, Color color)
    {
        var tex = new Texture2D(width, height);
        var px = new Color[width * height];
        for (int i = 0; i < px.Length; i++) px[i] = color;
        tex.SetPixels(px);
        tex.Apply();
        return Sprite.Create(tex, new Rect(0, 0, width, height), new Vector2(0.5f, 0.5f), 100f);
    }
}
