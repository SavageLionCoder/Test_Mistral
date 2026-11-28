using UnityEngine;

[CreateAssetMenu(fileName = "InvestigationCaseData", menuName = "LeConcierge/InvestigationCase")]
public class InvestigationCaseData : ScriptableObject
{
    public string caseId;
    public string questId;
    [TextArea] public string briefing;
    public string[] clues = new string[3];
    public string[] suspects = new string[3];
    public int correctSuspectIndex;
    [TextArea] public string successText;
    [TextArea] public string failText;
    public int moneyDelta;
    public int reputationDelta;
    public int suspicionDelta;
}
