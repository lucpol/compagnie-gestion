import Dexie, { type Table } from 'dexie';
import { DEFAUTS_ACTION, type Action } from './lib/actions';

/** Où en est la relation avec une institution (le « pipeline » de démarchage). */
export const STATUTS = [
  'À contacter',
  'Contacté',
  'En discussion',
  'Intéressé',
  'Programmé',
  'Refusé',
  'En sommeil',
] as const;
export type Statut = (typeof STATUTS)[number];

export const TYPES_INSTITUTION = [
  'Théâtre municipal',
  'Scène nationale',
  'Scène conventionnée',
  'CDN',
  'Théâtre privé',
  'Salle / lieu de spectacle',
  'Festival',
  'Lieu intermédiaire / tiers-lieu',
  'Centre culturel / MJC',
  'Médiathèque',
  'Établissement scolaire',
  'Collectivité (mairie, département, région)',
  'DRAC / État',
  'Fondation / mécène',
  'Société civile (SACD, Adami…)',
  'Compagnie / partenaire',
  'Presse / média',
  'Autre',
] as const;

/** Types qui achètent ou accueillent des spectacles : le filtre « Programmateurs seulement ». */
export const TYPES_PROGRAMMATEURS: readonly string[] = [
  'Théâtre municipal', 'Scène nationale', 'Scène conventionnée', 'CDN', 'Théâtre privé', 'Salle / lieu de spectacle', 'Festival',
  'Lieu intermédiaire / tiers-lieu', 'Centre culturel / MJC', 'Médiathèque', 'Établissement scolaire', 'Collectivité (mairie, département, région)',
];

export const CANAUX = ['E-mail', 'Téléphone', 'Rendez-vous', 'Courrier postal', 'Salon / festival', 'Autre'] as const;
export type Canal = (typeof CANAUX)[number];

export const CIVILITES = ['', 'Madame', 'Monsieur'] as const;
export type Civilite = (typeof CIVILITES)[number];

/** Probabilité d'intérêt a priori (0-100), par pièce ; score et piece = la meilleure. */
export interface Interet { score: number; piece: string; parPiece: { piece: string; score: number }[]; raison: string; date: string }

export interface Institution {
  id?: number;
  nom: string;
  type: string;
  ville: string;
  departement: string;
  region: string;
  adresse: string;
  siteWeb: string;
  email: string;
  telephone: string;
  statut: Statut;
  /** 1 = haute, 2 = normale, 3 = basse */
  priorite: 1 | 2 | 3;
  tags: string[];
  notes: string;
  creeLe: string;
  modifieLe: string;
  /** Position trouvée par géocodage (adresse ou ville), pour la carte. */
  lat?: number;
  lon?: number;
  /** Code INSEE du département (« 56 », « 2A »…), rempli par le géocodage ou à la main ; « ETR » à l'étranger. */
  codeDepartement?: string;
  /** Vide ou « France » pour la France. */
  pays?: string;
  /** Adresse + ville au moment du géocodage : on relocalise si elles changent. */
  geocodeDe?: string;
  /** RGPD : où les coordonnées ont été trouvées. */
  sourceDonnees?: string;
  /** Onglet Cibles : true = ajoutée à la main, false = éliminée à la main (cachée même si elle est dans une liste), absent = selon son activité. */
  cible?: boolean;
  /** Dernière probabilité d'intérêt estimée (tri d'une liste ou conseil d'approche). */
  interet?: Interet;
  /** SIRET (ou SIREN) de la structure, pour éviter les doublons. */
  siret?: string;
  /** Code d'activité (NAF / APE), ex. 90.04Z. */
  naf?: string;
  /** Identifiant dans le jeu de données d'origine (« basilic:… », « platesv:… »…), pour ne pas importer deux fois. */
  idSource?: string;
  /** La structure ne publie qu'un formulaire de contact, sans adresse nominative : pas de reconstitution d'adresse (CNIL). */
  formulaireSeul?: boolean;
}

/** D'où vient l'adresse e-mail d'un contact (RGPD : la source doit être documentée). */
export const ORIGINES_EMAIL = [
  'Communiquée par la personne',
  'Publiée par la structure',
  'Publiée par la personne (site, réseau professionnel)',
  'Reconstituée (déduite du format prenom.nom@…)',
] as const;
export type OrigineEmail = (typeof ORIGINES_EMAIL)[number] | '';
export const ORIGINE_RECONSTITUEE: OrigineEmail = 'Reconstituée (déduite du format prenom.nom@…)';

