import type { Piece } from '../db';
import type { CSSProperties } from 'react';
import { contraste } from './charte';

/** Univers visuel d'une pièce : dominante (bandeaux, titre), accent (un seul par support). Charte Mauteurs, « Déclinaison par pièce ». */
export interface Univers { dominante: string; accent: string }

export const UNIVERS_MAUTEURS: Univers = { dominante: '#2a546c', accent: '#c8a96b' };
export const UNIVERS_PREDEFINIS: { nom: string; motif: RegExp; univers: Univers }[] = [
  { nom: 'Moustiques (sarcelle et jaune)', motif: /moustiques/i, univers: { dominante: '#489890', accent: '#f4c32e' } },
  { nom: "Je rêvais d'un autre monde (bleu et orange)", motif: /je r[êe]vais/i, univers: { dominante: '#2f84b3', accent: '#f1803c' } },
  { nom: 'Mauteurs (nuit et laiton)', motif: /$^/, univers: UNIVERS_MAUTEURS },
];

/** L'univers choisi sur la fiche, sinon celui que la charte prévoit pour ce titre, sinon nuit et laiton. */
export function universDe(p: Pick<Piece, 'titre' | 'univers'>): Univers {
  if (p.univers?.dominante) return { dominante: p.univers.dominante, accent: p.univers.accent || UNIVERS_MAUTEURS.accent };
  return UNIVERS_PREDEFINIS.find((u) => u.motif.test(p.titre))?.univers ?? UNIVERS_MAUTEURS;
}

/** Couleur du titre posé sur la dominante : blanc si lisible en grand (3:1), sinon encre. */
export const texteSur = (fond: string) => (contraste('#ffffff', fond) >= 3 ? '#ffffff' : '#16222c');

/** Variables CSS à poser sur l'élément qui porte l'univers. */
export const stylesUnivers = (u: Univers) => ({ '--dominante': u.dominante, '--accent-piece': u.accent, '--texte-piece': texteSur(u.dominante) }) as CSSProperties;
