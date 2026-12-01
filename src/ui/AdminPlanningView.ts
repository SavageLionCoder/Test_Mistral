import { SPECIALIST_KIND_META } from '../core/GameConfig';
import { decoIcon, slotIcon, specialistKindIcon, specialistTierIcon } from './icons';
import type { AdminPlanningEntryRow } from '../core/AdminPlanning';
import type { AdminViewModel } from '../core/AdminStats';

/** Onglet admin Planning : grille jours × créneaux de l'agenda (sous-vue d'AdminView). */
export class AdminPlanningView {
  constructor(private el: Record<string, HTMLElement>) {}

  private section(title: string): HTMLElement {
    const h = document.createElement('div');
    h.className = 'adm-section';
    h.textContent = title;
    return h;
  }

  render(vm: AdminViewModel): void {
    const pane = this.el['adm-planning'];
    pane.innerHTML = '';
    const p = vm.planning;
    pane.appendChild(this.section(
      'Emploi du temps — ' + p.slots.map((s) => s.label + ' ' + s.startHour + 'h–' + (s.startHour + s.hours) + 'h (' + s.hours + 'h)').join(' · ') +
      ' · bonus de vitesse +3 (jour même) / +2 (J+1) / +1 (J+2) / 0 ensuite selon le retard'
    ));
    if (p.overdue.length) {
      const warn = document.createElement('div');
      warn.className = 'adm-council-summary due';
      warn.innerHTML = decoIcon('clock', 'ico-xs') + ' ';
      warn.appendChild(
        document.createTextNode('En retard (' + p.overdue.length + ') : ' + p.overdue.map((e) => this.entryText(e)).join(' ; '))
      );
      pane.appendChild(warn);
    }
    const grid = document.createElement('div');
    grid.className = 'adm-grid';
    const head = document.createElement('div');
    head.className = 'adm-grid-row adm-grid-head';
    const corner = document.createElement('div');
    corner.className = 'adm-grid-corner';
    head.appendChild(corner);
    for (const d of p.days) {
      const c = document.createElement('div');
      c.className = 'adm-grid-day' + (d.isToday ? ' today' : '');
      const sub = d.isToday ? ' Auj.' : d.day === vm.meta.day + 1 ? ' Dem.' : '';
      c.textContent = 'J' + d.day + sub;
      for (const s of d.specialists) {
        const chip = document.createElement('span');
        chip.className = 'adm-spec-chip';
        chip.innerHTML = specialistTierIcon(s.tier ?? 'standard') + ' ' + specialistKindIcon(s.kind);
        chip.title = 'Intervention J' + d.day + ' · ' + SPECIALIST_KIND_META[s.kind].label;
        c.appendChild(chip);
      }
      head.appendChild(c);
    }
    grid.appendChild(head);
    for (const slot of p.slots) {
      const row = document.createElement('div');
      row.className = 'adm-grid-row';
      row.dataset.slot = slot.id;
      const label = document.createElement('div');
      label.className = 'adm-grid-slot';
      label.innerHTML = slotIcon(slot.id) + ' ' + slot.label + ' ' + slot.startHour + 'h–' + (slot.startHour + slot.hours) + 'h';
      row.appendChild(label);
      for (const d of p.days) {
        const cellDef = d.slots.find((s) => s.id === slot.id);
        row.appendChild(this.planningCell(cellDef?.used ?? 0, cellDef?.capacity ?? slot.hours, cellDef?.entries ?? []));
      }
      grid.appendChild(row);
    }
    pane.appendChild(grid);
  }

  private planningCell(used: number, capacity: number, entries: AdminPlanningEntryRow[]): HTMLElement {
    const cell = document.createElement('div');
    cell.className = 'adm-grid-cell' + (used >= capacity ? ' full' : '');
    const hours = document.createElement('div');
    hours.className = 'adm-cell-hours';
    hours.textContent = used + '/' + capacity + 'h';
    cell.appendChild(hours);
    for (const e of entries) {
      const chip = document.createElement('div');
      chip.className = 'adm-grid-chip' + (e.overdue ? ' overdue' : '');
      chip.textContent = this.entryText(e);
      cell.appendChild(chip);
    }
    return cell;
  }

  private entryText(e: AdminPlanningEntryRow): string {
    return (
      e.title + ' · ' + e.who + ' · ' + e.hours + 'h · J' + e.day + ' ' + e.slotLabel +
      (e.overdue ? ' · EN RETARD ' + e.daysDelayed + ' j' : '') +
      (e.repAfterDelay !== null ? ' · ⭑ ' + e.repAfterDelay : '')
    );
  }

}
