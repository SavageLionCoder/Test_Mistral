# Chantier 16 — Dynamisme pendant l'exécution & Vie autonome du diorama (Mobile)

**Propositions retenues (15/20) :** `1.1, 1.3, 1.4, 1.7, 1.8, 1.9, 1.11, 1.12, 1.13, 1.14, 1.15, 1.16, 1.17, 1.18, 1.20`.
*(Écartées car inadaptées au tactile mobile / au rythme posé : 1.2, 1.5, 1.6, 1.10, 1.19.)*

## Objectif ludique
Supprimer la sensation de vide quand une tâche est en cours dans l'agenda grâce à : (1) un bouton d'avance rapide intelligente, (2) des micro-interactions tactiles lisibles au pouce et (3) une façade Art Déco 3D réellement vivante.

## Spécification technique

### 1. Rythme fluide & tâches actives (`src/core/TimeSystem.ts`, `src/systems/ScheduleSystem.ts`, `src/ui/UI.ts`)
- **Avance rapide intelligente `⏭` (`1.7`)** : bouton dans `#cta-bar` (ou à côté de `#btn-speed`) qui passe temporairement en `×4` jusqu'au prochain événement notable (fin de la tâche active, nouvelle doléance urgente, début de conseil ou minuit), puis repasse automatiquement en `×1`.
- **Gestion libre pendant l'exécution (`1.8`)** : permettre d'ouvrir la loge, planifier le créneau suivant ou lire les indices sans bloquer l'avancement visuel d'une tâche en cours (seule la dérive d'urgence `IncidentSystem` reste gelée pendant la lecture, cf. Plan 03).
- **Imprévu à mi-parcours sur tâches longues 3h–4h (`1.9`)** : à 50 % d'une tâche `>= 3h` (probabilité 35 %), afficher une mini-carte 2 boutons (*« Pièce plus abîmée : +3 F pour finition parfaite (+2 rép.) »* vs *« Finir vite (0 F, 0 bonus) »*).

### 2. Micro-événements tactiles « gros pouce » (`src/systems/LivePulseSystem.ts` — nouveau module ≤ 250 l.)
Toutes les cibles sur mobile doivent mesurer `>= 44×44 px` :
- **Livreur express dans la rue (`1.1`)** : 1×/jour max pendant un créneau actif, un badge `📦 Livreur` pulse 15 s devant la porte cochère ; 1 tap = `+2 F` et colis réceptionné, ignoré = petit risque de quête colis le lendemain.
- **Potin au passage dans le hall (`1.3`)** : un résident traversant le hall affiche une bulle `🗨️` cliquable 15 s révélant une info actionnable (moral bas d'un voisin, tension imminente ou mini-indice d'enquête).
- **Carte éclair à la vitre de la loge (`1.4`)** : 1× tous les 2 jours, une mini-modale 2 choix façon *Reigns* (`0h`, 10–15 situations dans `public/data/flash_events.json` : démarcheur, photographe, livreur en double file, voisin pressé).
- **Tournée artisan flash au Standard (`1.18`)** : aléatoirement 1× tous les 3 jours, un métier passe à `-30 %` pendant 2h in-game (badge doré sur Standard).
- **Inspection libre d'un appartement (`1.16`)** : taper un appartement occupé *sans quête* ouvre une mini-fiche compacte (humeur, activité, bouton 1×/jour *« Prendre des nouvelles »* → `+3` moral, `0h`).
- **Indice cliquable dans le décor en enquête (`1.17`)** : lorsqu'un mystère est actif, 1 zone commune ou fenêtre pertinente brille brièvement (`🔍`) sur la façade ; la taper ajoute un indice bonus dans `InvestigationController`.

### 3. Vie autonome dans le diorama 3D & Audio (`src/world/`, `src/audio/`)
Respecter un budget mobile 60 FPS (géométries partagées, 0 allocation dans `update()`) :
- **Déplacement du concierge (`1.11`)** : un pion/silhouette Art Déco du concierge quitte le hall quand une tâche démarre, s'anime dans la cage d'escalier et se positionne dans l'appartement/zone ciblée jusqu'à la résolution.
- **Effets de chantier localisés (`1.12`)** : 3–4 sprites légers (bulles d'outils / savon / étincelles) qui flottent doucement devant la pièce en cours de traitement.
- **Allées & venues des résidents (`1.13`) + Passants/Facteur/Chat (`1.14`)** : animations simples de translation sur le trottoir de `DioramaStreet` (facteur le matin, chat de l'immeuble, résidents sortant/rentrant selon `schedule`, 1 voiture rétro 1925 occasionnelle).
- **Pré-alerte sur fenêtre (`1.15`)** : 15 s avant le spawn d'une quête de bruit/fuite/cuisine, la fenêtre émet un léger picto d'indice (notes / goutte) cliquable en avance pour un bonus `+1 F` *Réactivité*.
- **Couche audio contextuelle (`1.20`)** : dans `src/audio/`, jouer un court son synthétisé discret lié au type de tâche qui démarre ou se termine (clés, outil, eau, sonnette), désactivable via le réglage Sons existant.

## Démarche TDD (Rouge → Vert → Refactor) & Critères d'acceptation

1. **Rouge (tests d’abord)** : Créer `tests/LivePulseSystem.test.ts` (avance rapide `⏭` avec arrêt sur événement, `flash_events.json`, promo artisan `-30 %`, salutation 1×/j) et les assertions 3D dans `tests/World.test.ts`, puis confirmer l’échec.
   ```bash
   npx vitest run tests/LivePulseSystem.test.ts tests/World.test.ts
   ```
2. **Vert (implémentation minimale)** : Implémenter `LivePulseSystem.ts`, `flash_events.json`, le bouton `⏭`, le déplacement 3D du concierge, les animations `DioramaStreet` et les sons contextuels.
3. **Refactor & garde-fous** : vérifier qu’aucun fichier modifié ne dépasse **700 lignes** (`tests/FileSize.test.ts`) puis exécuter la validation complète :
   ```bash
   npm run typecheck && npm test && npm run build
   ```

### Checklist de tests à valider
- Nouveau `tests/LivePulseSystem.test.ts` : avance rapide `⏭` s'arrête sur événement, résolution carte éclair `flash_events.json`, promo artisan flash `-30 %`, salutation quotidienne 1×/jour.
- `tests/World.test.ts` : positionnement du concierge sur l'appartement actif et animations `DioramaStreet` sans allocation par frame.
- `tests/FileSize.test.ts` (`≤ 700` lignes).
