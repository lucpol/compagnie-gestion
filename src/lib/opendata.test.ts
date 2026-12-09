import { describe, expect, it } from 'vitest';
import { nouvelleInstitution } from '../db';
import { depAnnuaire, depuisBasilic, depuisEcole, depuisEntreprise, depuisFestival, depuisPlatesv, doublon, fusionner, typeDepuis, versInstitution } from './opendata';

const platesv = {
  numero_recepisse: '1-000073', statut_recepisse: 'Valide', categorie: 1, type_declarant: 'un organisme public ou mixte',
  raison_sociale: 'COMMUNE DE PLESCOP', code_postal_siret: '56890', siren_siret: '21560158000013', nom_lieu: 'Espace Culturel Le Poulpe',
  code_postal_lieu: '56890', code_naf_ape: '84.11Z', geoloc_cp_siret: '47.69, -2.80', departement_siret: 'Morbihan',
};

describe('open data', () => {
  it('lit une licence PLATESV valide de catégorie 1 et ignore les autres', () => {
    const c = depuisPlatesv(platesv)!;
    expect(c).toMatchObject({ nom: 'Espace Culturel Le Poulpe', codeDepartement: '56', siret: '21560158000013', type: 'Centre culturel / MJC', lat: 47.69, lon: -2.8 });
    expect(depuisPlatesv({ ...platesv, statut_recepisse: 'Invalidé' })).toBeNull();
    expect(depuisPlatesv({ ...platesv, categorie: 2 })).toBeNull();
  });

  it('lit un festival de spectacle vivant (colonne avec BOM) et ignore les autres disciplines', () => {
    const f = { '﻿Nom du festival': 'Les Tombées de la nuit', 'Discipline dominante': 'Spectacle vivant', 'Commune principale de déroulement': 'Rennes',
      'Code postal (de la commune principale de déroulement)': '35000', 'Site internet du festival': 'www.lestombeesdelanuit.com', 'Adresse e-mail': 'contact@tdn.fr',
      Identifiant: 'FEST_1', 'Géocodage xy': '48.11, -1.68' };
    expect(depuisFestival(f)).toMatchObject({ nom: 'Les Tombées de la nuit', type: 'Festival', codeDepartement: '35', siteWeb: 'https://www.lestombeesdelanuit.com', email: 'contact@tdn.fr' });
    expect(depuisFestival({ ...f, 'Discipline dominante': 'Livre, littérature' })).toBeNull();
  });

  it('lit un lieu Basilic de spectacle vivant', () => {
    const b = { Nom: 'Le Quai', Domaine: 'Spectacle vivant', 'Type équipement ou lieu': 'Théâtre', 'Label et appellation': 'Centre dramatique national',
      libelle_geographique: 'Angers', 'Code Postal': '49100', N_Département: '49', Latitude: 47.47, Longitude: '-0.55', Identifiant_deps_a_partir_de_2022: 'X1', Adresse: 'Cale de la Savatte' };
    expect(depuisBasilic(b)).toMatchObject({ nom: 'Le Quai', type: 'CDN', codeDepartement: '49', lat: 47.47, lon: -0.55 });
    expect(depuisBasilic({ ...b, Domaine: 'Patrimoine', 'Type équipement ou lieu': 'Monument' })).toBeNull();
  });

  it('écarte personnes physiques et diffusion partielle dans l’annuaire des entreprises', () => {
    const r = { siren: '123456789', nom_complet: 'COMPAGNIE DU VENT', nature_juridique: '9220', statut_diffusion: 'O', etat_administratif: 'A', activite_principale: '90.01Z', siege: { siret: '12345678900011', code_postal: '29200', libelle_commune: 'BREST', departement: '29' } };
    expect(depuisEntreprise(r)).toMatchObject({ siret: '12345678900011', codeDepartement: '29', type: 'Compagnie / partenaire' });
    expect(depuisEntreprise({ ...r, nature_juridique: '1000' })).toBeNull();
    expect(depuisEntreprise({ ...r, statut_diffusion: 'P' })).toBeNull();
  });

  it('repère les doublons et documente la source', () => {
    const c = depuisPlatesv(platesv)!;
    expect(doublon(c, [nouvelleInstitution({ nom: 'Autre', siret: '21560158000013' })])).toBeTruthy();
    expect(doublon(c, [nouvelleInstitution({ nom: 'Espace culturel le Poulpe' })])).toBeTruthy();
    expect(doublon(c, [nouvelleInstitution({ nom: 'Le Poulpe bis' })])).toBeUndefined();
    const i = versInstitution(c, '2026-12-09');
    expect(i.sourceDonnees).toMatch(/PLATESV.*Licence Ouverte.*2026-12-09/);
    expect(i.idSource).toBe('platesv:1-000073');
    expect(i.geocodeDe).toBeTruthy();
    expect(fusionner([c, { ...c, cle: 'autre' }])).toHaveLength(1);
    expect(typeDepuis('Scène nationale de Lorient')).toBe('Scène nationale');
  });
});

