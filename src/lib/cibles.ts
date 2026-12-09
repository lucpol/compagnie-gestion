import type { Analyse, Courrier, Echange, Institution, Liste } from '../db';

export type Critere = 'ajoutee' | 'liste' | 'contactee' | 'analysee';

export interface Cible {
  institution: Institution;
  criteres: Critere[];
  listes: Liste[];
  contactee: boolean;
  dernierEchange?: Echange;
  /** Prochaine relance non faite. */
  relance?: string;
  /** Du plus récent au plus ancien. */
  analyses: Analyse[];
  /** Date de la dernière activité (échange, conseil, modification), pour le tri. */
  activite: string;
}

/**
 * Institutions ciblées : ajoutées à la main, dans au moins une liste, contactées (statut avancé, échange ou courrier envoyé)
 * ou ayant reçu un conseil d'approche. Les plus récemment actives d'abord.
 */
export function cibles(institutions: Institution[], listes: Liste[], echanges: Echange[], courriers: Courrier[], analyses: Analyse[]): Cible[] {
  const grouper = <T,>(xs: T[], cle: (x: T) => number | undefined) => {
    const m = new Map<number, T[]>();
    for (const x of xs) { const k = cle(x); if (k != null) m.set(k, [...(m.get(k) ?? []), x]); }
    return m;
  };
  const parListe = new Map<number, Liste[]>();
  for (const l of listes) for (const id of l.institutionIds) parListe.set(id, [...(parListe.get(id) ?? []), l]);
  const ech = grouper(echanges, (e) => e.institutionId);
  const envoyes = new Set(courriers.filter((c) => c.statut === 'envoyé').map((c) => c.institutionId));
  const ana = grouper(analyses, (a) => a.institutionId);

  const res: Cible[] = [];
  for (const i of institutions) {
    if (i.cible === false) continue;
    const id = i.id!;
    const ls = parListe.get(id) ?? [];
    const es = (ech.get(id) ?? []).slice().sort((a, b) => b.date.localeCompare(a.date));
    const as = (ana.get(id) ?? []).slice().sort((a, b) => b.date.localeCompare(a.date));
    const contactee = es.length > 0 || envoyes.has(id) || i.statut !== 'À contacter';
    const criteres: Critere[] = [];
    if (i.cible) criteres.push('ajoutee');
    if (ls.length) criteres.push('liste');
    if (contactee) criteres.push('contactee');
    if (as.length) criteres.push('analysee');
    if (!criteres.length) continue;
    const relance = es.filter((e) => e.relanceLe && !e.relanceFaite).map((e) => e.relanceLe).sort()[0];
    const activite = [es[0]?.date ?? '', as[0]?.date ?? ''].sort().pop() || '';
    res.push({ institution: i, criteres, listes: ls, contactee, dernierEchange: es[0], relance, analyses: as, activite });
  }
  return res.sort((a, b) => b.activite.localeCompare(a.activite) || a.institution.priorite - b.institution.priorite || a.institution.nom.localeCompare(b.institution.nom, 'fr'));
}
