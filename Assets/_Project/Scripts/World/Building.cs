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

        bool hasFacadeSprite = ArtLoader.Load("facade") != null;

        var facade = new GameObject("facade");
        facade.transform.SetParent(transform, false);
        var facadeSr = facade.AddComponent<SpriteRenderer>();
        facadeSr.sprite = ArtLoader.LoadOrProcedural("facade", 64, 64, new Color(0.55f, 0.5f, 0.45f));
        facadeSr.sortingLayerName = "BuildingBack";
        facadeSr.sortingOrder = -1;
        ArtLoader.FitExact(facadeSr, 4.2f, 4.4f);

        if (!hasFacadeSprite)
        {
            var roof = new GameObject("roof");
            roof.transform.SetParent(transform, false);
            roof.transform.localPosition = new Vector3(0f, 2.35f, 0f);
            var roofSr = roof.AddComponent<SpriteRenderer>();
            roofSr.sprite = ProceduralSprite.Create(64, 16, new Color(0.45f, 0.25f, 0.2f));
            roofSr.sortingLayerName = "BuildingBack";
            ArtLoader.FitExact(roofSr, 4.5f, 0.35f);

            var door = new GameObject("door");
            door.transform.SetParent(transform, false);
            door.transform.localPosition = new Vector3(0f, -1.85f, 0f);
            var doorSr = door.AddComponent<SpriteRenderer>();
            doorSr.sprite = ProceduralSprite.Create(24, 32, new Color(0.35f, 0.25f, 0.18f));
            doorSr.sortingLayerName = "BuildingBack";
            ArtLoader.FitExact(doorSr, 0.55f, 0.8f);
        }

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
