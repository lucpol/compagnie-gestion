import { describe, expect, it } from 'vitest';
import { CATEGORIES, chercherOnglets, situer, TOUTES } from './navigation';

describe('navigation', () => {
  it('a 7 catégories et Réglages', () => {
    expect(CATEGORIES.map((c) => c.label)).toEqual(['Accueil', "Carnet d'adresses", 'Démarchage', 'Pièces et ventes', 'Finances', 'Association', 'Image et site']);
  });
  it('situe les pages, fiches et anciennes adresses', () => {
    const cas: [string, string, string][] = [
      ['/', 'accueil', '/'], ['/pilotage', 'accueil', '/pilotage'], ['/agenda/12', 'accueil', '/agenda'],
      ['/institutions/3', 'carnet', '/institutions'], ['/carte', 'carnet', '/institutions'], ['/contacts/nouveau', 'carnet', '/contacts'],
      ['/cibles', 'demarchage', '/cibles'], ['/modeles/4', 'demarchage', '/courriers'], ['/export', 'demarchage', '/export'],
      ['/ventes/2', 'pieces', '/ventes'], ['/factures/9', 'finances', '/factures'], ['/rgpd', 'association', '/rgpd'],
      ['/demandes', 'image', '/demandes'], ['/charte', 'image', '/charte'], ['/import', 'reglages', '/import'], ['/support', 'aide', '/support'],
    ];
    for (const [chemin, cat, onglet] of cas) {
      const s = situer(chemin);
      expect([chemin, s?.categorie.cle, s?.onglet.to]).toEqual([chemin, cat, onglet]);
    }
    expect(situer('/menu')).toBeNull();
    expect(situer('/agendas')).toBeNull();
  });
  it('chaque onglet est unique', () => {
    const tos = TOUTES.flatMap((c) => c.onglets.map((o) => o.to));
    expect(new Set(tos).size).toBe(tos.length);
  });
  it('cherche sans accents', () => {
    expect(chercherOnglets('echanges').map((r) => r.onglet.to)).toContain('/echanges');
    expect(chercherOnglets('finances').length).toBe(3);
  });
});
