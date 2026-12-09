import { describe, expect, it } from 'vitest';
import { nouvellePiste } from '../db';
import { aTraiter, avancementParPiece, chance, entonnoir, moisSuivants, prevision } from './ventes';

describe('ventes', () => {
  const pistes = [
    nouvellePiste({ id: 1, pieceId: 1, etape: 'Option posée', nbDates: 2, montant: 4000, moisVise: '2027-11', echeanceOption: '2027-03-10' }),
    nouvellePiste({ id: 2, pieceId: 2, etape: 'Contrat signé', nbDates: 1, montant: 2900, moisVise: '2027-11', signeeLe: '2027-03-02', marche: 'Entreprises' }),
    nouvellePiste({ id: 3, pieceId: 1, etape: 'Contactée', nbDates: 1, montant: 2400, moisVise: '2027-12', prochaineActionLe: '2027-02-20' }),
    nouvellePiste({ id: 4, pieceId: 1, etape: 'Perdue ou en veille', nbDates: 3, moisVise: '2027-11' }),
  ];
  it('pondère les dates et les montants par la chance de signer', () => {
    expect(chance('Devis envoyé')).toBe(0.7);
    const [nov, dec] = prevision(pistes, ['2027-11', '2027-12']);
    expect(nov).toMatchObject({ datesPonderees: 2, montantPondere: 4900, datesAssurees: 1, objectifJouees: 4 });
    expect(dec).toMatchObject({ datesPonderees: 0.1, montantPondere: 120 });
    expect(prevision(pistes, ['2027-03'])[0].signeesDansLeMois).toBe(1);
  });
  it('compte les mois, l’entonnoir et ce qui est à traiter', () => {
    expect(moisSuivants('2027-11', 3)).toEqual(['2027-11', '2027-12', '2028-01']);
    expect(entonnoir(pistes).find((e) => e.etape === 'Option posée')).toMatchObject({ pistes: 1, dates: 2 });
    const t = aTraiter(pistes, '2027-03-01');
    expect(t.enRetard.map((p) => p.id)).toEqual([3]);
    expect(t.optionsProches.map((p) => p.id)).toEqual([1]);
    expect(t.sansAction.map((p) => p.id)).toEqual([1]);
  });
  it('rapproche les dates signées des objectifs par pièce', () => {
    const titres: Record<number, string> = { 1: "Je rêvais d'un autre monde", 2: 'Moustiques' };
    const a = avancementParPiece(pistes, (id) => (id ? titres[id] : ''));
    expect(a[1].marches.find((m) => m.marche === 'Entreprises')).toMatchObject({ objectif: 3, signees: 1 });
    expect(a[0].marches[0]).toMatchObject({ objectif: 5, signees: 0, ponderees: 1.1 });
  });
});
