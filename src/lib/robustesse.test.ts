import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseCompagnie, FACTURATION_DEFAUT, type Facture, type Institution, type Liste } from '../db';
import { aLocaliser, cleGeocodage } from './carte';
import { mouvements } from './comptes';

describe('fiches incomplètes (anciennes, importées ou synchronisées)', () => {
  it("lit une institution réduite à {id, nom} avec des champs texte vides, sans planter la carte", async () => {
    const base = new BaseCompagnie('robustesse-institution');
    await base.institutions.put({ id: 1, nom: 'Théâtre sans adresse' } as unknown as Institution);
    const [i] = await base.institutions.toArray();
    expect(i).toMatchObject({ nom: 'Théâtre sans adresse', adresse: '', ville: '', email: '', tags: [] });
    expect(() => cleGeocodage(i)).not.toThrow();
    expect(aLocaliser(i)).toBeFalsy();
    // Les fonctions de la carte tiennent aussi sur un objet brut, non passé par la base.
    expect(cleGeocodage({ nom: 'x' } as unknown as Institution)).toBe('|');
    // Un champ rempli n'est jamais remplacé.
    await base.institutions.put({ id: 2, nom: 'Complet', ville: 'Lille', tags: ['A'] } as unknown as Institution);
    expect(await base.institutions.get(2)).toMatchObject({ ville: 'Lille', tags: ['A'] });
  });

  it('lit une facture payée sans client et la compte dans les finances', async () => {
    const base = new BaseCompagnie('robustesse-facture');
    await base.factures.put({ id: 1, type: 'facture', numero: 'F-2026-001', statut: 'Payée', date: '2026-03-01', payeeLe: '2026-03-10', lignes: [] } as unknown as Facture);
    const factures = await base.factures.toArray();
    expect(factures[0].client).toBe('');
    const m = mouvements([], factures, { ...FACTURATION_DEFAUT, emetteurs: [] });
    expect(m).toHaveLength(1);
    expect(m[0].libelle).toContain('F-2026-001');
    // Sans passer par la base non plus.
    expect(() => mouvements([], [{ ...factures[0], client: undefined } as unknown as Facture], { ...FACTURATION_DEFAUT, emetteurs: [] })).not.toThrow();
  });

  it('lit une liste sans tableaux de destinataires', async () => {
    const base = new BaseCompagnie('robustesse-liste');
    await base.listes.put({ id: 1, nom: 'Ancienne liste' } as unknown as Liste);
    expect(await base.listes.get(1)).toMatchObject({ institutionIds: [], contactIds: [] });
  });
});
