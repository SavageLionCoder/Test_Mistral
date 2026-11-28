using UnityEngine;
using UnityEngine.Events;
using UnityEngine.UI;
using TMPro;

public static class UIBuilder
{
    public static TextMeshProUGUI MakeWorldText(Transform parent, string name, string content, float fontSize, Color color, Vector3 localPos, Vector2 size)
    {
        var go = new GameObject(name, typeof(RectTransform));
        go.transform.SetParent(parent, false);
        go.transform.localPosition = localPos;
        var tmp = go.AddComponent<TextMeshProUGUI>();
        if (TMP_Settings.defaultFontAsset != null) tmp.font = TMP_Settings.defaultFontAsset;
        tmp.text = content;
        tmp.fontSize = fontSize;
        tmp.color = color;
        tmp.alignment = TextAlignmentOptions.Center;
        tmp.rectTransform.sizeDelta = size;
        return tmp;
    }

    public static TextMeshProUGUI MakeUIText(Transform parent, string name, string content, float fontSize, Color color, Vector2 pos, Vector2 size, TextAlignmentOptions align = TextAlignmentOptions.Center)
    {
        var go = new GameObject(name, typeof(RectTransform));
        go.transform.SetParent(parent, false);
        var rt = go.GetComponent<RectTransform>();
        rt.anchorMin = new Vector2(0.5f, 0.5f);
        rt.anchorMax = new Vector2(0.5f, 0.5f);
        rt.anchoredPosition = pos;
        rt.sizeDelta = size;
        var tmp = go.AddComponent<TextMeshProUGUI>();
        if (TMP_Settings.defaultFontAsset != null) tmp.font = TMP_Settings.defaultFontAsset;
        tmp.text = content;
        tmp.fontSize = fontSize;
        tmp.color = color;
        tmp.alignment = align;
        tmp.raycastTarget = false;
        return tmp;
    }

    private static GameObject Panel(Transform parent, string name, Vector2 anchorMin, Vector2 anchorMax, Vector2 pos, Vector2 size, Color color)
    {
        var go = new GameObject(name, typeof(RectTransform), typeof(CanvasRenderer), typeof(Image));
        go.transform.SetParent(parent, false);
        var rt = go.GetComponent<RectTransform>();
        rt.anchorMin = anchorMin;
        rt.anchorMax = anchorMax;
        rt.anchoredPosition = pos;
        rt.sizeDelta = size;
        go.GetComponent<Image>().color = color;
        return go;
    }

