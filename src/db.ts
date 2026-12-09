import Dexie, { type Table } from 'dexie';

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

export const CANAUX = ['E-mail', 'Téléphone', 'Rendez-vous', 'Courrier postal', 'Salon / festival', 'Autre'] as const;
export type Canal = (typeof CANAUX)[number];

export const CIVILITES = ['', 'Madame', 'Monsieur'] as const;
export type Civilite = (typeof CIVILITES)[number];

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
}

/** Liste de diffusion : un ensemble de destinataires réutilisable pour les envois groupés. */
export interface Liste {
  id?: number;
  nom: string;
  /** Contacts destinataires. */
  contactIds: number[];
  /** Institutions dont on utilise l'e-mail général. */
  institutionIds: number[];
}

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
  }
}

/** Tables partagées avec le serveur. */
export const TABLES_SYNCHRO = [
  'institutions', 'contacts', 'echanges', 'modeles', 'courriers', 'reglages', 'pieces', 'projets', 'evenements', 'appels',
  'listes', 'oppositions',
] as const;
export type TableSynchro = (typeof TABLES_SYNCHRO)[number];

let compteur = 0;
/**
 * Identifiant numérique unique d'un appareil à l'autre (horodatage + aléa), pour que deux appareils
 * qui créent une fiche hors ligne ne produisent jamais le même numéro.
 */
export function nouvelId(): number {
  compteur = (compteur + 1) % 1000;
  return Date.now() * 1000 + ((compteur * 7 + Math.floor(Math.random() * 1000)) % 1000);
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
    titre: '', type: 'Subvention', organisme: '', dateLimite: '', rappelJours: 21, montant: '', lien: '', statut: 'Repéré',
    notes: '', ...p,
  };
}

export const tacheVide = (): Tache => ({ id: Math.random().toString(36).slice(2, 10), libelle: '', echeance: '', faite: false, jalon: false });
