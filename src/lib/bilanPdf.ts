import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import { COULEURS } from './graphiques';
import { espacesPdf } from './rapportPdf';
import type { Bilan, LigneBilan } from './tableauBord';

const euros = (v: number) => `${Math.round(v).toLocaleString('fr-FR')} €`;
const nomMoisCourt = (m: string) => {
  const [a, mm] = m.split('-').map(Number);
  return new Date(a, mm - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
};

/**
 * Bilan mensuel en PDF A4, document interne à la charte Mauteurs :
 * fond blanc, sans photo, titres Alegreya couleur nuit, texte Alegreya Sans, filets laiton, logo M.
 * Les polices « Alegreya » et « AlegreyaSans » doivent être déclarées dans pdfmake (voir policesPdf.ts).
 */
export function definitionBilan(b: Bilan, o: { logo?: string; structure: string; edition: string }): TDocumentDefinitions {
  const c = b.chiffres;
  const titre = (t: string): Content => ({ stack: [
    { text: t, font: 'Alegreya', bold: true, fontSize: 14, color: COULEURS.nuit, margin: [0, 16, 0, 2] },
    { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 60, y2: 0, lineWidth: 1.2, lineColor: COULEURS.laiton }], margin: [0, 0, 0, 6] },
  ] });
  const lignes = (l: LigneBilan[], vide: string, max = 25): Content => (l.length ? {
    stack: [
      ...l.slice(0, max).map((x): Content => ({ text: [{ text: x.texte, color: COULEURS.encre }, x.detail ? { text: `  ${x.detail}`, color: COULEURS.ardoise, fontSize: 8.5 } : ''], margin: [0, 0, 0, 3] })),
      l.length > max ? { text: `… et ${l.length - max} autre(s), voir l'outil.`, color: COULEURS.ardoise, italics: true } : '',
    ],
  } : { text: vide, color: COULEURS.ardoise, italics: true });

  // Les chiffres : grands nombres sans cadre, séparés par un filet laiton.
  const chiffre = (valeur: string, libelle: string, sous = ''): Content => ({ stack: [
    { text: valeur, font: 'Alegreya', bold: true, fontSize: 18, color: COULEURS.nuit },
    { text: libelle, fontSize: 8.5, color: COULEURS.encre },
    sous ? { text: sous, fontSize: 7.5, color: COULEURS.ardoise } : '',
  ] });
  const objectif = (v: number | null) => (v == null ? '' : `objectif du plan : ${v}`);
  const rangee = (cases: Content[]): Content => ({ columns: cases, columnGap: 14, margin: [0, 0, 0, 12] });
  const filet: Content = { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 0.5, lineColor: COULEURS.laiton }], margin: [0, 0, 0, 10] };

  const contenu: Content[] = [
    {
      columns: [
        o.logo ? { image: o.logo, width: 46 } : { text: '' },
        { stack: [
          { text: 'MAUTEURS', font: 'Alegreya', bold: true, fontSize: 10, color: COULEURS.laiton, characterSpacing: 2 },
          { text: `Bilan de ${b.libelle}`, font: 'Alegreya', bold: true, fontSize: 24, color: COULEURS.nuit, margin: [0, 2, 0, 2] },
          { text: [`Pour Benjamin Oppert, PDG`, o.structure ? ` · ${o.structure}` : '', ` · ${o.edition}`].join(''), color: COULEURS.ardoise },
          b.enCours ? { text: `Mois en cours : bilan arrêté au ${new Date(`${b.jour}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}.`, color: COULEURS.ardoise, italics: true, fontSize: 8.5, margin: [0, 2, 0, 0] } : '',
        ], margin: [12, 0, 0, 0] },
      ],
      columnGap: 0,
    },
    { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 1.2, lineColor: COULEURS.laiton }], margin: [0, 12, 0, 4] },

    titre('Les chiffres du mois'),
    rangee([
      chiffre(String(c.datesSignees), 'dates signées', objectif(c.objectifSignees)),
      chiffre(euros(c.montantSigne), 'de cessions signées'),
      chiffre(String(c.representations), 'représentations', objectif(c.objectifJouees)),
      chiffre(`${c.lieuxRepondu} / ${c.lieuxEcrits}`, 'lieux qui ont répondu', 'sur les lieux écrits ce mois'),
    ]),
    filet,
    rangee([
      chiffre(euros(c.facture), 'facturés'),
      chiffre(euros(c.encaisse), 'encaissés'),
      chiffre(String(c.envoyes), 'messages envoyés', `${c.recus} reçus · ${c.devis} devis`),
      chiffre(String(c.actionsTerminees), 'actions terminées', `${c.actionsCreees} créées · ${c.actionsOuvertes} ouvertes`),
    ]),
    c.demandes ? { text: `${c.demandes} demande${c.demandes > 1 ? 's' : ''} reçue${c.demandes > 1 ? 's' : ''} par le formulaire du site.`, color: COULEURS.ardoise } : '',

    titre('Ce qui a avancé'),
    lignes(b.avance, 'Aucune date signée ni action terminée ce mois-ci.'),

    titre('Ce qui bloque'),
    lignes(b.bloque, 'Rien ne bloque : pas de retard, pas d\'impayé.'),

    titre('Ce qui vient'),
    {
      table: {
        headerRows: 1, widths: ['*', 'auto', 'auto', 'auto'],
        body: [
          ['Mois', 'Dates probables', 'Chiffre probable', 'Objectif du plan'].map((t) => ({ text: t, bold: true, color: COULEURS.nuit, fontSize: 8.5 })),
          ...b.prevision.map((p) => [
            { text: nomMoisCourt(p.mois), fontSize: 9 },
            { text: `${p.datesPonderees.toLocaleString('fr-FR')}${p.datesAssurees ? ` (dont ${p.datesAssurees} signées)` : ''}`, fontSize: 9, alignment: 'right' as const },
            { text: euros(p.montantPondere), fontSize: 9, alignment: 'right' as const },
            { text: p.objectifJouees == null ? '—' : `${p.objectifJouees} jouées · ${p.objectifSignees} signées`, fontSize: 9, alignment: 'right' as const, color: COULEURS.ardoise },
          ]),
        ],
      },
      layout: {
        hLineColor: (i: number) => (i === 1 ? COULEURS.laiton : COULEURS.grille), hLineWidth: (i: number, n: { table: { body: unknown[] } }) => (i === 0 || i === n.table.body.length ? 0 : 0.5),
        vLineWidth: () => 0, paddingTop: () => 3, paddingBottom: () => 3, paddingLeft: () => 0, paddingRight: () => 8,
      },
    },
    { text: 'Dates et chiffre probables : chaque piste compte pour sa chance de signer (50 % pour une option, 70 % pour un devis envoyé…).', fontSize: 7.5, color: COULEURS.ardoise, margin: [0, 4, 0, 8] },
    { text: `Échéances de ${nomMoisCourt(b.suivant)}`, bold: true, color: COULEURS.nuit, margin: [0, 4, 0, 4] },
    lignes(b.echeances, 'Aucune représentation, date limite ni échéance d\'action enregistrée.', 20),
  ];

  return espacesPdf({
    pageSize: 'A4', pageMargins: [40, 44, 40, 50], info: { title: `Bilan de ${b.libelle} · Mauteurs` },
    defaultStyle: { font: 'AlegreyaSans', fontSize: 10, color: COULEURS.encre, lineHeight: 1.15 },
    footer: (page: number, total: number) => ({
      columns: [{ text: `Mauteurs · bilan de ${b.libelle} · document interne`, fontSize: 7.5, color: COULEURS.ardoise }, { text: `${page} / ${total}`, alignment: 'right', fontSize: 7.5, color: COULEURS.ardoise }],
      margin: [40, 18, 40, 0],
    }),
    content: contenu,
  });
}
