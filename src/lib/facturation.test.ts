import { describe, expect, it } from 'vitest';
import { COMPAGNIE_VIDE, FACTURATION_DEFAUT, ligneBudgetVide, nouvelleFacture, type LigneFacture } from '../db';
import { bilanBudget, enRetard, mentionsLegales, prochainNumero, syntheseAnnee, totaux } from './facturation';

const l = (q: number, pu: number, t = 5.5): LigneFacture => ({ id: String(Math.random()), libelle: 'x', quantite: q, prixUnitaire: pu, tauxTva: t });

describe('facturation', () => {
  it('calcule HT, TVA par taux et TTC', () => {
    const t = totaux([l(2, 1500), l(1, 120.5, 20)], true);
    expect(t.ht).toBe(3120.5);
    expect(t.tva).toEqual([{ taux: 5.5, base: 3000, montant: 165 }, { taux: 20, base: 120.5, montant: 24.1 }]);
    expect(t.ttc).toBe(3309.6);
    expect(totaux([l(2, 1500)], false).ttc).toBe(3000);
  });

  it('numérote sans trou, par type et par année', () => {
    const ex = [{ type: 'facture' as const, numero: 'F-2026-001' }, { type: 'facture' as const, numero: 'F-2026-002' }, { type: 'devis' as const, numero: 'D-2026-007' }, { type: 'facture' as const, numero: 'F-2025-031' }];
    expect(prochainNumero('facture', '2026-12-09', ex)).toBe('F-2026-003');
    expect(prochainNumero('devis', '2026-12-09', ex)).toBe('D-2026-008');
    expect(prochainNumero('facture', '2027-01-02', ex)).toBe('F-2027-001');
    expect(prochainNumero('avoir', '2026-12-09', ex)).toBe('A-2026-001');
  });

  it('porte les mentions obligatoires', () => {
    const m = mentionsLegales(FACTURATION_DEFAUT, { ...COMPAGNIE_VIDE, siret: '123', licence: 'L-R-1' }, 'facture').join(' ');
    expect(m).toMatch(/293 B/);
    expect(m).toMatch(/40 €/);
    expect(m).toMatch(/SIRET 123/);
  });

  it('fait la synthèse de l’année et repère les retards', () => {
    const f1 = nouvelleFacture({ id: 1, numero: 'F-2026-001', date: '2026-03-01', echeance: '2026-04-01', statut: 'Payée', lignes: [l(1, 1000)] });
    const f2 = nouvelleFacture({ id: 2, numero: 'F-2026-002', date: '2026-10-01', echeance: '2026-11-01', statut: 'Émise', lignes: [l(1, 500)] });
    const a1 = nouvelleFacture({ id: 3, type: 'avoir', numero: 'A-2026-001', date: '2026-10-05', statut: 'Émise', lignes: [l(1, 100)] });
    const s = syntheseAnnee([f1, f2, a1, nouvelleFacture({ lignes: [l(1, 9999)] })], '2026', false, '2026-12-09');
    expect(s).toMatchObject({ facture: 1400, encaisse: 1000, aEncaisser: 500 });
    expect(s.enRetard.map((f) => f.id)).toEqual([2]);
    expect(enRetard(f1, '2026-12-09')).toBe(false);
  });

  it('équilibre un budget', () => {
    const d = { ...ligneBudgetVide('depense'), prevu: 8000 as const, reel: 7500 as const };
    const r = { ...ligneBudgetVide('recette'), prevu: 9000 as const, reel: '' as const };
    expect(bilanBudget([d, r])).toMatchObject({ soldePrevu: 1000, soldeReel: -7500 });
  });
});
