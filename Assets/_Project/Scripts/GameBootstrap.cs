using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem.UI;

public class GameBootstrap : MonoBehaviour
{
    private GameObject dayNight;

    private void Awake()
    {
        Screen.orientation = ScreenOrientation.Portrait;
        Screen.sleepTimeout = SleepTimeout.NeverSleep;

        var managersGo = new GameObject("Managers");
        var gm = managersGo.AddComponent<GameManager>();
        managersGo.AddComponent<TimeSystem>();
        managersGo.AddComponent<QuestSystem>();
        managersGo.AddComponent<IncidentSystem>();
        managersGo.AddComponent<InvestigationController>();

        var camGo = new GameObject("MainCamera");
        camGo.tag = "MainCamera";
        camGo.AddComponent<CameraController>();
        camGo.AddComponent<Physics2DRaycaster>();

        var world = new GameObject("World");

        var bg = new GameObject("Background");
        bg.transform.SetParent(world.transform, false);
        bg.transform.position = new Vector3(0f, 0.5f, 0f);
        var bgSr = bg.AddComponent<SpriteRenderer>();
        bgSr.sprite = ArtLoader.LoadOrProcedural("background", 64, 64, new Color(0.12f, 0.16f, 0.3f));
        bgSr.sortingLayerName = "Background";
        bgSr.sortingOrder = -10;
        ArtLoader.FitCover(bgSr, 24f, 16f);

        dayNight = new GameObject("DayNight");
        dayNight.transform.SetParent(world.transform, false);
        var dnSr = dayNight.AddComponent<SpriteRenderer>();
        dnSr.sprite = ProceduralSprite.Create(64, 64, Color.black);
        dnSr.sortingLayerName = "Lighting";
        dnSr.sortingOrder = 100;
        dnSr.color = new Color(0f, 0f, 0f, 0f);
        dayNight.transform.localScale = new Vector3(60f, 60f, 1f);
        dayNight.transform.position = new Vector3(0f, 0.5f, 5f);

        var buildingGo = new GameObject("Building");
        buildingGo.transform.SetParent(world.transform, false);
        var building = buildingGo.AddComponent<Building>();

        var canvasGo = new GameObject("UI", typeof(Canvas), typeof(UnityEngine.UI.CanvasScaler), typeof(UnityEngine.UI.GraphicRaycaster));
        var canvas = canvasGo.GetComponent<Canvas>();
        canvas.renderMode = RenderMode.ScreenSpaceOverlay;
        var scaler = canvasGo.GetComponent<CanvasScaler>();
        scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
        scaler.referenceResolution = new Vector2(1080, 1920);
        scaler.matchWidthOrHeight = 0.5f;

        var esGo = new GameObject("EventSystem");
        esGo.AddComponent<EventSystem>();
        esGo.AddComponent<InputSystemUIInputModule>();

        var uim = UIBuilder.Build(canvasGo.transform);
        uim.Init();

        gm.currentBuilding = Resources.Load<BuildingData>("Content/ImmeubleLesLilas");
        if (gm.currentBuilding == null)
        {
            Debug.LogError("BuildingData manquant : exécutez le menu LeConcierge/Setup Project.");
            return;
        }
        building.Build(gm.currentBuilding);
        gm.Load();
        gm.onGameOver.AddListener(() => uim.ShowGameOver());
    }

    private void Update()
    {
        var ts = FindFirstObjectByType<TimeSystem>();
        if (ts == null || dayNight == null) return;
        var sr = dayNight.GetComponent<SpriteRenderer>();
        float a = ts.IsNight ? 0.45f : 0f;
        sr.color = new Color(0f, 0f, 0f, a);
    }
}
