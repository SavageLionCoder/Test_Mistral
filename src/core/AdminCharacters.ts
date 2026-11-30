import { CONFIG } from './GameConfig';
import { GameRules } from './GameRules';
import { LifeRules } from './LifeRules';
import type { AdminData, AdminSnapshot } from './AdminStats';
import type { ApartmentStatus, QuestData, ResidentData } from './types';

/**
 * Visualisateur de personnages (onglet admin « Personnages ») : une fiche par personnage
 * connu (résidents installés + candidats du pool), avec toutes les infos relatives et
 * s'il habite ou non l'immeuble. Logique PURE (core/) : testable en Node, aucun DOM.
 * L'UI (`ui/AdminView.ts`) ne fait qu'afficher ce modèle.
 */

/** Quête liée à un personnage (quête personnelle, ou quête d’un autre voisin qui l’implique). */
export interface AdminCharacterQuestRow {
  id: string;
  title: string;
  /** true si c’est une quête personnelle du personnage */
  own: boolean;
  mystery: boolean;
  inQueue: boolean;
  spawnedToday: boolean;
  arcStarted: boolean;
  when: string;
}

/** État de vie (lifesim) d'un personnage — null s'il n'habite pas l'immeuble ou pas de données. */
export interface AdminCharacterLife {
  rest: number;
  career: string;
  warnings: number;
  infested: boolean;
  shadyVisits: number;
}

export interface AdminCharacterAffinity {
  id: string;
  name: string;
  value: number;
}

export interface AdminCharacterSponsorRow {
  id: string;
  title: string;
}

/** Fiche complète d’un personnage (résident installé ou candidat du pool). */
export interface AdminCharacterRow {
  id: string;
  name: string;
  color: string;
  /** true s’il habite l’immeuble (résident installé), false s’il n’est que dans le pool */
  livesInBuilding: boolean;
  /** label de l’appartement (ex. 2B), 'pool' s’il n’habite pas l’immeuble */
  apartment: string;
  status: ApartmentStatus | null;
  daysLeft: number | null;
  trust: number;
  trustLabel: string;
  morale: number;
  moraleLabel: string;
  liked: number;
  likedLabel: string;
  baseline: number;
  tone: string;
  lore: string;
  age: number | null;
  wealth: string;
  schedule: string;
  /** état de vie (lifesim) si le personnage habite l'immeuble */
  life: AdminCharacterLife | null;
  affinities: AdminCharacterAffinity[];
  quests: AdminCharacterQuestRow[];
  alliances: { with: string; value: number }[];
  sponsored: AdminCharacterSponsorRow[];
  /** cas d’enquête où le personnage figure parmi les suspects */
  suspectIn: string[];
}

export class AdminCharacters {
  private static allResidents(data: AdminData): ResidentData[] {
    return [...data.residents, ...(data.poolResidents ?? [])];
  }

  private static apartmentLabelOf(resident: ResidentData | undefined, columns: number): string {
    if (!resident) return '—';
    if (resident.apartment < 0) return 'pool';
    const col = Math.max(1, columns || 1);
    return GameRules.apartmentLabel(Math.floor(resident.apartment / col), resident.apartment % col);
  }

  /**
   * Une fiche par personnage (résidents installés + candidats du pool, sans doublon) :
   * identité, appartement, habite l'immeuble ou non, jauges, lore, affinités, quêtes
   * liées, alliances, propositions portées, suspects d'enquêtes.
   */
  static characterRows(snap: AdminSnapshot, data: AdminData): AdminCharacterRow[] {
    const all = AdminCharacters.allResidents(data);
    const seen = new Set<string>();
    const queueIds = new Set((data.queue ?? []).map((q) => q.id));
    const nameOf = (id: string): string => all.find((r) => r.id === id)?.name ?? id;
    const ownQuests = [...data.quests, ...(data.poolResidentQuests ?? [])];
    const cols = Math.max(1, data.columns || 1);
    return all
      .filter((r) => {
        if (seen.has(r.id)) return false;
        seen.add(r.id);
        return true;
      })
      .map((r) => {
        const livesInBuilding = data.residents.some((x) => x.id === r.id);
        const installed = data.residents.find((x) => x.id === r.id) ?? r;
        const aptState = livesInBuilding ? snap.apartments[String(installed.apartment)] : undefined;
        const trust = snap.trust[r.id] ?? 0;
        const morale = snap.morale[r.id] ?? CONFIG.gaugeStart;
        const liked = snap.liked[r.id] ?? CONFIG.gaugeStart;
        const others = data.residents.filter((x) => x.id !== r.id);
        const quests: AdminCharacterQuestRow[] = ownQuests
          .filter((q) => q.residentId === r.id || q.involves === r.id)
          .map((q: QuestData) => ({
            id: q.id,
            title: q.part && q.parts ? 'Partie ' + q.part + '/' + q.parts + ' · ' + q.title : q.title,
            own: q.residentId === r.id,
            mystery: q.mystery,
            inQueue: queueIds.has(q.id),
            spawnedToday: GameRules.questSpawnedOnDay(snap.questSpawnedOn, q.id, snap.day),
            arcStarted: GameRules.chainStarted(q.chain, snap.arcsStarted),
            when: q.when === 'day' ? 'jour' : q.when === 'night' ? 'nuit' : '—'
          }));
        return {
          id: r.id,
          name: r.name,
          color: r.color,
          livesInBuilding,
          apartment: livesInBuilding ? AdminCharacters.apartmentLabelOf(installed, data.columns) : 'pool',
          status: livesInBuilding ? (aptState?.status ?? 'present') : null,
          daysLeft: aptState?.daysLeft ?? null,
          trust,
          trustLabel: GameRules.trustLabel(trust),
          morale,
          moraleLabel: GameRules.moraleLabel(morale),
          liked,
          likedLabel: GameRules.likedLabel(liked),
          baseline: livesInBuilding ? GameRules.socialBaseline(installed, others, snap.alliances, cols) : 0,
          tone: r.tone ?? 'normal',
          lore: r.lore ?? '',
          age: r.age ?? null,
          wealth: r.wealth ?? '',
          schedule: r.schedule ?? '',
          life: (() => { const rl = data.life?.residents[r.id]; return rl ? { rest: Math.round(rl.rest), career: LifeRules.careerLabel(rl.career), warnings: rl.warnings, infested: rl.infested, shadyVisits: rl.shadyVisits } : null; })(),
          affinities: Object.entries(r.affinities ?? {}).map(([id, value]) => ({ id, name: nameOf(id), value })),
          quests,
          alliances: Object.entries(snap.alliances)
            .filter(([pair]) => pair.split('|').includes(r.id))
            .map(([pair, value]) => {
              const [a, b] = pair.split('|');
              return { with: nameOf(a === r.id ? b : a), value };
            }),
          sponsored: data.councilProposals.filter((p) => p.sponsor === r.id).map((p) => ({ id: p.id, title: p.title })),
          suspectIn: data.cases.filter((c) => c.suspects.includes(r.id)).map((c) => c.id)
        };
      });
  }
}