/** Vérification au cas par cas exigée par la CNIL avant d'utiliser une adresse reconstituée. */
export interface VerifReconstitution {
  /** La personne a une présence professionnelle visible en ligne (fonction publique, annuaire, réseau pro). */
  presenceEnLigne: boolean;
  /** La structure n'a pas pris de mesure pour limiter les contacts (formulaire seul, adresses masquées…). */
  pasDeRestriction: boolean;
  /** Pourquoi cette personne précisément (lien entre sa fonction et la sollicitation). */
  justification: string;
  /** Date de la vérification, vide tant qu'elle n'est pas faite. */
  valideLe: string;
}

export interface Contact {
  id?: number;
  institutionId?: number;
  civilite: Civilite;
  prenom: string;
  nom: string;
  fonction: string;
  email: string;
  telephone: string;
  notes: string;
  creeLe: string;
  modifieLe: string;
  /** RGPD : origine de l'adresse e-mail. */
  origineEmail?: OrigineEmail;
  /** RGPD : où les coordonnées ont été trouvées (page web, salon, carte de visite…). */
  sourceDonnees?: string;
  /** RGPD : date de collecte (AAAA-MM-JJ). */
  collecteLe?: string;
  verifReconstitution?: VerifReconstitution;
}

/** Liste d'opposition permanente : adresses (ou domaines « @exemple.fr ») à ne plus jamais solliciter. */
export interface Opposition {
  id?: number;
  /** Adresse en minuscules, ou « @domaine » pour toute une structure. */
  valeur: string;
  nom: string;
  date: string;
  canal: string;
  motif: string;
}

export interface Echange {
  id?: number;
  /** AAAA-MM-JJ */
  date: string;
  canal: Canal;
  sens: 'envoyé' | 'reçu';
  institutionId?: number;
  contactId?: number;
  objet: string;
  resume: string;
  prochaineAction: string;
  /** AAAA-MM-JJ, vide si aucune relance prévue */
  relanceLe: string;
  relanceFaite: boolean;
  courrierId?: number;
}

export interface Modele {
  id?: number;
  titre: string;
  categorie: string;
  objet: string;
  corps: string;
}

export interface Courrier {
  id?: number;
  date: string;
  modeleId?: number;
  institutionId?: number;
  contactId?: number;
  objet: string;
  corps: string;
  statut: 'brouillon' | 'envoyé';
}

export interface Compagnie {
  nom: string;
  signataire: string;
  fonctionSignataire: string;
  adresse: string;
  ville: string;
  email: string;
  telephone: string;
  siteWeb: string;
  siret: string;
  licence: string;
}

// ---------- Phase 2 : organisation ----------

export const STATUTS_PIECE = ['En écriture', 'En création', 'Disponible en diffusion', 'Archivée'] as const;
export interface Piece {
  id?: number;
  titre: string;
  auteur: string;
  anneeEcriture: string;
  genre: string;
  public: string;
  dureeMinutes: number | '';
  nbInterpretes: number | '';
  distribution: string;
  resume: string;
  ficheTechnique: string;
  statut: (typeof STATUTS_PIECE)[number];
  deposeeSacd: boolean;
  numeroSacd: string;
  lienDossier: string;
  notes: string;
  /** Montrée sur le site de la compagnie. */
  surLeSite?: boolean;
  /** Univers visuel (charte) : couleur dominante et accent. Vide : celui prévu par la charte pour ce titre. */
  univers?: { dominante: string; accent: string };
  // ----- Site internet (facultatif) -----
  /** Accroche d'une ou deux phrases, en tête de la page de la pièce. */
  accroche?: string;
  /** Thème pour le référencement (« le harcèlement scolaire »…). */
  theme?: string;
  /** Âge minimum conseillé. */
  ageMin?: number | '';
  /** Citations de presse, une par ligne : « texte » (Média). */
  citations?: string;
  /** Bande-annonce : lien YouTube, ou vidéo fournie avec l'outil (« moustiques-bande-annonce.mp4 », dans public/videos). */
  teaser?: string;
  /** Extraits vidéo, un par ligne : lien | titre. */
  extraits?: string;
  /** Lien privé de la captation intégrale (Vimeo) : jamais publié sur le site. */
  captation?: string;
  /** Photos, une par ligne : fichier ou lien | crédit. Un nom de fichier seul désigne une image fournie avec l'outil (site-images/). */
  photos?: string;
  /** Prix de cession indicatif affiché dans l'espace pro (« à partir de 1 800 € HT »), vide = sur demande. */
  prixIndicatif?: string;
  /** Actions culturelles proposées autour de la pièce. */
  ateliers?: string;
  /** Partenaires et soutiens, séparés par des virgules. */
  soutiens?: string;
  /** À qui s'adresse la pièce (section « Pour qui » de la page). */
  pourQui?: string;
  /** Arguments pour les programmateurs, un par ligne : titre | texte (page pro de la pièce). */
  argumentsPro?: string;
}

