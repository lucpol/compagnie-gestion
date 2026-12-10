/** Le menu : 8 catégories, chacune avec ses sous-onglets, et Réglages à part. */
export interface Onglet {
  to: string;
  label: string;
  /** Libellé court pour les pastilles sur téléphone. */
  court?: string;
  /** Autres débuts d'adresse qui rendent cet onglet actif (fiches de détail, anciennes adresses). */
  aussi?: string[];
}
export interface Categorie { cle: string; label: string; court?: string; ico: string; onglets: Onglet[] }

export const CATEGORIES: Categorie[] = [
  { cle: 'accueil', label: 'Accueil', ico: '◎', onglets: [
    { to: '/', label: 'Accueil' },
    { to: '/tableau-de-bord', label: 'Tableau de bord du lundi', court: 'Lundi' },
    { to: '/actions', label: 'Suivi des actions', court: 'Actions' },
    { to: '/pilotage', label: 'Tableaux de bord', court: 'Tableaux' },
    { to: '/agenda', label: 'Agenda' },
  ] },
  { cle: 'carnet', label: "Carnet d'adresses", court: 'Carnet', ico: '⌂', onglets: [
    { to: '/institutions', label: 'Institutions', aussi: ['/carte'] },
    { to: '/contacts', label: 'Contacts' },
    { to: '/echanges', label: 'Échanges' },
  ] },
  { cle: 'demarchage', label: 'Démarchage', ico: '↻', onglets: [
    { to: '/cibles', label: 'Cibles' },
    { to: '/listes', label: 'Listes de diffusion', court: 'Listes' },
    { to: '/courriers', label: 'Courriers', aussi: ['/modeles'] },
    { to: '/envoi', label: 'Envoi groupé', court: 'Envoi' },
    { to: '/demarchage', label: 'Suivi du démarchage', court: 'Suivi' },
    { to: '/relances', label: 'Relances' },
    { to: '/export', label: 'Exporter' },
  ] },
  { cle: 'pieces', label: 'Pièces et ventes', court: 'Pièces', ico: '❡', onglets: [
    { to: '/catalogue', label: 'Catalogue' },
    { to: '/projets', label: 'Projets' },
    { to: '/ventes', label: 'Ventes' },
  ] },
  { cle: 'finances', label: 'Finances', ico: '€', onglets: [
    { to: '/factures', label: 'Devis et factures', court: 'Factures' },
    { to: '/comptes', label: 'Comptes et budgets', court: 'Comptes' },
    { to: '/financements', label: 'Financements' },
  ] },
  { cle: 'association', label: 'Association', ico: '⚑', onglets: [
    { to: '/association', label: 'Association' },
    { to: '/rgpd', label: 'RGPD' },
  ] },
  { cle: 'image', label: 'Image et site', court: 'Site', ico: '⌘', onglets: [
    { to: '/site', label: 'Site internet', court: 'Site' },
    { to: '/demandes', label: 'Demandes du site', court: 'Demandes' },
    { to: '/charte', label: 'Charte graphique', court: 'Charte' },
  ] },
  // La veille du vendredi : une catégorie à part, sous « Image et site ».
  { cle: 'newsletter', label: 'Newsletter', court: 'Veille', ico: '✉', onglets: [
    { to: '/newsletter', label: 'Newsletter', court: 'Veille' },
  ] },
];

export const REGLAGES: Categorie = { cle: 'reglages', label: 'Réglages', ico: '⚙', onglets: [
  { to: '/reglages', label: 'Réglages' },
  { to: '/import', label: 'Import Open Data', court: 'Import' },
] };

/** Le chat d'aide : un onglet à part, juste au-dessus de Réglages. */
export const AIDE: Categorie = { cle: 'aide', label: 'Aide et support', court: 'Aide', ico: '?', onglets: [
  { to: '/support', label: 'Aide et support', court: 'Aide' },
] };

export const TOUTES = [...CATEGORIES, AIDE, REGLAGES];

const correspond = (chemin: string, debut: string) =>
  debut === '/' ? chemin === '/' : chemin === debut || chemin.startsWith(`${debut}/`);

/** La catégorie et l'onglet d'une adresse (fiches de détail comprises), ou rien (ex. /menu). */
export function situer(chemin: string): { categorie: Categorie; onglet: Onglet } | null {
  for (const categorie of TOUTES) {
    for (const onglet of categorie.onglets) {
      if ([onglet.to, ...(onglet.aussi ?? [])].some((d) => correspond(chemin, d))) return { categorie, onglet };
    }
  }
  return null;
}

const CLE_MEMOIRE = 'menu-derniers-onglets';
type Memoire = Record<string, string>;
function lire(): Memoire {
  try { return JSON.parse(localStorage.getItem(CLE_MEMOIRE) ?? '{}') as Memoire; } catch { return {}; }
}
/** Retient le dernier sous-onglet ouvert de la catégorie (adresse complète, avec ses paramètres). */
export function retenir(cle: string, adresse: string) {
  const m = lire(); m[cle] = adresse;
  try { localStorage.setItem(CLE_MEMOIRE, JSON.stringify(m)); } catch { /* stockage plein ou interdit */ }
}
/** Où mène un clic sur la catégorie : le dernier sous-onglet ouvert, sinon le premier. */
export function destination(c: Categorie): string {
  const a = lire()[c.cle];
  if (a && situer(a.split('?')[0])?.categorie.cle === c.cle) return a;
  return c.onglets[0].to;
}

/** Sur téléphone : la barre du bas, puis ce qu'ouvre « Plus ». */
export const BARRE_MOBILE = ['accueil', 'carnet', 'demarchage', 'finances'];
export const PLUS_MOBILE = ['pieces', 'association', 'image', 'newsletter', 'aide', 'reglages'];

/** Recherche rapide dans les onglets (sans accents ni majuscules). */
export const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export function chercherOnglets(q: string): { onglet: Onglet; categorie: Categorie }[] {
  const n = sansAccents(q.trim());
  if (!n) return [];
  return TOUTES.flatMap((categorie) => categorie.onglets.map((onglet) => ({ onglet, categorie })))
    .filter(({ onglet, categorie }) => sansAccents(`${onglet.label} ${categorie.label}`).includes(n));
}
