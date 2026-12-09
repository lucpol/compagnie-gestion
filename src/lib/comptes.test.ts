import { describe, expect, it } from 'vitest';
import { FACTURATION_DEFAUT, nouvelEmetteur, type Facture, type Operation } from '../db';
import { budgetProjet, mouvements, parMois, saison, saisonDe, synthese, tresorerie } from './comptes';

const fact = { ...FACTURATION_DEFAUT, emetteurs: [nouvelEmetteur({ id: 'asso', nom: 'Mauteurs', regimeTva: 'association' })] };
const op = (o: Partial<Operation>): Operation => ({ id: 1, date: '2026-10-05', libelle: 'Train', montant: 100, sens: 'depense', categorie: 'Déplacements, hébergement, repas', emetteurId: 'asso', tiers: '', modePaiement: 'Carte', pointee: false, notes: '', creeLe: '', ...o });
const facture = (o: Partial<Facture>): Facture => ({ id: 7, type: 'facture', numero: 'F-2026-001', date: '2026-10-01', echeance: '', client: 'Ville de Melun', sirenClient: '', objet: '', lignes: [{ id: 'a', libelle: 'Cession', quantite: 1, prixUnitaire: 1500, tauxTva: 0 }], statut: 'Payée', payeeLe: '2026-10-20', modePaiement: '', notes: '', creeLe: '', emetteurId: 'asso', ...o });

describe('comptes', () => {
  const m = mouvements([op({}), op({ id: 2, sens: 'recette', montant: 20, categorie: 'Cotisations des membres', date: '2026-11-02' })], [facture({}), facture({ id: 8, statut: 'Émise' })], fact);
  it('facture payée = recette, facture émise non comptée', () => {
    expect(m).toHaveLength(3);
    expect(m.find((x) => x.source === 'facture')).toMatchObject({ montant: 1500, date: '2026-10-20', sens: 'recette' });
  });
  it('synthèse de la saison', () => {
    const s = synthese(m, saison(2026));
    expect(s).toMatchObject({ recettes: 1520, depenses: 100, solde: 1420 });
    expect(s.parCategorieRecettes[0]).toEqual({ libelle: 'Cessions / ventes du spectacle', valeur: 1500 });
  });
  it('saison de septembre à août', () => { expect(saisonDe('2026-08-31')).toBe(2025); expect(saisonDe('2026-09-01')).toBe(2026); });
  it('mois de la saison', () => { const mm = parMois(m, saison(2026), '2026-12-09'); expect(mm).toHaveLength(12); expect(mm[1]).toMatchObject({ cle: '2026-10', recettes: 1500, depenses: 100 }); });
  it('trésorerie depuis le solde de départ', () => expect(tresorerie(m, { montant: 1000, date: '2026-10-10' }, '2026-12-01')).toBe(2520));
  it('budget de projet : réalisé tiré des comptes rattachés', () => {
    const p = { id: 3, titre: 'Tournée', budget: [{ id: 'x', sens: 'recette' as const, categorie: '', libelle: '', prevu: 3000 as const, reel: '' as const }] } as never;
    const mm = mouvements([op({ projetId: 3 })], [facture({ projetId: 3 })], fact);
    expect(budgetProjet(p, mm)).toMatchObject({ recettesPrevues: 3000, recettesReelles: 1500, depensesReelles: 100, origineReel: 'comptes' });
  });
});
