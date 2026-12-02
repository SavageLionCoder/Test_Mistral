import { GameManager } from '../core/GameManager';
import { BalanceRules } from '../core/BalanceRules';
import { GameRules } from '../core/GameRules';
import { TimeSystem } from '../core/TimeSystem';
import { CONFIG, SPECIALIST_KIND_META, SPECIALIST_TIER_META } from '../core/GameConfig';
import { decoIcon, slotIcon, specialistKindIcon, specialistTierIcon } from './icons';
import { ScheduleTactics } from '../core/ScheduleTactics';
import type { ScheduledEntry } from '../core/types';
import type { PendingQuest } from '../systems/QuestSystem';
import type { LodgeItem, PlanningDayView, PlanningSlotCellView, ScheduleEntryView, UICallbacks } from './viewModels';

/**
 * Grille de l'emploi du temps (agenda façon Outlook) : colonnes = jours (J..J+2, fenêtre de 3 jours),
 * lignes = créneaux (Matin 4h / Après-midi 4h / Soir 2h), cellules = heures
 * occupées + quêtes planifiées. Le créneau en cours reste planifiable si ses heures restantes suffisent.
 */
export interface PlanningEventBanner {
  title: string;
  requirement: string;
  daysLeft: number;
  ready: boolean;
}

export class PlanningView {
  private pick: PendingQuest | null = null;
  /** Chantier 04 — fourni par main : décrit l'événement annoncé (null si aucun). */
  eventBanner: (() => PlanningEventBanner | null) | null = null;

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

  private pickHours(): number {
    if (!this.pick) return 0;
    return this.pick.selfDone
      ? GameRules.questHours(this.pick.data)
      : GameRules.choiceHours(this.pick.data, this.pick.chosenChoice);
  }

