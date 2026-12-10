import { describe, expect, it } from 'vitest';
import { nouvelleFacture, nouvellePiste } from '../db';
import { changerEtat, nouvelleAction, type Action } from './actions';
import { definitionBilan } from './bilanPdf';
import {
  actionsDeLaSemaine, bilanMensuel, chiffrePrevu, datesSignees, decisionsEnAttente, saison, semaine, type SourcesBilan,
} from './tableauBord';

const auj = '2027-03-10'; // un mercredi
const vide: SourcesBilan = { pistes: [], evenements: [], actions: [], demandes: [], factures: [], institutions: [{ id: 1, nom: 'Théâtre de Vanves', ville: 'Vanves' }], pieces: [{ id: 7, titre: '#Moustiques' }], echanges: [], appels: [], obligations: [] };

describe('tableau de bord du lundi', () => {
  it('trouve le lundi et le dimanche de la semaine, et la saison', () => {
    expect(semaine(auj)).toEqual({ lundi: '2027-03-08', dimanche: '2027-03-14' });
    expect(semaine('2027-03-14')).toEqual({ lundi: '2027-03-08', dimanche: '2027-03-14' });
    expect(saison(auj)).toMatchObject({ debut: '2026-09', fin: '2027-08', libelle: '2026-27' });
  });

  it('liste les dates signées à venir et les compte face à l’objectif de la saison', () => {
    const pistes = [
      { ...nouvellePiste({ institutionId: 1, pieceId: 7, etape: 'Contrat signé', nbDates: 2, montant: 3000, moisVise: '2027-04', signeeLe: '2027-03-09' }), id: 1 },
      { ...nouvellePiste({ etape: 'Jouée', nbDates: 1, moisVise: '2027-01' }), id: 2 },
      { ...nouvellePiste({ etape: 'Option posée', nbDates: 3, moisVise: '2027-05' }), id: 3 },
    ];
    const d = datesSignees({ ...vide, pistes }, auj);
    expect(d.aVenir.map((x) => x.piste.id)).toEqual([1]);
    expect(d.aVenir[0]).toMatchObject({ institution: 'Théâtre de Vanves', piece: '#Moustiques' });
    expect(d.nbDates).toBe(3);
    expect(d.nbSaison).toBe(3);
    expect(d.objectifSaison).toBeGreaterThan(0);
    expect(d.signeesSemaine).toHaveLength(1);
  });

  it('calcule le chiffre signé et le chiffre probable des pistes ouvertes', () => {
    const pistes = [
      { ...nouvellePiste({ etape: 'Contrat signé', montant: 3000 }), id: 1 },
      { ...nouvellePiste({ etape: 'Option posée', montant: 2000 }), id: 2 },
      { ...nouvellePiste({ etape: 'Perdue ou en veille', montant: 9000 }), id: 3 },
    ];
    const c = chiffrePrevu(pistes, [], auj);
    expect(c).toMatchObject({ signe: 3000, pondere: 1000, enJeu: 2000, prevu: 4000 });
    expect(c.troisMois).toHaveLength(3);
  });

  it('rassemble ce qui attend Benjamin, les urgences d’abord', () => {
    const s = {
      ...vide,
      actions: [
        { ...nouvelleAction({ titre: 'Choisir le prix scolaire', role: 'pdg', echeance: '2027-03-30' }), id: 1 },
        { ...nouvelleAction({ titre: 'Déposer ADAGE', role: 'pdg', echeance: '2027-03-01' }), id: 2 },
        { ...nouvelleAction({ titre: 'Écrire le communiqué', role: 'presse' }), id: 3 },
      ],
      pistes: [{ ...nouvellePiste({ institutionId: 1, etape: 'Option posée', echeanceOption: '2027-03-12' }), id: 9 }],
      demandes: [{ id: 1, date: '2027-03-09T10:00:00Z', statut: 'Nouvelle' as const, structure: 'Collège Jean Moulin', nom: '', fonction: '', email: '', telephone: '', ville: '', pieces: '', objet: '', periode: '', message: '', page: '' }],
      factures: [{ ...nouvelleFacture({ type: 'devis', numero: 'D-2027-001', statut: 'Accepté' }), id: 4 }],
    };
    const d = decisionsEnAttente(s, auj);
    expect(d.map((x) => x.cle)).toEqual(['action:2', 'option:9', 'demandes', 'action:1', 'devis:4']);
    expect(d.find((x) => x.genre === 'option')?.titre).toContain('Théâtre de Vanves');
  });

  it('choisit les 5 actions de la semaine : retard, échéance de la semaine, priorité', () => {
    const a = (id: number, p: Parameters<typeof nouvelleAction>[0]) => ({ ...nouvelleAction({ role: 'marketing', ...p }), id });
    const actions = [
      a(1, { titre: 'Plus tard', echeance: '2027-06-01' }),
      a(2, { titre: 'En retard', echeance: '2027-03-01' }),
      a(3, { titre: 'Cette semaine', echeance: '2027-03-12' }),
      a(4, { titre: 'Haute', priorite: 'Haute' }),
      a(5, { titre: 'Terminée', etat: 'Complétée', echeance: '2027-03-01' }),
      a(6, { titre: 'De Benjamin', role: 'pdg', echeance: '2027-03-01' }),
      a(7, { titre: 'En cours', etat: 'En cours' }),
      a(8, { titre: 'Autre' }),
    ];
    expect(actionsDeLaSemaine(actions, auj).map((x) => x.titre)).toEqual(['En retard', 'Cette semaine', 'Haute', 'En cours', 'Plus tard']);
  });
});