    private static Button MakeButton(Transform parent, string name, string label, Vector2 pos, Vector2 size, Color color)
    {
        var go = Panel(parent, name, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), pos, size, color);
        var btn = go.AddComponent<Button>();
        MakeUIText(go.transform, "label", label, 28f, Color.white, Vector2.zero, size);
        return btn;
    }

    private static Image MakeGauge(Transform parent, string name, Vector2 pos, Color fillColor)
    {
        Panel(parent, name + "Bg", new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), pos, new Vector2(260, 42), new Color(0f, 0f, 0f, 0.55f));
        var bg = parent.Find(name + "Bg");
        var fillGo = new GameObject("fill", typeof(RectTransform), typeof(CanvasRenderer), typeof(Image));
        fillGo.transform.SetParent(bg, false);
        var frt = fillGo.GetComponent<RectTransform>();
        frt.anchorMin = Vector2.zero;
        frt.anchorMax = Vector2.one;
        frt.anchoredPosition = Vector2.zero;
        frt.sizeDelta = Vector2.zero;
        var fill = fillGo.GetComponent<Image>();
        fill.color = fillColor;
        fill.type = Image.Type.Filled;
        fill.fillMethod = Image.FillMethod.Horizontal;
        fill.fillOrigin = 0;
        fill.fillAmount = 0.5f;
        return fill;
    }

    public static UIManager Build(Transform canvasTransform)
    {
        var root = new GameObject("UIRoot", typeof(RectTransform));
        root.transform.SetParent(canvasTransform, false);
        var rootRt = root.GetComponent<RectTransform>();
        rootRt.anchorMin = Vector2.zero;
        rootRt.anchorMax = Vector2.one;
        rootRt.anchoredPosition = Vector2.zero;
        rootRt.sizeDelta = Vector2.zero;

        var hudPanel = Panel(root.transform, "HUD", new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(0, -60), new Vector2(1080, 120), new Color(0f, 0f, 0f, 0.6f));
        var hud = hudPanel.AddComponent<Hud>();
        hud.moneyFill = MakeGauge(hudPanel.transform, "moneyGauge", new Vector2(-290, -45), new Color(0.95f, 0.8f, 0.2f));
        hud.repFill = MakeGauge(hudPanel.transform, "repGauge", new Vector2(0, -45), new Color(0.3f, 0.85f, 0.4f));
        hud.suspFill = MakeGauge(hudPanel.transform, "suspGauge", new Vector2(290, -45), new Color(0.85f, 0.3f, 0.3f));
        hud.moneyText = MakeUIText(hudPanel.transform, "moneyText", "Argent 50", 24f, Color.white, new Vector2(-290, -45), new Vector2(260, 40));
        hud.repText = MakeUIText(hudPanel.transform, "repText", "Rep 50", 24f, Color.white, new Vector2(0, -45), new Vector2(260, 40));
        hud.suspText = MakeUIText(hudPanel.transform, "suspText", "Susp 0", 24f, Color.white, new Vector2(290, -45), new Vector2(260, 40));
        hud.dayText = MakeUIText(hudPanel.transform, "dayText", "Jour 1", 22f, Color.white, new Vector2(0, 40), new Vector2(300, 30));
        hud.pauseBtn = MakeButton(hudPanel.transform, "pauseBtn", "Pause", new Vector2(400, -45), new Vector2(95, 50), new Color(0.3f, 0.3f, 0.35f));
        hud.speedBtn = MakeButton(hudPanel.transform, "speedBtn", "x1", new Vector2(505, -45), new Vector2(80, 50), new Color(0.3f, 0.3f, 0.35f));
        hud.magnifierBtn = MakeButton(hudPanel.transform, "magnifierBtn", "Enq.", new Vector2(-505, -45), new Vector2(90, 50), new Color(0.5f, 0.3f, 0.6f));

        var queuePanel = Panel(root.transform, "Lobby", new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(0, 170), new Vector2(1080, 320), new Color(0.35f, 0.28f, 0.2f, 0.95f));
        MakeUIText(queuePanel.transform, "lobbyTitle", "Loge du concierge", 30f, Color.white, new Vector2(0, 125), new Vector2(600, 50));
        var container = Panel(queuePanel.transform, "queueContainer", new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0, -35), new Vector2(1040, 230), new Color(0f, 0f, 0f, 0.25f));
        var hlg = container.AddComponent<HorizontalLayoutGroup>();
        hlg.spacing = 12f;
        hlg.childAlignment = TextAnchor.MiddleLeft;
        hlg.childControlWidth = false;
        hlg.childControlHeight = false;
        hlg.childForceExpandWidth = false;
        hlg.childForceExpandHeight = false;
        var queue = queuePanel.AddComponent<QuestQueueUI>();
        queue.container = container.transform;

        var sheetPanel = Panel(root.transform, "QuestSheet", new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(900, 780), new Color(0.98f, 0.95f, 0.88f, 1f));
        sheetPanel.SetActive(false);
        var sheet = sheetPanel.AddComponent<QuestSheet>();
        sheet.panel = sheetPanel;
        var portraitGo = Panel(sheetPanel.transform, "portrait", new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(-320, -270), new Vector2(160, 160), Color.gray);
        sheet.portrait = portraitGo.GetComponent<Image>();
        sheet.nameText = MakeUIText(sheetPanel.transform, "name", "", 34f, Color.black, new Vector2(60, -270), new Vector2(560, 50), TextAlignmentOptions.Left);
        sheet.titleText = MakeUIText(sheetPanel.transform, "title", "", 40f, Color.black, new Vector2(0, -170), new Vector2(840, 60));
        sheet.descText = MakeUIText(sheetPanel.transform, "desc", "", 27f, new Color(0.2f, 0.2f, 0.2f), new Vector2(0, 50), new Vector2(840, 260));
        for (int i = 0; i < 3; i++)
            sheet.choiceButtons[i] = MakeButton(sheetPanel.transform, "choice" + i, "Choix " + (i + 1), new Vector2(0, -200 - i * 105), new Vector2(820, 88), new Color(0.85f, 0.75f, 0.55f));
        sheet.investigateBtn = MakeButton(sheetPanel.transform, "investigateBtn", "Lancer l'enquête", new Vector2(0, -200), new Vector2(820, 100), new Color(0.55f, 0.35f, 0.7f));

        var invPanel = Panel(root.transform, "Investigation", Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero, new Color(0.05f, 0.05f, 0.1f, 0.92f));
        invPanel.SetActive(false);
        var inv = invPanel.AddComponent<InvestigationUI>();
        inv.panel = invPanel;
        MakeUIText(invPanel.transform, "invTitle", "ENQUETE", 60f, new Color(1f, 0.85f, 0.3f), new Vector2(0, 850), new Vector2(600, 80));
        inv.briefing = MakeUIText(invPanel.transform, "briefing", "", 28f, Color.white, new Vector2(0, 715), new Vector2(980, 140));
        for (int i = 0; i < 3; i++)
            inv.clueBtns[i] = MakeButton(invPanel.transform, "clue" + i, "Indice " + (i + 1), new Vector2(0, 540 - i * 110), new Vector2(980, 92), new Color(0.25f, 0.3f, 0.45f));
        inv.infoText = MakeUIText(invPanel.transform, "info", "Inspectez les indices puis choisissez un suspect.", 27f, new Color(1f, 0.9f, 0.5f), new Vector2(0, 105), new Vector2(980, 120));
        for (int i = 0; i < 3; i++)
            inv.suspectBtns[i] = MakeButton(invPanel.transform, "suspect" + i, "Suspect " + (i + 1), new Vector2(0, -150 - i * 110), new Vector2(980, 92), new Color(0.5f, 0.25f, 0.25f));

        var overPanel = Panel(root.transform, "GameOver", new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(820, 620), new Color(0.12f, 0.1f, 0.12f, 0.97f));
        overPanel.SetActive(false);
        var over = overPanel.AddComponent<GameOverUI>();
        over.panel = overPanel;
        var logoGo = Panel(overPanel.transform, "logo", new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0, 240), new Vector2(120, 120), new Color(1f, 1f, 1f, 0f));
        var logoImg = logoGo.GetComponent<Image>();
        var logoSprite = ArtLoader.Load("logo");
        if (logoSprite != null)
        {
            logoImg.sprite = logoSprite;
            logoImg.color = Color.white;
        }
        over.text = MakeUIText(overPanel.transform, "overText", "", 34f, Color.white, new Vector2(0, 60), new Vector2(760, 340));
        over.restartBtn = MakeButton(overPanel.transform, "restartBtn", "Rejouer", new Vector2(0, -230), new Vector2(400, 90), new Color(0.3f, 0.6f, 0.3f));

        var toast = Panel(root.transform, "Toast", new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(0, 400), new Vector2(920, 90), new Color(0f, 0f, 0f, 0.8f));
        toast.SetActive(false);
        var toastText = MakeUIText(toast.transform, "toastText", "", 28f, Color.white, Vector2.zero, new Vector2(880, 80));

        var uim = root.AddComponent<UIManager>();
        uim.hud = hud;
        uim.queue = queue;
        uim.sheet = sheet;
        uim.investigation = inv;
        uim.gameOver = over;
        uim.toast = toast;
        uim.toastText = toastText;
        return uim;
    }
}
