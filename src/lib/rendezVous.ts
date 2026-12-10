import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import {
  formatDate, MARCHES, nomContact, type Analyse, type Contact, type Courrier, type Demande, type Echange, type Evenement, type Facture,
  type Institution, type Piece, type Piste,
} from '../db';
import { COULEURS } from './graphiques';
import { espacesPdf } from './rapportPdf';
import { estOuverte } from './ventes';

/**
 * Fiche « préparer le rendez-vous » : tout ce qu'il faut avoir sous les yeux avant d'appeler un programmateur.
 * Calculée à partir de la base, rien n'est stocké.
 */

export type Marche = (typeof MARCHES)[number];

const sans = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Le marché d'une institution, d'après son type, son nom et ses étiquettes. */
export function marcheDe(i: Institution, piste?: Piste): Marche {
  if (piste) return piste.marche;
  const t = sans([i.nom, i.type, ...(i.tags ?? []), i.notes].join(' '));
  if (/adapei|apei|afiph|handicap|medico|\bime\b|esat|foyer|autis|travail social|irts|sessad|ehpad/.test(t)) return 'Handicap et travail social';
  if (/entreprise|\bcse\b|\brh\b|qvct|ressources humaines|mutuelle/.test(t)) return 'Entreprises';
  if (i.type === 'Établissement scolaire' || /college|lycee|academi|rectorat|\bdaac\b|conseil departemental|departement|vague [12]/.test(t)) return 'Collèges, lycées, départements';
  return 'Scènes, villes, festivals';
}

/** Ce qui change d'un marché à l'autre : formule à proposer, questions à poser, financements à évoquer. */
export const PAR_MARCHE: Record<Marche, { formule: string; questions: string[]; financements: string[]; motsCles: RegExp }> = {
  'Scènes, villes, festivals': {
    formule: 'Représentation en salle (ou série de représentations)',
    questions: [
      'Comment construisez-vous votre saison, et à quelle date est-elle bouclée ?',
      'Quels publics voulez-vous toucher davantage (scolaires, familles, associations) ?',
      'Quelle jauge et quel plateau (ouverture, profondeur, noir possible) ?',
      'Y a-t-il une association ou un établissement du territoire avec qui monter la date ?',
      'Quel budget pour une cession, et qui décide ?',
    ],
    financements: ['Aides à la diffusion du département ou de la région (à vérifier)', 'Partenariat avec une association locale', 'Séance scolaire en journée en plus de la représentation du soir'],
    motsCles: /public|tournee|presse|ville|saison|eprouvee|association|partenaires/,
  },
  'Collèges, lycées, départements': {
    formule: 'Formule établissement ou série de séances de théâtre-forum',
    questions: [
      'Quel plan ou quelle action contre le harcèlement existe déjà dans vos collèges ?',
      'Combien d\'établissements ou de classes visez-vous, et sur quelle période ?',
      'Les séances se feraient-elles dans les établissements ou dans une salle ?',
      'Sur quelle ligne budgétaire (éducation, prévention, culture) ?',
      'Qui valide : service, élu·e, principal·e ?',
    ],
    financements: ['pass Culture, part collective (ADAGE) pour les établissements', 'Crédits éducation ou prévention du département', 'Appel à projets éducation artistique et culturelle (DRAC, rectorat)'],
    motsCles: /classe|eleve|college|lycee|ecole|departement|collectivit|atelier|forum|prolongement|texte/,
  },
  'Handicap et travail social': {
    formule: 'Représentation avec temps d\'échange, autour d\'une date comme le 2 avril',
    questions: [
      'Quel temps fort préparez-vous (2 avril, semaine du handicap, anniversaire de l\'association) ?',
      'Avec quelle ville ou quel lieu pourriez-vous accueillir la représentation ?',
      'Quels publics : familles, professionnels, élus, grand public ?',
      'Qui porte le budget : l\'association, la ville, une fondation ?',
    ],
    financements: ['Ville partenaire (salle et communication)', 'Fondations du handicap', 'Programme Culture et santé ou culture et handicap (DRAC, ARS, à vérifier)'],
    motsCles: /handicap|association|autis|partenaires|public|reunir|differen/,
  },
  Entreprises: {
    formule: 'Représentation suivie d\'un débat (formule entreprise)',
    questions: [
      'Quel sujet voulez-vous ouvrir : harcèlement, inclusion, qualité de vie au travail ?',
      'À quelle occasion : semaine QVCT, séminaire, SEEPH en novembre ?',
      'Combien de salariés, et dans quel lieu ?',
      'Qui décide et qui paie : RH, CSE, direction ?',
    ],
    financements: ['Budget formation ou prévention des risques (RH)', 'Budget activités du CSE', 'Mission handicap de l\'entreprise (pour Je rêvais d\'un autre monde)'],
    motsCles: /salarie|travail|entreprise|manager|vivent|sujet/,
  },
};

