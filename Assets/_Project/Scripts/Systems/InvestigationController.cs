using UnityEngine;

public class InvestigationController : MonoBehaviour
{
    public static InvestigationController Instance { get; private set; }

    private QuestSystem.PendingQuest current;

    private void Awake()
    {
        Instance = this;
    }

    public void Begin(QuestSystem.PendingQuest p)
    {
        current = p;
        var caseData = FindCase(p.data.caseId);
        UIManager.Instance.ShowInvestigation(p, caseData);
        var target = p.apartment != null ? p.apartment.transform.position : Vector3.zero;
        CameraController.Instance.ZoomTo(new Vector3(target.x, target.y + 0.5f, -10f), 3f);
    }

    private InvestigationCaseData FindCase(string caseId)
    {
        var b = GameManager.Instance.currentBuilding;
        if (b == null || b.cases == null) return null;
        foreach (var c in b.cases)
            if (c != null && c.caseId == caseId) return c;
        return null;
    }

    public void Resolve(int suspectIndex)
    {
        if (current == null) return;
        var c = FindCase(current.data.caseId);
        bool ok = c != null && suspectIndex == c.correctSuspectIndex;
        int dm = ok && c != null ? c.moneyDelta : -5;
        int dr = ok && c != null ? c.reputationDelta : -5;
        int ds = ok && c != null ? c.suspicionDelta : 5;
        var gm = GameManager.Instance;
        gm.ApplyDeltas(dm, dr, ds);
        gm.questsResolved++;
        UIManager.Instance.ShowResult(ok && c != null ? c.successText : (c != null ? c.failText : "Erreur de cas."));
        UIManager.Instance.HideInvestigation();
        CameraController.Instance.ResetZoom();
        QuestSystem.Instance.Finish(current);
        current = null;
    }
}