export const TYPES_PROJET = ['Création', 'Reprise', 'Tournée', 'Résidence', 'Action culturelle', 'Écriture', 'Autre'] as const;
export const STATUTS_PROJET = ['Idée', 'En préparation', 'En cours', 'Terminé', 'Abandonné'] as const;
export interface Tache {
  id: string;
  libelle: string;
  echeance: string;
  faite: boolean;
  /** Étape marquante (première, dépôt de dossier…), mise en avant dans l'agenda. */
  jalon: boolean;
}
/** Ligne du budget d'un projet (montants en euros). */
export interface LigneBudget {
  id: string;
  sens: 'depense' | 'recette';
  categorie: string;
  libelle: string;
  prevu: number | '';
  reel: number | '';
}
export const CATEGORIES_DEPENSE = ['Salaires artistes', 'Salaires technique', 'Décor, costumes, accessoires', 'Déplacements, hébergement, repas', 'Droits d\'auteur (SACD)', 'Communication', 'Location de lieu / matériel', 'Administration, assurance', 'Autre'] as const;
export const CATEGORIES_RECETTE = ['Cessions / ventes du spectacle', 'Subventions publiques', 'Coproductions', 'Billetterie', 'Mécénat, dons', 'Aides (SACD, Adami, Spedidam…)', 'Fonds propres', 'Autre'] as const;

export interface Projet {
  id?: number;
  titre: string;
  type: (typeof TYPES_PROJET)[number];
  statut: (typeof STATUTS_PROJET)[number];
  pieceId?: number;
  dateDebut: string;
  dateFin: string;
  description: string;
  partenaires: number[];
  taches: Tache[];
  notes: string;
  budget?: LigneBudget[];
}

export const TYPES_EVENEMENT = ['Représentation', 'Répétition', 'Résidence', 'Écriture', 'Rendez-vous', 'Festival / salon', 'Autre'] as const;
export interface Evenement {
  id?: number;
  titre: string;
  type: (typeof TYPES_EVENEMENT)[number];
  debut: string;
  fin: string;
  heure: string;
  lieu: string;
  institutionId?: number;
  projetId?: number;
  pieceId?: number;
  notes: string;
  /** Lien de réservation chez le lieu (affiché sur le site). */
  billetterie?: string;
  /** Public de la séance (scolaire, tout public…), affiché sur le site. */
  publicSeance?: string;
}

/** Demande envoyée par le formulaire du site (créée par le serveur, traitée dans l'outil). */
export const STATUTS_DEMANDE = ['Nouvelle', 'Traitée', 'Écartée'] as const;
export interface Demande {
  id?: number;
  /** Date et heure ISO de réception. */
  date: string;
  statut: (typeof STATUTS_DEMANDE)[number];
  structure: string;
  nom: string;
  fonction: string;
  email: string;
  telephone: string;
  ville: string;
  pieces: string;
  objet: string;
  periode: string;
  message: string;
  /** Page du site d'où vient la demande. */
  page: string;
  institutionId?: number;
  contactId?: number;
  echangeId?: number;
}

export const TYPES_APPEL = ['Subvention', 'Appel à projets', 'Résidence', 'Aide à l\'écriture', 'Prix / bourse', 'Mécénat', 'Autre'] as const;
export const STATUTS_APPEL = ['Repéré', 'En préparation', 'Déposé', 'Accepté', 'Refusé', 'Abandonné'] as const;
export interface Appel {
  id?: number;
  titre: string;
  type: (typeof TYPES_APPEL)[number];
  organisme: string;
  institutionId?: number;
  projetId?: number;
  dateLimite: string;
  /** Nombre de jours avant la date limite où le rappel apparaît sur l'accueil. */
  rappelJours: number;
  montant: string;
  lien: string;
  statut: (typeof STATUTS_APPEL)[number];
  notes: string;
  /** Pièce présentée dans le dossier (préremplissage). */
  pieceId?: number;
  /** Repère du calendrier des aides dont vient ce financement (src/data/aides-2027.ts). */
  repere?: string;
  /** Date limite estimée, pas encore publiée par l'organisme. */
  aConfirmer?: boolean;
}

