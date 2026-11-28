using UnityEngine;
using UnityEngine.EventSystems;
using TMPro;

public class Apartment : MonoBehaviour, IPointerClickHandler
{
    public int index;
    public ResidentData resident;
    public Resident residentObj;
    public QuestData activeQuest;
    public float criticality;

    private GameObject marker;
    private SpriteRenderer markerSr;
    private TextMeshProUGUI markerText;

    public void Init(int aptIndex, ResidentData residentData, Vector3 center)
    {
        index = aptIndex;
        resident = residentData;
        transform.position = center;

        var roomSr = gameObject.AddComponent<SpriteRenderer>();
        roomSr.sprite = ProceduralSprite.Create(160, 110, new Color(0.92f, 0.87f, 0.76f));
        roomSr.sortingLayerName = "Rooms";
        roomSr.sortingOrder = 0;

        var bed = new GameObject("bed");
        bed.transform.SetParent(transform, false);
        bed.transform.localPosition = new Vector3(-0.5f, -0.3f, 0f);
        var bedSr = bed.AddComponent<SpriteRenderer>();
        bedSr.sprite = ProceduralSprite.Create(44, 24, new Color(0.6f, 0.4f, 0.25f));
        bedSr.sortingLayerName = "Furniture";

        var table = new GameObject("table");
        table.transform.SetParent(transform, false);
        table.transform.localPosition = new Vector3(0.45f, -0.35f, 0f);
        var tableSr = table.AddComponent<SpriteRenderer>();
        tableSr.sprite = ProceduralSprite.Create(28, 20, new Color(0.45f, 0.35f, 0.5f));
        tableSr.sortingLayerName = "Furniture";

        var window = new GameObject("window");
        window.transform.SetParent(transform, false);
        window.transform.localPosition = new Vector3(0.55f, 0.28f, 0f);
        var windowSr = window.AddComponent<SpriteRenderer>();
        windowSr.sprite = ProceduralSprite.Create(34, 42, new Color(0.75f, 0.88f, 0.95f));
        windowSr.sortingLayerName = "Furniture";

        var resGo = new GameObject("resident");
        resGo.transform.SetParent(transform, false);
        residentObj = resGo.AddComponent<Resident>();
        residentObj.Init(resident, Vector3.zero);

        marker = new GameObject("marker");
        marker.transform.SetParent(transform, false);
        marker.transform.localPosition = new Vector3(0f, 0.85f, 0f);
        marker.SetActive(false);
        markerSr = marker.AddComponent<SpriteRenderer>();
        markerSr.sprite = ProceduralSprite.Create(30, 30, Color.red);
        markerSr.sortingLayerName = "Markers";
        markerSr.sortingOrder = 0;
        markerText = UIBuilder.MakeWorldText(marker.transform, "symbol", "!", 9f, Color.white, Vector3.zero, new Vector2(0.5f, 0.5f));

        var col = gameObject.AddComponent<BoxCollider2D>();
        col.size = new Vector2(1.6f, 1.1f);
    }

    public void SetQuest(QuestData quest)
    {
        activeQuest = quest;
        criticality = 0f;
        if (quest != null)
        {
            marker.SetActive(true);
            var questSprite = ArtLoader.Load("marker_" + quest.questId);
            markerSr.sprite = questSprite != null ? questSprite : ProceduralSprite.Create(30, 30, quest.markerColor);
            if (questSprite == null) markerSr.color = quest.markerColor;
            markerText.text = quest.markerSymbol;
            marker.transform.localScale = Vector3.one;
            if (residentObj != null) residentObj.SetEmotion("!");
        }
        else
        {
            marker.SetActive(false);
            if (residentObj != null) residentObj.SetEmotion(":)");
        }
    }

    public void TickCriticality(float dt)
    {
        if (activeQuest == null) return;
        criticality = Mathf.Min(1f, criticality + dt / 25f);
        float s = 1f + criticality * 0.6f;
        marker.transform.localScale = Vector3.one * s;
    }

    public void OnPointerClick(PointerEventData eventData)
    {
        if (activeQuest != null && QuestSystem.Instance != null)
            QuestSystem.Instance.OpenQuestCard(this);
    }
}
