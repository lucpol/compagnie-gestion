import type { Appel } from '../db';

/**
 * Calendrier des aides et appels à projets utiles à Mauteurs (association loi 1901 d'Île-de-France,
 * deux pièces en tournée : « Moustiques » et « Je rêvais d'un autre monde »).
 *
 * Chaque repère est sourcé. `confirme: false` = la date n'est pas encore publiée pour 2027 : elle est
 * estimée d'après l'édition précédente et s'affiche « à confirmer » partout dans l'outil.
 * Relevé le 10 décembre 2026. À revoir chaque automne, quand les organismes publient leur calendrier.
 */
export type PieceVisee = 'Moustiques' | "Je rêvais d'un autre monde" | 'Nouvelle création';

export interface RepereAide {
  /** Identifiant stable : relie un financement suivi au repère dont il vient. */
  cle: string;
  titre: string;
  organisme: string;
  type: Appel['type'];
  /** AAAA-MM-JJ ; vide si aucune date n'est connue. */
  dateLimite: string;
  confirme: boolean;
  /** Ouverture du dépôt, en clair (« 1er septembre », « avril »). */
  ouverture?: string;
  territoire: string;
  pieces: PieceVisee[];
  /** Pourquoi c'est pour Mauteurs, et comment s'y prendre. */
  pourMauteurs: string;
  conditions: string;
  montant: string;
  /** Page où déposer (ou règlement). */
  lien: string;
  /** Page qui donne la date (ou l'édition précédente pour une date à confirmer). */
  source: string;
  piecesAFournir: string[];
}

export const RELEVE_LE = '2026-12-10';
/** Rappel conseillé : 6 semaines avant la date limite. */
export const RAPPEL_AIDES_JOURS = 42;

const DOSSIER_COMMUN = ['Statuts de l\'association et composition du bureau', 'Avis de situation SIRET (INSEE)', 'RIB au nom de l\'association', 'Licence d\'entrepreneur de spectacles'];