describe('bilan mensuel', () => {
  const avecDonnees = (): SourcesBilan => {
    let action: Action = { ...nouvelleAction({ titre: 'Dossier ADAGE', role: 'marketing' }, '2027-01-20T10:00:00Z'), id: 1 };
    action = changerEtat(action, 'Complétée', '', '2027-02-14T10:00:00Z');
    return {
      ...vide,
      actions: [action, { ...nouvelleAction({ titre: 'Relancer le CD 77', role: 'diffusion', echeance: '2027-02-20' }, '2027-02-01T10:00:00Z'), id: 2 }],
      pistes: [{ ...nouvellePiste({ institutionId: 1, pieceId: 7, etape: 'Contrat signé', nbDates: 2, montant: 3200, moisVise: '2027-04', signeeLe: '2027-02-18' }), id: 1 }],
      echanges: [
        { id: 1, date: '2027-02-03', canal: 'E-mail', sens: 'envoyé', institutionId: 1, objet: 'Proposition', resume: '', prochaineAction: '', relanceLe: '', relanceFaite: false },
        { id: 2, date: '2027-02-10', canal: 'E-mail', sens: 'reçu', institutionId: 1, objet: 'Réponse', resume: '', prochaineAction: '', relanceLe: '', relanceFaite: false },
      ],
      factures: [{ ...nouvelleFacture({ numero: 'F-2027-001', date: '2027-02-05', statut: 'Payée', payeeLe: '2027-02-25', lignes: [{ id: 'l1', libelle: 'Cession', quantite: 1, prixUnitaire: 1500, tauxTva: 0 }] }), id: 1 }],
      relancesPretes: 3,
    };
  };

  it('dit ce qui a avancé, ce qui bloque et les chiffres du mois', () => {
    const b = bilanMensuel(avecDonnees(), '2027-02', auj);
    expect(b.libelle).toBe('février 2027');
    expect(b.enCours).toBe(false);
    expect(b.avance.map((x) => x.texte)).toEqual(['Signé : Théâtre de Vanves', 'Dossier ADAGE']);
    expect(b.bloque.map((x) => x.texte)).toEqual(['Relancer le CD 77', '3 relances prêtes à envoyer']);
    expect(b.chiffres).toMatchObject({ datesSignees: 2, objectifSignees: 2, montantSigne: 3200, envoyes: 1, recus: 1, lieuxEcrits: 1, lieuxRepondu: 1, actionsTerminees: 1, actionsCreees: 1, encaisse: 1500, facture: 1500 });
    expect(b.suivant).toBe('2027-03');
    expect(b.prevision.map((p) => p.mois)).toEqual(['2027-03', '2027-04', '2027-05']);
  });

  it('le mois en cours est arrêté à aujourd’hui', () => {
    const b = bilanMensuel(avecDonnees(), '2027-03', auj);
    expect(b).toMatchObject({ enCours: true, jour: auj });
  });

  it('produit un PDF interne aux polices de la charte, sans citer d’autre nom que celui de Benjamin', () => {
    const def = definitionBilan(bilanMensuel(avecDonnees(), '2027-02', auj), { structure: 'Mauteurs', edition: 'édité le 10 mars 2027' });
    expect(def.defaultStyle).toMatchObject({ font: 'AlegreyaSans' });
    expect(def.background).toBeUndefined();
    const texte = JSON.stringify(def.content);
    expect(texte).toContain('Bilan de février 2027');
    expect(texte).toContain('Benjamin Oppert');
    expect(texte).toContain('Ce qui bloque');
    expect(texte).not.toMatch(/Luciano|chantier/i);
  });
});
