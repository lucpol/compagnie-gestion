import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import { svgBarres, svgColonnes, COULEURS } from './graphiques';
import { indicateur, type Rapport, type Resultat } from './rapports';

/** Rapport en PDF (A4), aux couleurs de la charte : tuiles en tête, puis un bloc par graphique ou tableau. */
export function definitionRapport(r: Rapport, resultats: (Resultat | null)[], sousTitre: string, structure: string): TDocumentDefinitions {
  const tuiles: Content[] = [];
  const blocs: Content[] = [];
  r.blocs.forEach((b, k) => {
    const res = resultats[k];
    const ind = indicateur(b.indicateur);
    if (!res || !ind) return;
    const titre = b.titre || ind.titre;
    if (res.type === 'tuile') {
      tuiles.push({ stack: [{ text: titre, fontSize: 8, color: COULEURS.ardoise }, { text: res.valeur, fontSize: 15, bold: true, color: res.alerte ? COULEURS.alerte : COULEURS.nuit, margin: [0, 2, 0, 0] }, res.sous ? { text: res.sous, fontSize: 7.5, color: COULEURS.ardoise } : ''], margin: [6, 6, 6, 6] });
      return;
    }
    const entete: Content = { text: titre, style: 'h2' };
    if (res.type === 'barres') {
      blocs.push({ stack: [entete, res.donnees.length ? { svg: svgBarres(res.donnees, { unite: res.unite, couleur: res.couleur, largeur: 515 }), width: 515 } : { text: 'Aucune donnée.', color: COULEURS.ardoise }], unbreakable: true, margin: [0, 0, 0, 14] });
    } else if (res.type === 'mois') {
      blocs.push({ stack: [entete, { svg: svgColonnes(res.periodes, res.series, { unite: res.unite, largeur: 515, hauteur: 190 }), width: 515 }], unbreakable: true, margin: [0, 0, 0, 14] });
    } else {
      blocs.push({ stack: [entete, res.lignes.length ? {
        table: { headerRows: 1, widths: res.colonnes.map((_, i) => (i === 0 ? '*' : 'auto')), body: [res.colonnes.map((c) => ({ text: c, bold: true, color: 'white', fillColor: COULEURS.nuit, fontSize: 8.5 })), ...res.lignes.map((l) => l.map((c) => ({ text: c, fontSize: 8.5 })))] },
        layout: { hLineColor: () => COULEURS.grille, vLineWidth: () => 0, hLineWidth: () => 0.5, paddingTop: () => 3, paddingBottom: () => 3 },
      } : { text: 'Rien à signaler.', color: COULEURS.ardoise }], margin: [0, 0, 0, 14] });
    }
  });
  const lignesTuiles: Content[] = [];
  for (let i = 0; i < tuiles.length; i += 4) {
    const rang = tuiles.slice(i, i + 4);
    while (rang.length < 4) rang.push({ text: '' });
    lignesTuiles.push({ table: { widths: ['*', '*', '*', '*'], body: [rang] }, layout: { hLineColor: () => COULEURS.grille, vLineColor: () => COULEURS.grille, hLineWidth: () => 0.5, vLineWidth: () => 0.5 }, margin: [0, 0, 0, 6] });
  }
  return espacesPdf({
    pageSize: 'A4', pageMargins: [40, 48, 40, 50], info: { title: r.titre },
    defaultStyle: { fontSize: 9.5, color: COULEURS.encre },
    styles: { h1: { fontSize: 20, bold: true, color: COULEURS.nuit }, h2: { fontSize: 12, bold: true, color: COULEURS.nuit, margin: [0, 4, 0, 6] } },
    header: () => ({ canvas: [{ type: 'rect', x: 0, y: 0, w: 595.28, h: 6, color: COULEURS.nuit }, { type: 'rect', x: 0, y: 6, w: 595.28, h: 1.5, color: COULEURS.laiton }] }),
    footer: (page: number, total: number) => ({ columns: [{ text: `Mauteurs · ${r.titre}`, fontSize: 7.5, color: COULEURS.ardoise }, { text: `${page} / ${total}`, alignment: 'right', fontSize: 7.5, color: COULEURS.ardoise }], margin: [40, 16, 40, 0] }),
    content: [
      { text: r.titre, style: 'h1' },
      { text: [sousTitre, structure].filter(Boolean).join(' · '), color: COULEURS.ardoise, margin: [0, 2, 0, 4] },
      r.description ? { text: r.description, italics: true, color: COULEURS.ardoise, margin: [0, 0, 0, 10] } : { text: '', margin: [0, 0, 0, 6] },
      ...lignesTuiles,
      { text: '', margin: [0, 0, 0, 8] },
      ...blocs,
    ],
  });
}

/** Les polices du PDF n'ont pas les espaces insécables fines que met Intl (fr-FR) : on les remplace. */
export function espacesPdf<T>(v: T): T {
  if (typeof v === 'string') return v.replace(/[\u202f\u00a0]/g, ' ') as T;
  if (Array.isArray(v)) return v.map(espacesPdf) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'function' ? x : espacesPdf(x)])) as T;
  return v;
}
