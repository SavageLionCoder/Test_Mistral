import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { LodgeUpgrades } from '../core/LodgeUpgrades';
import { ScenarioRules } from '../core/ScenarioRules';
import { CONFIG } from '../core/GameConfig';
import { callBridge } from '../ui/UiBridge';
import { sfx, haptic } from '../audio';
import { residentVoteStance } from '../core/AllianceRules';
import type { CouncilProposalData, CouncilView } from '../core/types';

export class CouncilSystem {
  /** Chantier 06 — hook visuel après adoption d'une proposition (cadrage caméra + flash). */
  onAdopted: ((p: CouncilProposalData) => void) | null = null;
  onMeetingDue: (() => void) | null = null;
  /** Appelé quand le conseil vote l'exclusion d'un voisin (aimé à 0). */
  onExclude: ((residentId: string) => void) | null = null;
  private agenda: string[] = [];
  blocBonus: () => number = () => 0;
  /** Chantier 17 — membres du plus grand bloc uni (votes incarnés, injecté depuis AllianceSystem). */
  blocMemberIds: () => string[] = () => [];

  onNewDay(): void {
    const gm = GameManager.instance;
    if (gm.gameOver) return;
    const income = GameRules.councilDailyIncome(gm.councilProposals, gm.council.owned);
    if (income !== 0) {
      gm.applyDeltas(income, 0);
      callBridge('floatText', (income > 0 ? '+' : '') + income + ' F (copro)', income > 0 ? 'pos' : 'neg');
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
    if (gm.council.lastMeetingDay >= gm.day) return false;
    const interval = ScenarioRules.councilEveryDays(gm.scenarioId, CONFIG.councilInterval);
    return (gm.day - Math.max(1, gm.council.lastMeetingDay || 1)) % interval === 0 || GameRules.isCouncilDay(gm.day);
  }

  view(): CouncilView {
    const gm = GameManager.instance;
    const meetingActive = this.isMeetingDue();
    if (meetingActive && this.agenda.length === 0) this.agenda = this.drawAgenda();
    const odds = meetingActive
      ? (() => {
          const chance = Math.max(
            0.05,
            Math.min(0.95, GameRules.councilVoteChance(gm.reputation, this.avgTrust(), this.blocBonus()) + LodgeUpgrades.councilVoteBonus(gm.lodgeUpgrades))
          );
          return {
            total: Math.round(chance * 100),
            rep: Math.round((gm.reputation / 250) * 100),
            trust: Math.round(this.avgTrust() * 12 * 100),
            bloc: Math.round(this.blocBonus() * 6 * 100)
          };
        })()
      : undefined;
    return {
      day: gm.day,
      nextMeetingDay: GameRules.nextCouncilDay(gm.day, ScenarioRules.councilEveryDays(gm.scenarioId, CONFIG.councilInterval)),
      meetingActive,
      odds,
      stances: meetingActive
        ? gm.residents.map((r) => ({ id: r.id, name: r.name, stance: residentVoteStance(r.id, 'rule', gm.getTrust(r.id), this.blocMemberIds()) }))
        : undefined,
      money: gm.money,
      proposals: meetingActive
        ? [
            ...this.agenda
              .map((id) => gm.councilProposals.find((p) => p.id === id))
              .filter((p): p is CouncilProposalData => !!p),
            ...this.exclusionProposals()
          ]
        : [],
      rules: gm.councilProposals.filter((p) => p.kind === 'rule' && gm.council.owned.includes(p.id)),
      improvements: gm.councilProposals.filter(
        (p) => p.kind === 'improvement' && gm.council.owned.includes(p.id)
      )
    };
  }

  /** Propositions d'exclusion automatiques : chaque voisin aimé à 0 passe au vote de la réunion. */
  private exclusionProposals(): CouncilProposalData[] {
    const gm = GameManager.instance;
    return gm.residents
      .filter((r) => gm.getLiked(r.id) <= 0)
      .map((r) => ({
        id: 'exclusion_' + r.id,
        kind: 'rule' as const,
        title: 'Exclure ' + r.name + ' de l\u2019immeuble',
        description: r.name + ' est détesté de tous (amitié à 0) : le conseil vote son exclusion.',
        cost: 0,
        reputation: 0,
        moneyPerDay: 0,
        calm: false,
        trustAll: 0,
        accepted: r.name + ' est exclu par le conseil : il quitte l\u2019immeuble !',
        rejected: 'Le conseil a rejeté l\u2019exclusion de ' + r.name + '.'
      }));
  }

  propose(id: string): void {
    const gm = GameManager.instance;
    if (id.startsWith('exclusion_')) return this.proposeExclusion(id.slice('exclusion_'.length));
    const p = gm.councilProposals.find((x) => x.id === id);
    if (!p || gm.council.owned.includes(id)) return;
    if (p.work && !GameRules.canProposeWork(gm.councilProposals, gm.council.owned, id)) {
      callBridge('toast', 'Travaux en niveaux : votez d\u2019abord le niveau ' + (p.work.level - 1) + ' de cet \u00e9l\u00e9ment.');
      sfx.error();
      return;
    }
    if (p.cost > gm.money) {
      callBridge('toast', 'Fonds insuffisants pour cette proposition.');
      sfx.error();
      return;
    }
    const accepted = Math.random() < GameRules.councilVoteChance(gm.reputation, this.avgTrust(), this.blocBonus()) + LodgeUpgrades.councilVoteBonus(gm.lodgeUpgrades);
    if (accepted) {
      gm.applyDeltas(-p.cost, p.reputation);
      if (p.trustAll !== 0) {
        for (const r of gm.residents) gm.adjustTrust(r.id, p.trustAll);
      }
      if (p.sponsor) gm.adjustLiked(p.sponsor, CONFIG.likedSponsorAccepted);
      gm.council.owned.push(p.id);
      this.onAdopted?.(p);
      if (p.cost > 0) callBridge('floatText', '-' + p.cost + ' F', 'neg');
      if (p.reputation !== 0) {
        callBridge('floatText', (p.reputation > 0 ? '+' : '') + p.reputation + ' rép.', p.reputation > 0 ? 'pos' : 'neg');
      }
      if (p.moneyPerDay > 0) callBridge('floatText', '+' + p.moneyPerDay + ' F/jour', 'pos');
      sfx.success();
      haptic(15);
      callBridge('toast', p.accepted);
    } else {
      gm.applyDeltas(0, -2);
      if (p.sponsor) gm.adjustLiked(p.sponsor, -CONFIG.likedSponsorRejected);
      callBridge('floatText', '-2 rép.', 'neg');
      sfx.error();
      haptic([40, 40]);
      callBridge('toast', p.rejected);
    }
    this.endMeeting();
  }

  /** Vote d'exclusion d'un voisin aimé à 0 : accepté -> il part, rejeté -> sa jauge remonte un peu. */
  private proposeExclusion(residentId: string): void {
    const gm = GameManager.instance;
    const r = gm.residents.find((x) => x.id === residentId);
    if (!r || gm.getLiked(residentId) > 0) return;
    const accepted = Math.random() < GameRules.councilVoteChance(gm.reputation, this.avgTrust(), this.blocBonus()) + LodgeUpgrades.councilVoteBonus(gm.lodgeUpgrades);
    if (accepted) {
      sfx.error();
      callBridge('toast', r.name + ' est exclu par le conseil : il quitte l\u2019immeuble !');
      this.onExclude?.(residentId);
    } else {
      gm.applyDeltas(0, -2);
      gm.adjustLiked(residentId, CONFIG.exclusionRejectedLiked);
      callBridge('floatText', '-2 ⭐', 'neg');
      sfx.error();
      haptic([40, 40]);
      callBridge('toast', 'Le conseil a rejeté l\u2019exclusion de ' + r.name + '.');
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
    const pool = gm.councilProposals.filter(
      (p) => !gm.council.owned.includes(p.id) && GameRules.canProposeWork(gm.councilProposals, gm.council.owned, p.id)
    );
    return [...pool].sort(() => Math.random() - 0.5).slice(0, 3).map((p) => p.id);
  }

  private avgTrust(): number {
    const gm = GameManager.instance;
    if (!gm.residents.length) return 0;
    return gm.residents.reduce((s, r) => s + gm.getTrust(r.id), 0) / gm.residents.length;
  }
}
