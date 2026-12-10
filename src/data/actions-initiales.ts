import { nouvelleAction, type Action, type EtatAction } from '../lib/actions';

/**
 * Les actions déjà décidées au 10 décembre 2026 : réunion d'équipe n° 1 (9 déc.), décisions de Benjamin,
 * rétroplanning du lancement, note de stratégie et plan de diffusion.
 * Identifiants fixes (1001…) : le bouton qui les ajoute peut être pressé sur deux appareils sans créer de doublon.
 */
const J9 = '2026-12-09T20:00:00.000Z';

function a(n: number, p: Partial<Action>, passages: [string, EtatAction, string?][] = []): Action {
  let x = nouvelleAction({ ...p, id: 1000 + n, reference: `initiale-${n}`, etat: 'À faire' }, J9);
  for (const [date, etat, note] of passages) {
    x = { ...x, etat, modifieLe: date, journal: [...x.journal, { date, type: 'etat', de: x.etat, a: etat, texte: `${x.etat} → ${etat}${note ? ` : ${note}` : ''}` }] };
  }
  return x;
}

const REUNION_1 = "Réunion d'équipe n° 1 du 9 décembre 2026";
const RETRO = 'Rétroplanning du lancement (2 février 2027)';
const STRAT = 'Note « Où jouer, comment gagner » (9 décembre 2026)';
const DIFF = 'Plan de diffusion 2027-28 (propositions)';

