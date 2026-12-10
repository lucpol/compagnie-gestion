import { describe, expect, it } from 'vitest';
import { decrireSauvegardeAuto, decrireSauvegardeManuelle } from './sauvegarde';

const maintenant = new Date('2026-12-10T08:00:00Z');

describe('état de la sauvegarde automatique', () => {
  it('avertit si le jeton manque, si aucune sauvegarde ou si la dernière a plus de 2 jours', () => {
    expect(decrireSauvegardeAuto({ jetonConfigure: false, derniereAuto: '2026-12-09T22:00:00Z' }, maintenant)).toMatchObject({ niveau: 'alerte', texte: expect.stringContaining("n'est pas activée") });
    expect(decrireSauvegardeAuto({ jetonConfigure: true, derniereAuto: null }, maintenant).niveau).toBe('alerte');
    const vieille = decrireSauvegardeAuto({ jetonConfigure: true, derniereAuto: '2026-12-06T22:00:00Z' }, maintenant);
    expect(vieille.niveau).toBe('alerte');
    expect(vieille.texte).toContain('il y a 3 jours');
  });
  it("est rassurante si la dernière date d'hier soir", () => {
    const r = decrireSauvegardeAuto({ jetonConfigure: true, derniereAuto: '2026-12-09T22:00:00Z' }, maintenant);
    expect(r.niveau).toBe('ok');
    expect(r.texte).toMatch(/^Sauvegarde automatique : dernière le /);
  });
  it('dit quand le serveur ne répond pas', () => {
    expect(decrireSauvegardeAuto(null, maintenant).niveau).toBe('inconnu');
  });
  it('décrit la sauvegarde manuelle', () => {
    expect(decrireSauvegardeManuelle(undefined)).toContain('Aucune');
    expect(decrireSauvegardeManuelle('2026-12-01T10:00:00Z')).toContain('décembre');
  });
});
