import { describe, expect, it } from 'vitest';
import { appelDepuisRepere, calendrier, construireDossier, dossierEnTexte, reperesARappeler, structurePorteuse } from './aides';
import { calculerNotifications, type SourcesNotifications } from './notifications';
import { RAPPEL_AIDES_JOURS, REPERES_AIDES, repereDe } from '../data/aides-2027';
import { COMPAGNIE_VIDE, nouvelAppel, nouvelEmetteur, type Piece, type Projet } from '../db';

const auj = '2026-12-10';
const piece = (id: number, titre: string): Piece => ({ id, titre, auteur: 'Benjamin Oppert', anneeEcriture: '', genre: 'Théâtre', public: 'Tout public', dureeMinutes: 75, nbInterpretes: 3, distribution: '', resume: 'Deux autistes au gouvernement.', ficheTechnique: '', statut: 'En tournée', deposeeSacd: true, numeroSacd: '', lienDossier: '', notes: '' } as unknown as Piece);
const pieces = [piece(1, 'Moustiques'), piece(2, "Je rêvais d'un autre monde")];

describe('repères du calendrier des aides', () => {
  it('sont datés, sourcés et uniques', () => {
    const cles = new Set<string>();
    for (const r of REPERES_AIDES) {
      expect(r.dateLimite === '' || /^\d{4}-\d{2}-\d{2}$/.test(r.dateLimite)).toBe(true);
      expect(r.source).toMatch(/^https:\/\//);
      expect(r.lien).toMatch(/^https:\/\//);
      expect(r.pieces.length).toBeGreaterThan(0);
      expect(cles.has(r.cle)).toBe(false);
      cles.add(r.cle);
      // Jamais de mention de la personne qui a monté l'outil dans les textes.
      expect(JSON.stringify(r)).not.toMatch(/luciano/i);
      expect(JSON.stringify(r)).not.toMatch(/chantier/i);
    }
    // Une date sans source datée doit être marquée à confirmer.
    expect(REPERES_AIDES.filter((r) => !r.dateLimite).every((r) => !r.confirme)).toBe(true);
  });
});

describe('suivre un repère', () => {
  it('crée un financement rappelé 6 semaines avant, relié au repère et à la pièce', () => {
    const r = repereDe('culture-sante-idf-2027')!;
    const a = appelDepuisRepere(r, pieces);
    expect(a).toMatchObject({ titre: r.titre, dateLimite: '2027-02-17', rappelJours: RAPPEL_AIDES_JOURS, repere: r.cle, aConfirmer: false, pieceId: 2, statut: 'Repéré' });
    expect(a.notes).toContain('Source :');
    expect(appelDepuisRepere(repereDe('fdva2-idf-2027')!, pieces).aConfirmer).toBe(true);
  });
});

describe('calendrier', () => {
  it('groupe par mois, retire les repères déjà suivis et filtre par pièce', () => {
    const suivi = { ...appelDepuisRepere(repereDe('culture-sante-idf-2027')!, pieces), id: 7 };
    const m = calendrier(REPERES_AIDES, [suivi], auj, { pieces });
    const fevrier = m.find((x) => x.mois === '2027-02')!;
    expect(fevrier.libelle).toBe('Février 2027');
    const lignes = fevrier.lignes.filter((l) => l.titre.includes('Île-de-France 2027'));
    expect(lignes).toHaveLength(1);
    expect(lignes[0].appel?.id).toBe(7);
    expect(m.at(-1)!.libelle).toBe('Date à trouver');
    const moustiques = calendrier(REPERES_AIDES, [], auj, { piece: 'Moustiques' }).flatMap((x) => x.lignes);
    expect(moustiques.length).toBeGreaterThan(0);
    expect(moustiques.every((l) => l.pieces.includes('Moustiques'))).toBe(true);
  });

  it('cache les dates passées sauf si on les demande', () => {
    const tard = '2027-03-01';
    expect(calendrier(REPERES_AIDES, [], tard).some((m) => m.mois === '2027-01')).toBe(false);
    expect(calendrier(REPERES_AIDES, [], tard, { passees: true }).some((m) => m.mois === '2027-01')).toBe(true);
  });
});

describe('rappels de la cloche', () => {
  it('signale les repères non suivis à moins de 6 semaines', () => {
    const r = reperesARappeler(REPERES_AIDES, [], auj).map((x) => x.repere.cle);
    expect(r).toContain('culture-sante-nouvelle-aquitaine-ms-2027');
    expect(r).toContain('paris-art-etre-ensemble-2027');
    expect(r).not.toContain('culture-sante-idf-2027'); // 69 jours
    const suivi = appelDepuisRepere(repereDe('paris-art-etre-ensemble-2027')!);
    expect(reperesARappeler(REPERES_AIDES, [suivi], auj).map((x) => x.repere.cle)).not.toContain('paris-art-etre-ensemble-2027');
  });

  it('passent dans la cloche avec un lien vers le calendrier', () => {
    const vide: SourcesNotifications = { newsletters: [], veilleLues: [], demandes: [], actions: [], echanges: [], appels: [], factures: [], obligations: [] };
    const n = calculerNotifications({ ...vide, reperes: REPERES_AIDES }, auj);
    const na = n.find((x) => x.cle.startsWith('repere:culture-sante-nouvelle-aquitaine'))!;
    expect(na).toMatchObject({ genre: 'financement', urgente: true, lien: '/financements?vue=calendrier#culture-sante-nouvelle-aquitaine-ms-2027' });
    expect(calculerNotifications(vide, auj).some((x) => x.cle.startsWith('repere:'))).toBe(false);
  });

  it('un financement suivi à date estimée le dit dans la cloche', () => {
    const vide: SourcesNotifications = { newsletters: [], veilleLues: [], demandes: [], actions: [], echanges: [], appels: [], factures: [], obligations: [] };
    const a = { ...nouvelAppel({ titre: 'FDVA', dateLimite: '2027-01-05', aConfirmer: true }), id: 3 };
    expect(calculerNotifications({ ...vide, appels: [a] }, auj)[0].detail).toContain('date à confirmer');
  });
});

describe('dossier prérempli', () => {
  const projet: Projet = {
    id: 5, titre: 'Tournée médico-sociale 2027', type: 'Tournée', statut: 'En préparation', pieceId: 2, dateDebut: '2027-03-01', dateFin: '2027-06-30',
    description: 'Dix représentations suivies d\'ateliers.', partenaires: [], taches: [], notes: '',
    budget: [
      { id: 'a', sens: 'depense', categorie: 'Salaires artistes', libelle: '', prevu: 6000, reel: '' },
      { id: 'b', sens: 'recette', categorie: 'Subventions publiques', libelle: '', prevu: 4000, reel: '' },
    ],
  };
  const asso = nouvelEmetteur({ nom: 'Mauteurs', forme: 'Association', siret: '92350481500021', ape: '9001Z', licence: 'PLATESV-D-2023-003812', adresse: '1 rue X\n75000 Paris', email: 'theatre.mauteurs@gmail.com' });
  const ei = nouvelEmetteur({ nom: 'Benjamin Oppert', forme: 'Entreprise individuelle' });

  it("prend l'association comme structure porteuse", () => {
    expect(structurePorteuse([ei, asso])).toBe(asso);
  });

  it('reprend structure, pièce, projet, diffusion et budget, et liste ce qui manque', () => {
    const appel = { ...appelDepuisRepere(repereDe('culture-sante-idf-2027')!, pieces), id: 9, projetId: 5 };
    const d = construireDossier({
      appel, compagnie: { ...COMPAGNIE_VIDE, signataire: 'Benjamin Oppert', fonctionSignataire: 'Directeur artistique' }, structure: asso, pieces, projets: [projet],
      evenements: [
        { id: 1, titre: 'Représentation', type: 'Représentation', debut: '2026-04-02', fin: '', heure: '', lieu: 'ADAPEI 40, Mont-de-Marsan', notes: '', pieceId: 2 },
        { id: 2, titre: 'Représentation', type: 'Représentation', debut: '2027-04-02', fin: '', heure: '', lieu: 'Théâtre X', notes: '', projetId: 5 },
      ],
      pistes: [], auj,
    });
    const texte = dossierEnTexte(d);
    expect(texte).toContain('SIRET : 92350481500021');
    expect(texte).toContain('Non assujettie (art. 293 B du CGI)');
    expect(texte).toContain("LA PIÈCE : JE RÊVAIS D'UN AUTRE MONDE");
    expect(texte).toContain('ADAPEI 40, Mont-de-Marsan');
    expect(texte).toContain('(à venir) : Théâtre X');
    expect(texte).toMatch(/Total des dépenses : 6\s000 €/);
    expect(d.sections.find((s) => s.titre.startsWith('Le budget'))!.note).toContain('à équilibrer');
    expect(d.manques).toContain('Montant demandé');
    expect(d.manques).not.toContain('Budget prévisionnel');
    expect(d.aFournir.find((p) => p.libelle.startsWith('Budget'))?.pret).toBe(true);
    expect(texte).not.toMatch(/luciano/i);
  });

  it('sans projet ni pièce, dit quoi compléter', () => {
    const d = construireDossier({ appel: { ...nouvelAppel({ titre: 'Aide X' }), id: 1 }, compagnie: COMPAGNIE_VIDE, pieces: [], projets: [], evenements: [], pistes: [], auj });
    expect(d.manques).toEqual(expect.arrayContaining(['Nom', 'SIRET', 'Pièce présentée', 'Budget prévisionnel', 'Montant demandé']));
  });
});
