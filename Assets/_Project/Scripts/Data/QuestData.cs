using UnityEngine;

[System.Serializable]
public class QuestChoice
{
    public string label;
    public int moneyDelta;
    public int reputationDelta;
    public int suspicionDelta;
    [TextArea] public string resultText;
}

[CreateAssetMenu(fileName = "QuestData", menuName = "LeConcierge/Quest")]
public class QuestData : ScriptableObject
{
    public string questId;
    public string title;
    [TextArea] public string description;
    public string residentId;
    public bool isMystery;
    public string caseId;
    public QuestChoice[] choices = new QuestChoice[3];
    public Color markerColor = Color.red;
    public string markerSymbol = "!";
}
