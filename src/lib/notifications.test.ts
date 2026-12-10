import { describe, expect, it } from 'vitest';
import { calculerNotifications, nonVues, type SourcesNotifications } from './notifications';
import { nouvelleAction } from './actions';
import { nouvelleFacture, type Newsletter } from '../db';

const auj = '2026-12-10';
const vide: SourcesNotifications = { newsletters: [], veilleLues: [], demandes: [], actions: [], echanges: [], appels: [], factures: [], obligations: [] };
const numero = (id: number, date: string): Newsletter => ({ id, date, titre: `Veille n° ${id}`, aRetenir: ['Le Off 2027 ouvre ses inscriptions'], articles: [], actions: [], pdf: '', recueLe: `${date}T07:00:00Z` });

describe('notifications de la cloche', () => {
  it("rien à signaler quand tout est à jour", () => {
    expect(calculerNotifications(vide, auj)).toEqual([]);
  });

  it("annonce chaque numéro de la veille pas encore lu, avec un lien vers ce numéro", () => {
    const n = calculerNotifications({ ...vide, newsletters: [numero(1, '2026-12-04'), numero(2, '2026-12-11')], veilleLues: [1] }, auj);
    expect(n).toHaveLength(1);
    expect(n[0]).toMatchObject({ genre: 'veille', lien: '/newsletter?n=2', titre: 'Nouvelle veille du vendredi' });
    expect(n[0].detail).toContain('Le Off 2027');
  });

  it('regroupe les actions en retard, les relances et les factures, urgentes en tête', () => {
    const s: SourcesNotifications = {
      ...vide,
      newsletters: [numero(3, '2026-12-11')],
      actions: [
        { ...nouvelleAction({ titre: 'Envoyer le dossier ADAGE', echeance: '2026-12-08' }), id: 1 },
        { ...nouvelleAction({ titre: 'Terminée', echeance: '2026-12-01', etat: 'Complétée' }), id: 2 },
        { ...nouvelleAction({ titre: 'Appeler le CD 93', echeance: auj }), id: 3 },
      ],
      echanges: [{ id: 5, relanceLe: '2026-12-01', relanceFaite: false } as never, { id: 6, relanceLe: '2026-12-01', relanceFaite: true } as never],
      factures: [{ ...nouvelleFacture({ numero: 'F-2026-004', statut: 'Émise', echeance: '2026-11-30' }), id: 9 }],
    };
    const n = calculerNotifications(s, auj);
    const titres = n.map((x) => x.titre);
    expect(titres).toContain('1 action en retard');
    expect(titres).toContain("1 action pour aujourd'hui");
    expect(titres).toContain('1 relance à faire');
    expect(titres).toContain('1 facture en retard de paiement');
    expect(n.findIndex((x) => !x.urgente)).toBeGreaterThan(n.findLastIndex((x) => x.urgente));
  });

  it("change de clé quand la situation change, pour qu'une notification vue revienne si elle s'aggrave", () => {
    const une = calculerNotifications({ ...vide, actions: [{ ...nouvelleAction({ titre: 'A', echeance: '2026-12-08' }), id: 1 }] }, auj);
    const deux = calculerNotifications({ ...vide, actions: [{ ...nouvelleAction({ titre: 'A', echeance: '2026-12-08' }), id: 1 }, { ...nouvelleAction({ titre: 'B', echeance: '2026-12-09' }), id: 2 }] }, auj);
    expect(nonVues(deux, une.map((x) => x.cle))).toHaveLength(1);
    expect(nonVues(une, une.map((x) => x.cle))).toHaveLength(0);
  });

  it('signale les dates limites de financement, les échéances de l\'association et la sauvegarde', () => {
    const n = calculerNotifications({
      ...vide,
      appels: [{ id: 4, titre: 'Fonds Émergence', organisme: 'Off', dateLimite: '2026-12-15', rappelJours: 21, statut: 'À préparer' } as never],
      obligations: [{ id: 7, titre: 'Assemblée générale', echeance: '2026-12-05', periodiciteMois: 12, faiteLe: '' } as never],
      sauvegarde: { jetonConfigure: true, derniereAuto: '2026-12-01T22:00:00Z' },
    }, auj, new Date('2026-12-10T08:00:00Z'));
    expect(n.find((x) => x.genre === 'financement')).toMatchObject({ titre: 'Date limite dans 5 jours', lien: '/financements/4', urgente: true });
    expect(n.find((x) => x.genre === 'obligation')).toMatchObject({ titre: "Échéance de l'association dépassée" });
    expect(n.find((x) => x.genre === 'sauvegarde')?.lien).toBe('/reglages');
    // Sauvegarde récente, ou serveur injoignable : rien.
    expect(calculerNotifications({ ...vide, sauvegarde: { jetonConfigure: true, derniereAuto: '2026-12-09T22:00:00Z' } }, auj, new Date('2026-12-10T08:00:00Z'))).toEqual([]);
    expect(calculerNotifications({ ...vide, sauvegarde: null }, auj)).toEqual([]);
  });
});
