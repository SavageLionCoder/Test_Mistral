import { ArtLoader } from '../utils/ArtLoader';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { CONFIG } from '../core/GameConfig';
import { LifeRules } from '../core/LifeRules';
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
    this.el['sh-name'].textContent = who;
    const res = p.apartment?.resident;
    const portraitBox = this.el['sh-portrait'] as HTMLElement;
    portraitBox.style.borderColor = res?.color ?? '#f4c563';
    portraitBox.style.background = 'radial-gradient(circle, #184b42, #0b221f)';
    const pImg = this.el['sh-portrait-img'] as HTMLImageElement;
    pImg.src = ArtLoader.base() + 'sprites/portrait_' + (res?.id ?? q.residentId) + '.png';

    const trustVal = res ? gm.getTrust(res.id) : 0;
    const trustEl = this.el['sh-trust'];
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

    this.currentPending = p;
    const urg = q.urgence ?? 1;
    const status = p.apartment ? gm.getApartmentStatus(p.apartment.index) : 'present';
    const statusLabel: Record<string, string> = { present: 'présent', work: 'au travail', vacation: 'en vacances', vacant: 'à louer' };
    const hours = GameRules.questHours(q);
    const schedEntry = gm.schedule.find((e) => e.questId === q.id);
    const isOverdue = !!schedEntry && schedEntry.day < gm.day;
    const schedSlot = schedEntry ? GameRules.slotDef(schedEntry.slot).label : '';
    const schedBadge = schedEntry
      ? isOverdue
        ? ' · en retard (prévu J' + schedEntry.day + ' ' + schedSlot + ')'
        : ' · planifiée J' + schedEntry.day + ' (' + schedSlot + ')'
      : '';
    this.el['sh-meta'].innerHTML =
      decoIcon('flame', 'ico-xs').repeat(urg) +
      ' urgence ' +
      urg +
      ' · ' +
      (q.mystery
        ? decoIcon('spark', 'ico-xs') + ' Enquête'
        : decoIcon('clock', 'ico-xs') + ' ' + hours + 'h dans l’emploi du temps') +
      ' · voisin ' +
      (statusLabel[status] ?? status) +
      schedBadge;

    this.el['sh-title'].textContent = questLabel(q);
    this.el['sh-desc'].textContent = q.description;
    const loreEl = this.el['sh-lore'];
    loreEl.textContent = res?.lore ?? '';
    loreEl.className = 'lore' + (res?.tone ? ' tone-' + res.tone : '') + (res?.lore ? '' : ' hidden');

    const choicesEl = this.el['sh-choices'];
    choicesEl.innerHTML = '';
    const planBtn = this.el['btn-plan'] as HTMLButtonElement;
    const planActions = this.el['sh-plan-actions'];
    planActions.classList.toggle('hidden', q.mystery);
    planBtn.classList.remove('choice-ready');

    const selectedHours = (val: string | null): number => {
      if (!val || val === '__selfdone__') return hours;
      return GameRules.choiceHours(q, q.choices[Number(val)]);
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
      if (isOverdue) {
        planBtn.innerHTML = decoIcon('agenda', 'ico-sm') + ' Replanifier dans l’agenda (' + h + 'h)';
        planBtn.title = 'Créneau J' + schedEntry!.day + ' dépassé : choisissez un nouveau créneau libre dans l’agenda.';
      } else if (schedEntry) {
        if (val !== null && val !== initialVal) {
          planBtn.innerHTML = decoIcon('check', 'ico-sm') + ' Enregistrer ce choix (J' + schedEntry.day + ' · ' + schedSlot + ')';
          planBtn.title = 'Mettre à jour le choix enregistré sans changer le créneau.';
        } else {
          planBtn.innerHTML = decoIcon('agenda', 'ico-sm') + ' Planifiée (J' + schedEntry.day + ' · ' + schedSlot + ')';
          planBtn.title = 'Déjà planifiée : changez d’option ci-dessus ou gérez le créneau depuis l’onglet Agenda.';
        }
      } else if (h === 0) {
        planBtn.innerHTML = decoIcon('check', 'ico-sm') + ' Valider cette décision';
        planBtn.title = 'Résolution immédiate (0h dans l’emploi du temps).';
      } else {
        planBtn.innerHTML = decoIcon('agenda', 'ico-sm') + ' Planifier dans l’agenda (' + h + 'h)';
        planBtn.title = 'Choisir un créneau libre dans l’agenda : bonus de vitesse +' + (CONFIG.speedBonusByDelay[0] ?? 1) + ' le jour même.';
      }
    };
    syncPlanLabel();

    const addChoiceOption = (value: string, labelText: string, extraNode: HTMLElement | null) => {
      const lab = document.createElement('label');
      lab.className = 'choice' + (value === initialVal ? ' selected' : '');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'sh-choice';
      radio.value = value;
      radio.checked = value === initialVal;
      radio.className = 'choice-radio';
      radio.onchange = () => {
        for (const el of Array.from(choicesEl.querySelectorAll('.choice'))) el.classList.remove('selected');
        lab.classList.add('selected');
        syncPlanLabel(value);
        if (!schedEntry || isOverdue) {
          planBtn.disabled = false;
          planBtn.classList.add('choice-ready');
        } else {
          const changed = value !== initialVal;
          planBtn.disabled = !changed;
          planBtn.classList.toggle('choice-ready', changed);
        }
      };
      const label = document.createElement('div');
      label.className = 'choice-label';
      label.textContent = labelText;
      lab.append(radio, label);
      if (extraNode) lab.appendChild(extraNode);
      choicesEl.appendChild(lab);
    };

    const bricoDiscount = (q.xpTrack ?? 'bricolage') === 'bricolage' && gm.skillLevel('bricolage') >= 1;
    const invRes = q.involves ? gm.residents.find((r) => r.id === q.involves) : null;
    const shortName = (n: string) => n.split(' ').slice(0, 2).join(' ');

    if (!q.mystery) {
      q.choices.forEach((c, i) => {
        const deltas = document.createElement('div');
        deltas.className = 'delta-line';
        const effMoney = c.money < 0 && bricoDiscount ? c.money + 1 : c.money;
        deltas.appendChild(deltaSpan(effMoney, GAUGE_ICONS['g-money'], false));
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
        addChoiceOption(String(i), c.label, deltas);
      });
      if (q.specialist) {
        const penaltyPct = Math.round((1 - CONFIG.selfDoneSatisfactionFactor) * 100);
        const deltas = document.createElement('div');
        deltas.className = 'delta-line';
        const tag = document.createElement('span');
        tag.className = 'delta pa';
        tag.innerHTML = decoIcon('wrench', 'ico-xs') + ' ' + hours + 'h · -' + penaltyPct + ' % réputation';
        deltas.appendChild(tag);
        addChoiceOption('__selfdone__', 'Le faire moi-même', deltas);
      }
    }

    const hasChoices = !q.mystery && q.choices.length > 0;
    if (schedEntry && !isOverdue) {
      planBtn.disabled = true;
    } else {
      planBtn.disabled = hasChoices && !initialVal;
      if (initialVal && isOverdue) planBtn.classList.add('choice-ready');
    }

    planBtn.onclick = () => {
      const sel = choicesEl.querySelector('input[name="sh-choice"]:checked') as HTMLInputElement | null;
      if (hasChoices && !sel) return;
      if (schedEntry && !isOverdue && sel) {
        if (sel.value === '__selfdone__') {
          const best = GameRules.bestChoice(q.choices);
          p.selfDone = true;
          p.chosenChoice = best;
          schedEntry.selfDone = true;
          schedEntry.choiceIndex = q.choices.indexOf(best);
        } else {
          const idx = Number(sel.value);
          p.selfDone = false;
          p.chosenChoice = q.choices[idx];
          delete schedEntry.selfDone;
          schedEntry.choiceIndex = idx;
        }
        gm.emit('schedule');
        gm.save();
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
