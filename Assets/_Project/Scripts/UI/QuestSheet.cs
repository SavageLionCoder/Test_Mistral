using UnityEngine;
using UnityEngine.UI;
using TMPro;

public class QuestSheet : MonoBehaviour
{
    public GameObject panel;
    public Image portrait;
    public TextMeshProUGUI nameText;
    public TextMeshProUGUI titleText;
    public TextMeshProUGUI descText;
    public Button[] choiceButtons = new Button[3];
    public Button investigateBtn;

    private QuestSystem.PendingQuest current;

    public void Show(QuestSystem.PendingQuest p)
    {
        current = p;
        panel.SetActive(true);
        var q = p.data;
        var res = p.apartment != null ? p.apartment.resident : null;
        nameText.text = res != null ? res.displayName : "?";
        portrait.color = res != null ? res.color : Color.gray;
        titleText.text = q.title;
        descText.text = q.description;

        investigateBtn.gameObject.SetActive(q.isMystery);
        investigateBtn.onClick.RemoveAllListeners();
        investigateBtn.onClick.AddListener(() => QuestSystem.Instance.StartInvestigation(current));

        for (int i = 0; i < 3; i++)
        {
            int idx = i;
            var c = q.choices[i];
            choiceButtons[i].gameObject.SetActive(!q.isMystery);
            if (!q.isMystery && c != null)
            {
                choiceButtons[i].GetComponentInChildren<TextMeshProUGUI>().text = c.label;
                choiceButtons[i].onClick.RemoveAllListeners();
                choiceButtons[i].onClick.AddListener(() => QuestSystem.Instance.ResolveChoice(current, c));
            }
        }
    }

    public void Hide()
    {
        panel.SetActive(false);
    }
}
