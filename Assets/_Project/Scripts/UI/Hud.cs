using UnityEngine;
using UnityEngine.UI;
using TMPro;

public class Hud : MonoBehaviour
{
    public Image moneyFill;
    public Image repFill;
    public Image suspFill;
    public TextMeshProUGUI moneyText;
    public TextMeshProUGUI repText;
    public TextMeshProUGUI suspText;
    public TextMeshProUGUI dayText;
    public Button pauseBtn;
    public Button speedBtn;
    public Button magnifierBtn;

    public void Init()
    {
        pauseBtn.onClick.AddListener(TogglePause);
        speedBtn.onClick.AddListener(ToggleSpeed);
        magnifierBtn.onClick.AddListener(OpenMystery);
        GameManager.Instance.onGaugesChanged.AddListener(Refresh);
        GameManager.Instance.onDayChanged.AddListener(Refresh);
        Refresh();
    }

    private void Update()
    {
        if (GameManager.Instance == null) return;
        pauseBtn.GetComponentInChildren<TextMeshProUGUI>().text = GameManager.Instance.isPaused ? "Reprendre" : "Pause";
    }

    private void TogglePause()
    {
        var gm = GameManager.Instance;
        gm.SetPaused(!gm.isPaused);
    }

    private void ToggleSpeed()
    {
        var gm = GameManager.Instance;
        gm.SetSpeed(gm.speed >= 2f ? 1f : 2f);
        speedBtn.GetComponentInChildren<TextMeshProUGUI>().text = "x" + (int)gm.speed;
    }

    private void OpenMystery()
    {
        if (QuestSystem.Instance == null) return;
        var p = QuestSystem.Instance.queue.Find(x => x.data != null && x.data.isMystery);
        if (p != null) QuestSystem.Instance.OpenQuest(p);
        else UIManager.Instance.ShowResult("Aucun mystère en attente.");
    }

    public void Refresh()
    {
        var gm = GameManager.Instance;
        moneyFill.fillAmount = gm.money / 100f;
        repFill.fillAmount = gm.reputation / 100f;
        suspFill.fillAmount = gm.suspicion / 100f;
        moneyText.text = "Argent " + gm.money;
        repText.text = "Rep " + gm.reputation;
        suspText.text = "Susp " + gm.suspicion;
        dayText.text = "Jour " + gm.day;
    }
}
