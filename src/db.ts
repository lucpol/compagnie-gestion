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
  }
}

/** Tables partagées avec le serveur. */
export const TABLES_SYNCHRO = ['institutions', 'contacts', 'echanges', 'modeles', 'courriers', 'reglages'] as const;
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
