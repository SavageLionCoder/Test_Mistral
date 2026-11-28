# Sprites / textures du jeu

Les **14 PNG sont dans le repo** : `public/sprites/*.png`.
Générés localement en pixel art procédural (aucun téléchargement externe requis) par
`tools/gen_sprites.py` (pur Python stdlib, chemin de sortie déjà pointé sur `public/sprites/`).

## Fichiers présents (chargés comme textures Three.js via TextureLoader)

| Fichier | Usage |
|---|---|
| `background.png` (512) | Plane de fond (ciel nuit, lune, skyline, rue) — non interactif |
| `facade.png` (256) | Texture de la façade 3D (6 trous transparents alignés sur les 6 appartements) |
| `logo.png` (256) | Logo (écran game over / page d'accueil) |
| `marker_fuite/colis/dispute/chat/facture.png` (64) | `THREE.Sprite` au-dessus des appartements, un par quête |
| `resident_mme_dubois/lucas/martin/karim/mamie/couple1a.png` (64) | Textures des 6 PNJ (planes/billboards) |

## Remplacer par des images IA plus tard

Déposer une image du **même nom** dans `public/sprites/` → elle est utilisée automatiquement
(aucun import Unity à configurer ; Three.js lit le PNG tel quel).
