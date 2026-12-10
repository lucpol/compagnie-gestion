import { describe, expect, it } from 'vitest';
import { enBlocs, enLigne, lienSur } from './support';

describe('mise en forme des réponses du chat', () => {
  it('reconnaît gras, code et liens internes', () => {
    expect(enLigne('Ouvrez **Réglages** puis [Institutions](#/institutions) et `Ctrl K`.')).toEqual([
      { t: 'texte', v: 'Ouvrez ' }, { t: 'gras', v: 'Réglages' }, { t: 'texte', v: ' puis ' },
      { t: 'lien', v: 'Institutions', href: '/institutions', interne: true }, { t: 'texte', v: ' et ' }, { t: 'code', v: 'Ctrl K' }, { t: 'texte', v: '.' },
    ]);
  });
  it('refuse les liens dangereux', () => {
    expect(lienSur('javascript:alert(1)')).toBeNull();
    expect(lienSur('http://exemple.fr')).toBeNull();
    expect(lienSur('https://www.cnil.fr/fr')).toEqual({ href: 'https://www.cnil.fr/fr', interne: false });
    expect(enLigne('[clic](javascript:x)')).toEqual([{ t: 'texte', v: 'clic' }]);
  });
  it('découpe paragraphes et listes', () => {
    const b = enBlocs('Voici :\n\n1. Ouvrir\n2. Cliquer\n\n- a\n- b\nFin');
    expect(b.map((x) => x.t)).toEqual(['p', 'ol', 'ul', 'p']);
    expect(b[1].t === 'ol' && b[1].items.length).toBe(2);
  });
});
