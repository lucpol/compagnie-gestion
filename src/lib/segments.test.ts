import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseCompagnie, nouvelleInstitution, STATUTS, TYPES_INSTITUTION } from '../db';
import { CRITERES_VIDES, creerListesPlan, nettoyerCriteres, selectionner } from './segments';

const inst = (id: number, p: Parameters<typeof nouvelleInstitution>[0]) => ({ ...nouvelleInstitution(p), id });

describe('listes de diffusion', () => {
  const base = [
    inst(1, { nom: 'Théâtre de Sète', type: 'Scène conventionnée', codeDepartement: '34', notes: 'Jeune public', email: 'a@b.fr' }),
    inst(2, { nom: 'Scène de Tarbes', type: 'Scène conventionnée', codeDepartement: '65' }),
    inst(3, { nom: 'Scène de Lille', type: 'Scène conventionnée', codeDepartement: '59', notes: 'jeune public' }),
    inst(4, { nom: 'Le Refus', type: 'Scène conventionnée', codeDepartement: '31', statut: 'Refusé', notes: 'jeune public' }),
    inst(5, { nom: 'Compagnie X', type: 'Compagnie / partenaire', codeDepartement: '34', notes: 'jeune public' }),
  ];

  it('filtre par type, région et mots-clés, écarte les refus et met les e-mails en tête', () => {
    const r = selectionner(base, { ...CRITERES_VIDES, types: ['Scène conventionnée'], regions: ['Occitanie'] });
    expect(r.map((i) => i.id)).toEqual([1, 2]);
    expect(selectionner(base, { ...CRITERES_VIDES, regions: ['occitanie'], motsCles: ['jeune public'] }).map((i) => i.id)).toEqual([1, 5]);
    expect(selectionner(base, { ...CRITERES_VIDES, statuts: ['Refusé'] }).map((i) => i.id)).toEqual([4]);
    expect(selectionner(base, { ...CRITERES_VIDES, max: 2 })).toHaveLength(2);
    expect(selectionner(base, { ...CRITERES_VIDES, avecEmail: true }).map((i) => i.id)).toEqual([1]);
  });

  it('nettoie les critères de l\'assistant', () => {
    const c = nettoyerCriteres({ types: ['Scène conventionnée', 'Cirque'], regions: ['Occitanie', 'Atlantide'], departements: ['2a', '77', 'xx'], max: 9999, avecEmail: 'oui' as never },
      { types: TYPES_INSTITUTION, statuts: STATUTS });
    expect(c).toMatchObject({ types: ['Scène conventionnée'], regions: ['Occitanie'], departements: ['2A', '77'], max: 500, avecEmail: false });
  });

  it('crée les quatre listes du plan et le réseau chaud, sans doublon si on relance', async () => {
    const b = new BaseCompagnie('test-segments');
    await b.institutions.bulkAdd([
      nouvelleInstitution({ nom: 'Ville de Calais', type: 'Collectivité (mairie, département, région)', tags: [] }),
      nouvelleInstitution({ nom: 'Collège Jean Moulin', type: 'Établissement scolaire', codeDepartement: '77' }),
      nouvelleInstitution({ nom: 'IME Les Papillons', type: 'Autre', notes: 'médico-social' }),
      nouvelleInstitution({ nom: 'Théâtre de Pau', type: 'Théâtre municipal', codeDepartement: '64' }),
    ]);
    const r1 = await creerListesPlan(b);
    expect(r1.reseau.etiquetees).toBe(1);
    expect(r1.reseau.creees).toBeGreaterThan(30);
    const n = await b.institutions.count();
    const r2 = await creerListesPlan(b);
    expect(r2.reseau).toEqual({ creees: 0, etiquetees: 0 });
    expect(await b.institutions.count()).toBe(n);
    const listes = await b.listes.toArray();
    expect(listes).toHaveLength(4);
    const par = Object.fromEntries(r2.bilan.map((x) => [x.nom.replace('Plan 2027 – ', ''), x.n]));
    expect(par['Réseau chaud']).toBeGreaterThan(30);
    expect(par['Réseau chaud']).toBeLessThanOrEqual(50);
    expect(par["Harcèlement à l'école (Moustiques)"]).toBe(3); // collège + départements de Seine-et-Marne et de la Somme
    expect(par['Handicap et travail social (Je rêvais)']).toBeGreaterThan(10);
    expect(par['Scènes et villes']).toBe(1);
  });
});