/** Prix catalogue proposés dans le plan de diffusion (à valider), par formule : [Je rêvais, Moustiques]. */
const PRIX: Record<Marche, [number, number]> = {
  'Scènes, villes, festivals': [2400, 2900],
  'Collèges, lycées, départements': [1800, 2200],
  'Handicap et travail social': [2400, 2900],
  Entreprises: [3200, 3600],
};

export interface Choix { piece?: Piece; raison: string }

/** La pièce à mettre en avant : celle de la piste, celle du dernier conseil, la mieux notée, sinon celle du marché. */
export function pieceConseillee(i: Institution, marche: Marche, pieces: Piece[], piste?: Piste, analyse?: Analyse): Choix {
  const actives = pieces.filter((p) => p.statut !== 'Archivée');
  const par = (titre?: string) => (titre ? actives.find((p) => sans(p.titre).includes(sans(titre).replace(/^#/, '')) || sans(titre).includes(sans(p.titre).replace(/^#/, ''))) : undefined);
  const deLaPiste = actives.find((p) => p.id === piste?.pieceId);
  if (deLaPiste) return { piece: deLaPiste, raison: 'pièce de la piste de vente en cours' };
  const conseil = par(analyse?.piece);
  if (conseil) return { piece: conseil, raison: `conseillée par l'analyse du ${formatDate(analyse!.date)}` };
  const note = par(i.interet?.piece);
  if (note && i.interet!.score >= 40) return { piece: note, raison: `meilleure note d'intérêt (${i.interet!.score} %)` };
  const motCle = marche === 'Handicap et travail social' ? 'revais' : 'moustiques';
  const defaut = actives.find((p) => sans(p.titre).includes(motCle)) ?? actives[0];
  return { piece: defaut, raison: defaut ? `celle qui parle le plus au marché « ${marche} »` : '' };
}

export interface Argument { titre: string; texte: string }

/** Les arguments de la pièce (champ « Arguments pour les programmateurs »), les plus proches du marché en tête. */
export function argumentsPour(p: Piece | undefined, marche: Marche): Argument[] {
  if (!p) return [];
  const mots = PAR_MARCHE[marche].motsCles;
  const args = (p.argumentsPro ?? '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const [titre, ...reste] = l.split('|');
    return reste.length ? { titre: titre.trim(), texte: reste.join('|').trim() } : { titre: '', texte: titre.trim() };
  });
  const score = (a: Argument) => (sans(`${a.titre} ${a.texte}`).match(new RegExp(mots.source, 'g')) ?? []).length;
  return args.map((a, k) => ({ a, k, s: score(a) })).sort((x, y) => y.s - x.s || x.k - y.k).map((x) => x.a);
}

/** Le paragraphe des ateliers qui correspond au marché (le premier sinon). */
export function prolongement(p: Piece | undefined, marche: Marche): string {
  const paras = (p?.ateliers ?? '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  const mots = PAR_MARCHE[marche].motsCles;
  return paras.find((x) => mots.test(sans(x))) ?? paras[0] ?? '';
}

/** Si la ville de l'institution figure dans les lieux qui ont déjà accueilli une pièce (notes de la pièce). */
export function dejaAccueilli(i: Institution, pieces: Piece[]): string[] {
  if (!i.ville) return [];
  const v = new RegExp(`\\b${sans(i.ville).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
  return [...new Set(pieces.filter((p) => v.test(sans(`${p.notes}\n${p.resume}`))).map((p) => p.titre))];
}

/** « texte (Média) » → « texte » (Média). */
export function citation(c: string): string {
  const m = c.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  return m ? `« ${m[1]} » (${m[2]})` : `« ${c} »`;
}

export interface Evenement_ { date: string; genre: string; texte: string; lien: string }

/** Tout ce qui s'est passé entre la compagnie et l'institution, du plus récent au plus ancien. */
export function historique(d: {
  echanges: Echange[]; courriers: Courrier[]; pistes: Piste[]; evenements: Evenement[]; factures: Facture[]; demandes: Demande[]; contacts: Contact[];
  titrePiece: (id?: number) => string;
}): Evenement_[] {
  const qui = (id?: number) => nomContact(d.contacts.find((c) => c.id === id));
  const l: Evenement_[] = [
    ...d.echanges.map((e) => ({ date: e.date, genre: `${e.canal} ${e.sens}`, texte: [e.objet, e.resume, qui(e.contactId)].filter(Boolean).join(' · '), lien: `/echanges/${e.id}` })),
    ...d.courriers.filter((c) => c.statut === 'brouillon').map((c) => ({ date: c.date, genre: 'Courrier en brouillon', texte: c.objet, lien: `/courriers/${c.id}` })),
    ...d.pistes.map((p) => ({ date: p.creeLe.slice(0, 10), genre: 'Piste de vente', texte: [d.titrePiece(p.pieceId), p.etape, p.moisVise && `visée ${p.moisVise}`].filter(Boolean).join(' · '), lien: `/ventes/${p.id}` })),
    ...d.evenements.map((e) => ({ date: e.debut, genre: e.type, texte: [e.titre, d.titrePiece(e.pieceId)].filter(Boolean).join(' · '), lien: `/agenda/${e.id}` })),
    ...d.factures.map((f) => ({ date: f.date, genre: f.type === 'devis' ? 'Devis' : f.type === 'avoir' ? 'Avoir' : 'Facture', texte: [f.numero, f.objet, f.statut].filter(Boolean).join(' · '), lien: `/factures/${f.id}` })),
    ...d.demandes.map((x) => ({ date: x.date.slice(0, 10), genre: 'Demande reçue par le site', texte: [x.objet, x.pieces, x.message.slice(0, 120)].filter(Boolean).join(' · '), lien: '/demandes' })),
  ];
  return l.filter((x) => x.date).sort((a, b) => b.date.localeCompare(a.date));
}

export interface FicheRdv {
  institution: Institution;
  contacts: Contact[];
  marche: Marche;
  choix: Choix;
  autres: Piece[];
  arguments: Argument[];
  prolongement: string;
  citations: string[];
  prix?: number;
  /** Formule à proposer : celle de la piste, sinon celle du marché. */
  formule: string;
  dejaAccueilli: string[];
  analyse?: Analyse;
  piste?: Piste;
  historique: Evenement_[];
}

export function construireFiche(d: {
  institution: Institution; contacts: Contact[]; pieces: Piece[]; pistes: Piste[]; analyses: Analyse[];
  echanges: Echange[]; courriers: Courrier[]; evenements: Evenement[]; factures: Facture[]; demandes: Demande[];
}): FicheRdv {
  const i = d.institution;
  const piste = d.pistes.filter(estOuverte).sort((a, b) => b.modifieLe.localeCompare(a.modifieLe))[0];
  const analyse = [...d.analyses].sort((a, b) => b.date.localeCompare(a.date))[0];
  const marche = marcheDe(i, piste);
  const choix = pieceConseillee(i, marche, d.pieces, piste, analyse);
  const p = choix.piece;
  const titrePiece = (id?: number) => d.pieces.find((x) => x.id === id)?.titre ?? '';
  return {
    institution: i, contacts: d.contacts, marche, choix, piste, analyse,
    autres: [...new Map(d.pieces.filter((x) => x.statut !== 'Archivée' && x.titre !== p?.titre).map((x) => [x.titre, x])).values()],
    arguments: argumentsPour(p, marche),
    prolongement: prolongement(p, marche),
    citations: (p?.citations ?? '').split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 2),
    prix: p ? PRIX[marche][sans(p.titre).includes('moustiques') ? 1 : 0] : undefined,
    formule: piste && piste.formule !== 'Autre' ? piste.formule : PAR_MARCHE[marche].formule,
    dejaAccueilli: dejaAccueilli(i, d.pieces),
    historique: historique({ ...d, titrePiece }),
  };
}

/** La fiche en PDF A4, document interne : fond blanc, couleurs et filets de la charte, sans photo. */
export function definitionFicheRdv(f: FicheRdv, edition: string): TDocumentDefinitions {
  const i = f.institution;
  const m = PAR_MARCHE[f.marche];
  const p = f.choix.piece;
  const titre = (t: string): Content => ({ text: t.toUpperCase(), fontSize: 9, bold: true, color: COULEURS.laiton, characterSpacing: 1, margin: [0, 12, 0, 4] });
  const puces = (l: string[]): Content => (l.length ? { ul: l, margin: [0, 0, 0, 2] } : { text: '—', color: COULEURS.ardoise });
  const contenu: Content[] = [
    { text: 'Préparer le rendez-vous', fontSize: 9, color: COULEURS.ardoise },
    { text: i.nom, fontSize: 20, bold: true, color: COULEURS.nuit, margin: [0, 2, 0, 2] },
    { text: [i.type, [i.ville, i.codeDepartement || i.departement].filter(Boolean).join(' '), f.marche].filter(Boolean).join(' · '), color: COULEURS.ardoise },
    { canvas: [{ type: 'line', x1: 0, y1: 4, x2: 515, y2: 4, lineWidth: 0.8, lineColor: COULEURS.laiton }], margin: [0, 4, 0, 4] },
    titre('Le lieu'),
    puces([
      i.adresse && `Adresse : ${i.adresse}`, i.telephone && `Téléphone : ${i.telephone}`, i.email && `E-mail : ${i.email}`, i.siteWeb && `Site : ${i.siteWeb}`,
      i.notes && `Notes : ${i.notes.slice(0, 500)}`,
    ].filter(Boolean) as string[]),
    titre('Interlocuteurs'),
    puces(f.contacts.map((c) => [nomContact(c), c.fonction, c.telephone, c.email].filter(Boolean).join(' · '))),
    titre('Ce que l\'on sait de leur programmation'),
    puces([
      ...f.dejaAccueilli.map((t) => `La ville figure parmi les lieux qui ont déjà accueilli « ${t} ».`),
      f.analyse?.pourquoi && `Analyse du ${formatDate(f.analyse.date)} : ${f.analyse.pourquoi}`,
      f.analyse?.moment && `Bon moment : ${f.analyse.moment}`,
      i.siteWeb ? `Saison en cours à vérifier sur ${i.siteWeb}` : 'Saison à vérifier sur leur site avant l\'appel',
    ].filter(Boolean) as string[]),
    titre(p ? `La pièce à proposer : ${p.titre}` : 'La pièce à proposer'),
    p ? { text: `Choisie car ${f.choix.raison}. ${p.accroche ?? ''}`, margin: [0, 0, 0, 4] } : { text: 'Ajoutez les pièces au catalogue.' },
    ...f.arguments.map((a): Content => ({ text: [{ text: a.titre ? `${a.titre}. ` : '', bold: true, color: COULEURS.nuit }, a.texte], margin: [0, 0, 0, 3] })),
    f.prolongement ? { text: [{ text: 'Prolongement : ', bold: true, color: COULEURS.nuit }, f.prolongement], margin: [0, 2, 0, 3] } : '',
    ...f.citations.map((c): Content => ({ text: citation(c), italics: true, color: COULEURS.ardoise, margin: [0, 0, 0, 2] })),
    { text: `Formule : ${f.formule}${f.prix ? ` · prix catalogue proposé : ${f.prix.toLocaleString('fr-FR')} € (à valider)` : ''}`, margin: [0, 4, 0, 0] },
    f.analyse?.angle ? { text: `Angle conseillé : ${f.analyse.angle}`, margin: [0, 2, 0, 0] } : '',
    titre('Questions à poser'),
    puces(m.questions),
    titre('Financements à évoquer'),
    puces([...(f.analyse?.financements ?? []), ...m.financements]),
    titre('Historique avec la compagnie'),
    f.historique.length ? {
      table: { widths: [62, 92, '*'], body: f.historique.slice(0, 25).map((h) => [{ text: formatDate(h.date), fontSize: 8 }, { text: h.genre, fontSize: 8, color: COULEURS.ardoise }, { text: h.texte, fontSize: 8 }]) },
      layout: { hLineColor: () => COULEURS.grille, vLineWidth: () => 0, hLineWidth: () => 0.5, paddingTop: () => 2, paddingBottom: () => 2 },
    } : { text: 'Premier contact : aucun échange enregistré.', color: COULEURS.ardoise },
  ];
  return espacesPdf({
    pageSize: 'A4', pageMargins: [40, 48, 40, 50], info: { title: `Préparer le rendez-vous · ${i.nom}` },
    defaultStyle: { fontSize: 9.5, color: COULEURS.encre },
    header: () => ({ canvas: [{ type: 'rect', x: 0, y: 0, w: 595.28, h: 6, color: COULEURS.nuit }, { type: 'rect', x: 0, y: 6, w: 595.28, h: 1.5, color: COULEURS.laiton }] }),
    footer: (page: number, total: number) => ({ columns: [{ text: `Mauteurs · préparer le rendez-vous · ${edition}`, fontSize: 7.5, color: COULEURS.ardoise }, { text: `${page} / ${total}`, alignment: 'right', fontSize: 7.5, color: COULEURS.ardoise }], margin: [40, 16, 40, 0] }),
    content: contenu,
  });
}