/** Liste de diffusion : un ensemble de destinataires réutilisable pour les envois groupés. */
export interface Liste {
  id?: number;
  nom: string;
  /** Contacts destinataires. */
  contactIds: number[];
  /** Institutions dont on utilise l'e-mail général. */
  institutionIds: number[];
  /** Vague de démarchage : date du début (les envois antérieurs ne comptent pas dans le suivi). */
  debutVague?: string;
}

/** Conseil d'approche proposé par Claude pour une institution, gardé en historique. */
export interface Analyse {
  id?: number;
  institutionId: number;
  /** Date et heure ISO. */
  date: string;
  /** Précision donnée par l'utilisateur, s'il y en avait une. */
  consigne: string;
  par: string;
  /** Probabilité d'intérêt estimée, de 0 à 100 : la meilleure, et le détail par pièce (absents des premières analyses). */
  score?: number;
  scores?: { piece: string; score: number }[];
  raisonScore?: string;
  piece: string; pourquoi: string; angle: string; cible: string; moment: string; financements: string[];
  prochaineEtape: string; objetMail: string; mail: string; aVerifier: string[];
}

// ---------- Ventes : suivi des pistes de diffusion ----------

/** Étapes d'une piste de vente et chance de signer associée (plan de diffusion 2027-28). */
export const ETAPES_PISTE = [
  { etape: 'Repérée', chance: 0 },
  { etape: 'Contactée', chance: 0.05 },
  { etape: 'Intéressée', chance: 0.15 },
  { etape: 'Option posée', chance: 0.5 },
  { etape: 'Devis envoyé', chance: 0.7 },
  { etape: 'Contrat signé', chance: 1 },
  { etape: 'Jouée', chance: 1 },
  { etape: 'Perdue ou en veille', chance: 0 },
] as const;
export type EtapePiste = (typeof ETAPES_PISTE)[number]['etape'];
export const MARCHES = ['Scènes, villes, festivals', 'Collèges, lycées, départements', 'Handicap et travail social', 'Entreprises'] as const;
export const FORMULES = [
  'Représentation en salle', 'Série de représentations', 'Formule établissement', 'Entreprise (représentation + débat)',
  'Théâtre-forum', 'Atelier seul', 'Autre',
] as const;

/** Une chance de vendre une pièce à une institution, pour une période. */
export interface Piste {
  id?: number;
  institutionId?: number;
  contactId?: number;
  pieceId?: number;
  marche: (typeof MARCHES)[number];
  formule: (typeof FORMULES)[number];
  nbDates: number;
  /** Montant total espéré (cessions), en euros. */
  montant: number | '';
  /** Mois où les dates seraient jouées, « AAAA-MM ». */
  moisVise: string;
  etape: EtapePiste;
  prochaineAction: string;
  prochaineActionLe: string;
  /** Date limite de l'option posée. */
  echeanceOption: string;
  /** Rempli automatiquement au passage à « Contrat signé ». */
  signeeLe: string;
  raisonPerte: string;
  notes: string;
  creeLe: string;
  modifieLe: string;
}

// ---------- Phase 3 : administration et argent ----------

export type TypeFacture = 'devis' | 'facture' | 'avoir';
export const STATUTS_DEVIS = ['Brouillon', 'Envoyé', 'Accepté', 'Refusé'] as const;
export const STATUTS_FACTURE = ['Brouillon', 'Émise', 'Payée', 'Annulée'] as const;
export interface LigneFacture {
  id: string;
  libelle: string;
  quantite: number | '';
  prixUnitaire: number | '';
  /** Taux en %, ignoré si la compagnie n'est pas assujettie à la TVA. */
  tauxTva: number;
}
export interface Facture {
  id?: number;
  type: TypeFacture;
  /** Attribué à l'émission (numérotation continue par année), vide pour un brouillon. */
  numero: string;
  date: string;
  /** Date limite de paiement (facture) ou de validité (devis). */
  echeance: string;
  institutionId?: number;
  projetId?: number;
  /** Nom et adresse du client tels qu'ils figurent sur le document (figés à l'émission). */
  client: string;
  sirenClient: string;
  objet: string;
  lignes: LigneFacture[];
  statut: string;
  payeeLe: string;
  modePaiement: string;
  notes: string;
  /** Devis d'origine d'une facture, ou facture corrigée par un avoir. */
  origineId?: number;
  /** Structure qui émet le document (voir Réglages › Facturation). */
  emetteurId?: string;
  creeLe: string;
}

