# Sprites du jeu

Les **14 sprites sont directement dans le repo** : `Assets/_Project/Resources/Sprites/*.png`.
Ils ont été générés localement en pixel art procédural (aucun téléchargement externe requis)
par `tools/gen_sprites.py` (pur Python stdlib, régénérable à volonté).

## Fichiers présents

| Fichier | Usage |
|---|---|
| `background.png` (512) | Fond de scène (ciel nuit, lune, skyline sans fenêtres, rue) |
| `facade.png` (256) | Façade de l'immeuble (toit rouge, 6 trous transparents alignés sur les appartements, porte) |
| `logo.png` (256) | Logo (immeuble + clé dorée), affiché sur l'écran de game over |
| `marker_fuite.png` / `marker_colis.png` / `marker_dispute.png` / `marker_chat.png` / `marker_facture.png` (64) | Badges d'incident au-dessus des appartements, un par quête |
| `resident_mme_dubois.png` / `resident_lucas.png` / `resident_martin.png` / `resident_karim.png` / `resident_mamie.png` / `resident_couple1a.png` (64) | Portraits des 6 voisins |

## Comment ça se branche

`ArtLoader.Load("<nom>")` fait `Resources.Load` dans `Sprites/` et convertit même une Texture2D
non importée en Sprite au runtime — **aucune configuration d'import obligatoire**.
Le menu **LeConcierge → Fix Sprite Importers** passe quand même les images en « Sprite (2D and UI) »
(png/jpg/jpeg) pour des perfs d'import optimales.

Sans sprite, fallback procédural automatique (`ProceduralSprite`).

## Remplacer par des images IA plus tard

Déposer une image du **même nom** (ex: `facade.png` générée par une IA image) à la place du fichier
existant → `ArtLoader` la prend automatiquement. Lancer ensuite **LeConcierge → Fix Sprite Importers**.
Les prompts utilisés pour les versions IA sont documentés dans l'historique du projet
(voir `docs/LE_CONCIERGE.md` §3 pour la direction artistique).
