import { describe, expect, it } from 'vitest';
import { nouveauContact, nouvelleInstitution, ORIGINE_RECONSTITUEE, type Opposition } from '../db';
import { aRegulariser, opposition, peutSolliciter, valeurOpposition } from './rgpd';

const opp = (valeur: string): Opposition => ({ valeur, nom: '', date: '2026-12-01', canal: 'E-mail', motif: '' });

describe('RGPD', () => {
  it('reconnaît une adresse ou un domaine sur la liste d’opposition', () => {
    expect(valeurOpposition(' Jean.Dupont@Theatre.fr ')).toBe('jean.dupont@theatre.fr');
    expect(valeurOpposition('theatre.fr')).toBe('@theatre.fr');
    expect(opposition('JEAN.dupont@theatre.fr', [opp('jean.dupont@theatre.fr')])).toBeTruthy();
    expect(opposition('marie@theatre.fr', [opp('@theatre.fr')])).toBeTruthy();
    expect(opposition('marie@autre.fr', [opp('@theatre.fr')])).toBeUndefined();
  });

  it('bloque les adresses reconstituées non vérifiées ou vers une structure à formulaire', () => {
    const c = nouveauContact({ email: 'a.b@lieu.fr', origineEmail: ORIGINE_RECONSTITUEE });
    expect(peutSolliciter(c, undefined, []).ok).toBe(false);
    const verifie = { ...c, verifReconstitution: { presenceEnLigne: true, pasDeRestriction: true, justification: 'Programmatrice théâtre', valideLe: '2026-12-01' } };
    expect(peutSolliciter(verifie, undefined, []).ok).toBe(true);
    expect(peutSolliciter(verifie, nouvelleInstitution({ formulaireSeul: true }), []).ok).toBe(false);
    expect(peutSolliciter(verifie, undefined, [opp('@lieu.fr')]).ok).toBe(false);
    expect(peutSolliciter(nouveauContact({ email: 'x@y.fr', origineEmail: 'Communiquée par la personne' }), undefined, []).ok).toBe(true);
  });

  it('signale les sources manquantes et les adresses reconstituées trop anciennes', () => {
    const vieux = nouveauContact({ id: 1, email: 'a.b@lieu.fr', origineEmail: ORIGINE_RECONSTITUEE, sourceDonnees: 'site', collecteLe: '2026-01-01' });
    const sansOrigine = nouveauContact({ id: 2, email: 'c@d.fr' });
    const r = aRegulariser([vieux, sansOrigine], [], [], [], '2026-12-09');
    expect(r.filter((p) => p.contact.id === 1).map((p) => p.probleme).join(' ')).toMatch(/à effacer/);
    expect(r.find((p) => p.contact.id === 2)?.probleme).toMatch(/Origine/);
  });
});