export const REPERES_AIDES: RepereAide[] = [
  {
    cle: 'culture-sante-nouvelle-aquitaine-ms-2027',
    titre: 'Culture et Santé Nouvelle-Aquitaine 2027 (volet médico-social)',
    organisme: 'ARS et DRAC Nouvelle-Aquitaine', type: 'Appel à projets',
    dateLimite: '2026-12-17', confirme: true, territoire: 'Nouvelle-Aquitaine',
    pieces: ["Je rêvais d'un autre monde"],
    pourMauteurs: "Les ADAPEI des Landes et des Pyrénées-Atlantiques soutiennent déjà « Je rêvais d'un autre monde » : leur proposer de déposer, Mauteurs étant l'équipe artistique du projet.",
    conditions: "Dépôt par un établissement médico-social, en binôme avec une équipe artistique professionnelle. Rencontre avec l'œuvre, pratique et médiation.",
    montant: "Jusqu'à 60 % du coût de l'action.",
    lien: 'https://www.nouvelle-aquitaine.ars.sante.fr/appel-projets-2027-culture-et-sante',
    source: 'https://www.culture.gouv.fr/catalogue-des-demarches-et-subventions/appels-a-projets-candidatures/culture-sante-handicap-et-dependance',
    piecesAFournir: ['Lettre d\'engagement de l\'établissement partenaire', 'Budget de l\'action (part de l\'établissement en numéraire)', 'Présentation de l\'équipe artistique et de la pièce'],
  },
  {
    cle: 'paris-art-etre-ensemble-2027',
    titre: "« L'art d'être ensemble » 2027",
    organisme: 'Ville de Paris (Affaires culturelles et Solidarités)', type: 'Appel à projets',
    dateLimite: '2027-01-11', confirme: true, territoire: 'Paris',
    pieces: ["Je rêvais d'un autre monde", 'Moustiques'],
    pourMauteurs: "Une représentation suivie d'ateliers avec un foyer, un ESAT ou un centre social parisien. Trouver le partenaire social ou médico-social avant de déposer.",
    conditions: 'Structure culturelle associée à au moins un partenaire du champ social ou médico-social, projet mené à Paris : rencontre avec l\'œuvre, pratique artistique et médiation.',
    montant: 'De 3 000 à 15 000 € par projet.',
    lien: 'https://www.paris.fr/pages/appel-a-projets-2027-l-art-d-etre-ensemble-37232',
    source: 'https://www.paris.fr/pages/appel-a-projets-2027-l-art-d-etre-ensemble-37232',
    piecesAFournir: [...DOSSIER_COMMUN, 'Lettre du partenaire social ou médico-social', 'Budget du projet', 'Dépôt sur Paris Asso'],
  },
  {
    cle: 'culture-sante-paca-2027',
    titre: 'Culture et Santé Provence-Alpes-Côte d\'Azur 2027',
    organisme: 'ARS et DRAC PACA', type: 'Appel à projets',
    dateLimite: '2027-01-13', confirme: true, territoire: 'Provence-Alpes-Côte d\'Azur',
    pieces: ["Je rêvais d'un autre monde"],
    pourMauteurs: 'Utile si un établissement de la région veut accueillir la pièce : c\'est lui qui dépose.',
    conditions: 'Binôme établissement de santé ou médico-social et équipe artistique professionnelle.',
    montant: 'Selon le cahier des charges régional.',
    lien: 'https://www.culture.gouv.fr/catalogue-des-demarches-et-subventions/appels-a-projets-candidatures/culture-sante-handicap-et-dependance',
    source: 'https://www.culture.gouv.fr/catalogue-des-demarches-et-subventions/appels-a-projets-candidatures/culture-sante-handicap-et-dependance',
    piecesAFournir: ['Lettre d\'engagement de l\'établissement partenaire', 'Budget de l\'action', 'Présentation de l\'équipe artistique et de la pièce'],
  },
  {
    cle: 'drac-idf-compagnonnage-2027',
    titre: 'Aide au compagnonnage d\'auteur 2027',
    organisme: 'DRAC Île-de-France', type: 'Appel à projets',
    dateLimite: '2027-01-29', confirme: false, territoire: 'Île-de-France',
    pieces: ['Nouvelle création'],
    pourMauteurs: 'À garder en tête pour plus tard : il faut avoir obtenu une aide au projet de la DRAC dans les trois dernières années.',
    conditions: "Compagnie conventionnée ou aidée au projet par l'État depuis moins de trois ans ; commande d'un texte original à un auteur extérieur, payé au moins 7 000 €.",
    montant: "Jusqu'à 15 000 € pour le compagnonnage d'auteur.",
    lien: 'https://www.culture.gouv.fr/catalogue-des-demarches-et-subventions/appels-a-projets-candidatures/aide-au-compagnonnage-plateau-et-auteur',
    source: 'https://www.culture.gouv.fr/catalogue-des-demarches-et-subventions/appels-a-projets-candidatures/aide-au-compagnonnage-plateau-et-auteur',
    piecesAFournir: [...DOSSIER_COMMUN, 'Contrat de commande avec l\'auteur', 'Budget du compagnonnage'],
  },
  {
    cle: 'culture-sante-normandie-2027',
    titre: 'Culture et Santé Normandie 2027',
    organisme: 'ARS et DRAC Normandie', type: 'Appel à projets',
    dateLimite: '2027-02-15', confirme: true, territoire: 'Normandie',
    pieces: ["Je rêvais d'un autre monde"],
    pourMauteurs: 'Utile si un établissement normand veut accueillir la pièce : c\'est lui qui dépose.',
    conditions: 'Binôme établissement de santé ou médico-social et équipe artistique professionnelle.',
    montant: 'Selon le cahier des charges régional.',
    lien: 'https://www.culture.gouv.fr/catalogue-des-demarches-et-subventions/appels-a-projets-candidatures/culture-sante-handicap-et-dependance',
    source: 'https://www.culture.gouv.fr/catalogue-des-demarches-et-subventions/appels-a-projets-candidatures/culture-sante-handicap-et-dependance',
    piecesAFournir: ['Lettre d\'engagement de l\'établissement partenaire', 'Budget de l\'action', 'Présentation de l\'équipe artistique et de la pièce'],
  },
  {
    cle: 'culture-sante-idf-2027',
    titre: 'Culture et Santé en Île-de-France 2027',
    organisme: 'ARS et DRAC Île-de-France', type: 'Appel à projets',
    dateLimite: '2027-02-17', confirme: true, territoire: 'Île-de-France',
    pieces: ["Je rêvais d'un autre monde"],
    pourMauteurs: "Le plus important pour « Je rêvais d'un autre monde » en Île-de-France. Proposer à un IME, un ESAT ou un foyer francilien de déposer, avec Mauteurs comme équipe artistique (représentation, ateliers, échange avec les familles).",
    conditions: "Dépôt par un établissement de santé ou médico-social (un seul dossier par établissement), qui apporte une part en numéraire. Artistes professionnels en activité.",
    montant: "Jusqu'à 60 % du coût ; environ 9 000 € en moyenne (66 projets aidés sur 156 en 2026).",
    lien: 'https://demarche.numerique.gouv.fr/commencer/dev-culturel_culture-sante-idf-2027',
    source: 'https://www.iledefrance.ars.sante.fr/culture-et-sante-en-ile-de-france-2027',
    piecesAFournir: ['Lettre d\'engagement de l\'établissement partenaire', 'Budget de l\'action avec la part de l\'établissement', 'Présentation de l\'équipe artistique et de la pièce', 'Calendrier des séances'],
  },
  {
    cle: 'fdva2-idf-2027',
    titre: 'FDVA 2 : fonctionnement et projets innovants 2027',
    organisme: 'DRAJES Île-de-France (État)', type: 'Subvention',
    dateLimite: '2027-03-10', confirme: false, ouverture: 'fin janvier', territoire: 'Île-de-France',
    pieces: ['Moustiques', "Je rêvais d'un autre monde"],
    pourMauteurs: "Ouvert aux petites associations loi 1901 : peut aider au fonctionnement de Mauteurs (administration, diffusion), pas seulement à un spectacle.",
    conditions: 'Association loi 1901 ; dépôt sur Le Compte Asso. Critères détaillés dans l\'appel à projets de l\'année.',
    montant: 'Selon l\'appel à projets (souvent quelques milliers d\'euros).',
    lien: 'https://lecompteasso.associations.gouv.fr',
    source: 'https://www.ac-paris.fr/fdva-2-fonctionnement-global-et-projets-innovants-133755',
    piecesAFournir: [...DOSSIER_COMMUN, 'Comptes et rapport d\'activité du dernier exercice', 'Budget prévisionnel de l\'association', 'Procès-verbal de la dernière assemblée générale'],
  },
  {
    cle: 'off-avignon-inscription-2027',
    titre: 'Inscription au festival Off d\'Avignon 2027 (3 au 24 juillet)',
    organisme: 'Avignon Festival & Compagnies (AF&C)', type: 'Autre',
    dateLimite: '2027-03-15', confirme: false, territoire: 'National',
    pieces: ['Moustiques', "Je rêvais d'un autre monde"],
    pourMauteurs: "Si un lieu du Off accueille une des pièces en 2027, l'inscription au programme se fait au printemps. Date de clôture pas encore publiée : vérifier sur le site du Off.",
    conditions: 'Contrat signé avec un théâtre du Off ; inscription en ligne du spectacle au programme et sur Ticket\'Off.',
    montant: 'Frais d\'inscription à la charge de la compagnie.',
    lien: 'https://www.festivaloffavignon.com',
    source: 'https://www.echodumardi.com/culture-loisirs/avignon-on-connait-desormais-les-dates-du-festival-off-2027/',
    piecesAFournir: ['Contrat avec le lieu', 'Visuel et texte de présentation', 'Licence d\'entrepreneur de spectacles'],
  },
  {
    cle: 'paris-diffusion-sept-dec-2027',
    titre: 'Ville de Paris : aide à la diffusion (représentations de septembre à décembre 2027)',
    organisme: 'Ville de Paris', type: 'Subvention',
    dateLimite: '2027-03-15', confirme: false, territoire: 'Paris',
    pieces: ['Moustiques', "Je rêvais d'un autre monde"],
    pourMauteurs: 'Pour une série dans un théâtre parisien à l\'automne 2027. Trois sessions par an : date estimée d\'après les sessions précédentes (16 novembre et 14 septembre 2026).',
    conditions: 'Contrat de coréalisation avec un lieu situé à Paris ; nombre minimal de dates selon la discipline ; compagnie professionnelle.',
    montant: "Jusqu'à 60 % du budget de la diffusion parisienne.",
    lien: 'https://www.paris.fr/pages/aide-a-la-creation-et-a-la-diffusion-d-uvres-5337',
    source: 'https://www.paris.fr/pages/aide-a-la-creation-et-a-la-diffusion-d-uvres-5337',
    piecesAFournir: [...DOSSIER_COMMUN, 'Contrat de coréalisation avec le lieu parisien', 'Budget de la diffusion', 'Dossier artistique', 'Dépôt sur Paris Asso'],
  },
  {
    cle: 'idf-creation-session2-2027',
    titre: 'Région Île-de-France : aide à la création (2e session 2027)',
    organisme: 'Région Île-de-France', type: 'Subvention',
    dateLimite: '2027-04-30', confirme: false, ouverture: 'avril', territoire: 'Île-de-France',
    pieces: ['Nouvelle création'],
    pourMauteurs: 'Pour la prochaine création de Mauteurs, pas pour les deux pièces déjà créées. Dépôt prévu en avril 2027 (dates prévisionnelles), vote en septembre.',
    conditions: 'Un lieu francilien partenaire, au moins deux coproducteurs financiers dont un francilien, un minimum de dates en cession.',
    montant: "40 % du budget éligible, jusqu'à 40 000 € ; bonus pour une diffusion en grande couronne.",
    lien: 'https://mesdemarches.iledefrance.fr',
    source: 'https://www.iledefrance.fr/aides-et-appels-a-projets/aide-la-creation-dans-le-domaine-du-spectacle-vivant',
    piecesAFournir: [...DOSSIER_COMMUN, 'Lettres des coproducteurs', 'Contrats ou lettres d\'engagement des lieux de diffusion', 'Budget de création', 'Dossier artistique'],
  },
  {
    cle: 'fonds-accessibilite-idf-2027',
    titre: "Fonds d'accessibilité des œuvres 2027",
    organisme: 'DRAC Île-de-France', type: 'Subvention',
    dateLimite: '2027-04-30', confirme: false, territoire: 'Île-de-France',
    pieces: ["Je rêvais d'un autre monde"],
    pourMauteurs: "Pour rendre « Je rêvais d'un autre monde » accessible (audiodescription, version facile à lire et à comprendre, boucle magnétique) et la vendre plus facilement au secteur du handicap.",
    conditions: "Achat ou développement d'outils d'accessibilité et formation à leur usage. Pas d'action culturelle ni de travaux.",
    montant: 'De 5 000 à 20 000 € en Île-de-France.',
    lien: 'https://www.culture.gouv.fr/catalogue-des-demarches-et-subventions/appels-a-projets-candidatures/fonds-d-accessibilite-des-oeuvres',
    source: 'https://www.culture.gouv.fr/catalogue-des-demarches-et-subventions/appels-a-projets-candidatures/fonds-d-accessibilite-des-oeuvres',
    piecesAFournir: [...DOSSIER_COMMUN, 'Devis des outils ou prestations', 'Budget du projet'],
  },
  {
    cle: 'off-avignon-emergence-2027',
    titre: 'Fonds de soutien Émergence et création du Off 2027',
    organisme: 'Avignon Festival & Compagnies (AF&C)', type: 'Aide à l\'écriture',
    dateLimite: '2027-04-30', confirme: false, ouverture: 'avril', territoire: 'National',
    pieces: ['Nouvelle création'],
    pourMauteurs: "« Moustiques » en a bénéficié en 2025. Réservé à une création nouvelle jouée au Off : à viser pour la prochaine pièce.",
    conditions: "Création originale pour le Off, au moins 9 représentations, compagnie créée après 2015 avec moins de 100 000 € de chiffre d'affaires.",
    montant: '55 € par jour et par artiste au plateau (bonus si artistes en situation de handicap).',
    lien: 'https://www.festivaloffavignon.com',
    source: 'https://www.festivaloffavignon.com/data/fm/DOCUMENTS/Supports_DISPOSITIFS/Fonds_de_soutien/Conditions_dacces_et_details_de_laide_2026.pdf',
    piecesAFournir: ['Contrat avec le lieu du Off', 'Budget de la création', 'Liste des artistes et de leurs cachets'],
  },
  {
    cle: 'artcena-textes-nov-2027',
    titre: 'ARTCENA : aide nationale à la création de textes dramatiques (session de novembre 2027)',
    organisme: 'ARTCENA', type: 'Aide à l\'écriture',
    dateLimite: '2027-06-15', confirme: false, territoire: 'National',
    pieces: ['Nouvelle création'],
    pourMauteurs: "Pour un nouveau texte de Benjamin Oppert (demande à son nom d'auteur). La session de mai 2027 est close depuis le 7 décembre 2026 ; date de la suivante estimée.",
    conditions: 'Dépôt par l\'auteur, tapuscrit anonymisé, récépissé signé avant la date limite.',
    montant: 'Selon le règlement ARTCENA.',
    lien: 'https://www.artcena.fr/aide-nationale-creation-de-textes-dramatiques/faire-une-demande',
    source: 'https://www.artcena.fr/aide-nationale-creation-de-textes-dramatiques/faire-une-demande',
    piecesAFournir: ['Tapuscrit anonymisé (A4, sans titre ni nom)', 'Note d\'intention anonymisée (3 000 à 5 000 signes)', 'Portrait JPEG'],
  },
  {
    cle: 'drac-idf-aide-projet-2028',
    titre: 'DRAC Île-de-France : aide au projet 2028 (création ou reprise)',
    organisme: 'DRAC Île-de-France (aides déconcentrées au spectacle vivant)', type: 'Subvention',
    dateLimite: '2027-10-21', confirme: false, ouverture: '1er septembre', territoire: 'Île-de-France',
    pieces: ['Moustiques', 'Nouvelle création'],
    pourMauteurs: "L'aide de l'État aux compagnies. Une reprise compte : « Moustiques » peut y prétendre si une tournée 2028 se dessine. Première demande : envoyer la fiche de renseignements à la DRAC avant le 10 octobre environ.",
    conditions: "Critères des aides déconcentrées au spectacle vivant (équipe professionnelle, dates de diffusion, partenaires). Commission en janvier 2028.",
    montant: 'Selon le projet (aucun barème publié).',
    lien: 'https://www.culture.gouv.fr/regions/drac-ile-de-france/aides-et-demarches-specifiques-ile-de-france/theatre',
    source: 'https://www.culture.gouv.fr/regions/drac-ile-de-france/aides-et-demarches-specifiques-ile-de-france/theatre',
    piecesAFournir: [...DOSSIER_COMMUN, 'Fiche de renseignements (premiers demandeurs)', 'Budget du projet', 'Dossier artistique', 'Lettres des lieux partenaires', 'Bilan des aides précédentes'],
  },
  {
    cle: 'idf-creation-session1-2028',
    titre: 'Région Île-de-France : aide à la création (1re session 2028)',
    organisme: 'Région Île-de-France', type: 'Subvention',
    dateLimite: '2027-11-03', confirme: false, ouverture: 'début octobre', territoire: 'Île-de-France',
    pieces: ['Nouvelle création'],
    pourMauteurs: 'Pour une création qui joue à partir de mars 2028. Date estimée d\'après la session 2027 (5 octobre au 3 novembre 2026).',
    conditions: 'Un lieu francilien partenaire, au moins deux coproducteurs financiers dont un francilien, un minimum de dates en cession.',
    montant: "40 % du budget éligible, jusqu'à 40 000 €.",
    lien: 'https://mesdemarches.iledefrance.fr',
    source: 'https://www.iledefrance.fr/aides-et-appels-a-projets/aide-la-creation-dans-le-domaine-du-spectacle-vivant',
    piecesAFournir: [...DOSSIER_COMMUN, 'Lettres des coproducteurs', 'Contrats des lieux de diffusion', 'Budget de création', 'Dossier artistique'],
  },
  {
    cle: 'haute-garonne-harcelement-2028',
    titre: 'Haute-Garonne : associations contre le harcèlement scolaire (année 2028-2029)',
    organisme: 'Conseil départemental de la Haute-Garonne', type: 'Appel à projets',
    dateLimite: '2027-11-30', confirme: false, territoire: 'Haute-Garonne',
    pieces: ['Moustiques'],
    pourMauteurs: "Exemple de ce que la vague 1 cherche : un département qui finance des interventions contre le harcèlement en collège. La session 2027-2028 a fermé le 30 novembre 2026 ; la suivante est estimée. Chercher l'équivalent dans les autres départements visés.",
    conditions: "Association loi 1901 à jour de ses obligations, expérience d'animation auprès des jeunes et compétence sur le harcèlement ; classes de 6e à 3e.",
    montant: "Selon le vote de l'assemblée départementale.",
    lien: 'https://www.haute-garonne.fr/subvention-aux-associations-intervenant-dans-la-lutte-contre-le-harcelement-scolaire',
    source: 'https://www.haute-garonne.fr/subvention-aux-associations-intervenant-dans-la-lutte-contre-le-harcelement-scolaire',
    piecesAFournir: [...DOSSIER_COMMUN, 'Présentation de l\'intervention (théâtre-forum)', 'Références en collèges', 'Budget par classe'],
  },
  {
    cle: 'beaumarchais-ecriture-theatre-2027',
    titre: 'Association Beaumarchais-SACD : aide à l\'écriture théâtrale 2027',
    organisme: 'Association Beaumarchais-SACD', type: 'Aide à l\'écriture',
    dateLimite: '', confirme: false, territoire: 'National',
    pieces: ['Nouvelle création'],
    pourMauteurs: "Pour un texte inédit de Benjamin Oppert en cours d'écriture. Le règlement renvoie aux dates publiées sur le site de l'association : à relever dès leur parution.",
    conditions: "Texte original en français, inédit, en cours d'écriture, pas encore créé.",
    montant: 'Environ 3 500 € net par lauréat en 2026.',
    lien: 'https://beaumarchais.asso.fr',
    source: 'https://beaumarchais.asso.fr/beaumarchais-reglement-theatre-2026',
    piecesAFournir: ['Extrait du texte en cours', 'Note d\'intention', 'Biographie de l\'auteur'],
  },
];

/** Repère d'un financement suivi (s'il vient du calendrier). */
export const repereDe = (cle?: string) => (cle ? REPERES_AIDES.find((r) => r.cle === cle) : undefined);
