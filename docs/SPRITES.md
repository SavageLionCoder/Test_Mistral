# Sprites / textures du jeu (Art Déco 1925)

Les **112 textures** Art Déco du jeu sont stockées dans `public/sprites/*.png` et chargées par Three.js (`ArtLoader`) et l'UI DOM.
Elles sont générées en rendu vectoriel SVG haute précision (`rsvg-convert`) par quatre scripts modulaires :
- `tools/gen_artdeco_world.py` : panoramas jour/crépuscule/nuit, façade, médaillon `logo.png`, hall (`lobby_ground.png`), paliers (`lobby_stair.png`, `stair_lvl1..3.png`), luminaires (`light_lvl1..3.png`), toit (`roof_lvl1..3.png`) et 7 médaillons émaillés (`marker_*.png`).
- `tools/gen_artdeco_evolution.py` : assets dédiés aux **5 niveaux d'évolution** de l'immeuble (`lobby_lvl1..5.png`, `facade_lvl1..5.png`, `crown_lvl1..5.png`, `badge_lvl1..5.png`), pilotés par `src/world/BuildingEvolution.ts` et l'onglet Immeuble.
- `tools/gen_artdeco_rooms.py` : **20 intérieurs sur mesure** (`room_<id>.png` pour les 8 résidents de base + les 12 du pool, synchronisés avec `room_0..7.png`) + `room_vacant.png`.
- `tools/gen_artdeco_chars.py` : **20 personnages en pied** (`resident_<id>.png`) et **20 portraits** en médaillon sunburst (`portrait_<id>.png`), cohérents avec âge, richesse (`poor`/`mid`/`rich`), métier, horaire et statut `shady`.

## Fichiers présents

| Fichier | Usage |
|---|---|
| `background_day.png`, `background_dusk.png`, `background.png` (1280×720) | 3 panoramas parisiens Art Déco alignés au pixel (ciel géométrique doré, skyline 1925, Seine) fondus en continu par `TimeSystem` |
| `lobby_lvl1..5.png` (320×360) | Évolution du hall & loge (du niveau 1 *Insalubre* fissuré au niveau 5 *Prestigieux* marbre, fronton doré et tapis rubis) |
| `crown_lvl1..5.png` (512×128, transparent) | Fronton / couronnement Art Déco en toiture selon le niveau de l'immeuble (1 à 5) |
| `facade_lvl1..5.png` & `facade.png` (512×512) | Textures de façade Art Déco marbre émeraude & laiton par niveau (1 à 5) |
| `badge_lvl1..5.png` (128×128, transparent) | Médaillons octogonaux émaillés (I à V) affichés dans l'onglet Immeuble |
| `logo.png` (320×320) | Médaillon émeraude & laiton brossé Le Concierge (sonnette d'hôtel + clé Art Déco) |
| `room_<id>.png` (×20) + `room_0..7.png` + `room_vacant.png` (512×360) | Intérieur Art Déco sur mesure pour chacun des 20 résidents (8 base + 12 pool), chargé par `Apartment` via `RESIDENT_ROOM_IDS` |
| `lobby_ground.png` & `lobby_stair.png` (320×360) | Hall d'entrée de référence et palier de base |
| `stair_lvl1/2/3.png` (320×360) | Progression visuelle de la cage d'escalier (travaux du conseil) |
| `light_lvl1/2/3.png` (96×96 à 160×160, transparent) | Luminaires Art Déco (applique, plafonnier à gradins, lustre cristal) |
| `roof_lvl1/2/3.png` (192×112 à 288×192, transparent) | Décors de toit Art Déco (jardinière, banc acajou/laiton, pergola végétalisée) |
| `marker_fuite/colis/dispute/chat/facture/automate/telescope.png` (128×128) | 7 médaillons octogonaux en émail cloisonné & laiton brossé |
| `resident_<id>.png` (256×320, ×20) | 20 personnages en pied style ligne claire / Art Déco 1925 sur fond transparent |
| `portrait_<id>.png` (160×160, ×20) | 20 portraits en médaillon sunburst laiton pour bulles, fiches, standard et admin |

## Étendre l'immeuble

- Régénérer toutes les textures : `python3 tools/gen_artdeco_world.py && python3 tools/gen_artdeco_evolution.py && python3 tools/gen_artdeco_rooms.py && python3 tools/gen_artdeco_chars.py`.
- Ajouter un nouveau résident : ajouter sa fiche dans `tools/gen_artdeco_chars.py`, son intérieur dans `tools/gen_artdeco_rooms.py` et son ID dans `RESIDENT_ROOM_IDS` de `src/world/Apartment.ts`.