  render(days: PlanningDayView[], overdue: ScheduleEntryView[], progress = 0): void {
    const gm = GameManager.instance;
    const nowHour = TimeSystem.hourAt(progress);
    const box = this.el['ag-planning'];
    box.innerHTML = '';
    const banner = this.eventBanner?.();
    if (banner) {
      const el = document.createElement('div');
      el.className = 'ag-event-banner ' + (banner.ready ? 'ready' : 'todo');
      el.innerHTML =
        (banner.ready ? '✔' : '⚠') +
        ' ⏳ Dans ' + banner.daysLeft + 'j · <b>' + banner.title + '</b> : ' + banner.requirement;
      box.appendChild(el);
    }
    const hint = this.el['ag-pick-hint'];
    if (this.pick) {
      const h = this.pickHours();
      hint.classList.remove('hidden');
      hint.innerHTML = decoIcon('agenda', 'ico-sm') + ' ';
      hint.appendChild(
        document.createTextNode(
          'Touchez un créneau libre pour « ' + this.pick.data.title + ' » (' + h + 'h) :'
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
            '.'
        )
      );
      box.appendChild(late);
    }
    const grid = document.createElement('div');
    grid.className = 'ag-grid' + (this.pick ? ' picking' : '');
    const head = document.createElement('div');
    head.className = 'ag-grid-row ag-grid-head';
    head.appendChild(this.cellEl('div', 'ag-grid-corner', ''));
    for (const d of days) {
      const sub = d.isToday ? 'Auj.' : d.day === gm.day + 1 ? 'Dem.' : '';
      const c = document.createElement('div');
      c.className = 'ag-grid-day' + (d.isToday ? ' today' : '');
      c.dataset.day = String(d.day);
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
    const penalty = slotId === 'matin' && gm.overtimePenaltyDays.includes(day) ? 1 : 0;
    const capacity = (cell?.capacity ?? GameRules.slotCapacity(slotId)) - penalty;
    const used = cell?.used ?? 0;
    const rawRem = cell?.remaining ?? capacity - used;
    const clockRem = nowHour !== null ? BalanceRules.slotClockRemaining(nowHour, slotId) : capacity;
    const effectiveRem = nowHour !== null ? Math.max(0, Math.min(rawRem, clockRem - used)) : rawRem;
    const entries = cell?.entries ?? [];
    const isPast = nowHour !== null && clockRem <= 0;
    const isFull = !isPast && effectiveRem <= 0;
    const baseNeed = this.pick
      ? this.pick.selfDone
        ? GameRules.questHours(this.pick.data)
        : GameRules.choiceHours(this.pick.data, this.pick.chosenChoice)
      : 0;
    const pickFloor = this.pick?.apartment?.floor ?? null;
    const floorOf = (e: ScheduledEntry): number | null =>
      this.getItems().find((it) => it.quest.data.id === e.questId)?.quest.apartment?.floor ?? null;
    const synergy = !!this.pick && ScheduleTactics.hasSlotSynergy(gm.schedule, day, slotId, pickFloor, floorOf);
    const effNeed = ScheduleTactics.applySlotSynergy(baseNeed, synergy).hours;
    const absent = !!this.pick?.apartment?.resident &&
      !ScheduleTactics.canAccessApartmentInSlot(
        this.pick!.apartment!.resident!,
        gm.getTrust(this.pick!.apartment!.resident!.id),
        slotId,
        this.pick.data.urgence ?? 1
      );
    const overtime = !!this.pick && day > gm.day && !isPast && !isFull && !absent &&
      ScheduleTactics.canPlanOvertime(effectiveRem, effNeed);
    const canPick = !!this.pick && day >= gm.day && !isPast && !isFull && !absent && (effectiveRem >= effNeed || overtime);
    const el = document.createElement(canPick ? 'button' : 'div');
    if (canPick) {
      (el as HTMLButtonElement).type = 'button';
      let title = 'Planifier « ' + this.pick!.data.title + ' » le J' + day + ' (' + GameRules.slotDef(slotId).label + ')';
      if (synergy) title += ' · ⚡ Tournée ' + (effNeed < baseNeed ? '(-1h)' : '(+2 F)');
      if (overtime) title += ' · +1h sup → Matin J+1 -1h';
      el.title = title;
      el.onclick = () => this.getCb().onSchedulePick(day, slotId);
    } else if (absent) {
      el.title = 'Absent (confiance 2 requise pour le double des clés)';
    }
    el.className =
      'ag-grid-cell' +
      (cell?.current ? ' current' : '') +
      (isPast ? ' past' : '') +
      (isFull ? ' full' : '') +
      (absent ? ' absent' : '') +
      (overtime && canPick ? ' overtime' : '') +
      (canPick ? ' pickable' : this.pick ? ' disabled' : '');
    el.dataset.day = String(day);
    el.dataset.slot = slotId;
    const hours = document.createElement('div');
    hours.className = 'ag-cell-hours' + (rawRem < 0 ? ' over' : isFull ? ' is-full' : '');
    const inProgressNote = cell?.current && !isPast && clockRem < capacity ? ' · ' + effectiveRem + 'h disp.' : '';
    hours.textContent = used + '/' + capacity + 'h' + (isFull ? ' · complet' : inProgressNote);
    el.appendChild(hours);
    if (cell?.current && nowHour !== null && !isPast && clockRem < capacity) {
      const prog = document.createElement('div');
      prog.className = 'ag-cell-progress';
      const fill = document.createElement('div');
      fill.className = 'ag-cell-progress-fill';
      fill.style.width = Math.round(((capacity - clockRem) / capacity) * 100) + '%';
      prog.appendChild(fill);
      el.appendChild(prog);
      const now = document.createElement('div');
      now.className = 'ag-cell-now';
      now.textContent = 'En cours · reste ' + clockRem + 'h';
      el.appendChild(now);
    }
    if (this.pick && canPick && synergy) {
      const tag = document.createElement('div');
      tag.className = 'ag-cell-tag tag-synergy';
      tag.textContent = effNeed < baseNeed ? '⚡ Tournée (-1h)' : '⚡ Tournée (+2 F)';
      el.appendChild(tag);
    }
    if (this.pick && absent) {
      const tag = document.createElement('div');
      tag.className = 'ag-cell-tag tag-absent';
      tag.textContent = 'Absent · clés requises';
      el.appendChild(tag);
    }
    if (this.pick && overtime && canPick) {
      const tag = document.createElement('div');
      tag.className = 'ag-cell-tag tag-overtime';
      tag.textContent = '+1h sup → Matin J+1 -1h';
      el.appendChild(tag);
    }
    for (const e of entries) el.appendChild(this.renderChip(e));
    return el;
  }

  private renderChip(e: ScheduleEntryView): HTMLElement {
    const cb = this.getCb();
    const pending = this.getItems().find((it) => it.quest.data.id === e.questId)?.quest;
    const chip = document.createElement('div');
    chip.className = 'ag-cell-chip locked' + (e.overdue ? ' overdue' : '');
    const label = document.createElement('button');
    label.type = 'button';
    label.className = 'ag-chip-open';
    label.textContent = e.title + ' · ' + e.hours + 'h';
    label.title =
      (pending ? 'Consulter la fiche (verrouillée) — ' : '') +
      'reçue J' + e.receivedDay +
      (e.daysDelayed > 0 ? ' · retard ' + e.daysDelayed + ' j' : '') +
      (e.repAfterDelay !== null ? ' · bonus rép. ' + e.repAfterDelay : '');
    if (pending) label.onclick = () => cb.onLodgeOpen(pending);
    else label.disabled = true;
    chip.appendChild(label);
    return chip;
  }
}
