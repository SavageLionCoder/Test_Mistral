# Sprites IA — procédure d'intégration

Le prototype tourne **sans aucun sprite** (placeholders procéduraux automatiques).
Dès qu'un PNG est présent, il est utilisé à la place (voir `ArtLoader`).

## Convention de nommage

Placer les images dans : `Assets/_Project/Resources/Sprites/` avec exactement ces noms :

| Fichier attendu | Contenu | Prompt utilisé (régénérable) |
|---|---|---|
| `background.png` | Ciel de nuit, skyline sans fenêtres allumées, rue en bas | "Flat 2D cartoon game background, 1024x1024: night city skyline, deep blue-purple sky with stars and crescent moon, dark desaturated building silhouettes with NO lit windows, street at bottom with tiny cars and street lamp, no text" |
| `facade.png` | Façade d'immeuble cartoon, exactement 2 colonnes × 3 étages de fenêtres, toit rouge, porte en bas | "Flat 2D cartoon front facade of an apartment building, 2 columns x 3 floors of windows, beige walls, terracotta roof, brown door, 1024x1024, no text" |
| `logo.png` | Logo « LE CONCIERGE » (immeuble + clé dorée) | "Game logo 512x512, bold text 'LE CONCIERGE', cartoon apartment building with golden key, dark navy solid background" |
| `marker_fuite.png` | Badge rond bleu + goutte d'eau | "Round UI badge 256x256, solid blue circle, white water droplet, flat cartoon icon" |
| `marker_colis.png` | Badge rond violet + colis | "Round UI badge 256x256, solid purple circle, white cardboard box, flat cartoon icon" |
| `marker_dispute.png` | Badge rond orange + point d'exclamation | "Round UI badge 256x256, solid orange circle, white exclamation mark, flat cartoon icon" |
| `marker_chat.png` | Badge rond vert + silhouette de chat | "Round UI badge 256x256, solid green circle, white sitting cat silhouette, flat cartoon icon" |
| `marker_facture.png` | Badge rond rouge + facture € | "Round UI badge 256x256, solid red circle, white invoice with euro symbol, flat cartoon icon" |
| `resident_mme_dubois.png` | Portrait Mme Dubois (dame âgée, chignon, cardigan rose) | "Cartoon avatar 256x256, friendly elderly woman, gray bun, glasses, pink cardigan, soft peach background" |
| `resident_lucas.png` | Portrait Lucas (étudiant, casque, hoodie bleu) | "Cartoon avatar 256x256, young student, messy brown hair, headphones, blue hoodie, soft blue background" |
| `resident_martin.png` | Portrait M. Martin (père de famille, pull vert) | "Cartoon avatar 256x256, friendly middle-aged father, dark hair, green sweater, soft green background" |
| `resident_karim.png` | Portrait Karim (jeune homme, t-shirt moutarde) | "Cartoon avatar 256x256, young man, curly dark hair, mustard t-shirt, soft yellow background" |
| `resident_mamie.png` | Portrait Mamie du 3B (lunettes rondes, cardigan lavande) | "Cartoon avatar 256x256, cute elderly lady, white hair, round glasses, lavender cardigan, soft lavender background" |
| `resident_couple1a.png` | Portrait couple du 1A (homme + femme souriants) | "Cartoon avatar 256x256, young couple side by side smiling, soft coral background" |

## Procédure

1. Télécharger chaque image générée (liens fournis dans la conversation — **les liens signés expirent vite, les télécharger tout de suite**) et la renommer en `.png` selon le tableau.
2. Les déposer dans `Assets/_Project/Resources/Sprites/`.
3. Dans Unity : menu **LeConcierge → Fix Sprite Importers** (passe chaque PNG en « Sprite (2D and UI) »).
4. Play : les sprites remplacent automatiquement les placeholders.

Sans étape 3, `Resources.Load<Sprite>` retourne null et le fallback procédural s'applique.
