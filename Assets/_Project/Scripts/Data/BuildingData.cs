using UnityEngine;

[CreateAssetMenu(fileName = "BuildingData", menuName = "LeConcierge/Building")]
public class BuildingData : ScriptableObject
{
    public string buildingId;
    public string buildingName;
    public int columns = 2;
    public int floors = 3;
    public bool unlocked = true;
    public ResidentData[] residents;
    public QuestData[] quests;
    public InvestigationCaseData[] cases;
}
