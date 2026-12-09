import { describe, expect, it } from 'vitest';
import { aCompleter, formuleAppel, remplir } from './courrier';
import { COMPAGNIE_VIDE, nouveauContact, nouvelleInstitution } from '../db';

const compagnie = { ...COMPAGNIE_VIDE, nom: 'Les Tréteaux', signataire: 'Benjamin Oppert' };

describe('remplir', () => {
  it('remplace les variables connues', () => {
    const t = remplir('{{formule_appel}} {{institution.nom}} – {{compagnie.signataire}}', {
      compagnie,
      contact: nouveauContact({ civilite: 'Madame', nom: 'Durand' }),
      institution: nouvelleInstitution({ nom: 'Théâtre de la Ville' }),
    });
    expect(t).toBe('Madame Durand, Théâtre de la Ville – Benjamin Oppert');
  });

  it('signale les variables vides ou inconnues', () => {
    const t = remplir('{{contact.prenom}} {{inconnue}}', { compagnie });
    expect(t).toBe('[à compléter : contact.prenom] [à compléter : inconnue]');
    expect(aCompleter(t)).toHaveLength(2);
  });
});

describe('message commun', () => {
  it('laisse vides les champs du destinataire mais signale ceux de la compagnie', () => {
    expect(remplir('{{formule_appel}} {{contact.prenom}}|{{compagnie.email}}', { compagnie }, { sansDestinataire: true }))
      .toBe('Madame, Monsieur, |[à compléter : compagnie.email]');
  });
});

describe('formuleAppel', () => {
  it('reste neutre sans civilité', () => {
    expect(formuleAppel()).toBe('Madame, Monsieur,');
    expect(formuleAppel(nouveauContact({ civilite: 'Monsieur' }))).toBe('Monsieur,');
  });
});
