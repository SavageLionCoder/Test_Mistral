import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { TimeSystem } from '../core/TimeSystem';
import { CONFIG, SPECIALIST_KIND_META, SPECIALIST_TIER_META } from '../core/GameConfig';
import { decoIcon, slotIcon, specialistKindIcon, specialistTierIcon } from './icons';
import type { PendingQuest } from '../systems/QuestSystem';
import type { LodgeItem, PlanningDayView, PlanningSlotCellView, ScheduleEntryView, UICallbacks } from './viewModels';

/**
 * Grille de l'emploi du temps (agenda façon Outlook) : colonnes = jours (J..J+4),
 * lignes = créneaux (Matin 4h / Après-midi 4h / Soir 2h), cellules = heures
 * occupées + quêtes planifiées. En « mode choix » (après « Planifier… »), les
 * cellules assez grandes deviennent des boutons qui réservent le créneau.
 * Rendu DOM uniquement : toute la logique est dans core/GameRules + systems/ScheduleSystem.
 */
export class PlanningView {
  private pick: PendingQuest | null = null;

  constructor(
    private el: Record<string, HTMLElement>,
    private getCb: () => UICallbacks,
    private getItems: () => LodgeItem[]
  ) {}

  beginPick(p: PendingQuest): void {
    this.pick = p;
  }

  clearPick(): void {
    this.pick = null;
  }

