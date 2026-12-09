import { describe, expect, it } from 'vitest';
import type { Contact, Institution } from '../db';
import type { Cible } from './cibles';
import { assembler, versCsvCibles, versCsvContacts, versJson, versMarkdown, versVcard } from './export';

const inst = { id: 1, nom: 'Théâtre; du Nord', type: 'Théâtre', ville: 'Lille', departement: 'Nord', region: 'HdF', adresse: '1 rue A', siteWeb: '', email: 't@n.fr', telephone: '', statut: 'À contacter', priorite: 1, tags: [], notes: '', creeLe: '', modifieLe: '',
  interet: { score: 72, piece: 'Moustiques', parPiece: [{ piece: 'Moustiques', score: 72 }, { piece: 'Je rêvais', score: 40 }], raison: 'Public scolaire', date: '' } } as unknown as Institution;
const cible: Cible = { institution: inst, criteres: ['ajoutee'], listes: [], contactee: false, analyses: [], activite: '' };
const contact = { id: 3, institutionId: 1, civilite: 'Mme', prenom: 'Anne', nom: 'Roy', fonction: 'Programmatrice', email: 'a@n.fr', telephone: '01', notes: '' } as unknown as Contact;
const l = assembler([cible], [contact, { ...contact, id: 4, institutionId: 2 }], [], []);

describe('export des cibles', () => {
  it('rattache les contacts à leur institution', () => expect(l[0].contacts).toHaveLength(1));
  it('JSON complet', () => { const j = JSON.parse(versJson(l)); expect(j.nombre).toBe(1); expect(j.cibles[0].interet.score).toBe(72); expect(j.cibles[0].raisonsCiblage).toEqual(['ajoutée à la main']); });
  it('CSV : une ligne par cible, échappée', () => { const c = versCsvCibles(l).split('\r\n'); expect(c).toHaveLength(2); expect(c[1]).toContain('"Théâtre; du Nord"'); expect(c[1]).toContain('Moustiques 72 · Je rêvais 40'); });
  it('CSV contacts', () => expect(versCsvContacts(l)).toContain('Anne;Roy;Programmatrice'));
  it('vCard', () => { const v = versVcard(l); expect(v).toContain('ORG:Théâtre\\; du Nord'); expect(v).toContain('EMAIL;TYPE=INTERNET:a@n.fr'); });
  it('Markdown', () => expect(versMarkdown(l)).toContain('**Intérêt 72/100**'));
});
