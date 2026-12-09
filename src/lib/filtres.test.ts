import { describe, expect, it } from 'vitest';
import { nouvelleInstitution } from '../db';
import { filtrer } from './filtres';

describe('filtres partagés liste / carte', () => {
  const liste = [
    nouvelleInstitution({ nom: 'Théâtre A', type: 'Théâtre municipal', ville: 'Pau' }),
    nouvelleInstitution({ nom: 'Cie B', type: 'Compagnie / partenaire', ville: 'Lille' }),
    nouvelleInstitution({ nom: 'Festival C', type: 'Festival', statut: 'Contacté', ville: 'Avignon' }),
  ];
  it('garde tous les types sauf ceux décochés', () => {
    expect(filtrer(liste, { q: '', statut: '', typesExclus: ['Compagnie / partenaire'] }).map((i) => i.nom)).toEqual(['Théâtre A', 'Festival C']);
  });
  it('combine recherche sans accents, statut et types', () => {
    expect(filtrer(liste, { q: 'theatre', statut: '', typesExclus: [] }).map((i) => i.nom)).toEqual(['Théâtre A']);
    expect(filtrer(liste, { q: '', statut: 'Contacté', typesExclus: ['Festival'] })).toEqual([]);
  });
});
