using UnityEngine;
using UnityEngine.UI;
using TMPro;

public class InvestigationUI : MonoBehaviour
{
    public GameObject panel;
    public TextMeshProUGUI briefing;
    public TextMeshProUGUI infoText;
    public Button[] clueBtns = new Button[3];
    public Button[] suspectBtns = new Button[3];

    public void Show(QuestSystem.PendingQuest p, InvestigationCaseData c)
    {
        panel.SetActive(true);
        if (c == null)
        {
            briefing.text = "Affaire classée sans preuves.";
            infoText.text = "Cas introuvable.";
            return;
        }
        briefing.text = c.briefing;
        infoText.text = "Inspectez les indices puis choisissez un suspect.";
        for (int i = 0; i < 3; i++)
        {
            int idx = i;
            clueBtns[i].GetComponentInChildren<TextMeshProUGUI>().text = "Indice " + (idx + 1);
            clueBtns[i].onClick.RemoveAllListeners();
            clueBtns[i].onClick.AddListener(() =>
            {
                string clue = (c.clues != null && idx < c.clues.Length) ? c.clues[idx] : "?";
                infoText.text = "Indice " + (idx + 1) + " : " + clue;
            });

            string suspect = (c.suspects != null && idx < c.suspects.Length) ? c.suspects[idx] : ("Suspect " + (idx + 1));
            suspectBtns[i].GetComponentInChildren<TextMeshProUGUI>().text = "Accuser : " + suspect;
            suspectBtns[i].onClick.RemoveAllListeners();
            suspectBtns[i].onClick.AddListener(() => InvestigationController.Instance.Resolve(idx));
        }
    }

    public void Hide()
    {
        panel.SetActive(false);
    }
}
