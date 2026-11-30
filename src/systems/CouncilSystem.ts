import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { callBridge } from '../ui/UiBridge';
import { sfx, haptic } from '../audio';
import type { CouncilProposalData, CouncilView } from '../core/types';

export class CouncilSystem {
  onMeetingDue: (() => void) | null = null;
  private agenda: string[] = [];
  blocBonus: () => number = () => 0;

  onNewDay(): void {
    const gm = GameManager.instance;
    if (gm.gameOver) return;
    const income = GameRules.councilDailyIncome(gm.councilProposals, gm.council.owned);
    if (income > 0) {
      gm.applyDeltas(income, 0);
      callBridge('floatText', '+' + income + ' 💰 (copro)', 'pos');
      gm.save();
    }
    if (this.isMeetingDue()) {
      this.agenda = this.drawAgenda();
      sfx.newQuest();
      gm.emit('council');
      this.onMeetingDue?.();
    }
  }

  isMeetingDue(): boolean {
    const gm = GameManager.instance;
    return GameRules.isCouncilDay(gm.day) && gm.council.lastMeetingDay < gm.day;
  }

  view(): CouncilView {
    const gm = GameManager.instance;
    const meetingActive = this.isMeetingDue();
    if (meetingActive && this.agenda.length === 0) this.agenda = this.drawAgenda();
    return {
      day: gm.day,
      nextMeetingDay: GameRules.nextCouncilDay(gm.day),
      meetingActive,
      money: gm.money,
      proposals: meetingActive
        ? this.agenda
            .map((id) => gm.councilProposals.find((p) => p.id === id))
            .filter((p): p is CouncilProposalData => !!p)
        : [],
      rules: gm.councilProposals.filter((p) => p.kind === 'rule' && gm.council.owned.includes(p.id)),
      improvements: gm.councilProposals.filter(
        (p) => p.kind === 'improvement' && gm.council.owned.includes(p.id)
      )
    };
  }

  propose(id: string): void {
    const gm = GameManager.instance;
    const p = gm.councilProposals.find((x) => x.id === id);
    if (!p || gm.council.owned.includes(id)) return;
    if (p.cost > gm.money) {
      callBridge('toast', 'Fonds insuffisants pour cette proposition.');
      sfx.error();
      return;
    }
    const accepted = Math.random() < GameRules.councilVoteChance(gm.reputation, this.avgTrust(), this.blocBonus());
    if (accepted) {
      gm.applyDeltas(-p.cost, p.reputation);
      if (p.trustAll !== 0) {
        for (const r of gm.residents) gm.adjustTrust(r.id, p.trustAll);
      }
      gm.council.owned.push(p.id);
      if (p.cost > 0) callBridge('floatText', '-' + p.cost + ' 💰', 'neg');
      if (p.reputation !== 0) {
        callBridge('floatText', (p.reputation > 0 ? '+' : '') + p.reputation + ' ⭐', p.reputation > 0 ? 'pos' : 'neg');
      }
      if (p.moneyPerDay > 0) callBridge('floatText', '+' + p.moneyPerDay + ' 💰/jour', 'pos');
      sfx.success();
      haptic(15);
      callBridge('toast', p.accepted);
    } else {
      gm.applyDeltas(0, -2);
      callBridge('floatText', '-2 ⭐', 'neg');
      sfx.error();
      haptic([40, 40]);
      callBridge('toast', p.rejected);
    }
    this.endMeeting();
  }

  endMeeting(): void {
    const gm = GameManager.instance;
    if (this.isMeetingDue()) {
      gm.council.lastMeetingDay = gm.day;
      gm.council.meetingsHeld++;
    }
    this.agenda = [];
    this.syncEscalation();
    gm.save();
    gm.emit('council');
  }

  syncEscalation(): void {
    const gm = GameManager.instance;
    const calm = gm.councilProposals.filter((p) => p.calm && gm.council.owned.includes(p.id)).length;
    gm.escalationFactor = GameRules.escalationFactor(calm);
  }

  private drawAgenda(): string[] {
    const gm = GameManager.instance;
    const pool = gm.councilProposals.filter((p) => !gm.council.owned.includes(p.id));
    return [...pool].sort(() => Math.random() - 0.5).slice(0, 3).map((p) => p.id);
  }

  private avgTrust(): number {
    const gm = GameManager.instance;
    if (!gm.residents.length) return 0;
    return gm.residents.reduce((s, r) => s + gm.getTrust(r.id), 0) / gm.residents.length;
  }
}
