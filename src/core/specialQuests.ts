import type { MaintenanceTaskData, QuestData, QuestWhen } from './types';

function base(id: string, title: string, description: string, residentId: string, marker: string, urgence: 1 | 2 | 3, xpTrack: 'bricolage' | 'mediation' | 'enquete', when?: QuestWhen): QuestData {
  const q: QuestData = {
    id,
    title,
    description,
    residentId,
    mystery: false,
    caseId: '',
    marker,
    urgence,
    ap: urgence,
    xpTrack,
    choices: []
  };
  if (when) q.when = when;
  return q;
}

/** Fuite qui s'est propagée à l'appartement du dessous (cascade de la quête "fuite"). */
function fuitePropagee(residentId: string): QuestData {
  const q = base(
    'fuite_propagee',
    'Fuite propagée !',
    "La fuite du dessus a traversé le plafond : l'appartement du dessous est inondé !",
    residentId,
    'fuite',
    3,
    'bricolage'
  );
  q.specialist = 'plombier';
  q.choices = [
    { label: 'Appeler un plombier en urgence', money: -15, reputation: 8, result: 'Plombier arrivé en 10 min : dégâts limités. (-15 argent, +8 réputation)' },
    { label: 'Colmater à la va-vite', money: -4, reputation: 4, result: 'Ça tient pour l\u2019instant... (-4 argent, +4 réputation)' },
    { label: 'Laisser courir', money: 0, reputation: -10, result: 'Le parquet gondole. (-10 réputation)' }
  ];
  return q;
}

/** Un résident hostile (confiance <= -1) retient son loyer. */
function loyerImpaye(residentId: string): QuestData {
  const q = base(
    'loyer_impaye',
    'Loyer impayé',
    'Ce résident refuse de payer ses charges ce mois-ci.',
    residentId,
    'facture',
    2,
    'mediation',
    'day'
  );
  q.choices = [
    { label: 'Négocier un échelonnement', money: -2, reputation: 4, result: 'Un accord est trouvé, il paiera en deux fois. (-2 argent, +4 réputation)' },
    { label: 'Exiger le paiement immédiat', money: 6, reputation: -4, result: 'Il paie en râlant. (+6 argent, -4 réputation)' },
    { label: 'Laisser filer', money: 0, reputation: -3, result: 'Les autres résidents l\u2019ont remarqué. (-3 réputation)' }
  ];
  return q;
}

/** Quête de vacances : les plantes de quelqu'un parti en vacances. */
function arroserPlantes(residentId: string): QuestData {
  const q = base(
    'arroser_plantes',
    'Plantes en vacances',
    'Parti 4 jours : qui arrose ses plantes ?',
    residentId,
    'chat',
    1,
    'mediation',
    'day'
  );
  q.choices = [
    { label: 'Arroser vous-même', money: -1, reputation: 4, result: 'Les plantes sont sauvées. (-1 argent, +4 réputation)' },
    { label: 'Demander à Mamie', money: 0, reputation: 2, result: 'Mamie adore ça. (+2 réputation)' },
    { label: 'Ne rien faire', money: 0, reputation: -3, result: 'Les plantes fanent au retour. (-3 réputation)' }
  ];
  return q;
}

/** Quête de vacances : le courrier s'entasse dans la boîte. */
function recupererCourrier(residentId: string): QuestData {
  const q = base(
    'recuperer_courrier',
    'Courrier qui s\u2019entasse',
    'La boîte aux lettres déborde pendant ses vacances.',
    residentId,
    'colis',
    2,
    'mediation',
    'day'
  );
  q.choices = [
    { label: 'Récupérer et trier le courrier', money: -1, reputation: 4, result: 'Boîte vide, tout est trié. (-1 argent, +4 réputation)' },
    { label: 'Laisser dans la boîte', money: 0, reputation: -2, result: 'Le facteur refuse de livrer tant que c\u2019est plein. (-2 réputation)' },
    { label: 'Mettre tout à la poubelle', money: 0, reputation: -6, result: 'Il a perdu son passeport. (-6 réputation)' }
  ];
  return q;
}

