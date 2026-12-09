import { describe, expect, it } from 'vitest';
import { appelsARappeler, duJour, entreesAgenda, grilleMois, joursRestants } from './agenda';
import { nouvelAppel, nouvelEchange, nouvelEvenement, nouveauProjet, tacheVide } from '../db';

describe('agenda', () => {
  it('rassemble évènements, dates limites, tâches et relances, triés par date', () => {
    const e = entreesAgenda({
      evenements: [nouvelEvenement({ id: 1, titre: 'Première', debut: '2027-03-10', fin: '2027-03-12' })],
      appels: [nouvelAppel({ id: 2, titre: 'DRAC', dateLimite: '2027-03-01' }), nouvelAppel({ id: 3, titre: 'Déjà déposé', dateLimite: '2027-03-02', statut: 'Déposé' })],
      projets: [nouveauProjet({ id: 4, titre: 'Création', taches: [{ ...tacheVide(), libelle: 'Teaser', echeance: '2027-03-05', jalon: true }, { ...tacheVide(), libelle: 'Fait', echeance: '2027-03-06', faite: true }] })],
      echanges: [nouvelEchange({ id: 5, objet: 'Dossier', relanceLe: '2027-03-11' })],
    });
    expect(e.map((x) => x.genre)).toEqual(['date-limite', 'jalon', 'evenement', 'relance']);
    expect(duJour(e, '2027-03-11').map((x) => x.genre)).toEqual(['evenement', 'relance']);
  });

  it('construit une grille de mois commençant un lundi', () => {
    const g = grilleMois(2027, 2); // mars 2027 commence un lundi
    expect(g[0]).toBe('2027-03-01');
    expect(g).toHaveLength(42);
    expect(grilleMois(2026, 11)[0]).toBe('2026-11-30'); // décembre 2026 commence un mardi
  });

  it('rappelle les dates limites proches et non déposées', () => {
    const appels = [
      nouvelAppel({ id: 1, dateLimite: '2027-01-20', rappelJours: 21 }),
      nouvelAppel({ id: 2, dateLimite: '2027-03-01', rappelJours: 21 }),
      nouvelAppel({ id: 3, dateLimite: '2027-01-10', statut: 'Déposé' }),
      nouvelAppel({ id: 4, dateLimite: '2026-12-31' }),
    ];
    expect(appelsARappeler(appels, '2027-01-05').map((a) => a.id)).toEqual([1]);
    expect(joursRestants('2027-01-20', '2027-01-05')).toBe(15);
  });
});
