# Sprites / textures du jeu

Les textures illustrées du jeu sont stockées dans `public/sprites/*.png` et chargées par Three.js (`ArtLoader`) et l'UI DOM.

## Fichiers présents

| Fichier | Usage |
|---|---|
| `background.png` (1280×720) | Paysage nocturne parisien (ciel étoilé, lune, skyline illuminée, lampadaires, rue/passage piéton) |
| `facade.png` (512×512) | Texture de façade architecturale bleu ardoise (compatibilité / référence) |
| `logo.png` (320×320) | Médaillon doré Le Concierge (écran titre, chargement, game over) |
| `room_0.png` … `room_5.png` (512×360) | 6 intérieurs d'appartements modulaires chaleureux (réutilisables si l'immeuble grandit en étages/colonnes) |
| `lobby_ground.png` & `lobby_stair.png` (320×360) | Hall d'entrée / loge du concierge (RDC) et paliers d'escalier modulaires (étages supérieurs) |
| `marker_fuite/colis/dispute/chat/facture.png` (128×128) | Badges circulaires glossy affichés en 3D et dans le dock |
| `resident_mme_dubois/lucas/martin/karim/mamie/couple1a.png` (256×320) | Personnages illustrés en pied sur fond transparent |
| `portrait_mme_dubois/lucas/martin/karim/mamie/couple1a.png` (160×160) | Portraits cadrés pour les bulles flottantes et la fiche de quête |

## Remplacer ou étendre pour l'évolution

- Ajouter un nouvel appartement/étage dans `public/data/building.json` : les intérieurs cyclent sur `room_0..5` et les paliers sur `lobby_stair.png` automatiquement.
- Ajouter un nouveau résident : déposer `resident_<id>.png` (fond transparent) et `portrait_<id>.png` dans `public/sprites/`.
