import { STATUTS, type Appel, type Echange, type Evenement, type Institution } from '../db';

/** Indicateurs du tableau de bord, calculés à partir des données (aucune saisie en plus). */
export function indicateurs(d: { institutions: Institution[]; echanges: Echange[]; evenements: Evenement[]; appels: Appel[] }, aujourdhui: string) {
  const annee = aujourdhui.slice(0, 4);
  const contactees = d.institutions.filter((i) => i.statut !== 'À contacter');
  const ontRepondu = new Set(d.echanges.filter((e) => e.sens === 'reçu' && e.institutionId).map((e) => e.institutionId));
  const tauxReponse = contactees.length ? Math.round((contactees.filter((i) => ontRepondu.has(i.id)).length / contactees.length) * 100) : null;
  const parStatut = STATUTS.map((s) => ({ libelle: s, valeur: d.institutions.filter((i) => i.statut === s).length }));
  const representations = d.evenements.filter((e) => e.type === 'Représentation' && e.debut.startsWith(annee));
  const relancesEnRetard = d.echanges.filter((e) => e.relanceLe && !e.relanceFaite && e.relanceLe < aujourdhui).length;
  const appelsAnnee = d.appels.filter((a) => (a.dateLimite || '').startsWith(annee));
  return {
    total: d.institutions.length,
    contactees: contactees.length,
    tauxReponse,
    programmees: d.institutions.filter((i) => i.statut === 'Programmé').length,
    parStatut,
    representations: representations.length,
    representationsAVenir: representations.filter((e) => e.debut >= aujourdhui).length,
    relancesEnRetard,
    dossiersDeposes: appelsAnnee.filter((a) => ['Déposé', 'Accepté', 'Refusé'].includes(a.statut)).length,
    dossiersAcceptes: appelsAnnee.filter((a) => a.statut === 'Accepté').length,
    envoisParMois: parMois(d.echanges.filter((e) => e.sens === 'envoyé'), aujourdhui),
    parDepartement: topDepartements(d.institutions, 10),
  };
}

/** Échanges envoyés sur les 12 derniers mois (du plus ancien au plus récent). */
export function parMois(echanges: Pick<Echange, 'date'>[], aujourdhui: string) {
  const [a, m] = aujourdhui.split('-').map(Number);
  const mois: { cle: string; libelle: string; valeur: number }[] = [];
  for (let k = 11; k >= 0; k--) {
    const d = new Date(a, m - 1 - k, 1);
    const cle = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    mois.push({ cle, libelle: d.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', ''), valeur: 0 });
  }
  for (const e of echanges) { const x = mois.find((mm) => e.date.startsWith(mm.cle)); if (x) x.valeur++; }
  return mois;
}

export function topDepartements(institutions: Institution[], n: number) {
  const m = new Map<string, number>();
  for (const i of institutions) if (i.codeDepartement) m.set(i.codeDepartement, (m.get(i.codeDepartement) ?? 0) + 1);
  return [...m].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, n).map(([libelle, valeur]) => ({ libelle, valeur }));
}
