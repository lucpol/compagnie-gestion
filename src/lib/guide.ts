/** Guide d'utilisateur en ligne : le même texte que celui du chat d'aide (server/support/01-guide.md), découpé en sections dépliables. */
import { sansAccents } from './navigation';

export interface PartieGuide { titre: string; adresse?: string; corps: string }
export interface SectionGuide { titre: string; intro: string; parties: PartieGuide[] }

export const PDF_GUIDE = 'guide/Guide-utilisateur-outil-Mauteurs.pdf';

/** « # » = une catégorie, « ## » = un onglet (son adresse entre parenthèses à la fin du titre). */
export function decouperGuide(md: string): { titre: string; sections: SectionGuide[] } {
  const lignes = md.replace(/\r/g, '').split('\n');
  let titre = '';
  const sections: SectionGuide[] = [];
  let partie: PartieGuide | null = null;
  for (const ligne of lignes) {
    const h1 = /^#\s+(.*)$/.exec(ligne);
    const h2 = /^##\s+(.*)$/.exec(ligne);
    if (h1) {
      if (!titre && !sections.length) { titre = h1[1].trim(); continue; }
      sections.push({ titre: h1[1].trim(), intro: '', parties: [] }); partie = null;
    } else if (h2 && sections.length) {
      const m = /^(.*?)\s*\((\/[\w\-/]*)\)\s*$/.exec(h2[1].trim());
      partie = { titre: (m ? m[1] : h2[1]).trim(), adresse: m?.[2], corps: '' };
      sections[sections.length - 1].parties.push(partie);
    } else if (sections.length) {
      if (partie) partie.corps += `${ligne}\n`;
      else sections[sections.length - 1].intro += `${ligne}\n`;
    }
  }
  for (const s of sections) { s.intro = s.intro.trim(); for (const p of s.parties) p.corps = p.corps.trim(); }
  return { titre, sections };
}

const normaliser = (t: string) => sansAccents(t).toLowerCase();

/** Garde les sections et parties qui contiennent tous les mots cherchés (sans accents ni majuscules). */
export function filtrerGuide(sections: SectionGuide[], recherche: string): SectionGuide[] {
  const mots = normaliser(recherche).split(/\s+/).filter((m) => m.length > 1);
  if (!mots.length) return sections;
  const contient = (t: string) => { const n = normaliser(t); return mots.every((m) => n.includes(m)); };
  return sections.flatMap((s) => {
    if (contient(`${s.titre} ${s.intro}`)) return [s];
    const parties = s.parties.filter((p) => contient(`${s.titre} ${p.titre} ${p.adresse ?? ''} ${p.corps}`));
    return parties.length ? [{ ...s, parties }] : [];
  });
}
