import { emetteurDe, type Facturation, type Facture, type Operation, type Projet } from '../db';
import { bilanBudget, centimes, totaux } from './facturation';

/** Une ligne des comptes : opération saisie, ou facture payée (comptée d'office). */
export interface Mouvement {
  cle: string;
  date: string;
  libelle: string;
  /** Positif pour une recette, négatif pour une dépense. */
  montant: number;
  sens: 'recette' | 'depense';
  categorie: string;
  emetteurId: string;
  projetId?: number;
  source: 'operation' | 'facture';
  id: number;
  pointee: boolean;
}

export interface Periode { debut: string; fin: string; libelle: string }

/** Saison culturelle : du 1er septembre au 31 août. */
export function saison(anneeDebut: number): Periode {
  return { debut: `${anneeDebut}-09-01`, fin: `${anneeDebut + 1}-08-31`, libelle: `Saison ${anneeDebut}-${anneeDebut + 1}` };
}
export const saisonDe = (date: string) => { const [a, m] = date.split('-').map(Number); return m >= 9 ? a : a - 1; };
export const annee = (a: number): Periode => ({ debut: `${a}-01-01`, fin: `${a}-12-31`, libelle: `Année ${a}` });
export const TOUT: Periode = { debut: '0000-01-01', fin: '9999-12-31', libelle: 'Depuis le début' };
export const dans = (date: string, p: Periode) => date >= p.debut && date <= p.fin;

export function mouvements(operations: Operation[], factures: Facture[], facturation: Facturation): Mouvement[] {
  const emetteurDefaut = facturation.emetteurs[0]?.id ?? 'principal';
  const res: Mouvement[] = operations.map((o) => ({
    cle: `o${o.id}`, date: o.date, libelle: o.libelle, montant: o.sens === 'recette' ? o.montant : -o.montant, sens: o.sens,
    categorie: o.categorie || 'Autre', emetteurId: o.emetteurId || emetteurDefaut, projetId: o.projetId, source: 'operation', id: o.id!, pointee: o.pointee,
  }));
  for (const f of factures) {
    if (f.statut !== 'Payée' || !f.numero || f.type === 'devis') continue;
    const e = emetteurDe(f, facturation);
    const ttc = totaux(f.lignes, e.regimeTva === 'assujetti').ttc;
    const recette = f.type === 'facture';
    res.push({
      cle: `f${f.id}`, date: f.payeeLe || f.date, libelle: `${recette ? 'Facture' : 'Avoir'} ${f.numero} · ${(f.client ?? '').split('\n')[0]}`,
      montant: recette ? ttc : -ttc, sens: recette ? 'recette' : 'depense', categorie: recette ? 'Cessions / ventes du spectacle' : 'Avoirs remboursés',
      emetteurId: e.id, projetId: f.projetId, source: 'facture', id: f.id!, pointee: true,
    });
  }
  return res.sort((a, b) => b.date.localeCompare(a.date) || a.cle.localeCompare(b.cle));
}

const somme = (m: Mouvement[]) => centimes(m.reduce((s, x) => s + x.montant, 0));

/** Totaux d'une période, par catégorie et par mois. */
export function synthese(m: Mouvement[], p: Periode) {
  const de = m.filter((x) => dans(x.date, p));
  const recettes = somme(de.filter((x) => x.sens === 'recette'));
  const depenses = -somme(de.filter((x) => x.sens === 'depense'));
  const parCategorie = (sens: Mouvement['sens']) => {
    const t = new Map<string, number>();
    for (const x of de.filter((y) => y.sens === sens)) t.set(x.categorie, (t.get(x.categorie) ?? 0) + Math.abs(x.montant));
    return [...t].map(([libelle, valeur]) => ({ libelle, valeur: centimes(valeur) })).sort((a, b) => b.valeur - a.valeur);
  };
  return { recettes, depenses, solde: centimes(recettes - depenses), parCategorieRecettes: parCategorie('recette'), parCategorieDepenses: parCategorie('depense'), nombre: de.length };
}

/** Mois d'une période (au plus 24), avec recettes et dépenses de chacun. */
export function parMois(m: Mouvement[], p: Periode, aujourdhui: string) {
  const debut = p.debut === TOUT.debut ? (m.at(-1)?.date ?? aujourdhui) : p.debut;
  const fin = p.fin === TOUT.fin ? aujourdhui : p.fin;
  const mois: string[] = [];
  let [a, mm] = debut.split('-').map(Number);
  const [af, mf] = fin.split('-').map(Number);
  while ((a < af || (a === af && mm <= mf)) && mois.length < 24) { mois.push(`${a}-${String(mm).padStart(2, '0')}`); mm++; if (mm > 12) { mm = 1; a++; } }
  const val = (k: string, sens: Mouvement['sens']) => centimes(m.filter((x) => x.sens === sens && x.date.startsWith(k)).reduce((s, x) => s + Math.abs(x.montant), 0));
  return mois.map((k) => ({
    cle: k, libelle: new Date(`${k}-15`).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', ''),
    recettes: val(k, 'recette'), depenses: val(k, 'depense'),
  }));
}

/** Trésorerie à une date : solde de départ saisi + tous les mouvements depuis sa date. */
export function tresorerie(m: Mouvement[], depart: { montant: number; date: string } | undefined, aLaDate: string) {
  const d = depart ?? { montant: 0, date: '0000-01-01' };
  return centimes(d.montant + m.filter((x) => x.date >= d.date && x.date <= aLaDate).reduce((s, x) => s + x.montant, 0));
}

/** Budget d'un projet : prévu (budget saisi) face au réalisé (lignes « réel » du budget, sinon comptes rattachés au projet). */
export function budgetProjet(p: Projet, m: Mouvement[]) {
  const b = bilanBudget(p.budget ?? []);
  const siens = m.filter((x) => x.projetId === p.id);
  const comptesRecettes = somme(siens.filter((x) => x.sens === 'recette'));
  const comptesDepenses = -somme(siens.filter((x) => x.sens === 'depense'));
  const recettesReelles = siens.length ? comptesRecettes : b.recettesReelles;
  const depensesReelles = siens.length ? comptesDepenses : b.depensesReelles;
  return {
    projet: p, recettesPrevues: b.recettesPrevues, depensesPrevues: b.depensesPrevues, soldePrevu: b.soldePrevu,
    recettesReelles, depensesReelles, soldeReel: centimes(recettesReelles - depensesReelles),
    origineReel: siens.length ? 'comptes' as const : 'budget' as const,
  };
}
