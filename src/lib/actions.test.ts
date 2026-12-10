import { describe, expect, it } from 'vitest';
import { actionsDepuisVeille, ajouterCommentaire, changerEtat, confierAClaude, enRetard, modifier, nouvelleAction, resumeParRole, roleDepuisTexte, trier } from './actions';
import { ACTIONS_INITIALES } from '../data/actions-initiales';

describe('actions', () => {
  it('journalise chaque changement d’état avec sa date', () => {
    let a = nouvelleAction({ titre: 'Déposer ADAGE', role: 'pdg' }, '2026-12-10T08:00:00Z');
    a = changerEtat(a, 'En cours', '', '2026-12-11T08:00:00Z');
    a = changerEtat(a, 'Complétée', 'déposé', '2026-12-12T08:00:00Z');
    expect(a.etat).toBe('Complétée');
    expect(a.journal.map((j) => j.texte)).toEqual(['Action créée (À faire)', 'À faire → En cours', 'En cours → Complétée : déposé']);
    expect(a.journal[2]).toMatchObject({ date: '2026-12-12T08:00:00Z', de: 'En cours', a: 'Complétée' });
    expect(changerEtat(a, 'Complétée')).toBe(a);
  });

  it('note les champs modifiés et les commentaires', () => {
    const a = nouvelleAction({ titre: 'A', role: 'marketing' }, '2026-12-10T08:00:00Z');
    const b = modifier(a, { ...a, titre: 'B', role: 'diffusion', echeance: '2027-01-15', etat: 'En suspens' }, '2026-12-10T09:00:00Z');
    expect(b.journal.slice(1).map((j) => j.texte)).toEqual(['Modifié : intitulé, rôle : Marketing → Diffusion, échéance : 15 janvier 2027', 'À faire → En suspens']);
    expect(modifier(b, { ...b }).journal).toHaveLength(3);
    const c = ajouterCommentaire(b, '  Relancé par téléphone  ', '2026-12-11T08:00:00Z');
    expect(c.commentaires[0]).toMatchObject({ texte: 'Relancé par téléphone', date: '2026-12-11T08:00:00Z' });
    expect(c.journal.at(-1)?.type).toBe('commentaire');
    expect(ajouterCommentaire(c, '   ')).toBe(c);
  });

  it('coche et décoche « À confier à Claude » avec une ligne au journal', () => {
    const a = nouvelleAction({ titre: 'A' }, '2026-12-10T08:00:00Z');
    const b = confierAClaude(a, true, '2026-12-10T09:00:00Z');
    expect(b).toMatchObject({ aConfierAClaude: true, confieeLe: '2026-12-10T09:00:00Z' });
    expect(b.journal.at(-1)?.texte).toBe('À confier à Claude');
    expect(confierAClaude(b, true)).toBe(b);
    expect(confierAClaude(b, false)).toMatchObject({ aConfierAClaude: false, confieeLe: '' });
    expect(modifier(b, { ...b, titre: 'B', aConfierAClaude: false }).aConfierAClaude).toBe(true);
  });

  it('retrouve le rôle à partir d’un libellé libre', () => {
    expect(roleDepuisTexte('Directeur marketing')).toBe('marketing');
    expect(roleDepuisTexte('Directeur du marketing')).toBe('marketing');
    expect(roleDepuisTexte('Benjamin Oppert (PDG)')).toBe('pdg');
    expect(roleDepuisTexte('Directeur de la stratégie')).toBe('strategie');
    expect(roleDepuisTexte('Responsable des publics et de la médiation')).toBe('publics');
    expect(roleDepuisTexte('Directeur technique et produit')).toBe('technique');
    expect(roleDepuisTexte('Administrateur de production')).toBe('administration');
    expect(roleDepuisTexte('Copywriter + Directeur marketing')).toBe('copywriter');
    expect(roleDepuisTexte('Attaché de presse')).toBe('presse');
    expect(roleDepuisTexte('')).toBe('projet');
  });

  it('reprend les actions de la veille une seule fois, avec un identifiant fixe', () => {
    const numeros = [{ id: 20261211, date: '2026-12-11', actions: [
      { action: 'Écrire aux DAAC', responsable: 'Directeur marketing', echeance: '2027-01-08', section: 'Éducation' },
      { action: 'Suivre la loi de finances', responsable: 'Lobbyiste', echeance: 'avant fin janvier', section: '' },
      { action: '', responsable: '', echeance: '', section: '' },
    ] }];
    const r = actionsDepuisVeille(numeros, [], '2026-12-11T10:00:00Z');
    expect(r.numeros).toEqual([20261211]);
    expect(r.actions.map((a) => [a.id, a.role, a.echeance, a.source])).toEqual([
      [20261211000, 'marketing', '2027-01-08', 'Veille hebdo'], [20261211001, 'lobbyiste', '', 'Veille hebdo'],
    ]);
    expect(r.actions[1].details).toContain('avant fin janvier');
    expect(r.actions[0].origine).toBe('Veille du 11 décembre 2026');
    expect(actionsDepuisVeille(numeros, [20261211]).actions).toHaveLength(0);
  });

  it('compte par rôle, repère les retards et trie', () => {
    const l = [
      nouvelleAction({ id: 1, titre: 'b', role: 'pdg', echeance: '2026-12-01' }),
      nouvelleAction({ id: 2, titre: 'a', role: 'pdg', etat: 'En cours' }),
      nouvelleAction({ id: 3, titre: 'c', role: 'pdg', etat: 'Complétée', echeance: '2026-11-01' }),
    ];
    const pdg = resumeParRole(l, '2026-12-10').find((r) => r.role.cle === 'pdg')!;
    expect(pdg).toMatchObject({ total: 3, aFaire: 1, enCours: 1, completees: 1, retard: 1 });
    expect(enRetard(l[2], '2026-12-10')).toBe(false);
    expect(trier(l).map((a) => a.id)).toEqual([2, 1, 3]);
  });

  it('les actions déjà décidées ont des identifiants et références uniques, sans prénom interdit', () => {
    expect(new Set(ACTIONS_INITIALES.map((a) => a.id)).size).toBe(ACTIONS_INITIALES.length);
    expect(new Set(ACTIONS_INITIALES.map((a) => a.reference)).size).toBe(ACTIONS_INITIALES.length);
    const texte = JSON.stringify(ACTIONS_INITIALES).toLowerCase();
    expect(texte).not.toContain('luciano');
    expect(texte).not.toContain('chantier');
    expect(ACTIONS_INITIALES.find((a) => a.reference === 'initiale-1')?.journal.at(-1)).toMatchObject({ de: 'À faire', a: 'Complétée' });
  });
});