// ---------- Comptes et budgets ----------

/** Recette ou dépense saisie à la main (les factures payées comptent d'elles-mêmes, sans saisie). */
export const MODES_PAIEMENT = ['Virement', 'Carte', 'Chèque', 'Espèces', 'Prélèvement', 'HelloAsso / en ligne', 'Autre'] as const;
export interface Operation {
  id?: number;
  date: string;
  libelle: string;
  /** Montant positif, en euros. */
  montant: number;
  sens: 'recette' | 'depense';
  categorie: string;
  /** Structure concernée (association, entreprise individuelle…), comme pour les factures. */
  emetteurId?: string;
  projetId?: number;
  tiers: string;
  modePaiement: string;
  /** Rapprochée avec le relevé de banque. */
  pointee: boolean;
  notes: string;
  creeLe: string;
}

// ---------- Association ----------

export const ROLES_MEMBRE = ['Président·e', 'Trésorier·ère', 'Secrétaire', 'Membre du bureau', 'Membre du CA', 'Adhérent·e', 'Membre d\'honneur', 'Bénévole'] as const;
export interface Membre {
  id?: number;
  prenom: string;
  nom: string;
  email: string;
  telephone: string;
  adresse: string;
  roles: string[];
  /** Date d'entrée dans l'association. */
  depuis: string;
  /** Années de cotisation réglées, avec montant et date : { "2026": { montant: 20, le: "2026-10-02" } }. */
  cotisations: Record<string, { montant: number; le: string }>;
  notes: string;
  /** Plus membre (démission, radiation) : gardé pour l'historique. */
  sorti: string;
  creeLe: string;
}

export const TYPES_REUNION = ['Assemblée générale ordinaire', 'Assemblée générale extraordinaire', 'Conseil d\'administration', 'Bureau'] as const;
export interface Reunion {
  id?: number;
  type: (typeof TYPES_REUNION)[number];
  date: string;
  lieu: string;
  ordreDuJour: string;
  /** Membres présents ou représentés. */
  presents: number[];
  representes: number[];
  decisions: string;
  /** Procès-verbal (texte), signé ensuite par le président et le secrétaire. */
  pv: string;
  convocationEnvoyeeLe: string;
  pvSigneLe: string;
  creeLe: string;
}

/** Obligation récurrente ou ponctuelle (AG, déclaration, licence, assurance…), avec son échéance. */
export interface Obligation {
  id?: number;
  /** Identifiant de modèle (obligations proposées par l'outil), vide pour une obligation ajoutée à la main. */
  modele: string;
  titre: string;
  domaine: string;
  echeance: string;
  /** Tous les combien de mois elle revient (12 = chaque année, 0 = une fois). */
  periodiciteMois: number;
  detail: string;
  source: string;
  faiteLe: string;
  notes: string;
}

/** Un numéro de la veille du vendredi, déposé par la tâche planifiée (lecture seule dans l'outil). */
export interface ArticleVeille { theme: string; titre: string; resume: string; lien: string }
export interface ActionVeille { action: string; responsable: string; echeance: string; section: string }
export interface Newsletter {
  id?: number;
  /** Date du numéro (AAAA-MM-JJ). */
  date: string;
  titre: string;
  aRetenir: string[];
  articles: ArticleVeille[];
  actions: ActionVeille[];
  /** Adresse du PDF sur le serveur (api/veille/AAAA-MM-JJ.pdf). */
  pdf: string;
  recueLe: string;
}

/** Régime de TVA de la compagnie : il détermine la mention portée sur les factures. */
export const REGIMES_TVA = {
  franchise: 'TVA non applicable, art. 293 B du CGI',
  association: 'Association non assujettie à la TVA (art. 261-7-1° du CGI)',
  assujetti: '',
} as const;
export type RegimeTva = keyof typeof REGIMES_TVA;
/** Une structure qui émet des devis et factures (association, entreprise individuelle…), avec sa propre numérotation. */
export const FORMES_EMETTEUR = ['Association', 'Entreprise individuelle', 'Société', 'Autre'] as const;
export interface Emetteur {
  id: string;
  nom: string;
  forme: (typeof FORMES_EMETTEUR)[number];
  adresse: string;
  email: string;
  telephone: string;
  siret: string;
  ape: string;
  /** Licence d'entrepreneur du spectacle (vide si sans objet). */
  licence: string;
  regimeTva: RegimeTva;
  /** Taux par défaut des nouvelles lignes (5,5 % pour la vente de spectacles). */
  tauxDefaut: number;
  iban: string;
  bic: string;
  /** Lettre(s) ajoutée(s) aux numéros pour distinguer les séries (F-M-2026-001…) ; vide pour la série historique. */
  prefixe: string;
  /** Texte libre ajouté en bas des documents. */
  mentions: string;
}
export interface Facturation {
  emetteurs: Emetteur[];
  delaiPaiementJours: number;
  validiteDevisJours: number;
}
export const FACTURATION_DEFAUT: Facturation = { emetteurs: [], delaiPaiementJours: 30, validiteDevisJours: 60 };