describe('effacement des fiches importées', () => {
  it('sépare les fiches intactes des fiches travaillées et ne touche pas aux saisies manuelles', async () => {
    const { BaseCompagnie } = await import('../db');
    const { bilanImportees, effacerInstitutions } = await import('./opendata');
    const base = new BaseCompagnie('test-effacement');
    await base.institutions.bulkAdd([
      nouvelleInstitution({ id: 1, nom: 'Importée intacte', idSource: 'basilic:1', tags: ['open data'] }),
      nouvelleInstitution({ id: 2, nom: 'Importée avec contact', idSource: 'basilic:2', tags: ['open data'] }),
      nouvelleInstitution({ id: 3, nom: 'Importée relancée', idSource: 'platesv:3', tags: ['open data'], statut: 'Contacté' }),
      nouvelleInstitution({ id: 4, nom: 'Saisie à la main' }),
    ]);
    await base.contacts.add({ id: 10, institutionId: 2, nom: 'X' } as never);
    const { intactes, travaillees } = await bilanImportees(base);
    expect(intactes.map((i) => i.id)).toEqual([1]);
    expect(travaillees.map((i) => i.id).sort()).toEqual([2, 3]);
    await effacerInstitutions(intactes.map((i) => i.id!), base);
    expect((await base.institutions.toArray()).map((i) => i.id)).toEqual([2, 3, 4]);
  });
});

describe('reclassement des fiches importées', () => {
  it('repère les lieux et festivals, et remet les troupes en compagnie', async () => {
    const { typeReclasse } = await import('./opendata');
    const f = (p: Partial<import('../db').Institution>) => typeReclasse({ nom: '', notes: '', type: 'Autre', ...p });
    expect(f({ idSource: 'basilic:1', nom: 'Le Quai' })).toBe('Salle / lieu de spectacle');
    expect(f({ idSource: 'platesv:2', nom: 'Salle des fêtes de Trélon' })).toBe('Salle / lieu de spectacle');
    expect(f({ idSource: 'platesv:3', nom: 'Espace culturel Picasso' })).toBe('Centre culturel / MJC');
    expect(f({ idSource: 'siren:4', nom: 'Théâtre de la Lune', type: 'Théâtre municipal', naf: '90.01Z' })).toBe('Compagnie / partenaire');
    expect(f({ idSource: 'siren:5', nom: 'Scène de la Gare', type: 'Compagnie / partenaire', naf: '90.04Z' })).toBe('Salle / lieu de spectacle');
    expect(f({ idSource: 'siren:6', nom: 'Festival des Arts', type: 'Compagnie / partenaire', naf: '90.01Z' })).toBe('Festival');
    expect(f({ nom: 'Saisie à la main' })).toBeNull();
    expect(f({ idSource: 'basilic:7', nom: 'Scène nationale', type: 'Scène nationale' })).toBeNull();
  });
});

describe('annuaire de l\'éducation', () => {
  const ligne = {
    Identifiant_de_l_etablissement: '0771234A', Nom_etablissement: 'Collège Jean Moulin', Type_etablissement: 'Collège', Statut_public_prive: 'Public',
    Adresse_1: '1 rue des Écoles', Code_postal: '77000', Nom_commune: 'Melun', Code_departement: '077', Telephone: '01 60 00 00 00',
    Mail: 'ce.0771234a@ac-creteil.fr', Web: '', Section_theatre: '1', Appartenance_Education_Prioritaire: 'REP', etat: 'OUVERT',
    libelle_nature: 'COLLEGE', Libelle_academie: 'Créteil', SIREN_SIRET: '19771234500012', latitude: '48.54', longitude: '2.66',
  };
  it('lit un collège ouvert', () => {
    const c = depuisEcole(ligne)!;
    expect(c.cle).toBe('uai:0771234A');
    expect(c.codeDepartement).toBe('77');
    expect(c.type).toBe('Établissement scolaire');
    expect(c.email).toBe('ce.0771234a@ac-creteil.fr');
    expect(c.tags).toEqual(['collège', 'public', 'section théâtre', 'REP']);
    const i = versInstitution(c, '2026-12-09');
    expect(i.telephone).toBe('01 60 00 00 00');
    expect(i.tags).toContain('open data');
  });
  it('écarte les établissements fermés et les écoles primaires', () => {
    expect(depuisEcole({ ...ligne, etat: 'FERME' })).toBeNull();
    expect(depuisEcole({ ...ligne, Type_etablissement: 'Ecole' })).toBeNull();
  });
  it('code département à trois caractères', () => { expect(depAnnuaire('75')).toBe('075'); expect(depAnnuaire('2A')).toBe('02A'); expect(depAnnuaire('971')).toBe('971'); });
});
