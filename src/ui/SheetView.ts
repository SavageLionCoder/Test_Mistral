import { ArtLoader } from '../utils/ArtLoader';
import { BalanceRules } from '../core/BalanceRules';
import { AllianceRules } from '../core/AllianceRules';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { CONFIG, SPECIALIST_KIND_META } from '../core/GameConfig';
import { LifeRules } from '../core/LifeRules';
import { deadlineLabel } from '../core/DeadlineRules';
import { RelationRules } from '../core/RelationRules';
import { effectiveRiskChance, isChoiceUnlocked } from '../core/ChoiceRules';
import { adjustedHours } from '../core/ProactiveActions';
import { deltaSpan } from './domHelpers';
import { decoIcon } from './icons';
import { GAUGE_ICONS, gaugeFillWidth, isGaugeCritical, questLabel, trustPill } from './ux';
import type { PendingQuest } from '../systems/QuestSystem';
import type { UICallbacks } from './viewModels';

export interface SheetHooks {
  hideLodge: () => void;
  onOpened: () => void;
}

export class SheetView {
  private cb!: UICallbacks;
  private currentPending: PendingQuest | null = null;

  constructor(private el: Record<string, HTMLElement>, private hooks: SheetHooks) {}

  init(cb: UICallbacks): void {
    this.cb = cb;
    (this.el['btn-refuse'] as HTMLButtonElement).onclick = () => {
      if (this.currentPending) this.cb.onRefuse(this.currentPending);
    };
    (this.el['btn-sheet-close'] as HTMLButtonElement).onclick = () => cb.onDismissSheet();
    this.el['sheet-backdrop'].onclick = () => cb.onDismissSheet();
  }