export function nouvelEmetteur(p: Partial<Emetteur> = {}): Emetteur {
  return {
    id: Math.random().toString(36).slice(2, 10), nom: '', forme: 'Association', adresse: '', email: '', telephone: '', siret: '', ape: '',
    licence: '', regimeTva: 'franchise', tauxDefaut: 5.5, iban: '', bic: '', prefixe: '', mentions: '', ...p,
  };
}

/**
 * Lit les réglages de facturation. Les anciens réglages (un seul émetteur, la compagnie) deviennent
 * le premier émetteur, avec la série de numéros historique (sans préfixe).
 */
export async function lireFacturation(base: BaseCompagnie = db): Promise<Facturation> {
  const brut = ((await base.reglages.get('facturation'))?.valeur ?? {}) as Partial<Facturation> & Record<string, unknown>;
  const f: Facturation = { ...FACTURATION_DEFAUT, ...brut, emetteurs: brut.emetteurs ?? [] };
  if (!f.emetteurs.length) {
    const c = await lireCompagnie(base);
    f.emetteurs = [nouvelEmetteur({
      id: 'principal', nom: c.nom, adresse: [c.adresse, c.ville].filter(Boolean).join('\n'), email: c.email, telephone: c.telephone, siret: c.siret, licence: c.licence,
      regimeTva: (brut.regimeTva as RegimeTva) ?? 'franchise', tauxDefaut: (brut.tauxDefaut as number) ?? 5.5, iban: (brut.iban as string) ?? '', bic: (brut.bic as string) ?? '',
      mentions: (brut.mentions as string) ?? '',
    })];
  }
  return f;
}

/** L'émetteur d'un document (le premier par défaut, pour les documents créés avant les émetteurs multiples). */
export const emetteurDe = (f: Pick<Facture, 'emetteurId'>, r: Facturation): Emetteur => r.emetteurs.find((e) => e.id === f.emetteurId) ?? r.emetteurs[0] ?? nouvelEmetteur({ id: 'principal' });

export interface Reglage {
  cle: string;
  valeur: unknown;
}

export class BaseCompagnie extends Dexie {
  institutions!: Table<Institution, number>;
  contacts!: Table<Contact, number>;
  echanges!: Table<Echange, number>;
  modeles!: Table<Modele, number>;
  courriers!: Table<Courrier, number>;
  reglages!: Table<Reglage, string>;
  pieces!: Table<Piece, number>;
  projets!: Table<Projet, number>;
  evenements!: Table<Evenement, number>;
  appels!: Table<Appel, number>;
  listes!: Table<Liste, number>;
  oppositions!: Table<Opposition, number>;
  factures!: Table<Facture, number>;
  analyses!: Table<Analyse, number>;
  demandes!: Table<Demande, number>;
  operations!: Table<Operation, number>;
  membres!: Table<Membre, number>;
  reunions!: Table<Reunion, number>;
  obligations!: Table<Obligation, number>;
  actions!: Table<Action, number>;
  pistes!: Table<Piste, number>;
  newsletters!: Table<Newsletter, number>;