/** Cambriolage pendant les vacances : alimente le mystère global (indice). */
function cambriolage(residentId: string): QuestData {
  const q = base(
    'cambriolage',
    'Cambriolage !',
    'Quelqu\u2019un est entré dans l\u2019appartement vide de vacances cette nuit !',
    residentId,
    'colis',
    3,
    'enquete',
    'night'
  );
  q.specialist = 'serrurier';
  q.choices = [
    { label: 'Appeler la police', money: -5, reputation: 6, result: 'Constat dressé, une piste est ouverte. (-5 argent, +6 réputation)' },
    { label: 'Changer la serrure vous-même', money: -6, reputation: 3, result: 'Serrure neuve posée. (-6 argent, +3 réputation)' },
    { label: 'Ne rien faire', money: 0, reputation: -8, result: 'L\u2019immeuble panique. (-8 réputation)' }
  ];
  return q;
}

/** État des lieux demandé par le syndic dans les parties communes. */
function etatDesLieux(): QuestData {
  const q = base(
    'etat_des_lieux',
    'État des lieux des communs',
    'Mme Dubois (syndic) demande un état des lieux des parties communes cette semaine.',
    'mme_dubois',
    'facture',
    1,
    'mediation',
    'day'
  );
  q.choices = [
    { label: 'Faire une ronde complète', money: -3, reputation: 5, result: 'Hall, paliers, cave, toit inspectés. (-3 argent, +5 réputation)' },
    { label: 'Juste un coup d\u2019œil au hall', money: 0, reputation: 2, result: 'Rapide mais bâclé. (+2 réputation)' },
    { label: 'Ignorer la demande', money: 0, reputation: -4, result: 'Le syndic n\u2019aime pas ça. (-4 réputation)' }
  ];
  return q;
}

/** Visite d'un appartement vacant pour le louer. */
function visiteAppartement(): QuestData {
  const q = base(
    'visite_appartement',
    'Visite d\u2019appartement',
    'Un candidat visite l\u2019appartement vacant : accueillez-le bien.',
    'mme_dubois',
    'dispute',
    1,
    'mediation',
    'day'
  );
  q.choices = [
    { label: 'Visite guidée complète', money: 2, reputation: 4, result: 'Le candidat est conquis. (+2 argent, +4 réputation)' },
    { label: 'Visite express', money: 0, reputation: 1, result: 'Il hésite encore. (+1 réputation)' },
    { label: 'Être désagréable', money: 0, reputation: -3, result: 'Il repart en courant. (-3 réputation)' }
  ];
  return q;
}

/**
 * Tâche d'entretien de l'immeuble proposée comme une quête (file, carte, bulle) :
 * le syndic (mme_dubois) la signale ; choices[0] = « la faire soi-même » (plafonné à
 * CONFIG.maintenanceMaxPerDay/jour), choices[1] = ignorer (l'immeuble se dégrade).
 */
export function maintenanceQuest(task: MaintenanceTaskData, areaName: string, uid: string): QuestData {
  return {
    id: 'maint_' + task.id + '_' + uid,
    title: task.icon + ' ' + task.name,
    description: task.description + ' (' + areaName + ')',
    residentId: 'mme_dubois',
    mystery: false,
    caseId: '',
    marker: 'facture',
    urgence: 2,
    ap: task.ap,
    maintenance: task.id,
    choices: [
      {
        label: 'Faire la tâche moi-même',
        money: -task.money,
        reputation: 2,
        result: task.icon + ' ' + task.name + ' faite : +' + task.restore + ' 🧹 (' + areaName + ').'
      },
      {
        label: 'Ignorer pour l’instant',
        money: 0,
        reputation: -3,
        result: 'Rien n’est fait : l’immeuble se dégrade un peu plus.'
      }
    ]
  };
}

const SPECIAL_QUEST_FACTORIES: Record<string, (residentId: string) => QuestData> = {
  fuite_propagee: fuitePropagee,
  loyer_impaye: loyerImpaye,
  arroser_plantes: arroserPlantes,
  recuperer_courrier: recupererCourrier,
  cambriolage: cambriolage,
  etat_des_lieux: etatDesLieux,
  visite_appartement: visiteAppartement
};

export function specialQuest(id: string, residentId = 'mme_dubois'): QuestData | undefined {
  const f = SPECIAL_QUEST_FACTORIES[id];
  return f ? f(residentId) : undefined;
}
