using UnityEngine;
using UnityEngine.UI;

public class QuestQueueUI : MonoBehaviour
{
    public static QuestQueueUI Instance { get; private set; }

    public Transform container;

    private void Awake()
    {
        Instance = this;
    }

    public QuestCardUI SpawnCard(QuestData q, Apartment apt)
    {
        var go = new GameObject("card", typeof(RectTransform), typeof(CanvasRenderer), typeof(Image), typeof(Button));
        go.transform.SetParent(container, false);
        var rt = go.GetComponent<RectTransform>();
        rt.sizeDelta = new Vector2(220, 210);
        go.GetComponent<Image>().color = new Color(1f, 0.95f, 0.8f);
        var card = go.AddComponent<QuestCardUI>();
        card.Setup(q, apt);
        var btn = go.GetComponent<Button>();
        btn.onClick.AddListener(() =>
        {
            if (card.pending != null && QuestSystem.Instance != null)
                QuestSystem.Instance.OpenQuest(card.pending);
        });
        return card;
    }
}