  render(days: PlanningDayView[], overdue: ScheduleEntryView[], progress = 0): void {
    const gm = GameManager.instance;
    const nowHour = TimeSystem.hourAt(progress);
    const box = this.el['ag-planning'];
    box.innerHTML = '';
    const hint = this.el['ag-pick-hint'];
    if (this.pick) {
      const h = GameRules.questHours(this.pick.data);
      const existing = gm.schedule.find((e) => e.questId === this.pick!.data.id);
      const lateNote = existing && existing.day < gm.day ? ' (en retard J' + existing.day + ' -> replanifier)' : '';
      hint.classList.remove('hidden');
      hint.innerHTML = decoIcon('agenda', 'ico-sm') + ' ';
      hint.appendChild(
        document.createTextNode(
          'Touchez un créneau libre ou un jour pour « ' + this.pick.data.title + ' » (' + h + 'h)' + lateNote + ' :'
        )
      );
    } else {
      hint.classList.add('hidden');
    }
    if (overdue.length) {
      const late = document.createElement('div');
      late.className = 'ag-overdue';
      late.innerHTML = decoIcon('clock', 'ico-sm') + ' ';
      late.appendChild(
        document.createTextNode(
          'En retard (' + overdue.length + ') : ' +
            overdue.map((e) => '« ' + e.title + ' » (prévu J' + e.day + ' ' + e.slotLabel + ', -' + e.daysDelayed + ' j de bonus)').join(', ') +
            ' — ouvrez la doléance pour replanifier.'
        )
      );
      box.appendChild(late);
    }
    const grid = document.createElement('div');
    grid.className = 'ag-grid' + (this.pick ? ' picking' : '');
    const head = document.createElement('div');
    head.className = 'ag-grid-row ag-grid-head';
    head.appendChild(this.cellEl('div', 'ag-grid-corner', ''));
    const pickHours = this.pick ? GameRules.questHours(this.pick.data) : 0;
    for (const d of days) {
      // Aujourd'hui, seuls les créneaux encore à venir sont cliquables (la nuit : aucun).
      const dayFits =
        !!this.pick &&
        d.day >= gm.day &&
        d.slots.some((sl) => sl.remaining >= pickHours && (d.day > gm.day || GameRules.slotIsUpcoming(nowHour, sl.id)));
      const sub = d.isToday ? 'Auj.' : d.day === gm.day + 1 ? 'Dem.' : '';
      let c: HTMLElement;
      if (dayFits) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ag-grid-day pickable';
        b.dataset.day = String(d.day);
        b.title = 'Planifier « ' + this.pick!.data.title + ' » le J' + d.day + ' (' + pickHours + 'h, premier créneau disponible)';
        b.onclick = () => this.getCb().onSchedulePick(d.day);
        c = b;
      } else {
        c = document.createElement('div');
        c.className = 'ag-grid-day' + (d.isToday ? ' today' : '') + (this.pick ? ' disabled' : '');
        c.dataset.day = String(d.day);
      }
      const num = document.createElement('span');
      num.className = 'ag-day-num';
      num.textContent = 'J' + d.day;
      c.appendChild(num);
      if (sub) {
        const subEl = document.createElement('span');
        subEl.className = 'ag-day-sub';
        subEl.textContent = sub;
        c.appendChild(subEl);
      }
      for (const s of d.specialists) {
        const chip = document.createElement('span');
        chip.className = 'ag-spec-chip';
        const km = SPECIALIST_KIND_META[s.kind];
        const tm = SPECIALIST_TIER_META[s.tier ?? 'standard'];
        chip.innerHTML = specialistTierIcon(s.tier ?? 'standard') + ' ' + specialistKindIcon(s.kind);
        chip.title = tm.label + ' · ' + km.label + (s.questId ? ' · quête ' + s.questId : '');
        c.appendChild(chip);
      }
      head.appendChild(c);
    }
    grid.appendChild(head);
    for (const slotDef of CONFIG.planningSlots) {
      const row = document.createElement('div');
      row.className = 'ag-grid-row';
      row.dataset.slot = slotDef.id;
      const label = document.createElement('div');
      label.className = 'ag-grid-slot';
      label.innerHTML =
        slotIcon(slotDef.id) + ' ' + slotDef.label + ' ' + slotDef.startHour + 'h–' + (slotDef.startHour + slotDef.hours) + 'h';
      row.appendChild(label);
      for (const d of days) {
        const cell = d.slots.find((s) => s.id === slotDef.id);
        row.appendChild(this.renderCell(d.day, cell, d.day === gm.day ? nowHour : null));
      }
      grid.appendChild(row);
    }
    box.appendChild(grid);
  }

  private cellEl(tag: 'div' | 'button', cls: string, text: string): HTMLElement {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = text;
    return el;
  }

  private renderCell(day: number, cell: PlanningSlotCellView | undefined, nowHour: number | null): HTMLElement {
    const gm = GameManager.instance;
    const slotId = cell?.id ?? CONFIG.planningSlots[0].id;
    const capacity = cell?.capacity ?? GameRules.slotCapacity(slotId);
    const used = cell?.used ?? 0;
    const remaining = cell?.remaining ?? capacity - used;
    const entries = cell?.entries ?? [];
    const isPast = nowHour !== null && GameRules.slotIsPast(nowHour, slotId);
    const need = this.pick ? GameRules.questHours(this.pick.data) : 0;
    const canPick = !!this.pick && day >= gm.day && !isPast && remaining >= need;
    const el = document.createElement(canPick ? 'button' : 'div');
    if (canPick) {
      (el as HTMLButtonElement).type = 'button';
      el.title = 'Planifier « ' + this.pick!.data.title + ' » le J' + day + ' (' + GameRules.slotDef(slotId).label + ')';
      el.onclick = () => this.getCb().onSchedulePick(day, slotId);
    }
    el.className =
      'ag-grid-cell' +
      (cell?.current ? ' current' : '') +
      (isPast ? ' past' : '') +
      (canPick ? ' pickable' : this.pick ? ' disabled' : '') +
      (remaining <= 0 && !cell?.current ? ' full' : '');
    el.dataset.day = String(day);
    el.dataset.slot = slotId;
    const hours = document.createElement('div');
    hours.className = 'ag-cell-hours' + (remaining < 0 ? ' over' : '');
    hours.textContent = used + '/' + capacity + 'h';
    el.appendChild(hours);
    for (const e of entries) el.appendChild(this.renderChip(e));
    return el;
  }

  private renderChip(e: ScheduleEntryView): HTMLElement {
    const cb = this.getCb();
    const pending = this.getItems().find((it) => it.quest.data.id === e.questId)?.quest;
    const chip = document.createElement('div');
    chip.className = 'ag-cell-chip' + (e.overdue ? ' overdue' : '');
    const label = document.createElement('button');
    label.type = 'button';
    label.className = 'ag-chip-open';
    label.textContent = e.title + ' · ' + e.hours + 'h';
    label.title =
      (pending ? 'Ouvrir la fiche — ' : '') +
      'reçue J' + e.receivedDay +
      (e.daysDelayed > 0 ? ' · retard ' + e.daysDelayed + ' j' : '') +
      (e.repAfterDelay !== null ? ' · bonus rép. ' + e.repAfterDelay : '');
    if (pending) label.onclick = () => cb.onLodgeOpen(pending);
    else label.disabled = true;
    chip.appendChild(label);
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'ag-chip-x';
    x.innerHTML = decoIcon('close', 'ico-xs');
    x.title = 'Annuler la planification (retour en file)';
    x.onclick = () => cb.onUnschedule(e.questId);
    chip.appendChild(x);
    return chip;
  }
}
