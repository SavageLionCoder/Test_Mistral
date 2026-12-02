import type { GameManager } from './GameManager';
import type { CaseData, ResidentData } from './types';

/** Chantier 15 — enquêtes 100 % dynamiques : suspects et indices tirés de la partie réelle. */

export interface CaseApt {
  floor: number;
  column: number;
  index: number;
  resident: ResidentData | null;
}

const EXTERNAL_SUSPECTS = ['Le livreur du matin', 'Un plombier de passage', 'Le facteur du quartier', 'Un démarcheur en costume'];

const SCHEDULE_CLUE: Record<string, string> = {
  night: '{culprit} est un noctambule : il rentre souvent après minuit',
  day: '{culprit} est présent dans l\u2019immeuble en pleine journée',
  home: '{culprit} travaille depuis chez lui et surveille les allées-et-venues'
};

/**
 * Construit une affaire concrète à partir d'un template dynamique :
 * 1 coupable + suspects parmi les résidents réellement présents, indices déductifs
 * (géographie réelle, rythme/métier réel, alibi innocentant), textes interpolés.
 */
export function buildCase(
  template: CaseData,
  apartments: CaseApt[],
  gm: GameManager,
  rng: () => number,
  victim?: ResidentData | null
): CaseData {
  const present = apartments.filter((a) => a.resident);
  const v = victim ?? present[0]?.resident ?? null;
  const count = template.id === 'case_finale_lilas' ? 4 : 3;
  const pool = present.filter((a) => a.resident && a.resident.id !== v?.id);
  // mélange déterminé par rng (stable pour les tests)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = pool.slice(0, count);
  const culpritApt = chosen[Math.floor(rng() * chosen.length)] ?? present[0];
  const culprit = culpritApt?.resident ?? v;
  const innocents = chosen.filter((a) => a.resident?.id !== culprit?.id);
  const externals = EXTERNAL_SUSPECTS.slice(0, Math.max(0, count - chosen.length));
  const labels = [...chosen.map((a) => a.resident!.name), ...externals];
  for (let i = labels.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [labels[i], labels[j]] = [labels[j], labels[i]];
  }
  const correct = labels.indexOf(culprit?.name ?? labels[0]);
  const clues: string[] = [
    'L\u2019empreinte m\u00e8ne \u00e0 l\u2019\u00e9tage ' + ((culpritApt?.floor ?? 0) + 1) + ' de l\u2019immeuble',
    (SCHEDULE_CLUE[culprit?.schedule ?? 'day'] ?? SCHEDULE_CLUE.day).replace('{culprit}', culprit?.name ?? 'un voisin') +
      (culprit?.occupation ? ' \u2014 ' + culprit.occupation.title : ''),
    (innocents[0]?.resident?.name ?? externals[0] ?? 'Un voisin') + ' avait un alibi confirm\u00e9 au moment des faits'
  ];
  if (count >= 4) {
    clues.push(
      'Le modus operandi r\u00e9v\u00e8le un habitué des lieux : ' +
        (innocents[1]?.resident?.name ?? externals[1] ?? 'un voisin') + ' \u00e9tait vu ailleurs, un t\u00e9moin confirme l\u2019alibi du premier'
    );
  }
  return {
    ...template,
    briefing: template.briefing.replace('{victim}', v?.name ?? 'un voisin'),
    clues,
    suspects: labels,
    correct: Math.max(0, correct)
  };
}

/** Grande Enquête Finale : débloquée dès 5 indices globaux, jouée une seule fois. */
export function finalMysteryReady(clueCount: number, solved: boolean): boolean {
  return !solved && clueCount >= 5;
}
