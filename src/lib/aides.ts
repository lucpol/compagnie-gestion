import {
  formatDate, nouvelAppel, type Appel, type Compagnie, type Emetteur, type Evenement, type Piece, type Piste, type Projet,
} from '../db';
import { RAPPEL_AIDES_JOURS, repereDe, type PieceVisee, type RepereAide } from '../data/aides-2027';
import { joursRestants } from './agenda';

/**
 * Calendrier des aides et appels à projets : les repères sourcés (src/data/aides-2027.ts) et les financements
 * suivis dans l'outil, mois par mois ; rappel 6 semaines avant ; dossier prérempli à partir des données de l'outil.
 * Tout est calculé, rien n'est stocké en plus des financements (table appels).
 */

const CLOS = ['Déposé', 'Accepté', 'Refusé', 'Abandonné'];
const sans = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** La fiche du catalogue qui correspond à une pièce visée par un repère. */
export function pieceDuCatalogue(visee: PieceVisee, pieces: Piece[]): Piece | undefined {
  if (visee === 'Nouvelle création') return undefined;
  const motif = visee === 'Moustiques' ? /moustique/ : /autre monde/;
  return pieces.find((p) => motif.test(sans(p.titre)));
}

/** Le financement à suivre, créé depuis un repère : rappel 6 semaines avant, notes et lien remplis. */
export function appelDepuisRepere(r: RepereAide, pieces: Piece[] = []): Appel {
  const piece = r.pieces.map((v) => pieceDuCatalogue(v, pieces)).find(Boolean);
  return nouvelAppel({
    titre: r.titre, type: r.type, organisme: r.organisme, dateLimite: r.dateLimite, rappelJours: RAPPEL_AIDES_JOURS,
    montant: '', lien: r.lien, statut: 'Repéré', repere: r.cle, aConfirmer: !r.confirme, pieceId: piece?.id,
    notes: [
      `Pour Mauteurs : ${r.pourMauteurs}`,
      `Conditions : ${r.conditions}`,
      `Montant : ${r.montant}`,
      r.ouverture ? `Ouverture du dépôt : ${r.ouverture}.` : '',
      `Source : ${r.source} (relevé le ${formatDate('2026-12-10')})`,
    ].filter(Boolean).join('\n'),
  });
}

/** Le financement suivi qui vient de ce repère, s'il existe. */
export const suiviDe = (r: RepereAide, appels: Appel[]) => appels.find((a) => a.repere === r.cle);

export interface LigneCalendrier {
  cle: string;
  date: string;
  titre: string;
  organisme: string;
  aConfirmer: boolean;
  pieces: string[];
  montant: string;
  pourMauteurs: string;
  /** Le financement suivi (fiche de l'outil), sinon le repère seul. */
  appel?: Appel;
  repere?: RepereAide;
  passee: boolean;
}

export interface MoisCalendrier { mois: string; libelle: string; lignes: LigneCalendrier[] }

