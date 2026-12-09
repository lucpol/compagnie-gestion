import { describe, expect, it } from 'vitest';
import { ligneBudgetVide, nouvelEmetteur, nouvelleFacture, type LigneFacture } from '../db';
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
    // Une série par émetteur : la série « B » ne compte pas les numéros de la série historique.
    expect(prochainNumero('facture', '2026-12-09', [...ex, { type: 'facture', numero: 'F-B-2026-004' }], 'B')).toBe('F-B-2026-005');
    expect(prochainNumero('facture', '2026-12-09', [...ex, { type: 'facture', numero: 'F-B-2026-004' }])).toBe('F-2026-003');
  });

  it('porte les mentions obligatoires', () => {
    const m = mentionsLegales(nouvelEmetteur({ siret: '123', ape: '9001Z', licence: 'L-R-1' }), 'facture').join(' ');
    expect(m).toMatch(/293 B/);
    expect(m).toMatch(/40 €/);
    expect(m).toMatch(/SIRET 123 · APE 9001Z · Licence/);
    expect(mentionsLegales(nouvelEmetteur({ forme: 'Entreprise individuelle', siret: '9' }), 'facture').join(' ')).toMatch(/Entrepreneur individuel \(EI\) · SIRET 9/);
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

describe('émetteurs', () => {
  it('reprend les anciens réglages comme premier émetteur', async () => {
    const { BaseCompagnie, lireFacturation, emetteurDe } = await import('../db');
    const base = new BaseCompagnie('test-emetteurs');
    await base.reglages.put({ cle: 'compagnie', valeur: { nom: 'Mauteurs', siret: '923' } });
    await base.reglages.put({ cle: 'facturation', valeur: { regimeTva: 'association', iban: 'FR76', delaiPaiementJours: 45 } });
    const r = await lireFacturation(base);
    expect(r.emetteurs).toHaveLength(1);
    expect(r.emetteurs[0]).toMatchObject({ id: 'principal', nom: 'Mauteurs', siret: '923', regimeTva: 'association', iban: 'FR76', prefixe: '' });
    expect(r.delaiPaiementJours).toBe(45);
    expect(emetteurDe({}, r).nom).toBe('Mauteurs');
    base.close();
  });
});
