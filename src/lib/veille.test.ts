import { describe, expect, it } from 'vitest';
import type { Newsletter } from '../db';
import { chercherVeille, nonLues } from './veille';

const n = (id: number, date: string, p: Partial<Newsletter> = {}): Newsletter => ({
  id, date, titre: `Veille ${date}`, aRetenir: [], articles: [], actions: [], pdf: '', recueLe: '', ...p,
});

describe('veille du vendredi', () => {
  const numeros = [
    n(20261211, '2026-12-11', {
      aRetenir: ['Culture et santé : dépôt le 17 février'],
      articles: [{ theme: 'Aides', titre: 'Appel Culture et Santé 2027', resume: 'ARS et DRAC Île-de-France', lien: 'https://exemple.fr' }],
      actions: [{ action: 'Appeler les ADAPEI', responsable: 'Directeur de la diffusion', echeance: '8 janv.', section: '1' }],
    }),
    n(20261218, '2026-12-18', { articles: [{ theme: 'Festivals', titre: 'Avignon Off 2027', resume: '', lien: '' }] }),
  ];

  it('liste les numéros non lus, du plus récent au plus ancien', () => {
    expect(nonLues(numeros, []).map((x) => x.id)).toEqual([20261218, 20261211]);
    expect(nonLues(numeros, [20261218]).map((x) => x.id)).toEqual([20261211]);
  });

  it('cherche sans accents dans les articles, les actions et les points à retenir', () => {
    expect(chercherVeille(numeros, 'sante').map((r) => r.genre)).toEqual(['article', 'a-retenir']);
    expect(chercherVeille(numeros, 'adapei diffusion')[0].genre).toBe('action');
    expect(chercherVeille(numeros, 'avignon')[0].numero.id).toBe(20261218);
    expect(chercherVeille(numeros, '  ')).toEqual([]);
  });
});
