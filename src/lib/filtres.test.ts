import { describe, expect, it } from 'vitest';
import { nouvelleInstitution } from '../db';
import { FILTRES_VIDES, filtrer } from './filtres';

describe('filtres partagés liste / carte', () => {
  const liste = [
    nouvelleInstitution({ nom: 'Théâtre A', type: 'Théâtre municipal', ville: 'Pau', codeDepartement: '64' }),
    nouvelleInstitution({ nom: 'Cie B', type: 'Compagnie / partenaire', ville: 'Lille', codeDepartement: '59' }),
    nouvelleInstitution({ nom: 'Festival C', type: 'Festival', statut: 'Contacté', ville: 'Avignon', codeDepartement: '84' }),
    nouvelleInstitution({ nom: 'Lieu D', type: 'Festival' }),
  ];
  const noms = (f: Partial<typeof FILTRES_VIDES>) => filtrer(liste, { ...FILTRES_VIDES, ...f }).map((i) => i.nom);
  it('garde tous les types sauf ceux décochés', () => {
    expect(noms({ typesExclus: ['Compagnie / partenaire'] })).toEqual(['Théâtre A', 'Festival C', 'Lieu D']);
  });
  it('filtre par statuts et départements cochés, y compris « sans département »', () => {
    expect(noms({ statutsExclus: ['À contacter'] })).toEqual(['Festival C']);
    expect(noms({ depsExclus: ['59', ''] })).toEqual(['Théâtre A', 'Festival C']);
  });
  it('combine avec la recherche sans accents', () => {
    expect(noms({ q: 'theatre' })).toEqual(['Théâtre A']);
  });
});
