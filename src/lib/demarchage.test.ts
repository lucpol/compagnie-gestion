import { describe, expect, it } from 'vitest';
import { nouvelEchange, nouvelleInstitution, type Echange } from '../db';
import { bilan, institutionsDeListe, suivre } from './demarchage';

const i = { ...nouvelleInstitution({ nom: 'Collège A', statut: 'Contacté' }), id: 1 };
const envoi = (date: string): Echange => nouvelEchange({ date, sens: 'envoyé', institutionId: 1 });

describe('suivi du démarchage', () => {
  it('pas encore envoyé', () => expect(suivre(i, [], '2027-01-20').etape).toBe('à envoyer'));
  it('envoyé, relance 1 prévue à J+7', () => {
    const s = suivre(i, [envoi('2027-01-15')], '2027-01-20');
    expect(s.etape).toBe('envoyé'); expect(s.relanceDue).toBe('2027-01-22');
  });
  it('relance 1 due puis en retard', () => {
    expect(suivre(i, [envoi('2027-01-15')], '2027-01-22').etape).toBe('relance 1');
    expect(suivre(i, [envoi('2027-01-15')], '2027-01-25').enRetard).toBe(true);
  });
  it('relance 2 à J+21, puis sans réponse', () => {
    const e = [envoi('2027-01-15'), envoi('2027-01-22')];
    expect(suivre(i, e, '2027-02-01').etape).toBe('envoyé');
    expect(suivre(i, e, '2027-02-05').etape).toBe('relance 2');
    expect(suivre(i, [...e, envoi('2027-02-05')], '2027-03-01').etape).toBe('sans réponse');
  });
  it('réponse reçue ou statut avancé = répondu', () => {
    expect(suivre(i, [envoi('2027-01-15'), nouvelEchange({ date: '2027-01-18', sens: 'reçu', institutionId: 1 })], '2027-01-25').etape).toBe('répondu');
    expect(suivre({ ...i, statut: 'Intéressé' }, [envoi('2027-01-15')], '2027-01-25').etape).toBe('répondu');
  });
  it('les envois antérieurs à la vague ne comptent pas', () => expect(suivre(i, [envoi('2026-10-01')], '2027-01-20', '2027-01-10').etape).toBe('à envoyer'));
  it('bilan et institutions des contacts', () => {
    const b = bilan([suivre(i, [envoi('2027-01-15')], '2027-01-22'), suivre({ ...i, id: 2 }, [], '2027-01-22')]);
    expect(b).toMatchObject({ destinataires: 2, envoyes: 1, relancesAFaire: 1, tauxReponse: 0 });
    const liste = { nom: 'V1', institutionIds: [1], contactIds: [9] };
    expect(institutionsDeListe(liste, [i, { ...i, id: 2 }, { ...i, id: 3 }], [{ id: 9, institutionId: 3 } as never]).map((x) => x.id)).toEqual([1, 3]);
  });
});