const libelleMois = (m: string) => {
  const [a, mm] = m.split('-').map(Number);
  const t = new Date(a, mm - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/**
 * Le calendrier : repères non suivis + financements suivis (ouverts), groupés par mois de date limite.
 * Les lignes sans date vont dans un groupe « Date à trouver » en fin de liste.
 * `piece` filtre sur une pièce visée (titre du repère, ou pièce liée au financement).
 */
export function calendrier(reperes: RepereAide[], appels: Appel[], auj: string, o: { piece?: PieceVisee | ''; passees?: boolean; pieces?: Piece[] } = {}): MoisCalendrier[] {
  const lignes: LigneCalendrier[] = [];
  const titrePiece = (id?: number) => o.pieces?.find((p) => p.id === id)?.titre;
  for (const r of reperes) {
    if (suiviDe(r, appels)) continue;
    lignes.push({
      cle: `r:${r.cle}`, date: r.dateLimite, titre: r.titre, organisme: r.organisme, aConfirmer: !r.confirme, pieces: r.pieces,
      montant: r.montant, pourMauteurs: r.pourMauteurs, repere: r, passee: !!r.dateLimite && r.dateLimite < auj,
    });
  }
  for (const a of appels) {
    if (CLOS.includes(a.statut) && a.statut !== 'Déposé') continue;
    const r = repereDe(a.repere);
    const piece = titrePiece(a.pieceId);
    lignes.push({
      cle: `a:${a.id}`, date: a.dateLimite, titre: a.titre, organisme: a.organisme, aConfirmer: !!a.aConfirmer,
      pieces: r?.pieces ?? (piece ? [piece] : []), montant: a.montant || r?.montant || '', pourMauteurs: r?.pourMauteurs ?? '',
      appel: a, repere: r, passee: !!a.dateLimite && a.dateLimite < auj,
    });
  }
  const filtrees = lignes.filter((l) => (o.passees || !l.passee)
    && (!o.piece || l.pieces.some((p) => sans(p).includes(sans(o.piece!).slice(0, 10)))));
  const groupes = new Map<string, LigneCalendrier[]>();
  for (const l of filtrees.sort((a, b) => (a.date || '9').localeCompare(b.date || '9'))) {
    const m = l.date ? l.date.slice(0, 7) : '';
    groupes.set(m, [...(groupes.get(m) ?? []), l]);
  }
  return [...groupes.entries()].map(([mois, l]) => ({ mois, libelle: mois ? libelleMois(mois) : 'Date à trouver', lignes: l }));
}

/** Repères pas encore suivis dont la date limite tombe dans les 6 semaines : la cloche les signale aussi. */
export function reperesARappeler(reperes: RepereAide[], appels: Appel[], auj: string): { repere: RepereAide; jours: number }[] {
  return reperes
    .filter((r) => r.dateLimite && !suiviDe(r, appels))
    .map((r) => ({ repere: r, jours: joursRestants(r.dateLimite, auj) }))
    .filter((x) => x.jours >= 0 && x.jours <= RAPPEL_AIDES_JOURS)
    .sort((a, b) => a.jours - b.jours);
}

// ---------------------------------------------------------------------------
// Dossier prérempli
// ---------------------------------------------------------------------------

export interface ChampDossier { libelle: string; valeur: string; facultatif?: boolean }
export interface SectionDossier { titre: string; champs: ChampDossier[]; texte?: string[]; note?: string }
export interface Dossier {
  appel: Appel;
  repere?: RepereAide;
  piece?: Piece;
  projet?: Projet;
  sections: SectionDossier[];
  /** Pièces à fournir, cochées quand l'outil a de quoi les produire. */
  aFournir: { libelle: string; pret: boolean }[];
  /** Champs restés vides, à compléter avant le dépôt. */
  manques: string[];
}

export interface SourcesDossier {
  appel: Appel;
  compagnie: Compagnie;
  /** L'émetteur des factures qui porte le dossier (l'association de préférence). */
  structure?: Emetteur;
  pieces: Piece[];
  projets: Projet[];
  evenements: Evenement[];
  pistes: Piste[];
  auj: string;
}

const A_COMPLETER = '';
const euros = (v: number) => `${Math.round(v).toLocaleString('fr-FR')} €`;
const nombre = (v: number | '') => (typeof v === 'number' ? v : Number(v) || 0);

/** L'émetteur qui porte les demandes d'aide : l'association s'il y en a une, sinon le premier. */
export const structurePorteuse = (emetteurs: Emetteur[]) => emetteurs.find((e) => e.forme === 'Association') ?? emetteurs[0];

export function construireDossier(s: SourcesDossier): Dossier {
  const { appel, compagnie: c, structure: e } = s;
  const repere = repereDe(appel.repere);
  const projet = s.projets.find((p) => p.id === appel.projetId);
  const piece = s.pieces.find((p) => p.id === (appel.pieceId ?? projet?.pieceId));
  const manques: string[] = [];
  const champ = (libelle: string, valeur: string | number | undefined | null, obligatoire = true): ChampDossier => {
    const v = valeur == null ? '' : String(valeur).trim();
    if (!v && obligatoire) manques.push(libelle);
    return { libelle, valeur: v || A_COMPLETER, facultatif: !obligatoire || undefined };
  };

  // 1. La structure porteuse
  const adresse = e?.adresse || [c.adresse, c.ville].filter(Boolean).join(', ');
  const structure: SectionDossier = {
    titre: 'La structure qui dépose',
    champs: [
      champ('Nom', e?.nom || c.nom),
      champ('Forme juridique', e?.forme === 'Association' ? 'Association loi 1901' : e?.forme ?? 'Association loi 1901'),
      champ('Adresse du siège', adresse.replace(/\n/g, ', ')),
      champ('SIRET', e?.siret || c.siret),
      champ('Code APE', e?.ape),
      champ('Licence d\'entrepreneur de spectacles', e?.licence || c.licence),
      champ('TVA', e?.regimeTva === 'franchise' || !e ? 'Non assujettie (art. 293 B du CGI)' : 'Assujettie'),
      champ('Représentée par', [c.signataire, c.fonctionSignataire].filter(Boolean).join(', ')),
      champ('E-mail', e?.email || c.email),
      champ('Téléphone', e?.telephone || c.telephone, false),
      champ('Site internet', c.siteWeb, false),
    ],
  };

  // 2. La pièce
  const sectionPiece: SectionDossier = piece ? {
    titre: `La pièce : ${piece.titre}`,
    champs: [
      champ('Titre', piece.titre),
      champ('Texte', piece.auteur),
      champ('Genre', piece.genre, false),
      champ('Public', [piece.public, piece.ageMin ? `dès ${piece.ageMin} ans` : ''].filter(Boolean).join(', ')),
      champ('Durée', piece.dureeMinutes ? `${piece.dureeMinutes} minutes` : ''),
      champ('Interprètes', piece.nbInterpretes ? String(piece.nbInterpretes) : ''),
      champ('Distribution', piece.distribution, false),
      champ('Thème', piece.theme, false),
      champ('Partenaires et soutiens', piece.soutiens, false),
    ],
    texte: [piece.accroche ?? '', piece.resume].filter(Boolean),
  } : {
    titre: 'La pièce',
    champs: [],
    note: repere?.pieces.includes('Nouvelle création')
      ? 'Ce dispositif vise une nouvelle création : décrivez le projet d\'écriture ou de création.'
      : 'Choisissez la pièce sur la fiche du financement pour reprendre sa présentation.',
  };
  if (!piece) manques.push('Pièce présentée');

  // 3. Le projet
  const sectionProjet: SectionDossier = projet ? {
    titre: `Le projet : ${projet.titre}`,
    champs: [
      champ('Type', projet.type),
      champ('Dates', [projet.dateDebut && formatDate(projet.dateDebut), projet.dateFin && formatDate(projet.dateFin)].filter(Boolean).join(' au ')),
      champ('Statut', projet.statut, false),
    ],
    texte: [projet.description].filter(Boolean),
  } : { titre: 'Le projet', champs: [], note: 'Aucun projet lié : liez un projet à ce financement pour reprendre ses dates, sa description et son budget.' };
  if (!projet?.description) manques.push('Description du projet');

  // 4. La diffusion de la pièce
  const representations = s.evenements
    .filter((ev) => ev.type === 'Représentation' && piece && (ev.pieceId === piece.id || s.projets.find((p) => p.id === ev.projetId)?.pieceId === piece.id))
    .sort((a, b) => a.debut.localeCompare(b.debut));
  const passees = representations.filter((r) => r.debut < s.auj);
  const avenir = representations.filter((r) => r.debut >= s.auj);
  const signees = s.pistes.filter((p) => piece && p.pieceId === piece.id && (p.etape === 'Contrat signé' || p.etape === 'Jouée'));
  const diffusion: SectionDossier = {
    titre: 'La diffusion',
    champs: piece ? [
      { libelle: 'Représentations enregistrées dans l\'outil', valeur: String(passees.length) },
      { libelle: 'Dates à venir', valeur: String(avenir.length) },
      { libelle: 'Contrats signés (ventes)', valeur: String(signees.length) },
    ] : [],
    texte: [
      ...passees.slice(-8).reverse().map((r) => `${formatDate(r.debut)} : ${r.lieu || r.titre}`),
      ...avenir.slice(0, 8).map((r) => `${formatDate(r.debut)} (à venir) : ${r.lieu || r.titre}`),
    ],
    note: piece && !representations.length ? 'Aucune représentation dans l\'agenda : ajoutez les dates jouées et à venir, les financeurs les demandent.' : undefined,
  };

  // 5. Le budget
  const lignes = projet?.budget ?? [];
  const total = (sens: 'depense' | 'recette') => lignes.filter((l) => l.sens === sens).reduce((t, l) => t + nombre(l.prevu), 0);
  const parCategorie = (sens: 'depense' | 'recette') => {
    const m = new Map<string, number>();
    for (const l of lignes.filter((x) => x.sens === sens)) m.set(l.categorie, (m.get(l.categorie) ?? 0) + nombre(l.prevu));
    return [...m.entries()].filter(([, v]) => v).map(([k, v]) => ({ libelle: k, valeur: euros(v) }));
  };
  const dep = total('depense'), rec = total('recette');
  const budget: SectionDossier = lignes.length ? {
    titre: 'Le budget prévisionnel',
    champs: [
      ...parCategorie('depense').map((x) => ({ ...x, libelle: `Dépense · ${x.libelle}` })),
      { libelle: 'Total des dépenses', valeur: euros(dep) },
      ...parCategorie('recette').map((x) => ({ ...x, libelle: `Recette · ${x.libelle}` })),
      { libelle: 'Total des recettes', valeur: euros(rec) },
      { libelle: 'Montant demandé ici', valeur: appel.montant || A_COMPLETER },
    ],
    note: Math.round(dep) !== Math.round(rec) ? `Budget à équilibrer : ${euros(Math.abs(dep - rec))} de ${dep > rec ? 'dépenses non couvertes' : 'recettes en trop'}. Les financeurs demandent un budget à l'équilibre.` : undefined,
  } : { titre: 'Le budget prévisionnel', champs: [], note: 'Pas de budget : remplissez le budget du projet lié (onglet Projets), il sera repris ici.' };
  if (!lignes.length) manques.push('Budget prévisionnel');
  if (!appel.montant) manques.push('Montant demandé');

  // 6. Le calendrier du dépôt
  const jours = appel.dateLimite ? joursRestants(appel.dateLimite, s.auj) : null;
  const depot: SectionDossier = {
    titre: 'Le dépôt',
    champs: [
      { libelle: 'Organisme', valeur: appel.organisme },
      { libelle: 'Date limite', valeur: appel.dateLimite ? `${formatDate(appel.dateLimite)}${appel.aConfirmer ? ' (à confirmer)' : ''}${jours != null && jours >= 0 ? `, dans ${jours} jours` : ''}` : 'à trouver' },
      { libelle: 'Où déposer', valeur: appel.lien },
      ...(repere ? [{ libelle: 'Conditions', valeur: repere.conditions }, { libelle: 'Montant possible', valeur: repere.montant }] : []),
    ],
    texte: repere ? [`Pour Mauteurs : ${repere.pourMauteurs}`] : [],
  };

  // Pièces à fournir : celles du repère, cochées quand l'outil a l'information.
  const pretSi = (l: string) => {
    const t = sans(l);
    if (/siret/.test(t)) return !!(e?.siret || c.siret);
    if (/licence/.test(t)) return !!(e?.licence || c.licence);
    if (/budget/.test(t)) return lignes.length > 0;
    if (/presentation de l.equipe|dossier artistique|presentation de l.intervention/.test(t)) return !!piece?.resume;
    return false;
  };
  const aFournir = (repere?.piecesAFournir ?? ['Statuts de l\'association', 'Avis de situation SIRET', 'RIB', 'Budget du projet', 'Dossier artistique'])
    .map((l) => ({ libelle: l, pret: pretSi(l) }));

  return { appel, repere, piece, projet, sections: [structure, sectionPiece, sectionProjet, diffusion, budget, depot], aFournir, manques };
}

/** Le dossier en texte brut, pour le coller dans un formulaire en ligne. */
export function dossierEnTexte(d: Dossier, section?: SectionDossier): string {
  const une = (s: SectionDossier) => [
    s.titre.toUpperCase(),
    ...s.champs.filter((c) => c.valeur || !c.facultatif).map((c) => `${c.libelle} : ${c.valeur || '[à compléter]'}`),
    ...(s.texte ?? []).map((t) => `\n${t}`),
    s.note ? `\n(${s.note})` : '',
  ].filter((x) => x !== '').join('\n');
  if (section) return une(section);
  return [`DOSSIER : ${d.appel.titre}`, ...d.sections.map(une), `PIÈCES À FOURNIR\n${d.aFournir.map((p) => `${p.pret ? '[x]' : '[ ]'} ${p.libelle}`).join('\n')}`].join('\n\n');
}
