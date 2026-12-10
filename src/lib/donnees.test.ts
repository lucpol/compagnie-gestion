import { describe, expect, it } from 'vitest';
import { BaseCompagnie, nouvelleInstitution } from '../db';
import { ANCIENS_MODELES } from './modelesAnciens';
import { MODELES_PAR_DEFAUT } from './courrier';
import { exporterTout, initialiser, institutionsDepuisCsv, lireCsv, restaurer, versCsv } from './donnees';

describe('CSV', () => {
  it('lit les guillemets, points-virgules et retours à la ligne', () => {
    expect(lireCsv('a;b\n"x;y";"il dit ""oui""\nsuite"\n')).toEqual([
      ['a', 'b'],
      ['x;y', 'il dit "oui"\nsuite'],
    ]);
  });

  it('importe des institutions avec des en-têtes approximatifs', () => {
    const csv = 'Nom;Commune;Courriel;Statut;Étiquettes\nLe Quai;Angers;contact@lequai.fr;contacte;jeune public, Anjou\n;vide;;;\n';
    const [i, ...reste] = institutionsDepuisCsv(csv);
    expect(reste).toHaveLength(0);
    expect(i).toMatchObject({ nom: 'Le Quai', ville: 'Angers', email: 'contact@lequai.fr', statut: 'Contacté', tags: ['jeune public', 'Anjou'] });
  });

  it('fait un aller-retour versCsv → lireCsv', () => {
    const csv = versCsv([{ nom: 'A;B', tags: ['x', 'y'] }], [{ cle: 'nom', titre: 'Nom' }, { cle: 'tags', titre: 'Tags' }]);
    expect(lireCsv(csv)).toEqual([['Nom', 'Tags'], ['A;B', 'x, y']]);
  });
});

describe('sauvegarde', () => {
  it('exporte puis restaure toutes les données', async () => {
    const base = new BaseCompagnie('test-sauvegarde');
    await initialiser(base);
    await base.institutions.add(nouvelleInstitution({ nom: 'Scène X' }));
    const s = await exporterTout(base);
    await base.institutions.clear();
    await restaurer(JSON.parse(JSON.stringify(s)), base);
    expect((await base.institutions.toArray()).map((i) => i.nom)).toEqual(['Scène X']);
    expect(await base.modeles.count()).toBeGreaterThan(0);
  });

  it('refuse un fichier étranger', async () => {
    await expect(restaurer({} as never, new BaseCompagnie('test-refus'))).rejects.toThrow();
  });
});

describe('liste d’opposition et restauration', () => {
  it('une restauration ne retire jamais une opposition', async () => {
    const { BaseCompagnie } = await import('../db');
    const { restaurer } = await import('./donnees');
    const base = new BaseCompagnie('test-opposition');
    await base.oppositions.add({ valeur: 'a@b.fr', nom: '', date: '2026-12-01', canal: 'E-mail', motif: '' });
    await restaurer({ application: 'compagnie-gestion', version: 1, exporteLe: '', donnees: { oppositions: [{ id: 5, valeur: 'c@d.fr', nom: '', date: '2026-11-01', canal: 'E-mail', motif: '' }] } }, base);
    expect((await base.oppositions.toArray()).map((o) => o.valeur).sort()).toEqual(['a@b.fr', 'c@d.fr']);
    base.close();
  });
});

describe('identifiants', () => {
  it('ne se répètent jamais, même par milliers dans la même milliseconde', async () => {
    const { nouvelId } = await import('../db');
    const ids = Array.from({ length: 20000 }, () => nouvelId());
    expect(new Set(ids).size).toBe(20000);
  });

  it('met à jour la vague 1 restée intacte, sans toucher un modèle retouché', async () => {
    const base = new BaseCompagnie('test-maj-modeles');
    const v1 = ANCIENS_MODELES.find((m) => m.id === 20)!;
    const lycee = ANCIENS_MODELES.find((m) => m.id === 22)!;
    await base.modeles.bulkPut([v1, { ...lycee, corps: lycee.corps + ' retouché' }]);
    await base.reglages.put({ cle: 'modelesInstalles', valeur: MODELES_PAR_DEFAUT.map((m) => m.id!).filter((id) => id !== 26) });
    await initialiser(base);
    expect((await base.modeles.get(20))!.titre).toContain('services éducation et collèges');
    expect((await base.modeles.get(22))!.categorie).toBe('Démarchage · vague 1');
    expect(await base.modeles.get(26)).toBeTruthy();
  });

  it('corrige « vingt personnages » en « dix-huit » dans les modèles restés intacts', async () => {
    const base = new BaseCompagnie('test-maj-dix-huit');
    const ancien = ANCIENS_MODELES.filter((m) => m.id === 33).at(-1)!;
    expect(ancien.corps).toContain('vingt personnages');
    await base.modeles.put(ancien);
    await base.reglages.put({ cle: 'modelesInstalles', valeur: MODELES_PAR_DEFAUT.map((m) => m.id!) });
    await initialiser(base);
    expect((await base.modeles.get(33))!.corps).toContain('dix-huit personnages');
    expect(MODELES_PAR_DEFAUT.some((m) => m.corps.includes('vingt personnages'))).toBe(false);
  });
});
