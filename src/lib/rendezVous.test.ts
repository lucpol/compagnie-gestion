import { describe, expect, it } from 'vitest';
import { nouvelEchange, nouvelleInstitution, nouvellePiste, type Analyse } from '../db';
import { PIECES_MAUTEURS } from '../data/pieces-mauteurs';
import { argumentsPour, citation, construireFiche, definitionFicheRdv, marcheDe, pieceConseillee } from './rendezVous';

const pieces = PIECES_MAUTEURS.map((p, k) => ({ ...p, id: k + 1 }));
const moustiques = pieces.find((p) => p.titre === '#Moustiques')!;
const jeRevais = pieces.find((p) => p.titre.startsWith('Je rêvais'))!;
const vide = { contacts: [], pistes: [], analyses: [], echanges: [], courriers: [], evenements: [], factures: [], demandes: [] };

describe('fiche « préparer le rendez-vous »', () => {
  it('reconnaît le marché de l\'institution', () => {
    expect(marcheDe(nouvelleInstitution({ nom: 'Conseil départemental du Val-de-Marne', type: 'Collectivité (mairie, département, région)' }))).toBe('Collèges, lycées, départements');
    expect(marcheDe(nouvelleInstitution({ nom: 'ADAPEI des Landes', type: 'Autre' }))).toBe('Handicap et travail social');
    expect(marcheDe(nouvelleInstitution({ nom: 'Théâtre de Melun', type: 'Théâtre municipal' }))).toBe('Scènes, villes, festivals');
    expect(marcheDe(nouvelleInstitution({ nom: 'Lycée Newton', type: 'Établissement scolaire' }))).toBe('Collèges, lycées, départements');
  });

  it('choisit la pièce : piste, puis analyse, puis note, puis marché', () => {
    const i = nouvelleInstitution({ nom: 'ADAPEI 63', type: 'Autre' });
    expect(pieceConseillee(i, 'Handicap et travail social', pieces).piece?.titre).toBe(jeRevais.titre);
    expect(pieceConseillee(i, 'Collèges, lycées, départements', pieces).piece?.titre).toBe('#Moustiques');
    const analyse = { piece: '#Moustiques', date: '2026-12-09T10:00:00Z' } as Analyse;
    expect(pieceConseillee(i, 'Handicap et travail social', pieces, undefined, analyse)).toMatchObject({ piece: { titre: '#Moustiques' } });
    const piste = nouvellePiste({ pieceId: jeRevais.id });
    expect(pieceConseillee(i, 'Collèges, lycées, départements', pieces, piste, analyse).raison).toContain('piste');
  });

  it('met en tête l\'argument qui parle au marché', () => {
    expect(argumentsPour(moustiques, 'Collèges, lycées, départements')[0].titre).toBe("Un prolongement prêt à l'emploi");
    expect(argumentsPour(moustiques, 'Entreprises')[0].titre).toBe('Un sujet que vos publics vivent');
    expect(citation('Éblouissant, bouleversant ! (La Montagne)')).toBe('« Éblouissant, bouleversant ! » (La Montagne)');
  });

  it('rassemble lieu, historique et lieux déjà joués, et produit un PDF sans photo', () => {
    const i = { ...nouvelleInstitution({ nom: 'Ville de Calais', ville: 'Calais', type: 'Théâtre municipal', tags: ['handicap'] }), id: 4 };
    const f = construireFiche({
      ...vide, institution: i, pieces,
      echanges: [{ ...nouvelEchange({ date: '2026-12-01', institutionId: 4, objet: 'Dossier envoyé' }), id: 1 }, { ...nouvelEchange({ date: '2026-12-08', institutionId: 4, sens: 'reçu', objet: 'Réponse' }), id: 2 }],
    });
    expect(f.marche).toBe('Handicap et travail social');
    expect(f.choix.piece?.titre).toBe(jeRevais.titre);
    expect(f.dejaAccueilli).toEqual([jeRevais.titre]);
    expect(f.historique.map((h) => h.date)).toEqual(['2026-12-08', '2026-12-01']);
    expect(f.prix).toBe(2400);
    const doc = definitionFicheRdv(f, 'édité le 10 décembre 2026');
    expect(JSON.stringify(doc)).toContain('Ville de Calais');
    expect(JSON.stringify(doc)).not.toContain('image');
    // Pas de ville voisine prise pour une autre : « Pau » ne doit pas trouver « Paul ».
    expect(construireFiche({ ...vide, institution: { ...i, ville: 'Paul' }, pieces }).dejaAccueilli).toEqual([]);
  });
});