  constructor(nom = 'compagnie-gestion') {
    super(nom);
    this.version(1).stores({
      institutions: '++id, nom, type, statut, ville, region, priorite, *tags',
      contacts: '++id, institutionId, nom',
      echanges: '++id, date, institutionId, contactId, relanceLe',
      modeles: '++id, titre, categorie',
      courriers: '++id, date, institutionId, contactId',
      reglages: 'cle',
    });
    this.version(2).stores({
      pieces: '++id, titre, statut',
      projets: '++id, titre, statut, pieceId, *partenaires',
      evenements: '++id, debut, institutionId, projetId, pieceId',
      appels: '++id, dateLimite, statut, institutionId, projetId',
    });
    this.version(3).stores({
      institutions: '++id, nom, type, statut, ville, region, priorite, *tags, codeDepartement',
      listes: '++id, nom',
    });
    this.version(4).stores({ oppositions: '++id, valeur' });
    this.version(5).stores({ factures: '++id, type, numero, date, statut, institutionId, projetId' });
    this.version(6).stores({ analyses: '++id, institutionId, date' });
    this.version(7).stores({ demandes: '++id, date, statut' });
    this.version(8).stores({ pistes: '++id, institutionId, pieceId, etape, moisVise, prochaineActionLe' });
    this.version(9).stores({
      operations: '++id, date, sens, emetteurId, projetId',
      membres: '++id, nom',
      reunions: '++id, date, type',
      obligations: '++id, echeance, modele',
    });
    this.version(10).stores({ newsletters: '++id, date' });
    this.version(11).stores({ actions: '++id, role, etat, source, echeance, reference' });
    // Fiches anciennes, importées ou synchronisées : un champ texte absent ne doit jamais faire planter une page.
    this.institutions.hook('reading', (i) => completer(i, DEFAUTS_INSTITUTION));
    this.contacts.hook('reading', (c) => completer(c, DEFAUTS_CONTACT));
    this.factures.hook('reading', (f) => completer(f, DEFAUTS_FACTURE));
    this.listes.hook('reading', (l) => completer(l, DEFAUTS_LISTE));
    this.newsletters.hook('reading', (n) => completer(n, DEFAUTS_NEWSLETTER));
    this.actions.hook('reading', (a) => completer(a, DEFAUTS_ACTION));
  }
}

const DEFAUTS_INSTITUTION = { nom: '', type: '', ville: '', departement: '', region: '', adresse: '', siteWeb: '', email: '', telephone: '', statut: 'À contacter', tags: [] as string[], notes: '' };
const DEFAUTS_NEWSLETTER = { date: '', titre: '', aRetenir: [] as string[], articles: [] as unknown[], actions: [] as unknown[], pdf: '', recueLe: '' };
const DEFAUTS_LISTE = { nom: '', institutionIds: [] as number[], contactIds: [] as number[] };
const DEFAUTS_CONTACT = { civilite: '', prenom: '', nom: '', fonction: '', email: '', telephone: '', notes: '' };
const DEFAUTS_FACTURE = { numero: '', date: '', echeance: '', client: '', sirenClient: '', objet: '', lignes: [] as unknown[], statut: 'Brouillon', payeeLe: '', notes: '' };

/** Remplit les champs absents (undefined ou null) d'une fiche lue, sans toucher aux autres. */
export function completer<T extends object>(fiche: T, defauts: Record<string, unknown>): T {
  if (!fiche) return fiche;
  const f = fiche as Record<string, unknown>;
  for (const [k, v] of Object.entries(defauts)) if (f[k] == null) f[k] = Array.isArray(v) ? [] : v;
  return fiche;
}

/** Tables partagées avec le serveur. */
export const TABLES_SYNCHRO = [
  'institutions', 'contacts', 'echanges', 'modeles', 'courriers', 'reglages', 'pieces', 'projets', 'evenements', 'appels',
  'listes', 'oppositions', 'factures', 'analyses', 'demandes', 'pistes', 'operations', 'membres', 'reunions', 'obligations',
  'newsletters', 'actions',
] as const;
export type TableSynchro = (typeof TABLES_SYNCHRO)[number];

let dernierId = 0;
/**
 * Identifiant numérique unique d'un appareil à l'autre (horodatage en microsecondes fictives + aléa),
 * pour que deux appareils qui créent une fiche hors ligne ne produisent jamais le même numéro.
 * Strictement croissant sur un appareil : un import de milliers de fiches dans la même milliseconde ne crée pas de collision.
 */
export function nouvelId(): number {
  dernierId = Math.max(Date.now() * 1000 + Math.floor(Math.random() * 1000), dernierId + 1);
  return dernierId;
}

export const db = new BaseCompagnie();

export const maintenant = () => new Date().toISOString();
export const aujourdhui = () => dateLocale(new Date());

