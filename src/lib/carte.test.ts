import { describe, expect, it } from 'vitest';
import { lireReponseBan, projeter, aLocaliser, cleGeocodage } from './carte';
import { PROJ } from '../../scripts/projection.mjs';
import { nouvelleInstitution } from '../db';

describe('carte', () => {
  it('projette comme le script qui a tracé les départements', () => {
    expect(projeter(2.35, 48.85)).toEqual(PROJ(2.35, 48.85));
  });

  it('lit une réponse de la Base Adresse Nationale', () => {
    const r = lireReponseBan({ features: [{ geometry: { coordinates: [-3.37, 47.75] }, properties: { city: 'Lorient', context: '56, Morbihan, Bretagne' } }] });
    expect(r).toEqual({ lat: 47.75, lon: -3.37, codeDepartement: '56', departement: 'Morbihan', region: 'Bretagne', ville: 'Lorient' });
    expect(lireReponseBan({ features: [] })).toBeNull();
  });

  it('relocalise seulement si la ville ou l\'adresse a changé', () => {
    const i = nouvelleInstitution({ ville: 'Lorient' });
    expect(aLocaliser(i)).toBeTruthy();
    const faite = { ...i, geocodeDe: cleGeocodage(i) };
    expect(aLocaliser(faite)).toBeFalsy();
    expect(aLocaliser({ ...faite, ville: 'Vannes' })).toBeTruthy();
  });
});
