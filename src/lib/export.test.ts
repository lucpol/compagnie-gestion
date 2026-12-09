import { describe, expect, it } from 'vitest';
import type { Contact, Institution } from '../db';
import type { Cible } from './cibles';
import { unzipSync, strFromU8 } from 'fflate';
import { assembler, classeurCibles, classeurContacts, feuilleCibles, versJson, versMarkdown, versVcard } from './export';

const inst = { id: 1, nom: 'Théâtre; du Nord', type: 'Théâtre', ville: 'Lille', departement: 'Nord', region: 'HdF', adresse: '1 rue A', siteWeb: '', email: 't@n.fr', telephone: '', statut: 'À contacter', priorite: 1, tags: [], notes: '', creeLe: '', modifieLe: '',
  interet: { score: 72, piece: 'Moustiques', parPiece: [{ piece: 'Moustiques', score: 72 }, { piece: 'Je rêvais', score: 40 }], raison: 'Public scolaire', date: '' } } as unknown as Institution;
const cible: Cible = { institution: inst, criteres: ['ajoutee'], listes: [], contactee: false, analyses: [], activite: '' };
const contact = { id: 3, institutionId: 1, civilite: 'Mme', prenom: 'Anne', nom: 'Roy', fonction: 'Programmatrice', email: 'a@n.fr', telephone: '01', notes: '' } as unknown as Contact;
const l = assembler([cible], [contact, { ...contact, id: 4, institutionId: 2 }], [], []);

describe('export des cibles', () => {
  it('rattache les contacts à leur institution', () => expect(l[0].contacts).toHaveLength(1));
  it('JSON complet', () => { const j = JSON.parse(versJson(l)); expect(j.nombre).toBe(1); expect(j.cibles[0].interet.score).toBe(72); expect(j.cibles[0].raisonsCiblage).toEqual(['ajoutée à la main']); });
  it('feuille Cibles : une ligne par cible', () => { const f = feuilleCibles(l); expect(f.lignes).toHaveLength(1); expect(f.lignes[0]).toHaveLength(f.colonnes.length); expect(f.lignes[0]).toContain('Moustiques 72 · Je rêvais 40'); });
  it('classeur Excel : 4 feuilles, texte échappé, note en nombre', () => {
    const z = unzipSync(classeurCibles(l));
    expect(Object.keys(z)).toContain('xl/worksheets/sheet4.xml');
    expect(strFromU8(z['xl/workbook.xml'])).toContain('name="Échanges"');
    const f1 = strFromU8(z['xl/worksheets/sheet1.xml']);
    expect(f1).toContain('Théâtre; du Nord'); expect(f1).toContain('<v>72</v>');
  });
  it('classeur contacts', () => expect(strFromU8(unzipSync(classeurContacts(l))['xl/worksheets/sheet1.xml'])).toContain('Programmatrice'));
  it('vCard', () => { const v = versVcard(l); expect(v).toContain('ORG:Théâtre\\; du Nord'); expect(v).toContain('EMAIL;TYPE=INTERNET:a@n.fr'); });
  it('Markdown', () => expect(versMarkdown(l)).toContain('**Intérêt 72/100**'));
});
