import { describe, expect, it } from 'vitest';
import { PIECES_MAUTEURS, piecesManquantes } from '../data/pieces-mauteurs';
import { universDe } from './univers';

describe('pièces de Mauteurs', () => {
  it('ne propose que celles absentes du catalogue, sans tenir compte des accents ni du #', () => {
    expect(piecesManquantes([]).map((p) => p.titre)).toEqual(['#Moustiques', "Je rêvais d'un autre monde"]);
    expect(piecesManquantes([{ titre: 'Moustiques' }, { titre: "JE REVAIS D'UN AUTRE MONDE" }])).toEqual([]);
  });
  it("porte l'univers de chaque pièce", () => {
    expect(universDe(PIECES_MAUTEURS[0])).toEqual({ dominante: '#489890', accent: '#f4c32e' });
  });
});
