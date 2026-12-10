import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decouperGuide, filtrerGuide } from './guide';

const md = `# Guide\n\n# Accueil\n\nIntro.\n\n## Accueil (/)\n\nTexte **gras**.\n\n## Agenda (/agenda)\n\nLe calendrier.\n\n# Lexique\n\n- Cible : une institution.\n`;

describe('guide en ligne', () => {
  it('découpe en sections et parties avec leur adresse', () => {
    const g = decouperGuide(md);
    expect(g.titre).toBe('Guide');
    expect(g.sections.map((s) => s.titre)).toEqual(['Accueil', 'Lexique']);
    expect(g.sections[0].intro).toBe('Intro.');
    expect(g.sections[0].parties).toEqual([{ titre: 'Accueil', adresse: '/', corps: 'Texte **gras**.' }, { titre: 'Agenda', adresse: '/agenda', corps: 'Le calendrier.' }]);
  });
  it('filtre sans accents', () => {
    const s = decouperGuide(md).sections;
    expect(filtrerGuide(s, 'CALENDRIER')[0].parties.map((p) => p.titre)).toEqual(['Agenda']);
    expect(filtrerGuide(s, 'institution')[0].titre).toBe('Lexique');
    expect(filtrerGuide(s, 'xyzzy')).toEqual([]);
  });
  it('lit le vrai guide : chaque onglet du menu y a sa partie', () => {
    const g = decouperGuide(readFileSync('server/support/01-guide.md', 'utf8'));
    const adresses = g.sections.flatMap((s) => s.parties.map((p) => p.adresse)).filter(Boolean);
    for (const a of ['/', '/institutions', '/factures', '/support', '/reglages']) expect(adresses).toContain(a);
  });
});
