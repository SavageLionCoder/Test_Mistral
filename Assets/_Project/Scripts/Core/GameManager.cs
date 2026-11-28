using UnityEngine;
using UnityEngine.Events;

public class GameManager : MonoBehaviour
{
    public static GameManager Instance { get; private set; }

    public int money = GameConfig.StartMoney;
    public int reputation = GameConfig.StartReputation;
    public int suspicion = GameConfig.StartSuspicion;
    public int day = 1;
    public int questsResolved;
    public BuildingData currentBuilding;
    public bool isPaused;
    public float speed = 1f;
    public bool IsGameOver { get; private set; }

    public UnityEvent onGaugesChanged = new UnityEvent();
    public UnityEvent onGameOver = new UnityEvent();
    public UnityEvent onDayChanged = new UnityEvent();

    private void Awake()
    {
        if (Instance != null && Instance != this)
        {
            Destroy(gameObject);
            return;
        }
        Instance = this;
        DontDestroyOnLoad(gameObject);
    }

    public void ApplyDeltas(int dm, int dr, int ds)
    {
        var r = GameRules.ApplyDeltas(money, reputation, suspicion, dm, dr, ds);
        money = r.money;
        reputation = r.reputation;
        suspicion = r.suspicion;
        onGaugesChanged.Invoke();
        CheckGameOver();
    }

    public void CheckGameOver()
    {
        if (IsGameOver) return;
        if (GameRules.IsGameOver(money, reputation))
        {
            IsGameOver = true;
            Time.timeScale = 0f;
            onGameOver.Invoke();
        }
    }

    public void SetPaused(bool paused)
    {
        isPaused = paused;
        Time.timeScale = (paused || IsGameOver) ? 0f : speed;
    }

    public void SetSpeed(float s)
    {
        speed = s;
        if (!isPaused && !IsGameOver) Time.timeScale = s;
    }

    public void NextDay()
    {
        day++;
        onDayChanged.Invoke();
        Save();
    }

    public void Save()
    {
        SaveSystem.Save(new SaveSystem.SaveData
        {
            money = money,
            reputation = reputation,
            suspicion = suspicion,
            day = day,
            questsResolved = questsResolved,
            buildingId = currentBuilding != null ? currentBuilding.buildingId : ""
        });
    }

    public void Load()
    {
        var d = SaveSystem.Load();
        if (d == null) return;
        money = d.money;
        reputation = d.reputation;
        suspicion = d.suspicion;
        day = d.day;
        questsResolved = d.questsResolved;
        onGaugesChanged.Invoke();
        onDayChanged.Invoke();
    }

    public void Restart()
    {
        SaveSystem.Clear();
        Time.timeScale = 1f;
        UnityEngine.SceneManagement.SceneManager.LoadScene(
            UnityEngine.SceneManagement.SceneManager.GetActiveScene().name);
    }
}
