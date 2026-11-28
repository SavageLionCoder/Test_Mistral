using UnityEngine;

public class IncidentSystem : MonoBehaviour
{
    public static IncidentSystem Instance { get; private set; }

    private void Awake()
    {
        Instance = this;
    }

    private void Update()
    {
        var gm = GameManager.Instance;
        if (gm == null || gm.IsGameOver || gm.isPaused) return;
        var building = Building.Instance;
        if (building == null) return;
        foreach (var apt in building.apartments)
        {
            if (apt.activeQuest == null) continue;
            apt.TickCriticality(Time.deltaTime);
            if (apt.criticality >= 1f && QuestSystem.Instance != null)
                QuestSystem.Instance.Escalate(apt);
        }
    }
}
