# Sprites / textures du jeu

Les **47 textures** du jeu sont stockées dans `public/sprites/*.png` et chargées par Three.js (`ArtLoader`) et l'UI DOM.
`tools/gen_sprites.py` régénère les sprites pixel art d'origine (sous-ensemble : `background.png`, `facade.png`, `logo.png`, marqueurs, résidents) ; `tools/gen_works_sprites.py` génère les 9 sprites des travaux du conseil (rendu vectoriel sur-échantillonné) ; les autres textures récentes (panoramas jour/crépuscule, `room_*`, `lobby_*`, portraits) sont des PNG illustrés déposés directement dans le dossier.

## Fichiers présents

| Fichier | Usage |
|---|---|
| `background_day.png`, `background_dusk.png`, `background.png` (1280×720) | 3 couches alignées au pixel du panorama parisien (jour ensoleillé, crépuscule/aube, nuit étoilée) fondues en continu par `TimeSystem` |
| `facade.png` (512×512) | Texture de façade architecturale bleu ardoise (compatibilité / référence) |
| `logo.png` (320×320) | Médaillon doré Le Concierge (écran titre, chargement, game over) |
| `room_0.png` … `room_7.png` (512×360) | 8 intérieurs d'appartements modulaires au style vectoriel unifié (RDC à 3e étage, dont observatoire & atelier d'inventeur) |
| `lobby_ground.png` & `lobby_stair.png` (320×360) | Hall d'entrée / loge du concierge (RDC) et paliers d'escalier modulaires (étages supérieurs, niveau 0 des travaux) |
| `stair_lvl1/2/3.png` (320×360) | Textures de palier des travaux « cage d'escalier » (niveaux 1–3 : repeint, tapis+boiseries, parquet+fer forgé), appliquées par `BuildingWorks` |
| `light_lvl1/2/3.png` (96·96 à 160·160, fond transparent) | Luminaires des travaux « éclairage » : applique murale, plafonnier LED, lustre + guirlande |
| `roof_lvl1/2/3.png` (192×112 à 288×192, fond transparent) | Décors des travaux « toit » : bac de fleurs, bac+banc, pergola végétalisée avec guirlande |
| `marker_fuite/colis/dispute/chat/facture/automate/telescope.png` (128×128) | 7 badges circulaires glossy affichés en 3D et dans le dock |
| `resident_<id>.png` (256×320) | 8 personnages illustrés en pied au style cohérent sur fond transparent (`mme_dubois`, `lucas`, `martin`, `karim`, `mamie`, `couple1a`, `celeste`, `leon`) |
| `portrait_<id>.png` (160×160) | 8 portraits cadrés pour les bulles flottantes et la fiche de quête |

## Étendre l'immeuble

- Ajouter un nouvel étage/appartement dans `public/data/building.json` : les intérieurs cyclent sur `room_0..7` et les paliers sur `lobby_stair.png` automatiquement.
- Travaux du conseil à 3 niveaux : ajouter un niveau = une proposition `work` dans `public/data/council.json` (champ `asset` = sprite du niveau, absent pour l'isolation) + le sprite PNG correspondant ; `BuildingWorks` l'affiche automatiquement.
- Ajouter un nouveau résident : déposer `resident_<id>.png` (fond transparent) et `portrait_<id>.png` dans `public/sprites/`.
