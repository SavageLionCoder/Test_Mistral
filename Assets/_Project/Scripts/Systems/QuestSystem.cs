using System.Collections.Generic;
using UnityEngine;

public class QuestSystem : MonoBehaviour
{
    public static QuestSystem Instance { get; private set; }

    public class PendingQuest
    {
        public QuestData data;
        public Apartment apartment;
        public QuestCardUI card;
    }

    public readonly List<PendingQuest> queue = new List<PendingQuest>();
    private float timer;

    private void Awake()
    {
        Instance = this;
    }

    private void Update()
    {
        var gm = GameManager.Instance;
        if (gm == null || gm.IsGameOver || gm.isPaused) return;
        timer += Time.deltaTime;
        if (timer >= GameConfig.QuestSpawnInterval)
        {
            timer = 0f;
            TrySpawn();
        }
    }

    private void TrySpawn()
    {
        if (queue.Count >= GameConfig.MaxQueueSize) return;
        var gm = GameManager.Instance;
        var building = Building.Instance;
        if (gm == null || gm.currentBuilding == null || building == null) return;
        var quests = gm.currentBuilding.quests;
        if (quests == null || quests.Length == 0) return;

        var q = quests[Random.Range(0, quests.Length)];
        var apt = building.ApartmentOfResident(q.residentId);
        if (apt == null || apt.activeQuest != null) apt = building.FirstFreeApartment();
        if (apt == null) return;

        apt.SetQuest(q);
        var card = QuestQueueUI.Instance != null ? QuestQueueUI.Instance.SpawnCard(q, apt) : null;
        var pending = new PendingQuest { data = q, apartment = apt, card = card };
        if (card != null) card.pending = pending;
        queue.Add(pending);
    }

    public void OpenQuestCard(Apartment apt)
    {
        var p = queue.Find(x => x.apartment == apt);
        OpenQuest(p);
    }

    public void OpenQuest(PendingQuest p)
    {
        if (p == null) return;
        GameManager.Instance.SetPaused(true);
        UIManager.Instance.ShowQuestSheet(p);
    }

    public void ResolveChoice(PendingQuest p, QuestChoice choice)
    {
        var gm = GameManager.Instance;
        gm.ApplyDeltas(choice.moneyDelta, choice.reputationDelta, choice.suspicionDelta);
        gm.questsResolved++;
        if (p.apartment != null && p.apartment.residentObj != null) p.apartment.residentObj.SetEmotion(":)");
        UIManager.Instance.ShowResult(choice.resultText);
        Finish(p);
    }

    public void Escalate(Apartment apt)
    {
        var p = queue.Find(x => x.apartment == apt);
        if (p == null) return;
        GameManager.Instance.ApplyDeltas(0, -5, 2);
        UIManager.Instance.ShowResult("Trop tard... le voisin est mécontent. (-5 réputation)");
        Finish(p);
    }

    public void StartInvestigation(PendingQuest p)
    {
        UIManager.Instance.HideSheet();
        InvestigationController.Instance.Begin(p);
    }

    public void Finish(PendingQuest p)
    {
        queue.Remove(p);
        if (p.apartment != null) p.apartment.SetQuest(null);
        if (p.card != null) p.card.DestroySelf();
        GameManager.Instance.Save();
        GameManager.Instance.SetPaused(false);
    }
}
