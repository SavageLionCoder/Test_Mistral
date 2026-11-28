using System.Collections.Generic;
using UnityEngine;

public class Building : MonoBehaviour
{
    public static Building Instance { get; private set; }

    public BuildingData data;
    public readonly List<Apartment> apartments = new List<Apartment>();

    private void Awake()
    {
        Instance = this;
    }

    public void Build(BuildingData buildingData)
    {
        data = buildingData;

        var facade = new GameObject("facade");
        facade.transform.SetParent(transform, false);
        var facadeSr = facade.AddComponent<SpriteRenderer>();
        facadeSr.sprite = ProceduralSprite.Create(64, 64, new Color(0.55f, 0.5f, 0.45f));
        facadeSr.sortingLayerName = "BuildingBack";
        facadeSr.sortingOrder = -1;
        facade.transform.localScale = new Vector3(4.2f, 4.4f, 1f);

        int count = data.columns * data.floors;
        float w = 1.9f;
        float h = 1.45f;
        for (int i = 0; i < count; i++)
        {
            int col = i % data.columns;
            int floor = i / data.columns;
            var go = new GameObject("apt_" + i);
            go.transform.SetParent(transform, false);
            var pos = new Vector3(
                (col - (data.columns - 1) / 2f) * w,
                (floor - (data.floors - 1) / 2f) * h,
                0f);
            var apt = go.AddComponent<Apartment>();
            apt.Init(i, FindResident(i), pos);
            apartments.Add(apt);
        }
    }

    private ResidentData FindResident(int aptIndex)
    {
        foreach (var r in data.residents)
            if (r != null && r.apartmentIndex == aptIndex) return r;
        return data.residents != null && data.residents.Length > 0 ? data.residents[0] : null;
    }

    public Apartment ApartmentOfResident(string residentId)
    {
        foreach (var a in apartments)
            if (a.resident != null && a.resident.residentId == residentId) return a;
        return null;
    }

    public Apartment FirstFreeApartment()
    {
        foreach (var a in apartments)
            if (a.activeQuest == null) return a;
        return null;
    }
}
