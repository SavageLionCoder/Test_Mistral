export const ROOT_HTML = `<div id="bubbles-layer"></div>
      <div id="float-layer"></div>
      <div id="flash"></div>
      <div id="hud">
        <div class="hud-gauges">
          <div class="gauge" id="g-money" role="progressbar" aria-label="Argent" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50"><div class="fill"></div><div class="label"></div><div class="trend"></div></div>
          <div class="gauge" id="g-rep" role="progressbar" aria-label="Réputation" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50"><div class="fill"></div><div class="label"></div><div class="trend"></div></div>
          <div class="gauge" id="g-upkeep" role="progressbar" aria-label="Entretien de l’immeuble" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><div class="fill"></div><div class="label"></div><div class="trend"></div></div>
        </div>
        <div class="hud-meta">
          <div id="day-pill" title="Heure de l’immeuble"><span id="clock">🌙 06h00</span><span id="tier-badge">Niv. 1</span></div>
        </div>
      </div>
      <div id="lobby">
        <div id="queue-wrap">
          <div id="empty-state" class="hidden">Tout est calme aux Lilas…</div>
          <div id="queue"></div>
        </div>
        <div id="cta-bar">
          <button class="hbtn cta-side" id="btn-pause" aria-label="Pause" title="Pause" aria-pressed="false">\u23f8</button>
          <button id="btn-concierge" class="investigate-cta concierge-cta" aria-label="Concierge" title="Concierge : agenda, t\u00e9l\u00e9phone, conseil, immeuble, indices">
            <span class="cta-icon" aria-hidden="true"><svg class="deco-ico deco-key" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="12,2 16,6 12,10 8,6"/><circle cx="12" cy="6" r="1.4" fill="currentColor"/><line x1="12" y1="10" x2="12" y2="22"/><line x1="12" y1="16" x2="16" y2="16"/><line x1="12" y1="19.5" x2="15" y2="19.5"/></svg></span>
            <span class="cta-text">CONCIERGE</span>
            <span id="concierge-badge" class="cta-badge hidden">!</span>
          </button>
          <button class="hbtn cta-side" id="btn-speed" aria-label="Vitesse" title="Vitesse" aria-pressed="false">\u00d71</button>
        </div>
      </div>
      <div id="sheet-backdrop" class="hidden"></div>
      <div id="sheet" class="hidden">
        <div class="sheet-handle"></div>
        <button id="btn-sheet-close" class="sheet-close" aria-label="Fermer">✕</button>
        <div class="who">
          <div class="portrait" id="sh-portrait"><img id="sh-portrait-img" alt="" /></div>
          <div class="who-info">
            <div class="name" id="sh-name"></div>
            <div class="trust-pill" id="sh-trust"></div>
            <div class="gauge-row" title="Moral du voisin — à 0, il déménage">
              <span class="gauge-ic">🧠</span>
              <div class="qb-bar gauge"><div class="qb-bar-fill" id="sh-morale-fill"></div></div>
              <span class="gauge-val" id="sh-morale-val"></span>
            </div>
            <div class="gauge-row" title="Amitié des autres voisins — à 0, exclusion votée au conseil syndical">
              <span class="gauge-ic">❤️</span>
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
        <button id="btn-validate" class="postpone-btn validate hidden" disabled>\u2714 Valider ce choix</button>
        <div id="sh-plan-actions">
          <button id="btn-plan" class="postpone-btn">📅 Planifier dans l’agenda…</button>
          <button id="btn-selfdone" class="postpone-btn hidden">🔧 Le faire moi-même</button>
          <button id="btn-refuse" class="postpone-btn refuse">❌ Refuser la quête</button>
        </div>
        <button id="btn-postpone" class="postpone-btn hidden">📅 Reporter à demain</button>
        <button id="btn-investigate" class="hidden">🔍 Lancer l'enquête</button>
      </div>
      <div id="lodge-backdrop" class="hidden"></div>
      <div id="lodge" class="lodge-sheet hidden">
        <div class="sheet-handle"></div>
        <button id="btn-lodge-close" class="sheet-close" aria-label="Fermer">✕</button>
        <div id="lodge-tabs">
          <button class="ltab" data-tab="agenda" aria-label="Agenda" title="Agenda"><svg class="deco-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="16" rx="1"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="3" x2="8" y2="7"/><line x1="16" y1="3" x2="16" y2="7"/><polygon points="12,13 15,16 12,19 9,16"/></svg></button>
          <button class="ltab" data-tab="phone" aria-label="Standard" title="Standard"><svg class="deco-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5,11 C5,7 8,5 12,5 C16,5 19,7 19,11"/><path d="M3,11 L8,11 L8,14 L3,14 Z"/><path d="M16,11 L21,11 L21,14 L16,14 Z"/><path d="M7,19 L17,19 L15,12 L9,12 Z"/><circle cx="12" cy="15.5" r="1.4"/></svg></button>
          <button class="ltab" data-tab="council" aria-label="Conseil syndical" title="Conseil syndical"><svg class="deco-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="12,3 21,8 3,8"/><line x1="6" y1="8" x2="6" y2="18"/><line x1="12" y1="8" x2="12" y2="18"/><line x1="18" y1="8" x2="18" y2="18"/><line x1="3" y1="18" x2="21" y2="18"/><line x1="2" y1="21" x2="22" y2="21"/></svg></button>
          <button class="ltab" data-tab="immeuble" aria-label="Immeuble" title="Immeuble"><svg class="deco-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="12,2 15,5 15,8 19,8 19,21 5,21 5,8 9,8 9,5"/><line x1="9" y1="12" x2="11" y2="12"/><line x1="13" y1="12" x2="15" y2="12"/><line x1="9" y1="16" x2="11" y2="16"/><line x1="13" y1="16" x2="15" y2="16"/><rect x="10.5" y="18" width="3" height="3"/></svg></button>
          <button class="ltab" data-tab="clues" aria-label="Indices" title="Indices"><svg class="deco-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10.5" cy="10.5" r="6"/><polygon points="10.5,7.5 12.5,10.5 10.5,13.5 8.5,10.5"/><line x1="15" y1="15" x2="21" y2="21"/></svg></button>
        </div>
      <div id="agenda" class="lodge-pane hidden">
        <div class="lodge-head">
          <h2>📅 Agenda</h2>
          <span class="lodge-pill" id="ag-day">🌙 J1</span>
        </div>
        <div class="lodge-section">Contrat de la semaine (syndic)</div>
        <div id="ag-contract"></div>
        <div class="lodge-section">Rondes de la loge</div>
        <div id="ag-routines"></div>
        <div class="lodge-section" id="ag-items-title">Rendez-vous (0)</div>
        <div id="ag-items"></div>
        <div id="ag-empty" class="lodge-empty hidden">Aucun rendez-vous en attente.</div>
        <div class="lodge-section">Emploi du temps (Matin 7h–11h · Après-midi 13h–17h · Soir 19h–21h)</div>
        <div id="ag-pick-hint" class="ag-pick-hint hidden"></div>
        <div id="ag-planning"></div>
        <div class="lodge-section">Interventions prévues (spécialistes)</div>
        <div id="ag-spec"></div>
      </div>
      <div id="phone" class="lodge-pane hidden">
        <div class="lodge-head">
          <h2>📞 Standard</h2>
          <span class="lodge-pill" id="ph-count">0 appel</span>
        </div>
        <div class="lodge-section">Appels en attente</div>
        <div id="ph-items"></div>
        <div id="ph-empty" class="lodge-empty hidden">Aucun appel pour l'instant.</div>
        <div class="lodge-section">Appeler un sp\u00e9cialiste \u2014 le prix fixe le d\u00e9lai</div>
        <div id="ph-spec-tiers"></div>
        <div id="ph-spec">
          <button class="ph-spec-btn" data-kind="plombier">🔧 Plombier</button>
          <button class="ph-spec-btn" data-kind="serrurier">🗝 Serrurier</button>
          <button class="ph-spec-btn" data-kind="detective">🕵 D\u00e9tective priv\u00e9</button>
        </div>
        <div class="lodge-section" id="ph-quests-title">Dolences \u00e0 confier \u00e0 un sp\u00e9cialiste (0)</div>
        <div id="ph-quests"></div>
        <div class="lodge-section">Interventions pr\u00e9vues</div>
        <div id="ph-spec-pending"></div>
        <div class="lodge-section">Crédit bancaire</div>
        <div id="ph-loan"><button id="btn-loan" class="ph-spec-btn">💳 Emprunter 30 💰 (remboursé 3/jour)</button></div>
      </div>
      <div id="council" class="lodge-pane hidden">
        <div class="lodge-head">
          <h2>🏛 Conseil syndical</h2>
          <span class="lodge-pill" id="cs-pill"></span>
        </div>
        <div class="cs-next" id="cs-next"></div>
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
        <div class="lodge-head"><h2>🏠 Immeuble</h2><span class="lodge-pill" id="im-day"></span></div>
        <div class="lodge-section">Niveau de l'immeuble</div>
        <div id="im-level" class="im-level"></div>
        <div class="qb-bar im-clean-bar"><div id="im-clean-fill" class="qb-bar-fill"></div></div>
        <div id="im-clean-label" class="im-maint"></div>
        <div id="im-next" class="im-maint"></div>
        <div class="im-life" id="im-life"></div>
        <div class="lodge-section">Appartements</div>
        <div id="im-apts"></div>
        <div class="lodge-section">Parties communes (ronde : -2 PA, -3 💰, +40)</div>
        <div id="im-areas"></div>
        <div class="lodge-section">Entretien de l’immeuble (tâches dans la file, max 2/jour)</div>
        <div id="im-maint" class="im-maint"></div>
        <div class="lodge-section">Compétences du concierge</div>
        <div id="im-skills"></div>
      </div>
      <div id="pane-clues" class="lodge-pane hidden">
        <div class="lodge-head"><h2>🔍 Indices</h2><span class="lodge-pill" id="cl-count">0</span></div>
        <div class="lodge-section">Myst\u00e8re en attente</div>
        <div id="inv-lodge-wrap">
          <button id="btn-lodge-investigate" class="investigate-cta" aria-label="Enqu\u00eater sur le myst\u00e8re en attente" title="Enqu\u00eater sur le myst\u00e8re en attente">
            <span class="cta-icon">\ud83d\udd0d</span>
            <span class="cta-text">ENQU\u00caTER</span>
            <span id="inv-lodge-badge" class="cta-badge hidden">0</span>
          </button>
        </div>
        <div class="lodge-section">Mystère du hall — chaque enquête résolue rapporte un indice</div>
        <div id="cl-list"></div>
        <div id="cl-empty" class="lodge-empty hidden">Aucun indice pour l’instant. Résolvez des mystères.</div>
        <button id="btn-reveal-clue" class="ph-spec-btn hidden">🔍 Révéler un indice (Enquêteur niv. 3, 1/jour)</button>
      </div>
      </div>
      <div id="investigation" class="hidden">
        <div class="inv-card">
          <div class="inv-head">
            <h1>🔍 ENQUÊTE</h1>
            <div id="inv-count">Indices : 0/3</div>
            <button id="btn-inv-close" class="inv-x" aria-label="Annuler l'enquête" title="Annuler l'enquête">✕</button>
          </div>
          <p id="inv-briefing"></p>
          <div id="inv-clues"></div>
          <div id="inv-info">Inspectez les indices puis désignez un suspect.</div>
          <div id="inv-note">🔎 Inspectez au moins un indice pour débloquer les suspects.</div>
          <div id="inv-suspects"></div>
        </div>
      </div>
      <div id="gameover" class="hidden">
        <div class="over-card">
          <img id="over-logo" alt="Le Concierge" />
          <div id="over-medal"></div>
          <div id="over-text"></div>
          <div id="over-best"></div>
          <div class="row">
            <button id="btn-restart">Rejouer</button>
            <button id="btn-title">Titre</button>
          </div>
        </div>
      </div>
      <div id="pause-backdrop" class="hidden"></div>
      <div id="pausemenu" class="hidden">
        <h2>Pause</h2>
        <button id="btn-resume">▶ Reprendre</button>
        <button id="btn-settings-pause">⚙ Réglages</button>
        <button id="btn-admin-pause">🛠️ Admin</button>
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
        <div id="set-update" class="set-row hidden"></div>
        <button id="btn-settings-close">Fermer</button>
      </div>
      <div id="admin-backdrop" class="hidden"></div>
      <div id="admin" class="hidden" role="dialog" aria-label="Interface admin">
        <div class="admin-head">
          <h2>🛠️ Admin</h2>
          <span class="admin-pill" id="adm-meta"></span>
          <button id="btn-admin-close" class="sheet-close" aria-label="Fermer l’admin">✕</button>
        </div>
        <div id="admin-tabs">
          <button class="atab" data-tab="planning" aria-label="Planning" title="Planning">📅 Planning</button>
          <button class="atab" data-tab="gauges" aria-label="Jauges" title="Jauges">📊 Jauges</button>
          <button class="atab" data-tab="quests" aria-label="Quêtes" title="Quêtes">📋 Quêtes</button>
          <button class="atab" data-tab="council" aria-label="Conseil syndical" title="Conseil syndical">🏛️ Conseil</button>
          <button class="atab" data-tab="characters" aria-label="Personnages" title="Personnages">👤 Personnages</button>
          <button class="atab" data-tab="misc" aria-label="Autres éléments" title="Autres éléments">🧩 Autres</button>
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
        <button id="btn-planner-close" class="sheet-close" aria-label="Fermer">\u2715</button>
        <div class="lodge-head">
          <h2>\ud83d\udcc5 Planifier</h2>
          <span class="lodge-pill" id="pl-day">\ud83c\udf19 J1</span>
        </div>
        <div id="pl-pick-hint" class="ag-pick-hint hidden"></div>
        <div id="pl-planning" class="planner-body"></div>
      </div>
      <div id="toast" class="hidden" role="status" aria-live="polite"></div>`;
