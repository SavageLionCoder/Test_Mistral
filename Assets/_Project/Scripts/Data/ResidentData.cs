using UnityEngine;

[CreateAssetMenu(fileName = "ResidentData", menuName = "LeConcierge/Resident")]
public class ResidentData : ScriptableObject
{
    public string residentId;
    public string displayName;
    public Color color = Color.white;
    public int apartmentIndex;
}
