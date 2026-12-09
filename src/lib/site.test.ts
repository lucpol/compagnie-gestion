import { describe, expect, it } from 'vitest';
import { COMPAGNIE_VIDE, nouvellePiece, nouvelEvenement } from '../db';
import { CHARTE_DEFAUT, contraste } from './charte';
import { genererSite } from './site';

describe('site et charte', () => {
  it('génère une page avec les pièces cochées et les dates à venir, en échappant le texte', () => {
    const html = genererSite({
      charte: { ...CHARTE_DEFAUT, baseline: 'Théâtre & écritures', policeTitre: 'Playfair Display' },
      compagnie: { ...COMPAGNIE_VIDE, nom: 'Compagnie <Test>', email: 'contact@cie.fr' },
      pieces: [nouvellePiece({ id: 1, titre: 'Visible', surLeSite: true, statut: 'Disponible en diffusion' }), nouvellePiece({ id: 2, titre: 'Cachée' }), nouvellePiece({ id: 3, titre: 'Archivée', surLeSite: true, statut: 'Archivée' })],
      evenements: [nouvelEvenement({ debut: '2027-01-15', pieceId: 1, lieu: 'Le Quai' }), nouvelEvenement({ debut: '2026-01-15', titre: 'Passée' })],
      institutions: [], aujourdhui: '2026-12-09',
    });
    expect(html).toContain('Compagnie &lt;Test&gt;');
    expect(html).toContain('Théâtre &amp; écritures');
    expect(html).toContain('Visible');
    expect(html).not.toContain('Cachée');
    expect(html).not.toContain('>Archivée<');
    expect(html).toContain('15 janvier 2027');
    expect(html).not.toContain('Passée');
    expect(html).toContain('family=Playfair+Display');
  });
  it('calcule le contraste WCAG', () => {
    expect(contraste('#ffffff', '#000000')).toBe(21);
    expect(contraste('#ffffff', '#7a1f2b')).toBeGreaterThan(4.5);
    expect(contraste('#ffffff', '#f2b632')).toBeLessThan(3);
  });
});
