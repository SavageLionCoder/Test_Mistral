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

const COMMON_AREA_LABELS: Record<string, string> = {
  hall: 'Hall',
  paliers: 'Couloir & paliers',
  cave: 'Cave',
  toit: 'Toit',
  '*': 'Parties communes'
};

/** Libellé d'affichage d'une zone de parties communes (tâches d'entretien indépendantes des locataires). */
export function commonAreaLabel(areaId?: string): string {
  return (areaId && COMMON_AREA_LABELS[areaId]) || 'Parties communes';
}

/**
 * Tâche d'entretien de l'immeuble indépendante des locataires (ancrée dans le couloir/hall/palier/toit) :
 * contrainte supplémentaire parallèle aux doléances ; choices[0] = « la faire soi-même » (plafonné à
 * CONFIG.maintenanceMaxPerDay/jour), choices[1] = ignorer (l'immeuble se dégrade).
 */
export function maintenanceQuest(task: MaintenanceTaskData, areaName: string, uid: string): QuestData {
  return {
    id: 'maint_' + task.id + '_' + uid,
    title: task.name,
    description: task.description + ' (' + areaName + ')',
    residentId: '',
    mystery: false,
    caseId: '',
    marker: 'facture',
    urgence: 1,
    ap: task.ap,
    xpTrack: 'bricolage',
    maintenance: task.id,
    areaId: task.areaId,
    choices: [
      {
        label: 'Faire la tâche moi-même',
        money: -task.money,
        reputation: 1,
        result: task.name + ' faite : +' + task.restore + ' propreté (' + areaName + ').'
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

/** Simulateur de vie : le résident, mal reposé à cause du bruit de l'immeuble, a fait une erreur au travail. */
function avertissement(residentId: string): QuestData {
  const q = base(
    'avertissement',
    'Avertissement au travail',
    'Son employeur l\u2019appelle : une erreur due à la fatigue (nuits courtes dans l\u2019immeuble). Il risque gros.',
    residentId,
    'facture',
    2,
    'mediation',
    'day'
  );
  q.choices = [
    { label: 'L\u2019aider à se reposer (calmer le voisinage la nuit)', money: -2, reputation: 5, result: 'Nuits plus calmes : il se rattrape. (-2 argent, +5 r\u00e9putation)' },
    { label: 'Lui conseiller de prendre sur lui', money: 0, reputation: 1, result: 'Il jure de faire attention. (+1 r\u00e9putation)' },
    { label: 'Rire de sa mésaventure', money: 0, reputation: -4, result: 'Il se sent humili\u00e9. (-4 r\u00e9putation)' }
  ];
  return q;
}

/** Simulateur de vie : licenciement après avertissements (chômage → loyer impayé). */
function licenciement(residentId: string): QuestData {
  const q = base(
    'licenciement',
    'Licenciement !',
    'Trop d\u2019erreurs dues au manque de sommeil : il perd son emploi. Les charges ne seront plus payées.',
    residentId,
    'facture',
    3,
    'mediation',
    'day'
  );
  q.choices = [
    { label: 'L\u2019aider à retrouver du travail (contacts, CV)', money: -4, reputation: 8, result: 'Il décroche un entretien. (-4 argent, +8 r\u00e9putation)' },
    { label: 'Proposer un échelonnement des charges', money: 0, reputation: 4, result: 'Un accord est trouvé pour l\u2019instant. (+4 r\u00e9putation)' },
    { label: 'Rien faire', money: 0, reputation: -8, result: 'Il sombre et traîne dans le hall. (-8 r\u00e9putation)' }
  ];
  return q;
}

/** Simulateur de vie : étudiant (Lucas...) qui redouble à cause des nuits bruyantes. */
function redoublement(residentId: string): QuestData {
  const q = base(
    'redoublement',
    'Partiels ratés',
    'Mal dormi à cause du tapage nocturne, il rate ses partiels et redouble son année.',
    residentId,
    'telescope',
    2,
    'mediation',
    'day'
  );
  q.choices = [
    { label: 'L\u2019aider à réviser (soirées calmes garanties)', money: -2, reputation: 6, result: 'Il se remet au travail, un peu rassuré. (-2 argent, +6 r\u00e9putation)' },
    { label: 'Lui prêter ses cours', money: -1, reputation: 3, result: 'Il photocopie tout. (-1 argent, +3 r\u00e9putation)' },
    { label: 'Se moquer de ses résultats', money: 0, reputation: -5, result: 'Il claque la porte. (-5 r\u00e9putation)' }
  ];
  return q;
}

/** Simulateur de vie : belle performance (bien reposé, immeuble calme) → promotion. */
function promotion(residentId: string): QuestData {
  const q = base(
    'promotion',
    'Promotion !',
    'Bien reposé grâce au calme de l\u2019immeuble, il décroche une promotion au travail.',
    residentId,
    'telescope',
    1,
    'mediation',
    'day'
  );
  q.choices = [
    { label: 'Organiser une petite fête dans le hall', money: -5, reputation: 7, result: 'Tout le monde trinque avec lui. (-5 argent, +7 r\u00e9putation)' },
    { label: 'Le féliciter sobrement', money: 0, reputation: 3, result: 'Il est ravi. (+3 r\u00e9putation)' },
    { label: 'Être jaloux', money: 0, reputation: -3, result: 'Ambiance fraîche au palier. (-3 r\u00e9putation)' }
  ];
  return q;
}

/** Simulateur de vie : grosse promotion → il s'achète une voiture neuve (qui fait un peu de bruit). */
function voitureNeuve(residentId: string): QuestData {
  const q = base(
    'voiture_neuve',
    'Voiture neuve !',
    'Double promotion : il gare sa nouvelle voiture bruyante devant l\u2019immeuble et part tôt le matin.',
    residentId,
    'colis',
    1,
    'mediation',
    'day'
  );
  q.choices = [
    { label: 'Lui offrir un cadeau de bienvenue', money: -3, reputation: 5, result: 'Il adore l\u2019immeuble. (-3 argent, +5 r\u00e9putation)' },
    { label: 'Admirer la voiture', money: 0, reputation: 2, result: 'Il fait le tour du pâté de maisons. (+2 r\u00e9putation)' },
    { label: 'Se plaindre du moteur à 6h', money: 0, reputation: -2, result: 'Il hausse les épaules. (-2 r\u00e9putation)' }
  ];
  return q;
}

/** Simulateur de vie : mauvaise fréquentation nocturne (résident qui dégringole) → sécurité en baisse. */
function frequentationDouteuse(residentId: string): QuestData {
  const q = base(
    'frequentation_douteuse',
    'Visites douteuses la nuit',
    'Des allers-venues suspects chez ce voisin la nuit : le hall sent le tabac froid et les mauvaises intentions.',
    residentId,
    'dispute',
    2,
    'mediation',
    'night'
  );
  q.choices = [
    { label: 'Intervenir et discuter calmement', money: -1, reputation: 5, result: 'Les visites cessent. (-1 argent, +5 r\u00e9putation)' },
    { label: 'Prévenir la police discrètement', money: -3, reputation: 4, result: 'Un contrôle a lieu dans la semaine. (-3 argent, +4 r\u00e9putation)' },
    { label: 'Ignorer', money: 0, reputation: -6, result: 'L\u2019immeuble a peur la nuit. (-6 r\u00e9putation)' }
  ];
  return q;
}

/** Simulateur de vie : logement insalubre (résident très pauvre) → rats/cafards qui se propagent. */
function infestation(residentId: string): QuestData {
  const q = base(
    'infestation',
    'Rats et cafards !',
    'Infestation dans cet appartement (logement laissé à l\u2019abandon) : ça gratte dans les murs, la nuit.',
    residentId,
    'chat',
    3,
    'bricolage',
    'night'
  );
  q.specialist = 'nettoyage';
  q.choices = [
    { label: 'Appeler une société de dératisation', money: -12, reputation: 6, result: 'Plus un seul grattement. (-12 argent, +6 r\u00e9putation)' },
    { label: 'Poser des pièges soi-même', money: -3, reputation: 3, result: 'Ça diminue un peu. (-3 argent, +3 r\u00e9putation)' },
    { label: 'Laisser faire', money: 0, reputation: -8, result: 'L\u2019infestation s\u2019étend aux voisins. (-8 r\u00e9putation)' }
  ];
  return q;
}

/** Chantier 13 — cascade générique J+1 : tout l'étage se plaint du bruit ignoré. */
function plainteEtage(residentId: string): QuestData {
  const q = base(
    'plainte_etage',
    'Tout l’étage se plaint !',
    "Le bruit ignoré a réveillé tout le palier : pétition et reproches à la loge.",
    residentId,
    'dispute',
    2,
    'mediation'
  );
  q.choices = [
    { label: 'Réunion de palier express', money: -2, reputation: 5, result: 'Médiation houleuse mais efficace. (-2 argent, +5 réputation)' },
    { label: 'Afficher les horaires de silence', money: 0, reputation: 3, result: 'La règle écrite calme le jeu. (+3 réputation)' },
    { label: 'Laisser la tension retomber', money: 0, reputation: -6, result: 'Deux voisins ne se parlent plus. (-6 réputation)' }
  ];
  return q;
}

/** Chantier 13 — cascade générique J+1 : la réparation bâclée a aggravé la panne. */
function incidentAggrave(residentId: string): QuestData {
  const q = base(
    'incident_agrave',
    'Panne aggravée !',
    "Le colmatage de fortune a lâché : les dégâts sont plus importants qu'hier.",
    residentId,
    'fuite',
    3,
    'bricolage'
  );
  q.specialist = 'plombier';
  q.choices = [
    { label: 'Appeler un professionnel en urgence', money: -14, reputation: 7, result: 'Panne réparée correctement. (-14 argent, +7 réputation)' },
    { label: 'Recolmater avec les moyens du bord', money: -5, reputation: 3, result: 'Encore du provisoire… (-5 argent, +3 réputation)' },
    { label: 'Attendre de voir', money: 0, reputation: -9, result: 'Les dégâts se propagent. (-9 réputation)' }
  ];
  return q;
}

/** Chantier 17 — pétition de bloc : >= 3 alliés mécontents exigent une action sous 2 jours. */
function petitionBloc(residentId: string): QuestData {
  const q = base(
    'petition_bloc',
    'P\u00e9tition de bloc !',
    "Trois voisins alli\u00e9s, exc\u00e9d\u00e9s, d\u00e9posent une p\u00e9tition collective : une r\u00e8gle ou une r\u00e9paration sous 2 jours, sinon la copropri\u00e9t\u00e9 grince.",
    residentId,
    'dispute',
    2,
    'mediation'
  );
  q.choices = [
    { label: 'R\u00e9pondre favorablement (r\u00e8gle ou r\u00e9paration)', money: -4, reputation: 6, result: 'La p\u00e9tition est honor\u00e9e : le bloc est rassur\u00e9. (-4 argent, +6 r\u00e9putation)' },
    { label: 'N\u00e9gocier un d\u00e9lai avec les meneurs', money: 0, reputation: 2, result: 'Le bloc accepte de patienter un peu. (+2 r\u00e9putation)' },
    { label: 'Classer la p\u00e9tition sans r\u00e9ponse', money: 0, reputation: -6, result: 'La col\u00e8re du bloc monte d\u2019un cran. (-6 r\u00e9putation)' }
  ];
  return q;
}

const SPECIAL_QUEST_FACTORIES: Record<string, (residentId: string) => QuestData> = {
  plainte_etage: plainteEtage,
  incident_agrave: incidentAggrave,
  fuite_propagee: fuitePropagee,
  loyer_impaye: loyerImpaye,
  arroser_plantes: arroserPlantes,
  recuperer_courrier: recupererCourrier,
  cambriolage: cambriolage,
  etat_des_lieux: etatDesLieux,
  visite_appartement: visiteAppartement,
  avertissement: avertissement,
  licenciement: licenciement,
  redoublement: redoublement,
  promotion: promotion,
  voiture_neuve: voitureNeuve,
  frequentation_douteuse: frequentationDouteuse,
  infestation: infestation,
  petition_bloc: petitionBloc
};

export function specialQuest(id: string, residentId = 'mme_dubois'): QuestData | undefined {
  const f = SPECIAL_QUEST_FACTORIES[id];
  return f ? f(residentId) : undefined;
}
