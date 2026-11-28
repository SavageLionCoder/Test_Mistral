using UnityEngine;
using UnityEngine.UI;
using TMPro;

public class GameOverUI : MonoBehaviour
{
    public GameObject panel;
    public TextMeshProUGUI text;
    public Button restartBtn;

    public void Init()
    {
        restartBtn.onClick.AddListener(() => GameManager.Instance.Restart());
    }

    public void Show()
    {
        panel.SetActive(true);
        var g = GameManager.Instance;
        string reason = g.reputation <= 0
            ? "Réputation à 0 : vous êtes viré."
            : "Faillite du syndic.";
        text.text = "Partie terminée\n" + reason +
                    "\nJours tenus : " + g.day +
                    "\nQuêtes résolues : " + g.questsResolved;
    }
}
