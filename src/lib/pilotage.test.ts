import { describe, expect, it } from 'vitest';
import { nouvelEchange, nouvelleInstitution, nouvelEvenement } from '../db';
import { indicateurs, parMois } from './pilotage';

describe('pilotage', () => {
  it('calcule le taux de réponse et les représentations', () => {
    const institutions = [
      nouvelleInstitution({ id: 1, statut: 'Contacté', codeDepartement: '56' }),
      nouvelleInstitution({ id: 2, statut: 'Programmé', codeDepartement: '56' }),
      nouvelleInstitution({ id: 3, statut: 'À contacter', codeDepartement: '13' }),
    ];
    const echanges = [nouvelEchange({ institutionId: 2, sens: 'reçu', date: '2026-11-02' }), nouvelEchange({ institutionId: 1, date: '2026-12-01', relanceLe: '2026-12-05' })];
    const evenements = [nouvelEvenement({ debut: '2026-12-20' }), nouvelEvenement({ debut: '2026-03-01' }), nouvelEvenement({ debut: '2025-03-01' })];
    const r = indicateurs({ institutions, echanges, evenements, appels: [] }, '2026-12-09');
    expect(r).toMatchObject({ contactees: 2, tauxReponse: 50, programmees: 1, representations: 2, representationsAVenir: 1, relancesEnRetard: 1 });
    expect(r.parDepartement[0]).toEqual({ libelle: '56', valeur: 2 });
  });
  it('compte les envois sur 12 mois glissants', () => {
    const m = parMois([{ date: '2026-12-01' }, { date: '2026-01-15' }, { date: '2025-12-31' }], '2026-12-09');
    expect(m).toHaveLength(12);
    expect(m[0].cle).toBe('2026-01');
    expect(m[0].valeur).toBe(1);
    expect(m[11].valeur).toBe(1);
  });
});
