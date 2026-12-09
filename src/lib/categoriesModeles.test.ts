import { describe, expect, it } from 'vitest';
import { familleDe, famillesPresentes, filtrerModeles, precisionDe } from './categoriesModeles';
import { MODELES_PAR_DEFAUT } from './courrier';

describe('catégories de modèles', () => {
  it('range chaque catégorie dans une famille', () => {
    expect(familleDe('Démarchage · vague 1')).toBe('Démarchage');
    expect(precisionDe('Démarchage · vague 1')).toBe('vague 1');
    expect(familleDe('Contrat')).toBe('Devis et contrats');
    expect(familleDe('Diffusion')).toBe('Invitations et nouvelles');
    expect(familleDe('Ma catégorie')).toBe('Ma catégorie');
  });

  it('compte les familles des modèles fournis et filtre', () => {
    const f = famillesPresentes(MODELES_PAR_DEFAUT.map((m) => m.categorie));
    expect(f[0].famille).toBe('Démarchage');
    expect(f.map((x) => x.famille)).toEqual(expect.arrayContaining(['Devis et contrats', 'Suivi de date', 'Relances', 'Presse', 'Subventions']));
    expect(f.reduce((s, x) => s + x.nombre, 0)).toBe(MODELES_PAR_DEFAUT.length);
    expect(filtrerModeles(MODELES_PAR_DEFAUT, { famille: 'Démarchage', precision: 'vague 1' })).toHaveLength(4);
    expect(filtrerModeles(MODELES_PAR_DEFAUT, { famille: 'Démarchage', precision: 'vague 2' })).toHaveLength(5);
    expect(filtrerModeles(MODELES_PAR_DEFAUT, { recherche: 'FACTURE' }).map((m) => m.id)).toContain(41);
    expect(new Set(MODELES_PAR_DEFAUT.map((m) => m.id)).size).toBe(MODELES_PAR_DEFAUT.length);
  });
});
