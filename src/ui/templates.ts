import { decoIcon } from './icons';

export const ROOT_HTML = `<div id="bubbles-layer"></div>
      <div id="float-layer"></div>
      <div id="flash"></div>
      <div id="hud">
        <div class="hud-gauges">
          <div class="gauge" id="g-money" role="progressbar" aria-label="Argent" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50"><div class="fill"></div><div class="label"></div><div class="trend"></div></div>
          <div class="gauge" id="g-rep" role="progressbar" aria-label="Réputation" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50"><div class="fill"></div><div class="gauge-threshold hidden"></div><div class="label"></div><div class="trend"></div></div>
          <div class="gauge" id="g-upkeep" role="progressbar" aria-label="Entretien de l’immeuble" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><div class="fill"></div><div class="label"></div><div class="trend"></div></div>
        </div>
        <div class="hud-meta">
          <div id="day-pill" title="Jour et heure de l’immeuble"><span id="clock">${decoIcon('night', 'ico-sm')} J1 · 06h00</span><span id="tier-badge">Niv. 1</span><span id="event-badge" class="event-badge hidden"></span></div>
          <button id="btn-skip-night" class="skip-night-btn hidden" type="button" title="Avancer directement au matin (06h30)">${decoIcon('dawn', 'ico-xs')} Passer la nuit</button>
        </div>
      </div>
      <div id="lobby">
        <div id="queue-wrap">
          <div id="empty-state" class="hidden">Tout est calme aux Lilas…</div>
          <div id="queue"></div>
        </div>
        <div id="lobby-queue-count" class="hidden"></div>
        <div id="cta-bar">
          <button class="hbtn cta-side" id="btn-pause" aria-label="Pause" title="Pause" aria-pressed="false">${decoIcon('pause', 'ico-btn')}</button>
          <button id="btn-concierge" class="investigate-cta concierge-cta" aria-label="Concierge" title="Concierge : agenda, téléphone, conseil, immeuble, indices">
            <span class="cta-icon" aria-hidden="true">${decoIcon('key', 'deco-key')}</span>
            <span class="cta-text">CONCIERGE</span>
            <span id="concierge-badge" class="cta-badge hidden">!</span>
          </button>
          <button class="hbtn cta-side" id="btn-speed" aria-label="Vitesse" title="Vitesse" aria-pressed="false">\u00d71</button>
          <button class="hbtn cta-side" id="btn-ff" aria-label="Avance rapide" title="Avance rapide \u00d74 jusqu\u2019au prochain \u00e9v\u00e9nement" aria-pressed="false">\u23ed</button>
          <button class="hbtn cta-side" id="btn-rel-overlay" aria-label="Calque Relations" title="Calque Relations : arcs dor\u00e9s (alli\u00e9s), traits rouges (rivaux)" aria-pressed="false">\ud83d\udc41</button>
        </div>
      </div>
      <div id="sheet-backdrop" class="hidden"></div>
      <div id="sheet" class="hidden">
        <div class="sheet-handle"></div>
        <button id="btn-sheet-close" class="sheet-close" aria-label="Fermer">${decoIcon('close', 'ico-sm')}</button>
        <div class="who">
          <div class="portrait" id="sh-portrait"><img id="sh-portrait-img" alt="" /></div>
          <div class="who-info">
            <div class="name" id="sh-name"></div>
            <button type="button" id="btn-sh-profile" class="sh-profile-toggle">ⓘ Profil</button>
            <div class="who-chips"><span class="who-chip" id="sh-chip-trust"></span><span class="who-chip" id="sh-chip-morale"></span><span class="who-chip" id="sh-chip-liked"></span></div>
            <div class="trust-pill" id="sh-trust"></div>
            <div class="gauge-row" title="Moral du voisin — à 0, il déménage">
              <span class="gauge-ic" aria-hidden="true">${decoIcon('morale', 'ico-sm')}</span>
              <div class="qb-bar gauge"><div class="qb-bar-fill" id="sh-morale-fill"></div></div>
              <span class="gauge-val" id="sh-morale-val"></span>
            </div>
            <div class="gauge-row" title="Amitié des autres voisins — à 0, exclusion votée au conseil syndical">
              <span class="gauge-ic" aria-hidden="true">${decoIcon('heart', 'ico-sm')}</span>
              <div class="qb-bar gauge"><div class="qb-bar-fill liked" id="sh-liked-fill"></div></div>
              <span class="gauge-val" id="sh-liked-val"></span>
            </div>
            <div class="sh-life" id="sh-life"></div>
            <div class="lore" id="sh-lore"></div>
          </div>
        </div>
        <h2 id="sh-title"></h2>
        <div id="sh-meta" class="sh-meta"></div>
        <p class="desc" id="sh-desc"></p>
        <div id="sh-choices"></div>
        <div id="sh-plan-actions">
          <button id="btn-calm" class="postpone-btn calm-btn hidden" type="button">⚡ Apaiser (Médiateur niv. 3)</button>
          <button id="btn-plan" class="postpone-btn">${decoIcon('agenda', 'ico-sm')} Planifier dans l’agenda</button>
          <button id="btn-refuse" class="postpone-btn refuse">${decoIcon('cross', 'ico-sm')} Refuser la quête</button>
        </div>
        <button id="btn-investigate" class="hidden">${decoIcon('clues', 'ico-sm')} Lancer l'enquête</button>
      </div>
      <div id="lodge-backdrop" class="hidden"></div>
      <div id="lodge" class="lodge-sheet hidden">
        <div class="sheet-handle"></div>
        <button id="btn-lodge-close" class="sheet-close" aria-label="Fermer">${decoIcon('close', 'ico-sm')}</button>
      <div id="investigation" class="hidden">
        <div class="inv-card">
          <div class="inv-head">
            <h1>${decoIcon('clues', 'ico-head')} ENQUÊTE</h1>
            <div id="inv-count">Indices : 0/3</div>
            <button id="btn-inv-close" class="inv-x" aria-label="Annuler l'enquête" title="Annuler l'enquête">${decoIcon('close', 'ico-sm')}</button>
          </div>
          <p id="inv-briefing"></p>
          <div id="inv-clues"></div>
          <div id="inv-info">Inspectez les indices puis désignez un suspect.</div>
          <div id="inv-note">${decoIcon('clues', 'ico-sm')} Inspectez au moins un indice pour débloquer les suspects.</div>
          <div id="inv-suspects"></div>
        </div>
      </div>
        <div class="lodge-content">
      <div id="agenda" class="lodge-pane hidden">
        <div class="lodge-head">
          <h2>${decoIcon('agenda', 'ico-head')} Agenda</h2>
          <span class="lodge-pill" id="ag-day">${decoIcon('night', 'ico-sm')} J1</span>
        </div>
        <div id="ag-perfect" class="ag-perfect"></div>
        <div id="ag-contract"></div>
        <div class="lodge-section">Emploi du temps</div>
        <div id="ag-pick-hint" class="ag-pick-hint hidden"></div>
        <div id="ag-proactive" class="ag-proactive"></div>
        <div id="ag-planning"></div>
        <div class="lodge-section">Interventions prévues (spécialistes)</div>
        <div id="ag-spec"></div>
      </div>
      <div id="phone" class="lodge-pane hidden">
        <div class="lodge-head">
          <h2>${decoIcon('phone', 'ico-head')} Standard</h2>
          <span class="lodge-pill" id="ph-count">0 appel</span>
        </div>
        <div class="lodge-section">Appels en attente</div>
        <div id="ph-items"></div>
        <div id="ph-empty" class="lodge-empty hidden">Aucun appel pour l'instant.</div>
        <div class="lodge-section">Appeler un spécialiste — le prix fixe le délai</div>
        <div id="ph-spec-tiers"></div>
        <div id="ph-spec">
          <button class="ph-spec-btn" data-kind="plombier">${decoIcon('wrench', 'ico-sm')} Plombier</button>
          <button class="ph-spec-btn" data-kind="serrurier">${decoIcon('key', 'ico-sm')} Serrurier</button>
          <button class="ph-spec-btn" data-kind="detective">${decoIcon('detective', 'ico-sm')} Détective privé</button>
          <button class="ph-spec-btn" data-kind="nettoyage">${decoIcon('upkeep', 'ico-sm')} Société de nettoyage</button>
          <button class="ph-spec-btn" data-kind="electricien">${decoIcon('spark', 'ico-sm')} Électricien</button>
        </div>
        <div id="ph-spec-link" class="lodge-empty"></div>
        <div class="lodge-section">Crédit bancaire</div>
        <div id="ph-loan"><button id="btn-loan" class="ph-spec-btn">${decoIcon('bank', 'ico-sm')} Emprunter 30 ${decoIcon('money', 'ico-xs')} (remboursé 3/jour)</button></div>
      </div>
      <div id="council" class="lodge-pane hidden">
        <div class="lodge-head">
          <h2>${decoIcon('council', 'ico-head')} Conseil syndical</h2>
          <span class="lodge-pill" id="cs-pill"></span>
        </div>
        <div class="cs-next" id="cs-next"></div>
        <div id="cs-odds" class="cs-odds hidden"></div>
        <div class="lodge-section hidden" id="cs-proposals-title">Ordre du jour</div>
        <div id="cs-proposals" class="hidden"></div>
        <div id="cs-proposals-empty" class="lodge-empty hidden">Toutes les propositions ont déjà été adoptées.</div>
        <div id="cs-hint" class="lodge-empty">Hors réunion, retrouve ici les règles et améliorations votées par le conseil.</div>
        <div class="lodge-section" id="cs-rules-title">Règles de copro en vigueur (0)</div>
        <div id="cs-rules" class="cs-chips"></div>
        <div class="lodge-section" id="cs-improvements-title">Améliorations réalisées (0)</div>
        <div id="cs-improvements" class="cs-chips"></div>
      </div>
      <div id="pane-immeuble" class="lodge-pane hidden">
        <div class="lodge-head"><h2>${decoIcon('building', 'ico-head')} Immeuble</h2><span class="lodge-pill" id="im-day"></span></div>
        <div class="lodge-section">Niveau de l'immeuble</div>
        <div id="im-level" class="im-level"></div>
        <div id="im-zones" class="im-zones"></div>
        <div class="qb-bar im-clean-bar"><div id="im-clean-fill" class="qb-bar-fill"></div></div>
        <div id="im-clean-label" class="im-maint"></div>
        <div id="im-next" class="im-maint"></div>
        <div class="im-life" id="im-life"></div>
        <div class="lodge-section">Appartements</div>
        <div id="im-lodge-upgrades" class="lodge-upgrades"></div>
        <div id="im-candidates"></div>
        <div id="im-apts"></div>
        <div class="lodge-section">Entretien de l’immeuble (tâches dans la file, max 2/jour)</div>
        <div id="im-maint" class="im-maint"></div>
        <div class="lodge-section">Compétences du concierge</div>
        <div id="im-skills"></div>
      </div>
      <div id="pane-clues" class="lodge-pane hidden">
        <div class="lodge-head"><h2>${decoIcon('clues', 'ico-head')} Indices</h2><span class="lodge-pill" id="cl-count">0</span></div>
        <div class="lodge-section">Mystère en attente</div>
        <div id="inv-lodge-wrap">
          <button id="btn-lodge-investigate" class="investigate-cta" aria-label="Enquêter sur le mystère en attente" title="Enquêter sur le mystère en attente">
            <span class="cta-icon" aria-hidden="true">${decoIcon('clues', 'deco-key')}</span>
            <span class="cta-text" id="inv-lodge-text">ENQUÊTER</span>
            <span id="inv-lodge-badge" class="cta-badge hidden">0</span>
          </button>
        </div>
        <div id="cl-none" class="lodge-empty hidden"></div>
        <div class="lodge-section">Mystère du hall — chaque enquête résolue rapporte un indice</div>
        <div id="cl-list"></div>
        <div id="cl-empty" class="lodge-empty hidden">Aucun indice pour l’instant. Résolvez des mystères.</div>
        <button id="btn-reveal-clue" class="ph-spec-btn hidden">${decoIcon('clues', 'ico-sm')} Révéler un indice (Enquêteur niv. 3, 1/jour)</button>
        <button id="btn-final-mystery" class="ph-spec-btn final-mystery hidden">${decoIcon('clues', 'ico-sm')} Résoudre le Mystère des Lilas (5 indices)</button>
      </div>
        </div>
        <div id="lodge-tabs">
          <button class="ltab" data-tab="agenda" aria-label="Agenda" title="Agenda">${decoIcon('agenda')}<span class="ltab-lbl">Agenda</span><span class="ltab-badge hidden"></span></button>
          <button class="ltab" data-tab="phone" aria-label="Standard" title="Standard">${decoIcon('phone')}<span class="ltab-lbl">Standard</span><span class="ltab-badge hidden"></span></button>
          <button class="ltab" data-tab="council" aria-label="Conseil syndical" title="Conseil syndical">${decoIcon('council')}<span class="ltab-lbl">Conseil</span><span class="ltab-badge hidden"></span></button>
          <button class="ltab" data-tab="immeuble" aria-label="Immeuble" title="Immeuble">${decoIcon('building')}<span class="ltab-lbl">Immeuble</span><span class="ltab-badge hidden"></span></button>
          <button class="ltab" data-tab="clues" aria-label="Indices" title="Indices">${decoIcon('clues')}<span class="ltab-lbl">Indices</span><span class="ltab-badge hidden"></span></button>
        </div>
        </div>
      <div id="gameover" class="hidden">
        <div class="over-card">
          <img id="over-logo" alt="Le Concierge" />
          <div id="over-medal"></div>
          <div id="over-title" class="over-prestige hidden"></div>
          <div id="over-text"></div>
          <div id="over-score" class="over-prestige hidden"></div>
          <div id="over-recap" class="over-recap hidden"></div>
          <div id="over-best"></div>
          <div class="row over-victory hidden">
            <button id="btn-endless">Continuer en mode Sans Fin</button>
            <button id="btn-end-season" class="danger">Terminer la saison</button>
          </div>
          <div class="row">
            <button id="btn-restart">Rejouer</button>
            <button id="btn-title">Titre</button>
          </div>
        </div>
      </div>
      <div id="pause-backdrop" class="hidden"></div>
      <div id="pausemenu" class="hidden">
        <h2>Pause</h2>
        <button id="btn-resume">${decoIcon('play', 'ico-sm')} Reprendre</button>
        <button id="btn-settings-pause">${decoIcon('settings', 'ico-sm')} Réglages</button>
        <button id="btn-admin-pause">${decoIcon('admin', 'ico-sm')} Admin</button>
        <button id="btn-quit">Quitter vers le titre</button>
      </div>
      <div id="settings" class="hidden">
        <h2>Réglages</h2>
        <label class="set-row"><input type="checkbox" id="set-sfx" /> Sons</label>
        <label class="set-row"><input type="checkbox" id="set-haptics" /> Vibrations</label>
        <label class="set-row">Taille du texte
          <select id="set-textsize"><option value="S">S</option><option value="M">M</option><option value="L">L</option></select>
        </label>
        <label class="set-row"><input type="checkbox" id="set-motion" /> Réduire les animations</label>
        <div class="set-row set-log-row">
          <span>Logs équilibrage (IA)</span>
          <button type="button" id="btn-settings-log" class="log-toggle-btn">Démarrer</button>
        </div>
        <div id="set-update" class="set-row hidden"></div>
        <button id="btn-settings-close">Fermer</button>
      </div>
      <div id="admin-backdrop" class="hidden"></div>
      <div id="admin" class="hidden" role="dialog" aria-label="Interface admin">
        <div class="admin-head">
          <h2>${decoIcon('admin', 'ico-head')} Admin</h2>
          <span class="admin-pill" id="adm-meta"></span>
          <button id="btn-admin-close" class="sheet-close" aria-label="Fermer l’admin">${decoIcon('close', 'ico-sm')}</button>
        </div>
        <div class="adm-log-bar">
          <span id="adm-log-status">Logs équilibrage : inactif</span>
          <button type="button" id="btn-admin-log" class="log-toggle-btn">Enregistrer</button>
        </div>
        <div id="admin-tabs">
          <button class="atab" data-tab="planning" aria-label="Planning" title="Planning">${decoIcon('agenda', 'ico-sm')} Planning</button>
          <button class="atab" data-tab="gauges" aria-label="Jauges" title="Jauges">${decoIcon('chart', 'ico-sm')} Jauges</button>
          <button class="atab" data-tab="quests" aria-label="Quêtes" title="Quêtes">${decoIcon('list', 'ico-sm')} Quêtes</button>
          <button class="atab" data-tab="council" aria-label="Conseil syndical" title="Conseil syndical">${decoIcon('council', 'ico-sm')} Conseil</button>
          <button class="atab" data-tab="characters" aria-label="Personnages" title="Personnages">${decoIcon('person', 'ico-sm')} Personnages</button>
          <button class="atab" data-tab="misc" aria-label="Autres éléments" title="Autres éléments">${decoIcon('puzzle', 'ico-sm')} Autres</button>
        </div>
        <div class="admin-body">
          <div id="adm-gauges" class="admin-pane hidden"></div>
          <div id="adm-quests" class="admin-pane hidden"></div>
          <div id="adm-council" class="admin-pane hidden"></div>
          <div id="adm-characters" class="admin-pane hidden"></div>
          <div id="adm-misc" class="admin-pane hidden"></div>
          <div id="adm-planning" class="admin-pane hidden"></div>
        </div>
      </div>
      <div id="planner-backdrop" class="hidden"></div>
      <div id="planner" class="lodge-sheet hidden" role="dialog" aria-label="Planifier dans le calendrier">
        <div class="sheet-handle"></div>
        <button id="btn-planner-close" class="sheet-close" aria-label="Fermer">${decoIcon('close', 'ico-sm')}</button>
        <div class="lodge-head">
          <h2>${decoIcon('agenda', 'ico-head')} Planifier</h2>
          <span class="lodge-pill" id="pl-day">${decoIcon('night', 'ico-sm')} J1</span>
        </div>
        <div id="pl-pick-hint" class="ag-pick-hint hidden"></div>
        <div id="pl-planning" class="planner-body"></div>
      </div>
      <div id="toast" class="hidden" role="status" aria-live="polite"></div>`;
