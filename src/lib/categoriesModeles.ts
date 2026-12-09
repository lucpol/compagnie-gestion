/**
 * Familles de modèles de courrier, pour filtrer une liste qui s'allonge.
 * Une catégorie « Famille · précision » appartient à la famille avant le point médian ;
 * les anciennes catégories sont rangées dans la famille qui leur correspond.
 */
export const FAMILLES_MODELES = ['Démarchage', 'Devis et contrats', 'Suivi de date', 'Relances', 'Invitations et nouvelles', 'Presse', 'Subventions'] as const;

const ALIAS: Record<string, string> = {
  Contrat: 'Devis et contrats',
  Contrats: 'Devis et contrats',
  Administratif: 'Devis et contrats',
  Administration: 'Devis et contrats',
  Diffusion: 'Invitations et nouvelles',
  Suivi: 'Démarchage',
};

export function familleDe(categorie: string): string {
  const tete = (categorie || 'Autres').split('·')[0].trim();
  return ALIAS[tete] ?? tete;
}

/** Précision après le point médian (« vague 1 », « handicap »…), vide s'il n'y en a pas. */
export const precisionDe = (categorie: string) => (categorie.includes('·') ? categorie.split('·').slice(1).join('·').trim() : '');

/** Familles présentes, dans l'ordre prévu puis les autres par ordre alphabétique, avec leur nombre de modèles. */
export function famillesPresentes(categories: string[]): { famille: string; nombre: number }[] {
  const compte = new Map<string, number>();
  for (const c of categories) compte.set(familleDe(c), (compte.get(familleDe(c)) ?? 0) + 1);
  const ordre = (f: string) => { const i = (FAMILLES_MODELES as readonly string[]).indexOf(f); return i < 0 ? 100 : i; };
  return [...compte.entries()].sort((a, b) => ordre(a[0]) - ordre(b[0]) || a[0].localeCompare(b[0], 'fr')).map(([famille, nombre]) => ({ famille, nombre }));
}

const sansAccents = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Filtre par famille, précision et mots cherchés (dans le titre, la catégorie et l'objet). */
export function filtrerModeles<T extends { titre: string; categorie: string; objet: string }>(modeles: T[], f: { famille?: string; precision?: string; recherche?: string }): T[] {
  const mots = sansAccents(f.recherche ?? '').split(/\s+/).filter(Boolean);
  return modeles.filter((m) =>
    (!f.famille || familleDe(m.categorie) === f.famille) &&
    (!f.precision || precisionDe(m.categorie) === f.precision) &&
    mots.every((x) => sansAccents(`${m.titre} ${m.categorie} ${m.objet}`).includes(x)));
}