export function dateLocale(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function dansNJours(n: number, depuis = new Date()): string {
  const d = new Date(depuis);
  d.setDate(d.getDate() + n);
  return dateLocale(d);
}

export function formatDate(iso: string): string {
  if (!iso) return '';
  const [a, m, j] = iso.slice(0, 10).split('-').map(Number);
  return new Date(a, m - 1, j).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function nouvelleInstitution(partiel: Partial<Institution> = {}): Institution {
  const t = maintenant();
  return {
    nom: '', type: 'Théâtre municipal', ville: '', departement: '', region: '', adresse: '',
    siteWeb: '', email: '', telephone: '', statut: 'À contacter', priorite: 2, tags: [], notes: '',
    creeLe: t, modifieLe: t, ...partiel,
  };
}

export function nouveauContact(partiel: Partial<Contact> = {}): Contact {
  const t = maintenant();
  return {
    civilite: '', prenom: '', nom: '', fonction: '', email: '', telephone: '', notes: '',
    origineEmail: '', sourceDonnees: '', collecteLe: aujourdhui(),
    creeLe: t, modifieLe: t, ...partiel,
  };
}

export function nouvelEchange(partiel: Partial<Echange> = {}): Echange {
  return {
    date: aujourdhui(), canal: 'E-mail', sens: 'envoyé', objet: '', resume: '', prochaineAction: '',
    relanceLe: '', relanceFaite: false, ...partiel,
  };
}

export const COMPAGNIE_VIDE: Compagnie = {
  nom: '', signataire: '', fonctionSignataire: '', adresse: '', ville: '', email: '', telephone: '',
  siteWeb: '', siret: '', licence: '',
};

export async function lireCompagnie(base: BaseCompagnie = db): Promise<Compagnie> {
  const r = await base.reglages.get('compagnie');
  return { ...COMPAGNIE_VIDE, ...((r?.valeur as Partial<Compagnie>) ?? {}) };
}

export function nomContact(c?: Pick<Contact, 'prenom' | 'nom'>): string {
  if (!c) return '';
  return [c.prenom, c.nom].filter(Boolean).join(' ');
}

export function nouvellePiece(p: Partial<Piece> = {}): Piece {
  return {
    titre: '', auteur: '', anneeEcriture: '', genre: '', public: 'Tout public', dureeMinutes: '', nbInterpretes: '',
    distribution: '', resume: '', ficheTechnique: '', statut: 'En écriture', deposeeSacd: false, numeroSacd: '',
    lienDossier: '', notes: '', ...p,
  };
}

export function nouveauProjet(p: Partial<Projet> = {}): Projet {
  return {
    titre: '', type: 'Création', statut: 'Idée', dateDebut: '', dateFin: '', description: '', partenaires: [], taches: [],
    notes: '', ...p,
  };
}

export function nouvelEvenement(p: Partial<Evenement> = {}): Evenement {
  return { titre: '', type: 'Représentation', debut: aujourdhui(), fin: '', heure: '', lieu: '', notes: '', ...p };
}

export function nouvelAppel(p: Partial<Appel> = {}): Appel {
  return {
    titre: '', type: 'Subvention', organisme: '', dateLimite: '', rappelJours: 42, montant: '', lien: '', statut: 'Repéré',
    notes: '', ...p,
  };
}

export const tacheVide = (): Tache => ({ id: Math.random().toString(36).slice(2, 10), libelle: '', echeance: '', faite: false, jalon: false });

export const ligneVide = (tauxTva = 0): LigneFacture => ({ id: Math.random().toString(36).slice(2, 10), libelle: '', quantite: 1, prixUnitaire: '', tauxTva });
export const ligneBudgetVide = (sens: LigneBudget['sens']): LigneBudget => ({ id: Math.random().toString(36).slice(2, 10), sens, categorie: sens === 'depense' ? CATEGORIES_DEPENSE[0] : CATEGORIES_RECETTE[0], libelle: '', prevu: '', reel: '' });

export function nouvelleFacture(p: Partial<Facture> = {}): Facture {
  return {
    type: 'facture', numero: '', date: aujourdhui(), echeance: '', client: '', sirenClient: '', objet: '', lignes: [],
    statut: 'Brouillon', payeeLe: '', modePaiement: 'Virement', notes: '', creeLe: maintenant(), ...p,
  };
}

export function nouvellePiste(p: Partial<Piste> = {}): Piste {
  const t = maintenant();
  return {
    marche: 'Scènes, villes, festivals', formule: 'Représentation en salle', nbDates: 1, montant: '', moisVise: '', etape: 'Repérée',
    prochaineAction: '', prochaineActionLe: '', echeanceOption: '', signeeLe: '', raisonPerte: '', notes: '', creeLe: t, modifieLe: t, ...p,
  };
}
