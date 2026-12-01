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
    (this.el['btn-postpone'] as HTMLButtonElement).onclick = () => {
      if (this.currentPending) this.cb.onPostpone(this.currentPending);
    };
    (this.el['btn-plan'] as HTMLButtonElement).onclick = () => {
      if (this.currentPending) this.cb.onPlan(this.currentPending);
    };
    (this.el['btn-selfdone'] as HTMLButtonElement).onclick = () => {
      if (this.currentPending) this.cb.onSelfDone(this.currentPending);
    };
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
    portraitBox.style.background = `radial-gradient(circle at 35% 30%, #fff7e0, ${res?.color ?? '#d9c9a8'}55)`;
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
    const questCost = GameRules.questApCost(q);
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
        ? decoIcon('spark', 'ico-xs') + ' ' + questCost + ' PA (enquête)'
        : decoIcon('clock', 'ico-xs') + ' ' + hours + 'h dans l’emploi du temps') +
      ' · voisin ' +
      (statusLabel[status] ?? status) +
      schedBadge;
    const postponeBtn = this.el['btn-postpone'] as HTMLButtonElement;
    postponeBtn.classList.remove('hidden');
    const isMaintenance = q.maintenance !== undefined;
    const canPostpone = isMaintenance || GameRules.canPostpone(trustVal) || gm.skillLevel('mediation') >= 3;
    postponeBtn.disabled = !canPostpone || !!p.postponed;
    postponeBtn.title = p.postponed
      ? 'Déjà reportée'
      : canPostpone
        ? isMaintenance
          ? 'Reporter la tâche d’entretien au lendemain'
          : 'Reporter la quête au lendemain (la confiance du voisin le permet)'
        : 'Impossible sans la confiance du voisin (≥ 1 ★) — ou Médiateur niv. 3';

    const planBtn = this.el['btn-plan'] as HTMLButtonElement;
    if (isOverdue) {
      planBtn.disabled = false;
      planBtn.innerHTML = decoIcon('agenda', 'ico-sm') + ' Replanifier dans l’agenda (' + hours + 'h)';
      planBtn.title = 'Créneau J' + schedEntry!.day + ' dépassé : choisissez un nouveau créneau libre dans l’agenda.';
    } else if (schedEntry) {
      planBtn.disabled = true;
      planBtn.innerHTML = decoIcon('agenda', 'ico-sm') + ' Planifiée (J' + schedEntry.day + ' · ' + schedSlot + ')';
      planBtn.title = 'Déjà planifiée : gérez ou annulez le créneau depuis l’onglet Agenda.';
    } else {
      planBtn.disabled = false;
      planBtn.innerHTML = decoIcon('agenda', 'ico-sm') + ' Planifier dans l’agenda (' + hours + 'h)';
      planBtn.title = 'Placer la quête le J choisi (premier créneau disponible) : bonus de vitesse +3 le jour même, +2 à J+1, +1 à J+2, 0 ensuite.';
    }
    const selfBtn = this.el['btn-selfdone'] as HTMLButtonElement;
    const canSelf = !!q.specialist && !q.mystery;
    selfBtn.classList.toggle('hidden', !canSelf);
    if (canSelf) {
      selfBtn.innerHTML = decoIcon('wrench', 'ico-sm') + ' Le faire moi-même (' + hours + 'h · rép. ×' + CONFIG.selfDoneSatisfactionFactor + ')';
      selfBtn.title = 'Tâche d’artisan faite par vous : occupe ' + hours + 'h dans l’emploi du temps, satisfaction réduite (bonus ×' + CONFIG.selfDoneSatisfactionFactor + '). Alternative : appeler un spécialiste depuis l’onglet Standard.';
    }
    this.el['sh-title'].textContent = questLabel(q);
    this.el['sh-desc'].textContent = q.description;
    const loreEl = this.el['sh-lore'];
    loreEl.textContent = res?.lore ?? '';
    loreEl.className = 'lore' + (res?.tone ? ' tone-' + res.tone : '') + (res?.lore ? '' : ' hidden');
    const choicesEl = this.el['sh-choices'];
    choicesEl.innerHTML = '';
    const validateBtn = this.el['btn-validate'] as HTMLButtonElement;
    q.choices.forEach((c, i) => {
      if (q.mystery) return;
      const lab = document.createElement('label');
      lab.className = 'choice';
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'sh-choice';
      radio.value = String(i);
      radio.className = 'choice-radio';
      radio.onchange = () => {
        for (const el of Array.from(choicesEl.querySelectorAll('.choice'))) el.classList.remove('selected');
        lab.classList.add('selected');
        validateBtn.disabled = false;
      };
      const label = document.createElement('div');
      label.className = 'choice-label';
      label.textContent = c.label;
      const deltas = document.createElement('div');
      deltas.className = 'delta-line';
      deltas.appendChild(deltaSpan(c.money, GAUGE_ICONS['g-money'], false));
      deltas.appendChild(deltaSpan(c.reputation, GAUGE_ICONS['g-rep'], false));
      lab.append(radio, label, deltas);
      choicesEl.appendChild(lab);
    });
    const hasChoices = !q.mystery && q.choices.length > 0;
    validateBtn.classList.toggle('hidden', !hasChoices);
    validateBtn.disabled = true;
    validateBtn.onclick = () => {
      const sel = choicesEl.querySelector('input[name="sh-choice"]:checked') as HTMLInputElement | null;
      if (sel) this.cb.onChoice(p, q.choices[Number(sel.value)]);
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
