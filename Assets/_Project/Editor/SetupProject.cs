using System.IO;
using UnityEditor;
using UnityEngine;

public static class SetupProject
{
    private const string ContentDir = "Assets/_Project/Resources/Content";
    private const string ScenePath = "Assets/_Project/Scenes/Game.unity";

    private static readonly string[] SortingLayerNames =
    {
        "Background", "BuildingBack", "Rooms", "Furniture", "Characters",
        "Markers", "FX", "Investigation", "Lighting", "UI"
    };

    [MenuItem("LeConcierge/Setup Project")]
    public static void Run()
    {
        SetupSortingLayers();
        SetupPlayerSettings();
        CreateContent();
        AddSceneToBuildSettings();
        AssetDatabase.SaveAssets();
        Debug.Log("LeConcierge : setup terminé (sorting layers, PlayerSettings, contenu, build settings).");
    }

    private static void SetupSortingLayers()
    {
        var tagManager = new SerializedObject(AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/TagManager.asset")[0]);
        var layers = tagManager.FindProperty("m_SortingLayers");
        layers.ClearArray();
        foreach (var name in SortingLayerNames)
        {
            layers.InsertArrayElementAtIndex(layers.arraySize);
            var element = layers.GetArrayElementAtIndex(layers.arraySize - 1);
            element.FindPropertyRelative("name").stringValue = name;
            element.FindPropertyRelative("uniqueID").intValue = layers.arraySize * 10;
        }
        tagManager.ApplyModifiedProperties();
    }

    private static void SetupPlayerSettings()
    {
        PlayerSettings.productName = "Le Concierge";
        PlayerSettings.companyName = "SavageLionCoder";
        PlayerSettings.defaultScreenOrientation = UIOrientation.Portrait;
        PlayerSettings.defaultScreenWidth = 1080;
        PlayerSettings.defaultScreenHeight = 1920;
        PlayerSettings.Android.minSdkVersion = AndroidSdkVersions.AndroidApiLevel24;
        PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
        PlayerSettings.SetScriptingBackend(BuildTargetGroup.Android, ScriptingImplementation.Mono2X);
    }

    private static void AddSceneToBuildSettings()
    {
        EditorBuildSettings.scenes = new[]
        {
            new EditorBuildSettingsScene(ScenePath, true)
        };
    }

    private static void CreateContent()
    {
        Directory.CreateDirectory(ContentDir);

        var residents = new[]
        {
            MakeResident("mme_dubois", "Mme Dubois", new Color(0.9f, 0.6f, 0.7f), 0),
            MakeResident("lucas", "Lucas l'étudiant", new Color(0.5f, 0.7f, 0.95f), 1),
            MakeResident("martin", "Les Martin", new Color(0.6f, 0.85f, 0.5f), 2),
            MakeResident("karim", "Karim", new Color(0.95f, 0.8f, 0.4f), 3),
            MakeResident("mamie", "Mamie du 3B", new Color(0.8f, 0.7f, 0.95f), 4),
            MakeResident("couple1a", "Le couple du 1A", new Color(0.95f, 0.65f, 0.45f), 5)
        };

        var quetes = new[]
        {
            MakeQuest("fuite", "Fuite d'eau",
                "Mme Dubois : « La salle de bain du 2A fuit sur mon plafond ! »",
                "mme_dubois", false, "",
                new Color(0.2f, 0.5f, 0.95f), "~",
                new[]
                {
                    Choice("Payer un plombier", -10, 5, 0, "Plombier réparé, Mme Dubois est ravie. (-10 argent, +5 réputation)"),
                    Choice("Colmater vous-même", -2, 3, 2, "Colmatage amateur... ça tient pour l'instant. (-2 argent, +3 réputation, +2 suspicion)"),
                    Choice("Ignorer pour l'instant", 0, -8, 3, "L'eau continue de couler... (-8 réputation, +3 suspicion)")
                }),
            MakeQuest("colis", "Colis volé",
                "Lucas : « Mon colis a disparu du hall cette nuit ! »",
                "lucas", true, "colis_vole",
                new Color(0.6f, 0.35f, 0.9f), "?",
                new[]
                {
                    Choice("Le signaler au syndic", 0, 0, 0, "Le syndic a pris note."),
                    Choice("Ne rien faire", 0, -2, 0, "Lucas n'est pas content. (-2 réputation)"),
                    Choice("Enquêter", 0, 0, 0, "Lancer l'enquête.")
                }),
            MakeQuest("dispute", "Dispute de voisins",
                "Les Martin : « Le voisin du dessus fait du bruit depuis 3 nuits ! »",
                "martin", false, "",
                new Color(0.95f, 0.6f, 0.2f), "!",
                new[]
                {
                    Choice("Médier calmement", 0, 4, 0, "Les deux voisins se sont serré la main. (+4 réputation)"),
                    Choice("Prendre parti pour les Martin", 3, -2, 2, "Le voisin du dessus n'a pas apprécié. (+3 argent, -2 réputation, +2 suspicion)"),
                    Choice("Laisser se débrouiller", 0, -4, 1, "La dispute continue. (-4 réputation)")
                }),
            MakeQuest("chat", "Chat perdu",
                "Mamie du 3B : « Mon petit Minou a disparu depuis ce matin... »",
                "mamie", false, "",
                new Color(0.3f, 0.8f, 0.4f), "?",
                new[]
                {
                    Choice("Chercher le chat", -1, 5, 0, "Minou retrouvé dans la cave ! Mamie est aux anges. (-1 argent, +5 réputation)"),
                    Choice("Mettre une affiche", 2, 2, 0, "Des dizaines d'appels. (+2 argent, +2 réputation)"),
                    Choice("Ce n'est pas mon problème", 0, -3, 1, "Mamie est déçue. (-3 réputation, +1 suspicion)")
                }),
            MakeQuest("facture", "Facture impayée",
                "Karim : « Je ne peux pas payer les charges ce mois-ci... »",
                "karim", false, "",
                new Color(0.9f, 0.25f, 0.25f), "!",
                new[]
                {
                    Choice("Échelonner le paiement", -2, 4, 0, "Un accord est trouvé. (-2 argent, +4 réputation)"),
                    Choice("Exiger le paiement immédiat", 5, -4, 2, "Karim rouspète. (+5 argent, -4 réputation, +2 suspicion)"),
                    Choice("Offrir un geste commercial", -3, 6, 0, "Karim vous recommande à tout le monde. (-3 argent, +6 réputation)")
                })
        };

        var caseColis = ScriptableObject.CreateInstance<InvestigationCaseData>();
        caseColis.caseId = "colis_vole";
        caseColis.questId = "colis";
        caseColis.briefing = "Le colis de Lucas a disparu du hall cette nuit. Inspectez les 3 indices, puis désignez un coupable.";
        caseColis.clues = new[]
        {
            "Empreinte de chaussure boueuse près de la porte du 2A",
            "La caméra du hall était éteinte entre 2h et 3h du matin",
            "Le gardien a vu un colis partir dans une camionnette grise"
        };
        caseColis.suspects = new[]
        {
            "Le voisin du 2A",
            "Le livreur habituel",
            "Le concierge lui-même"
        };
        caseColis.correctSuspectIndex = 1;
        caseColis.successText = "Le livreur avoue et rembourse le colis. (+10 argent, +8 réputation)";
        caseColis.failText = "Mauvaise accusation : tout l'immeuble en parle. (-5 réputation, +5 suspicion)";
        caseColis.moneyDelta = 10;
        caseColis.reputationDelta = 8;
        caseColis.suspicionDelta = 0;
        AssetDatabase.CreateAsset(caseColis, ContentDir + "/colis_vole.asset");

        var building = ScriptableObject.CreateInstance<BuildingData>();
        building.buildingId = "les_lilas";
        building.buildingName = "Immeuble Les Lilas";
        building.columns = 2;
        building.floors = 3;
        building.unlocked = true;
        building.residents = residents;
        building.quests = quetes;
        building.cases = new[] { caseColis };
        AssetDatabase.CreateAsset(building, ContentDir + "/ImmeubleLesLilas.asset");
    }

    private static ResidentData MakeResident(string id, string displayName, Color color, int apartmentIndex)
    {
        var r = ScriptableObject.CreateInstance<ResidentData>();
        r.residentId = id;
        r.displayName = displayName;
        r.color = color;
        r.apartmentIndex = apartmentIndex;
        AssetDatabase.CreateAsset(r, ContentDir + "/" + id + ".asset");
        return r;
    }

    private static QuestChoice Choice(string label, int money, int reputation, int suspicion, string result)
    {
        return new QuestChoice
        {
            label = label,
            moneyDelta = money,
            reputationDelta = reputation,
            suspicionDelta = suspicion,
            resultText = result
        };
    }

    private static QuestData MakeQuest(string id, string title, string description, string residentId,
        bool isMystery, string caseId, Color markerColor, string markerSymbol, QuestChoice[] choices)
    {
        var q = ScriptableObject.CreateInstance<QuestData>();
        q.questId = id;
        q.title = title;
        q.description = description;
        q.residentId = residentId;
        q.isMystery = isMystery;
        q.caseId = caseId;
        q.markerColor = markerColor;
        q.markerSymbol = markerSymbol;
        q.choices = choices;
        AssetDatabase.CreateAsset(q, ContentDir + "/" + id + ".asset");
        return q;
    }
}
