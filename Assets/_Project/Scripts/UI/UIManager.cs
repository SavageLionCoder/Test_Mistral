using System.Collections;
using UnityEngine;
using TMPro;

public class UIManager : MonoBehaviour
{
    public static UIManager Instance { get; private set; }

    public Hud hud;
    public QuestQueueUI queue;
    public QuestSheet sheet;
    public InvestigationUI investigation;
    public GameOverUI gameOver;
    public GameObject toast;
    public TextMeshProUGUI toastText;

    private Coroutine toastCo;

    private void Awake()
    {
        Instance = this;
    }

    public void Init()
    {
        hud.Init();
        gameOver.Init();
    }

    public void ShowQuestSheet(QuestSystem.PendingQuest p)
    {
        sheet.Show(p);
    }

    public void HideSheet()
    {
        sheet.Hide();
    }

    public void ShowInvestigation(QuestSystem.PendingQuest p, InvestigationCaseData caseData)
    {
        sheet.Hide();
        investigation.Show(p, caseData);
    }

    public void HideInvestigation()
    {
        investigation.Hide();
    }

    public void ShowResult(string message)
    {
        toastText.text = message;
        toast.SetActive(true);
        if (toastCo != null) StopCoroutine(toastCo);
        toastCo = StartCoroutine(HideToastRoutine());
    }

    private IEnumerator HideToastRoutine()
    {
        float t = 0f;
        while (t < 3f)
        {
            t += Time.unscaledDeltaTime;
            yield return null;
        }
        toast.SetActive(false);
    }

    public void ShowGameOver()
    {
        gameOver.Show();
    }
}
