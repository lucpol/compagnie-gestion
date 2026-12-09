import { describe, expect, it } from 'vitest';
import { lots, mailtoCci, resoudreDestinataires } from './envoi';
import { nouveauContact, nouvelleInstitution } from '../db';

const inst = [
  nouvelleInstitution({ id: 1, nom: 'A', email: 'accueil@a.fr' }),
  nouvelleInstitution({ id: 2, nom: 'B', email: 'contact@b.fr' }),
  nouvelleInstitution({ id: 3, nom: 'C' }),
];
const cont = [
  nouveauContact({ id: 10, institutionId: 1, prenom: 'Ana', nom: 'X', email: 'ana@a.fr' }),
  nouveauContact({ id: 11, institutionId: 1, prenom: 'Sans', nom: 'Mail' }),
  nouveauContact({ id: 12, prenom: 'Zoé', nom: 'Y', email: 'ANA@a.fr' }),
];

describe('envoi groupé', () => {
  it('prend les contacts, sinon l\'e-mail général, et signale les manques', () => {
    const r = resoudreDestinataires({ institutionIds: [1, 2, 3], contactIds: [12] }, inst, cont);
    expect(r.destinataires.map((d) => d.email)).toEqual(['ana@a.fr', 'contact@b.fr']);
    expect(r.sansEmail).toEqual(['C']);
  });

  it('découpe en lots et construit un lien en copie cachée', () => {
    expect(lots([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(mailtoCci(['a@b.fr', 'c@d.fr'], 'Objet', 'Texte')).toBe('mailto:?bcc=a%40b.fr,c%40d.fr&subject=Objet&body=Texte');
  });
});
