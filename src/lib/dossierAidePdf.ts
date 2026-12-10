import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import { COULEURS } from './graphiques';
import { espacesPdf } from './rapportPdf';
import type { Dossier } from './aides';

/**
 * Dossier de demande d'aide prérempli, en PDF A4 : document interne à la charte Mauteurs
 * (fond blanc, sans photo, titres Alegreya couleur nuit, texte Alegreya Sans, filets laiton, logo M, sans encadrés).
 * Sert de brouillon à reprendre dans le formulaire de l'organisme. Polices déclarées par policesPdf.ts.
 */
export function definitionDossierAide(d: Dossier, o: { logo?: string; edition: string }): TDocumentDefinitions {
  const titre = (t: string): Content => ({ stack: [
    { text: t, font: 'Alegreya', bold: true, fontSize: 14, color: COULEURS.nuit, margin: [0, 16, 0, 2] },
    { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 60, y2: 0, lineWidth: 1.2, lineColor: COULEURS.laiton }], margin: [0, 0, 0, 6] },
  ] });
  const aCompleter = { text: 'à compléter', color: COULEURS.alerte, italics: true };

  const sections: Content[] = d.sections.flatMap((s): Content[] => [
    titre(s.titre),
    s.champs.length ? {
      table: {
        widths: [150, '*'],
        body: s.champs.map((c) => [
          { text: c.libelle, color: COULEURS.ardoise, fontSize: 9 },
          c.valeur ? { text: c.valeur, color: COULEURS.encre } : c.facultatif ? { text: 'facultatif', color: COULEURS.ardoise, italics: true } : aCompleter,
        ]),
      },
      layout: { hLineWidth: (i: number) => (i === 0 ? 0 : 0.4), vLineWidth: () => 0, hLineColor: () => COULEURS.grille, paddingTop: () => 3, paddingBottom: () => 3, paddingLeft: () => 0 },
    } : '',
    ...(s.texte ?? []).map((t): Content => ({ text: t, color: COULEURS.encre, margin: [0, 6, 0, 0], lineHeight: 1.2 })),
    s.note ? { text: s.note, color: COULEURS.ardoise, italics: true, margin: [0, 6, 0, 0] } : '',
  ]);

  const contenu: Content[] = [
    {
      columns: [
        o.logo ? { image: o.logo, width: 46 } : { text: '' },
        { stack: [
          { text: 'MAUTEURS · DEMANDE D\'AIDE', font: 'Alegreya', bold: true, fontSize: 10, color: COULEURS.laiton, characterSpacing: 2 },
          { text: d.appel.titre, font: 'Alegreya', bold: true, fontSize: 20, color: COULEURS.nuit, margin: [0, 2, 0, 2] },
          { text: `${d.appel.organisme} · pour Benjamin Oppert, PDG · ${o.edition}`, color: COULEURS.ardoise },
        ], margin: [12, 0, 0, 0] },
      ],
      columnGap: 0,
    },
    { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 1.2, lineColor: COULEURS.laiton }], margin: [0, 12, 0, 4] },
    d.manques.length
      ? { text: [{ text: 'À compléter avant le dépôt : ', bold: true, color: COULEURS.alerte }, { text: d.manques.join(', '), color: COULEURS.encre }], margin: [0, 6, 0, 0] }
      : { text: 'Toutes les informations de base sont remplies.', color: COULEURS.sarcelle, margin: [0, 6, 0, 0] },
    ...sections,
    titre('Pièces à fournir'),
    { stack: d.aFournir.map((p): Content => ({ text: [{ text: p.libelle, color: COULEURS.encre }, { text: p.pret ? '  (informations dans l\'outil)' : '  (à réunir)', color: p.pret ? COULEURS.sarcelle : COULEURS.ardoise, fontSize: 8.5 }], margin: [0, 0, 0, 3] })) },
    { text: 'Dossier prérempli par l\'outil Mauteurs à partir des fiches compagnie, pièce, projet et agenda. Relire chaque champ avant de le reporter.', color: COULEURS.ardoise, italics: true, fontSize: 8, margin: [0, 18, 0, 0] },
  ];

  return {
    pageSize: 'A4', pageMargins: [40, 40, 40, 48],
    info: { title: `Dossier ${d.appel.titre}`, author: 'Mauteurs' },
    defaultStyle: { font: 'AlegreyaSans', fontSize: 10, color: COULEURS.encre },
    footer: (page: number, total: number) => ({ text: `Mauteurs · ${d.appel.titre} · ${page}/${total}`, alignment: 'center', fontSize: 7.5, color: COULEURS.ardoise, margin: [0, 16, 0, 0] }),
    content: espacesPdf(contenu) as Content[],
  };
}