export const ACTIONS_INITIALES: Action[] = [
  // Décisions de Benjamin
  a(1, { titre: 'Préparer le dossier de référencement pass Culture / ADAGE des deux pièces', role: 'marketing', source: 'Décision de Benjamin', origine: REUNION_1, priorite: 'Haute',
    details: 'Dossier rédigé par le pôle marketing, à faire relire et déposer par Benjamin (SIRET de l\'association).' },
  [['2026-12-09T21:00:00.000Z', 'Complétée', 'dossier prêt pour relecture']]),
  a(2, { titre: 'Relire et déposer le dossier ADAGE (SIRET de l\'association)', role: 'pdg', source: 'Décision de Benjamin', origine: REUNION_1, echeance: '2026-12-18', priorite: 'Haute',
    details: 'Examen de plusieurs semaines : déposer avant le 18 décembre pour une vague écoles en mars-avril.' }),
  a(3, { titre: 'Vague 1 de Moustiques : écrire aux 20 conseils départementaux (théâtre-forum collèges)', role: 'marketing', source: 'Décision de Benjamin', origine: REUNION_1, echeance: '2027-02-02', priorite: 'Haute',
    details: 'Envois les 2 et 4 février, un seul mail (modèle 20) puis relances. Référence : la commande du conseil départemental de Seine-et-Marne.' },
  [['2026-12-09T21:00:00.000Z', 'En cours', 'liste Vague 1 et modèles prêts dans l\'outil']]),
  a(4, { titre: 'Écrire le mail de la vague 1 et ses relances', role: 'copywriter', source: 'Décision de Benjamin', origine: REUNION_1, priorite: 'Normale',
    details: 'Modèle 20 (mail unique), relances 24 et 25, option élu·e 26.' },
  [['2026-12-09T23:00:00.000Z', 'Complétée']]),
  a(5, { titre: 'Préparer la vague 2 : lycées, collèges et DAAC', role: 'marketing', source: 'Décision de Benjamin', origine: REUNION_1, echeance: '2027-03-15',
    details: 'Après le référencement ADAGE (mars-avril). Modèles 21 à 23, relances 27 et 28.' },
  [['2026-12-09T21:00:00.000Z', 'En suspens', 'attend le référencement ADAGE']]),
  a(6, { titre: 'Obtenir l\'accord du conseil départemental de Seine-et-Marne pour le citer', role: 'diffusion', source: 'Décision de Benjamin', origine: REUNION_1, echeance: '2027-01-29',
    details: 'Sans accord écrit, les mails disent « un conseil départemental ».' }),
  a(7, { titre: 'Garder le site en mise en veille et proposer l\'arrêt en « suspend » (réveil plus rapide)', role: 'technique', source: 'Décision de Benjamin', origine: REUNION_1,
    details: 'Pas de machine allumée en permanence. On en reparle si la lenteur gêne après le lancement.' }),
  a(8, { titre: 'Ne mettre en ligne que depuis la branche principale', role: 'technique', source: "Réunion d'équipe", origine: REUNION_1, priorite: 'Normale' },
  [['2026-12-09T21:00:00.000Z', 'En cours', 'règle appliquée à chaque mise en ligne']]),

  // Rétroplanning
  a(9, { titre: 'Remplir la partie 1 du formulaire (domaine, siège, signataire, RIB, statuts, accroche)', role: 'pdg', source: "Réunion d'équipe", origine: RETRO, echeance: '2026-12-17', priorite: 'Haute' }),
  a(10, { titre: 'Acheter le domaine mauteurs.fr', role: 'pdg', source: "Réunion d'équipe", origine: RETRO, echeance: '2026-12-18', priorite: 'Haute' }),
  a(11, { titre: 'Fournir les contenus du site (parties 2 à 6 du formulaire)', role: 'pdg', source: "Réunion d'équipe", origine: RETRO, echeance: '2027-01-15', priorite: 'Haute',
    details: 'Pièces, dates, vidéos, photos et crédits, logo, CV et disponibilités, contacts chauds, créneaux de test.' }),
  a(12, { titre: 'Intégrer les contenus de Benjamin au site', role: 'technique', source: "Réunion d'équipe", origine: RETRO, echeance: '2027-01-22' }),
  a(13, { titre: 'Brancher le domaine (DNS et certificats)', role: 'technique', source: "Réunion d'équipe", origine: RETRO, echeance: '2027-01-27' }),
  a(14, { titre: 'Tester le site et faire l\'envoi test des courriers', role: 'projet', source: "Réunion d'équipe", origine: RETRO, echeance: '2027-01-29' }),
  a(15, { titre: 'Lancer le site et la vague 1 le même jour', role: 'projet', source: "Réunion d'équipe", origine: RETRO, echeance: '2027-02-02', priorite: 'Haute' }),
  a(16, { titre: 'Animer le point hebdo du lundi 9 h', role: 'projet', source: "Réunion d'équipe", origine: RETRO, echeance: '2026-12-14',
    details: 'Premier point le 14 décembre, puis chaque lundi jusqu\'au lancement.' }),
  a(17, { titre: 'Mettre le positionnement à l\'ordre du jour de la réunion du 14 décembre', role: 'strategie', source: "Réunion d'équipe", origine: REUNION_1, echeance: '2026-12-14',
    details: 'Positionnement proposé : « le théâtre d\'un auteur publié qui fait entendre ce qu\'on tait ». À valider par Benjamin.' }),

  // Analyse de marché
  a(18, { titre: 'Viser deux catalogues départementaux de plus pour 2027-28', role: 'diffusion', source: 'Analyse de marché', origine: STRAT,
    details: 'Priorité 1 : départements (Moustiques en théâtre-forum dans les collèges). 37 % des collectivités baissent leur budget culture en 2026 : viser tôt.' }),
  a(19, { titre: 'Préparer la campagne médico-social du 2 avril (Je rêvais d\'un autre monde)', role: 'marketing', source: 'Analyse de marché', origine: STRAT, echeance: '2027-03-15',
    details: 'Priorité 2 : médico-social. Modèle 49 prêt. Stratégie nationale TND 2027-2032 annoncée le 4 septembre 2026.' }),
  a(20, { titre: 'Écoles : proposer la pièce suivie d\'un atelier d\'écriture (pass Culture)', role: 'publics', source: 'Analyse de marché', origine: STRAT,
    details: 'Le pass Culture ne finance pas le théâtre-forum : le théâtre-forum reste pour les départements et collectivités.' }),
  a(21, { titre: 'Tester une offre entreprise pendant la SEEPH de novembre', role: 'diffusion', source: 'Analyse de marché', origine: STRAT, echeance: '2027-10-01', priorite: 'Basse' }),
  a(22, { titre: 'Faire connaître le parcours harcèlement « de l\'école au travail »', role: 'communication', source: 'Analyse de marché', origine: STRAT,
    details: 'Créneau libre repéré face aux autres compagnies qui traitent du harcèlement.' }),

  // Plan de diffusion
  a(23, { titre: 'Valider les prix de cession et les remises proposés', role: 'pdg', source: 'Autre', origine: DIFF, priorite: 'Haute',
    details: 'Je rêvais 2 400 €, Moustiques 2 900 € ; remises série, tournée, fidélité. Tant que ce n\'est pas validé, aucun prix dans les textes.' }),
  a(24, { titre: 'Décider d\'aller au Off d\'Avignon 2027 pour rencontrer (sans jouer)', role: 'pdg', source: 'Autre', origine: DIFF, priorite: 'Normale' }),
  a(25, { titre: 'Trancher l\'âge minimum et la durée de Moustiques', role: 'pdg', source: 'Autre', origine: 'Textes du site et kit enseignant', priorite: 'Normale',
    details: 'Le site dit « dès 10 ans », le kit enseignant « 3e-terminale ».' }),
  a(26, { titre: 'Vérifier le 3018 et les durées du kit enseignant avant impression', role: 'publics', source: 'Autre', origine: 'Kit enseignant Moustiques' }),
];