  showSheet(p: PendingQuest, who: string): void {
    this.hooks.hideLodge();
    const q = p.data;
    const gm = GameManager.instance;
    const isCommon = !p.apartment && (q.maintenance !== undefined || !!q.areaId);
    this.el['sh-name'].textContent = who;
    const res = p.apartment?.resident;
    const portraitBox = this.el['sh-portrait'] as HTMLElement;
    portraitBox.style.borderColor = res?.color ?? (isCommon ? '#d4ad52' : '#f4c563');
    portraitBox.style.background = isCommon
      ? 'radial-gradient(circle, #21455c, #0d202e)'
      : 'radial-gradient(circle, #184b42, #0b221f)';
    const pImg = this.el['sh-portrait-img'] as HTMLImageElement;
    pImg.src = isCommon
      ? ArtLoader.base() + 'sprites/marker_' + (q.marker ?? 'facture') + '.png'
      : ArtLoader.base() + 'sprites/portrait_' + (res?.id ?? q.residentId) + '.png';

    const trustEl = this.el['sh-trust'];
    const moraleRow = this.el['sh-morale-fill']?.closest('.gauge-row') as HTMLElement | null;
    const likedRow = this.el['sh-liked-fill']?.closest('.gauge-row') as HTMLElement | null;
    if (isCommon) {
      trustEl.textContent = q.maintenance !== undefined ? 'Entretien de l’immeuble' : 'Intervention conciergerie';
      trustEl.className = 'trust-pill neu';
      moraleRow?.classList.add('hidden');
      likedRow?.classList.add('hidden');
      this.el['sh-life'].textContent = '';
    } else {
      moraleRow?.classList.remove('hidden');
      likedRow?.classList.remove('hidden');
      const trustVal = res ? gm.getTrust(res.id) : 0;
      const pill = trustPill(trustVal);
      trustEl.textContent = pill.stars + pill.label;
      trustEl.className = 'trust-pill ' + pill.cls;
      if (res) {
        const morale = gm.getMorale(res.id);
        const liked = gm.getLiked(res.id);
        this.setGauge('sh-morale', morale, GameRules.moraleLabel(morale));
        this.setGauge('sh-liked', liked, GameRules.likedLabel(liked));
        const life = gm.getResidentLife(res.id);
        const flags: string[] = [];
        if (life.infested) flags.push(decoIcon('bug', 'ico-xs') + ' infesté');
        if (life.shadyVisits > 0) flags.push(decoIcon('shady', 'ico-xs') + ' suspect');
        if (life.warnings > 0) flags.push(decoIcon('alert', 'ico-xs') + ' avert. ×' + life.warnings);
        const occ = res.occupation ? decoIcon('briefcase', 'ico-xs') + ' ' + res.occupation.title + ' · ' : '';
        this.el['sh-life'].innerHTML =
          occ +
          decoIcon('sleep', 'ico-xs') + ' repos ' + Math.round(life.rest) +
          ' · ' + LifeRules.careerLabel(life.career) +
          (flags.length ? ' · ' + flags.join(' · ') : '');
      } else {
        this.el['sh-life'].textContent = '';
      }
    }

    this.currentPending = p;
    const urg = q.urgence ?? 1;
    const status = p.apartment ? gm.getApartmentStatus(p.apartment.index) : 'present';
    const statusLabel: Record<string, string> = { present: 'présent', work: 'au travail', vacation: 'en vacances', vacant: 'à louer' };
    const hours = adjustedHours(q, undefined, gm.skillLevel('bricolage'));
    const schedEntry = gm.schedule.find((e) => e.questId === q.id);
    const isLocked = !!schedEntry;
    const isOverdue = !!schedEntry && schedEntry.day < gm.day;
    const schedSlot = schedEntry ? GameRules.slotDef(schedEntry.slot).label : '';
    const schedBadge = schedEntry
      ? isOverdue
        ? ' · en retard (prévu J' + schedEntry.day + ' ' + schedSlot + ', verrouillée)'
        : ' · planifiée J' + schedEntry.day + ' (' + schedSlot + ', verrouillée)'
      : '';
    const dl = !schedEntry ? deadlineLabel(p, gm.day) : null;
    const dlBadge = dl ? ' · ' + decoIcon('clock', 'ico-xs') + ' ' + dl : '';
    this.el['sh-meta'].innerHTML =
      decoIcon('flame', 'ico-xs').repeat(urg) +
      ' urgence ' +
      urg +
      ' · ' +
      (q.mystery
        ? decoIcon('spark', 'ico-xs') + ' Enquête'
        : decoIcon('clock', 'ico-xs') + ' ' + hours + 'h dans l’emploi du temps') +
      (isCommon ? ' · parties communes' : ' · voisin ' + (statusLabel[status] ?? status)) +
      schedBadge +
      dlBadge;

    this.el['sh-title'].textContent = questLabel(q);
    this.el['sh-desc'].textContent = q.description;
    const loreEl = this.el['sh-lore'];
    loreEl.textContent = res?.lore ?? '';
    loreEl.className = 'lore' + (res?.tone ? ' tone-' + res.tone : '') + (res?.lore ? '' : ' hidden');

    // Chantier 10 — fiche compacte : 3 micro-chips + profil replié par défaut.
    this.setChip('sh-chip-trust', 'Conf.', res ? gm.getTrust(res.id) : 0, res !== null);
    this.setChip('sh-chip-morale', 'Moral', res ? Math.round(gm.getMorale(res.id)) : 0, res !== null);
    this.setChip('sh-chip-liked', 'Amitié', res ? Math.round(gm.getLiked(res.id)) : 0, res !== null);
    this.el['sh-life'].classList.add('hidden');
    loreEl?.classList.add('hidden');
    const profileBtn = this.el['btn-sh-profile'] as HTMLButtonElement | null;
    if (profileBtn) {
      profileBtn.onclick = () => {
        const fold = this.el['sh-life'].classList.toggle('hidden');
        loreEl?.classList.toggle('hidden', fold);
        profileBtn.textContent = fold ? '\u24d8 Profil' : '\u24d8 Masquer';
      };
    }

    const choicesEl = this.el['sh-choices'];
    choicesEl.innerHTML = '';
    const planBtn = this.el['btn-plan'] as HTMLButtonElement;
    const refuseBtn = this.el['btn-refuse'] as HTMLButtonElement;
    const planActions = this.el['sh-plan-actions'];
    planActions.classList.toggle('hidden', q.mystery);
    planBtn.classList.remove('choice-ready');
    // Une quête déjà planifiée ne peut plus être refusée ni supprimée.
    refuseBtn.classList.toggle('hidden', isLocked);
    refuseBtn.disabled = isLocked;

    const selectedHours = (val: string | null): number => {
      if (!val || val === '__selfdone__') return hours;
      if (val === '__specialist__') return 0;
      if (val === '__compromise__') return 1;
      return adjustedHours(q, q.choices[Number(val)], gm.skillLevel('bricolage'));
    };

    const initialVal = schedEntry
      ? schedEntry.selfDone
        ? '__selfdone__'
        : schedEntry.choiceIndex !== undefined && q.choices[schedEntry.choiceIndex]
          ? String(schedEntry.choiceIndex)
          : null
      : null;

    const syncPlanLabel = (val: string | null = initialVal) => {
      const h = selectedHours(val);
      if (schedEntry) {
        planBtn.innerHTML = decoIcon('agenda', 'ico-sm') + ' Planifiée (J' + schedEntry.day + ' · ' + schedSlot + ') · verrouillée';
        planBtn.title = 'Quête déjà planifiée : ni modifiable ni supprimable.';
      } else if (val === '__specialist__' && q.specialist) {
        const specMeta = SPECIALIST_KIND_META[q.specialist];
        const cost = GameRules.specialistTierCost('standard');
        planBtn.innerHTML = decoIcon('phone', 'ico-sm') + ' Appeler ' + specMeta.label + ' (−' + cost + ' F · 0h)';
        planBtn.title = 'Déléguer au spécialiste (0h de votre emploi du temps, sans risque de récidive).';
      } else if (h === 0) {
        planBtn.innerHTML = decoIcon('check', 'ico-sm') + ' Valider cette décision';
        planBtn.title = 'Résolution immédiate (0h dans l’emploi du temps).';
      } else {
        planBtn.innerHTML = decoIcon('agenda', 'ico-sm') + ' Planifier dans l’agenda (' + h + 'h)';
        planBtn.title = 'Choisir un créneau libre dans l’agenda : bonus de vitesse +' + (CONFIG.speedBonusByDelay[0] ?? 1) + ' le jour même.';
      }
    };
    syncPlanLabel();

    const addChoiceOption = (value: string, labelText: string, extraNode: HTMLElement | null, disabled = false, badge?: HTMLElement) => {
      const optLocked = isLocked || disabled;
      const lab = document.createElement('label');
      lab.className = 'choice' + (value === initialVal ? ' selected' : '') + (optLocked ? ' locked' : '');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'sh-choice';
      radio.value = value;
      radio.checked = value === initialVal;
      radio.disabled = optLocked;
      radio.className = 'choice-radio';
      if (!optLocked) {
        radio.onchange = () => {
          for (const el of Array.from(choicesEl.querySelectorAll('.choice'))) el.classList.remove('selected');
          lab.classList.add('selected');
          syncPlanLabel(value);
          planBtn.disabled = false;
          planBtn.classList.add('choice-ready');
        };
      }
      const label = document.createElement('div');
      label.className = 'choice-label';
      label.textContent = labelText;
      lab.append(radio, label);
      if (badge) label.appendChild(badge);
      if (extraNode) lab.appendChild(extraNode);
      choicesEl.appendChild(lab);
    };

    const bricoDiscount = (q.xpTrack ?? 'bricolage') === 'bricolage' && gm.skillLevel('bricolage') >= 1;
    const invRes = q.involves ? gm.residents.find((r) => r.id === q.involves) : null;
    const shortName = (n: string) => n.split(' ').slice(0, 2).join(' ');
    const resTrust = res ? gm.getTrust(res.id) : 0;

    const activeBonuses: string[] = [];
    if (gm.specialistDiscountUntilDay >= gm.day && gm.specialistDiscountUntilDay > 0) activeBonuses.push('-30 % devis négocié');
    if (gm.skillLevel('bricolage') >= 2 && (q.xpTrack ?? 'bricolage') === 'bricolage' && hours >= 2) activeBonuses.push('-1h Bricoleur niv. 2');
    if (activeBonuses.length) {
      const bonus = document.createElement('div');
      bonus.className = 'active-bonus';
      bonus.textContent = activeBonuses.join(' · ');
      this.el['sh-meta'].appendChild(bonus);
    }
    // Chantier 17 — étiquette de relation quand une quête implique deux voisins.
    if (invRes && res) {
      const aff = GameRules.baseAffinity(res, invRes, gm.building?.columns || 2) + AllianceRules.pairScore(gm.alliances, res.id, invRes.id);
      const rel = document.createElement('div');
      rel.className = 'relation-chip ' + (aff <= -1 ? 'rival' : aff >= 1 ? 'ally' : '');
      rel.textContent =
        'Relation : ' +
        (aff <= -1 ? 'Rivaux (' + aff + ')' : aff >= 1 ? 'Amis (+' + aff + ')' + ((q.urgence ?? 1) >= 3 ? ' — tension inhabituelle' : '') : 'Neutre (0)');
      this.el['sh-meta'].appendChild(rel);
    }
    const calmBtn = this.el['btn-calm'] as HTMLButtonElement | null;
    if (calmBtn) {
      const canCalm = gm.skillLevel('mediation') >= 3 && gm.freeCalmUsedDay !== gm.day &&
        ((p.apartment?.criticality ?? p.criticality ?? 0) > 0 || (q.urgence ?? 1) >= 2);
      calmBtn.classList.toggle('hidden', !canCalm);
      calmBtn.disabled = !canCalm;
      calmBtn.title = 'Médiateur niv. 3 : remettre la pression à 0 sans résoudre (1×/jour).';
      calmBtn.onclick = () => { if (canCalm) this.cb.onCalm?.(p); };
    }
    if (!q.mystery) {
      q.choices.forEach((c, i) => {
        const deltas = document.createElement('div');
        deltas.className = 'delta-line';
        // Chantier 01 — pastilles d'impact par voisin (diplomatie visible avant de valider).
        for (const d of RelationRules.resolveChoiceRelations(q, c, gm.residents.length ? gm.residents : gm.allResidents, p.apartment ? { floor: p.apartment.floor, resident: res ?? null, columns: gm.building?.columns ?? 2 } : null)) {
          const pill = document.createElement('span');
          pill.className = 'rel-pill ' + (d.trust + d.liked >= 0 ? 'pos' : 'neg');
          pill.textContent = RelationRules.pillLabel(d);
          deltas.appendChild(pill);
        }
        if (c.cleanliness) {
          const clean = document.createElement('span');
          clean.className = 'rel-pill ' + (c.cleanliness > 0 ? 'pos' : 'neg');
          clean.textContent = 'Propreté ' + (c.cleanliness > 0 ? '+' : '') + c.cleanliness;
          deltas.appendChild(clean);
        }
        const effMoney = c.money < 0 && bricoDiscount ? c.money + 1 : c.money;
        const reward = BalanceRules.taskRewardMoney(q, c, { daysDelayed: 0, trust: resTrust, selfDone: false });
        deltas.appendChild(deltaSpan(effMoney, GAUGE_ICONS['g-money'], false));
        if (reward > 0) {
          const rTag = document.createElement('span');
          rTag.className = 'delta pos';
          rTag.textContent = '+' + reward + ' F résidence';
          deltas.appendChild(rTag);
        }
        deltas.appendChild(deltaSpan(c.reputation, GAUGE_ICONS['g-rep'], false));
        const ch = GameRules.choiceHours(q, c);
        if (ch === 0 && hours > 0) {
          const tag = document.createElement('span');
          tag.className = 'delta pa';
          tag.textContent = '0h · immédiat';
          deltas.appendChild(tag);
        } else if (ch !== hours && ch > 0) {
          const tag = document.createElement('span');
          tag.className = 'delta pa';
          tag.textContent = ch + 'h (rapide)';
          deltas.appendChild(tag);
        }
        if (invRes && c.reputation !== 0) {
          const dip = document.createElement('span');
          dip.className = 'delta dip';
          dip.textContent = c.reputation > 0
            ? shortName(who) + ' + · ' + shortName(invRes.name) + ' −'
            : shortName(who) + ' − · ' + shortName(invRes.name) + ' +';
          deltas.appendChild(dip);
        }
        // Chantier 13 — choix bonus débloqués (badge doré) / verrouillés (prérequis affiché) / risques (probabilité).
        let badge: HTMLElement | undefined;
        if (c.requiresSkill || c.requiresUpgrade) {
          badge = document.createElement('span');
          badge.className = 'choice-badge' + (isChoiceUnlocked(c, gm) ? ' bonus' : ' locked');
          badge.textContent = c.requiresSkill
            ? '🔧 ' + (c.requiresSkill.track === 'bricolage' ? 'Bricoleur' : c.requiresSkill.track === 'mediation' ? 'Médiateur' : 'Enquêteur') + ' niv. ' + c.requiresSkill.level
            : '🗝️ ' + c.requiresUpgrade;
        }
        if (c.risk) {
          const pct = Math.round(effectiveRiskChance(c.risk, resTrust, gm.skillLevel('bricolage')) * 100);
          const riskTag = document.createElement('span');
          riskTag.className = 'delta pa';
          riskTag.textContent = '🎲 ' + pct + ' % succès / échec : ' + c.risk.failReputation + ' rép.';
          deltas.appendChild(riskTag);
        }
        const bonusLocked = !!(c.requiresSkill || c.requiresUpgrade) && !isChoiceUnlocked(c, gm);
        addChoiceOption(String(i), c.label, deltas, bonusLocked, badge);
      });
      // Chantier 05 — Médiateur niv. 2 : compromis diplomatique exclusif sur les disputes.
      if (q.involves && gm.skillLevel('mediation') >= 2 && !schedEntry) {
        const deltas = document.createElement('div');
        deltas.className = 'delta-line';
        const dip = document.createElement('span');
        dip.className = 'rel-pill pos';
        const invRes2 = gm.residents.find((r) => r.id === q.involves) ?? gm.allResidents.find((r) => r.id === q.involves);
        dip.textContent = (res?.name ?? 'Demandeur') + ' +1 · ' + (invRes2?.name ?? q.involves) + ' +1';
        deltas.appendChild(dip);
        addChoiceOption('__compromise__', 'Compromis diplomatique (1h)', deltas);
      }
      if (q.specialist) {
        const specMeta = SPECIALIST_KIND_META[q.specialist];
        const specCost = GameRules.specialistTierCost('standard');
        const alreadySpec = gm.specialists.some((s) => s.kind === q.specialist);
        const specDeltas = document.createElement('div');
        specDeltas.className = 'delta-line';
        specDeltas.appendChild(deltaSpan(-specCost, GAUGE_ICONS['g-money'], false));
        const zTag = document.createElement('span');
        zTag.className = 'delta pos';
        zTag.textContent = '0h d’agenda · sans récidive';
        specDeltas.appendChild(zTag);
        addChoiceOption(
          '__specialist__',
          'Confier au ' + specMeta.label + ' (Standard)' + (alreadySpec ? ' — déjà prévu' : ''),
          specDeltas,
          alreadySpec || gm.money < specCost
        );

        const penaltyPct = Math.round((1 - CONFIG.selfDoneSatisfactionFactor) * 100);
        const relapsePct = Math.round(BalanceRules.selfDoneRelapseChance(gm.skillLevel('bricolage')) * 100);
        const deltas = document.createElement('div');
        deltas.className = 'delta-line';
        const tag = document.createElement('span');
        tag.className = 'delta pa';
        tag.innerHTML =
          decoIcon('wrench', 'ico-xs') + ' ' + hours + 'h · -' + penaltyPct + ' % réputation' +
          (relapsePct > 0 ? ' · récidive ' + relapsePct + ' %' : '');
        deltas.appendChild(tag);
        addChoiceOption('__selfdone__', 'Le faire moi-même', deltas);
      }
    }

    const hasChoices = !q.mystery && q.choices.length > 0;
    planBtn.disabled = isLocked || hasChoices;

    planBtn.onclick = () => {
      if (isLocked) return;
      const sel = choicesEl.querySelector('input[name="sh-choice"]:checked') as HTMLInputElement | null;
      if (hasChoices && !sel) return;
      if (sel?.value === '__specialist__' && q.specialist) {
        this.cb.onCallSpecialist(q.specialist, 'standard', q.id);
        this.cb.onDismissSheet();
        return;
      }
      if (sel?.value === '__selfdone__') {
        if (hours === 0) {
          this.cb.onSelfDone(p);
        } else {
          p.selfDone = true;
          p.chosenChoice = GameRules.bestChoice(q.choices);
          this.cb.onPlan(p);
        }
        return;
      }
      if (sel?.value === '__compromise__') {
        p.selfDone = false;
        p.chosenChoice = {
          label: 'Compromis diplomatique',
          money: 0,
          reputation: 1,
          result: 'Un compromis élégant satisfait les deux parties.',
          hours: 1,
          relations: [
            { target: 'caller', trust: 1 },
            { target: 'involves', trust: 1 }
          ]
        };
        this.cb.onPlan(p);
        return;
      }
      const chosen = sel ? q.choices[Number(sel.value)] : undefined;
      const ch = GameRules.choiceHours(q, chosen);
      if (chosen && ch === 0) {
        this.cb.onChoice(p, chosen);
        return;
      }
      p.selfDone = false;
      p.chosenChoice = chosen;
      this.cb.onPlan(p);
    };

    const invBtn = this.el['btn-investigate'] as HTMLButtonElement;
    invBtn.classList.toggle('hidden', !q.mystery);
    invBtn.onclick = () => this.cb.onInvestigate(p);
    this.el['sheet-backdrop'].classList.remove('hidden');
    this.el['sheet'].classList.remove('hidden');
    this.hooks.onOpened();
  }

  private setChip(id: string, label: string, v: number, visible: boolean): void {
    const chip = this.el[id] as HTMLElement | null;
    if (!chip) return;
    chip.textContent = label + ' ' + v;
    chip.classList.toggle('hidden', !visible);
  }

  private setGauge(prefix: string, v: number, label: string): void {
    const fill = this.el[prefix + '-fill'] as HTMLElement;
    const val = this.el[prefix + '-val'] as HTMLElement;
    fill.style.width = gaugeFillWidth(v) + '%';
    fill.classList.toggle('low', isGaugeCritical(v));
    val.textContent = Math.round(v) + ' \u00b7 ' + label;
  }

  hideSheet(): void {
    this.el['sheet'].classList.add('hidden');
    this.el['sheet-backdrop'].classList.add('hidden');
  }
}
