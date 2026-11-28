using UnityEngine;
using UnityEngine.UI;

public class QuestCardUI : MonoBehaviour
{
    public QuestSystem.PendingQuest pending;

    public void Setup(QuestData q, Apartment apt)
    {
        var icon = new GameObject("icon", typeof(RectTransform), typeof(CanvasRenderer), typeof(Image));
        icon.transform.SetParent(transform, false);
        var irt = icon.GetComponent<RectTransform>();
        irt.anchorMin = new Vector2(0.5f, 1f);
        irt.anchorMax = new Vector2(0.5f, 1f);
        irt.anchoredPosition = new Vector2(0, -32);
        irt.sizeDelta = new Vector2(60, 60);
        icon.GetComponent<Image>().color = q.markerColor;
        UIBuilder.MakeUIText(icon.transform, "sym", q.markerSymbol, 30f, Color.white, Vector2.zero, new Vector2(60, 60));

        UIBuilder.MakeUIText(transform, "title", q.title, 23f, Color.black, new Vector2(0, -75), new Vector2(205, 80));
        string who = (apt != null && apt.resident != null) ? apt.resident.displayName : "?";
        if (q.isMystery) who += "  [MYSTERE]";
        UIBuilder.MakeUIText(transform, "who", who, 19f, new Color(0.3f, 0.2f, 0.5f), new Vector2(0, -135), new Vector2(205, 60));
    }

    public void DestroySelf()
    {
        Destroy(gameObject);
    }
}
