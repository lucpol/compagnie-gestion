import { describe, expect, it } from 'vitest';
import { nouvelEchange, nouvelleInstitution } from '../db';
import { cibles } from './cibles';

const inst = (id: number, p: Parameters<typeof nouvelleInstitution>[0] = {}) => ({ ...nouvelleInstitution(p), id });

describe('cibles', () => {
  it('retient les institutions listées, contactées ou analysées, les plus actives d\'abord', () => {
    const r = cibles(
      [inst(1, { nom: 'A' }), inst(2, { nom: 'B' }), inst(3, { nom: 'C', statut: 'Intéressé' }), inst(4, { nom: 'D' }), inst(5, { nom: 'E' }), inst(6, { nom: 'F', cible: true }), inst(7, { nom: 'G', cible: false, statut: 'Intéressé' })],
      [{ id: 9, nom: 'L', contactIds: [], institutionIds: [1] }],
      [{ ...nouvelEchange({ institutionId: 2, date: '2026-12-01', relanceLe: '2026-12-20' }), id: 1 }],
      [],
      [{ id: 1, institutionId: 4, date: '2026-12-09T10:00:00Z', consigne: '', par: '', piece: '#Moustiques', pourquoi: '', angle: '', cible: '', moment: '', financements: [], prochaineEtape: 'x', objetMail: '', mail: '', aVerifier: [] }],
    );
    expect(r.map((c) => c.institution.nom)).toEqual(['D', 'B', 'A', 'C', 'F']);
    expect(r.find((c) => c.institution.nom === 'F')?.criteres).toEqual(['ajoutee']);
    expect(r.find((c) => c.institution.id === 2)).toMatchObject({ criteres: ['contactee'], relance: '2026-12-20' });
    expect(r[0].criteres).toEqual(['analysee']);
  });
});
