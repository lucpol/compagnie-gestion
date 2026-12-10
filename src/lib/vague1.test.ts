import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseCompagnie, nouvelleInstitution } from '../db';
import { creerListeVague1, DEPARTEMENTS_VAGUE1, ETIQUETTE_VAGUE1, NOM_LISTE_VAGUE1 } from './vague1';

describe('liste de la vague 1', () => {
  it('compte 20 départements en trois groupes, sans la Seine-et-Marne', () => {
    expect(DEPARTEMENTS_VAGUE1).toHaveLength(20);
    expect(new Set(DEPARTEMENTS_VAGUE1.map((d) => d.code)).size).toBe(20);
    expect(DEPARTEMENTS_VAGUE1.some((d) => d.code === '77')).toBe(false);
    const parGroupe = (g: string) => DEPARTEMENTS_VAGUE1.filter((d) => d.groupe === g).map((d) => d.code).sort();
    expect(parGroupe('A')).toEqual(['75', '78', '91', '92', '93', '94', '95']);
    expect(parGroupe('B')).toEqual(['02', '10', '27', '28', '45', '51', '60', '89']);
    expect(parGroupe('C')).toEqual(['40', '59', '62', '63', '64']);
  });

  it('crée les fiches et la liste, sans e-mail inventé', async () => {
    const b = new BaseCompagnie('test-vague1-a');
    const r = await creerListeVague1(b);
    expect(r).toMatchObject({ creees: 20, total: 20, ajoutees: 20 });
    const fiches = await b.institutions.toArray();
    expect(fiches.every((f) => f.email === '' && f.statut === 'À contacter' && f.region)).toBe(true);
    expect(fiches.find((f) => f.codeDepartement === '94')!.tags).toContain(ETIQUETTE_VAGUE1.A);
    expect(fiches.find((f) => f.codeDepartement === '63')!.region).toBe('Auvergne-Rhône-Alpes');
    const [liste] = await b.listes.toArray();
    expect(liste.nom).toBe(NOM_LISTE_VAGUE1);
    expect(liste.institutionIds).toHaveLength(20);
    b.close();
  });

  it('est idempotent et ne réécrit pas une fiche existante', async () => {
    const b = new BaseCompagnie('test-vague1-b');
    const id = await b.institutions.add(nouvelleInstitution({
      nom: 'Département du Val-de-Marne', codeDepartement: '94', type: 'Autre', email: 'colleges@valdemarne.fr', statut: 'En discussion', notes: 'Rendez-vous pris', tags: ['à suivre'],
    }));
    const autre = await b.institutions.add(nouvelleInstitution({ nom: 'Théâtre de Créteil', codeDepartement: '94' }));
    await b.listes.add({ nom: NOM_LISTE_VAGUE1, contactIds: [7], institutionIds: [autre as number] });
    const r1 = await creerListeVague1(b);
    expect(r1).toMatchObject({ creees: 19, etiquetees: 1 });
    const r2 = await creerListeVague1(b);
    expect(r2).toMatchObject({ creees: 0, etiquetees: 0, ajoutees: 0 });
    expect(await b.institutions.count()).toBe(21);
    const vdm = (await b.institutions.get(id))!;
    expect(vdm).toMatchObject({ nom: 'Département du Val-de-Marne', type: 'Autre', email: 'colleges@valdemarne.fr', statut: 'En discussion', notes: 'Rendez-vous pris' });
    expect(vdm.tags).toEqual(['à suivre', ETIQUETTE_VAGUE1.A]);
    const listes = await b.listes.toArray();
    expect(listes).toHaveLength(1);
    expect(listes[0].contactIds).toEqual([7]);
    expect(listes[0].institutionIds).toHaveLength(21);
    expect(new Set(listes[0].institutionIds).size).toBe(21);
    b.close();
  });
});
