import {
  STATUTS, type Analyse, type Appel, type Contact, type Echange, type Evenement, type Facturation, type Facture, type Institution, type Liste,
  type Membre, type Obligation, type Operation, type Piece, type Piste, type Projet, type Reunion,
} from '../db';
import { aSurveiller, cotisations, etat } from './association';
import { entonnoir, estOuverte, moisSuivants, prevision, SIGNEES } from './ventes';
import { annee, dans, mouvements, parMois as moisComptes, saison, saisonDe, synthese, TOUT, type Mouvement, type Periode } from './comptes';
import { bilan, institutionsDeListe, suivre } from './demarchage';
import { euros, syntheseAnnee } from './facturation';
import { COULEURS, type Donnee, type Serie } from './graphiques';
import { REGIONS } from '../data/regions';

/** Toutes les données dont les indicateurs ont besoin. */
export interface Contexte {
  institutions: Institution[]; contacts: Contact[]; echanges: Echange[]; evenements: Evenement[]; appels: Appel[]; factures: Facture[];
  operations: Operation[]; projets: Projet[]; listes: Liste[]; analyses: Analyse[]; pieces: Piece[]; facturation: Facturation; aujourdhui: string;
  pistes: Piste[]; membres: Membre[]; reunions: Reunion[]; obligations: Obligation[];
}

export type PeriodeCle = 'saison' | 'saison-precedente' | 'annee' | '12mois' | 'tout';
export const PERIODES: { cle: PeriodeCle; libelle: string }[] = [
  { cle: 'saison', libelle: 'Saison en cours' }, { cle: 'saison-precedente', libelle: 'Saison précédente' },
  { cle: 'annee', libelle: 'Année civile' }, { cle: '12mois', libelle: '12 derniers mois' }, { cle: 'tout', libelle: 'Depuis le début' },
];
export function periode(cle: PeriodeCle, aujourdhui: string): Periode {
  const s = saisonDe(aujourdhui), a = Number(aujourdhui.slice(0, 4));
  if (cle === 'saison') return saison(s);
  if (cle === 'saison-precedente') return saison(s - 1);
  if (cle === 'annee') return annee(a);
  if (cle === '12mois') { const [y, m] = aujourdhui.split('-').map(Number); const d = new Date(y, m - 12, 1); return { debut: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`, fin: aujourdhui, libelle: '12 derniers mois' }; }
  return TOUT;
}

export interface Filtres { periode: PeriodeCle; emetteur: string; listeId?: number }

export type Resultat =
  | { type: 'tuile'; valeur: string; sous?: string; alerte?: boolean }
  | { type: 'barres'; donnees: Donnee[]; unite?: string; couleur?: string }
  | { type: 'mois'; periodes: string[]; series: Serie[]; unite?: string }
  | { type: 'tableau'; colonnes: string[]; lignes: string[][]; liens?: (string | undefined)[] };

export interface Indicateur {
  cle: string;
  titre: string;
  famille: 'Démarchage' | 'Institutions' | 'Ventes' | 'Finances' | 'Agenda' | 'Financements' | 'Association';
  type: Resultat['type'];
  /** Ce que montre l'indicateur, en une phrase. */
  aide: string;
  calcul: (c: Calcul) => Resultat;
}

/** Données préparées une fois pour un rapport (période et structure appliquées). */
export interface Calcul { ctx: Contexte; f: Filtres; p: Periode; m: Mouvement[] }

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)} %` : '—');
const compter = <T,>(xs: T[], cle: (x: T) => string | undefined) => {
  const t = new Map<string, number>();
  for (const x of xs) { const k = cle(x); if (k) t.set(k, (t.get(k) ?? 0) + 1); }
  return [...t].map(([libelle, valeur]) => ({ libelle, valeur })).sort((a, b) => b.valeur - a.valeur);
};
const fmt = (d: string) => (d ? new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

function moisDe(p: Periode, aujourdhui: string): { cle: string; libelle: string }[] {
  return moisComptes([], p.debut === TOUT.debut ? periode('12mois', aujourdhui) : p, aujourdhui).map((x) => ({ cle: x.cle, libelle: x.libelle }));
}
const repondu = (c: Calcul) => new Set(c.ctx.echanges.filter((e) => e.sens === 'reçu' && e.institutionId).map((e) => e.institutionId));
const vague = (c: Calcul) => {
  const l = c.ctx.listes.find((x) => x.id === c.f.listeId) ?? c.ctx.listes[0];
  if (!l) return null;
  return { liste: l, suivis: institutionsDeListe(l, c.ctx.institutions, c.ctx.contacts).map((i) => suivre(i, c.ctx.echanges, c.ctx.aujourdhui, l.debutVague ?? '')) };
};
const tranche = (s: number) => (s >= 80 ? '80-100 · très probable' : s >= 60 ? '60-79 · probable' : s >= 40 ? '40-59 · possible' : s >= 20 ? '20-39 · peu probable' : '0-19 · improbable');

export const INDICATEURS: Indicateur[] = [
  // ---------- Démarchage ----------
  { cle: 'dem-contactees', titre: 'Institutions contactées', famille: 'Démarchage', type: 'tuile', aide: 'Statut autre que « À contacter ».',
    calcul: ({ ctx }) => { const n = ctx.institutions.filter((i) => i.statut !== 'À contacter').length; return { type: 'tuile', valeur: String(n), sous: `sur ${ctx.institutions.length} suivies` }; } },
  { cle: 'dem-taux', titre: 'Taux de réponse', famille: 'Démarchage', type: 'tuile', aide: 'Part des institutions contactées qui ont répondu (échange reçu).',
    calcul: (c) => { const cont = c.ctx.institutions.filter((i) => i.statut !== 'À contacter'); const r = repondu(c); const n = cont.filter((i) => r.has(i.id)).length; return { type: 'tuile', valeur: pct(n, cont.length), sous: `${n} réponse(s)` }; } },
  { cle: 'dem-programmes', titre: 'Programmations obtenues', famille: 'Démarchage', type: 'tuile', aide: 'Institutions au statut « Programmé ».',
    calcul: ({ ctx }) => ({ type: 'tuile', valeur: String(ctx.institutions.filter((i) => i.statut === 'Programmé').length), sous: `${ctx.institutions.filter((i) => i.statut === 'Intéressé').length} intéressée(s)` }) },
  { cle: 'dem-relances', titre: 'Relances en retard', famille: 'Démarchage', type: 'tuile', aide: 'Rappels de relance dépassés et non faits.',
    calcul: ({ ctx }) => { const n = ctx.echanges.filter((e) => e.relanceLe && !e.relanceFaite && e.relanceLe < ctx.aujourdhui).length; return { type: 'tuile', valeur: String(n), alerte: n > 0 }; } },
  { cle: 'dem-statuts', titre: 'Où en est le démarchage', famille: 'Démarchage', type: 'barres', aide: 'Institutions par statut.',
    calcul: ({ ctx }) => ({ type: 'barres', donnees: STATUTS.map((s) => ({ libelle: s, valeur: ctx.institutions.filter((i) => i.statut === s).length })) }) },
  { cle: 'dem-envois', titre: 'Envois et réponses par mois', famille: 'Démarchage', type: 'mois', aide: 'Échanges envoyés et reçus sur la période.',
    calcul: ({ ctx, p }) => { const mm = moisDe(p, ctx.aujourdhui); const n = (sens: string, k: string) => ctx.echanges.filter((e) => e.sens === sens && e.date.startsWith(k)).length;
      return { type: 'mois', periodes: mm.map((x) => x.libelle), series: [{ nom: 'Envoyés', valeurs: mm.map((x) => n('envoyé', x.cle)), couleur: COULEURS.nuit }, { nom: 'Réponses', valeurs: mm.map((x) => n('reçu', x.cle)), couleur: COULEURS.laiton }] }; } },
  { cle: 'dem-canaux', titre: 'Échanges par canal', famille: 'Démarchage', type: 'barres', aide: 'E-mail, téléphone, rendez-vous… sur la période.',
    calcul: ({ ctx, p }) => ({ type: 'barres', donnees: compter(ctx.echanges.filter((e) => dans(e.date, p)), (e) => e.canal) }) },
  { cle: 'vague-etapes', titre: 'Vague de démarchage : étapes', famille: 'Démarchage', type: 'barres', aide: 'La vague choisie (liste) : envoyés, à relancer, répondu…',
    calcul: (c) => { const v = vague(c); if (!v) return { type: 'barres', donnees: [] }; return { type: 'barres', donnees: bilan(v.suivis).parEtape.map((x) => ({ libelle: x.libelle, valeur: x.valeur })) }; } },
  { cle: 'vague-taux', titre: 'Vague : taux de réponse', famille: 'Démarchage', type: 'tuile', aide: 'Réponses rapportées aux envois de la vague choisie.',
    calcul: (c) => { const v = vague(c); if (!v) return { type: 'tuile', valeur: '—', sous: 'aucune liste' }; const b = bilan(v.suivis); return { type: 'tuile', valeur: b.tauxReponse == null ? '—' : `${b.tauxReponse} %`, sous: `${v.liste.nom} · ${b.reponses}/${b.envoyes}` }; } },
  { cle: 'vague-relancer', titre: 'À relancer', famille: 'Démarchage', type: 'tableau', aide: 'Institutions dont la relance J+7 ou J+21 est due, toutes vagues.',
    calcul: ({ ctx }) => {
      const vus = new Set<number>();
      const l = ctx.listes.flatMap((li) => institutionsDeListe(li, ctx.institutions, ctx.contacts).map((i) => ({ li, s: suivre(i, ctx.echanges, ctx.aujourdhui, li.debutVague ?? '') })))
        .filter(({ s }) => (s.etape === 'relance 1' || s.etape === 'relance 2') && !vus.has(s.institution.id!) && vus.add(s.institution.id!)).slice(0, 15);
      return { type: 'tableau', colonnes: ['Institution', 'Vague', 'Étape', 'Depuis'], lignes: l.map(({ li, s }) => [s.institution.nom, li.nom, s.etape, fmt(s.relanceDue)]), liens: l.map(({ s }) => `/institutions/${s.institution.id}`) };
    } },
  // ---------- Institutions ----------
  { cle: 'inst-total', titre: 'Institutions suivies', famille: 'Institutions', type: 'tuile', aide: 'Fiches dans la base.',
    calcul: ({ ctx }) => ({ type: 'tuile', valeur: ctx.institutions.length.toLocaleString('fr-FR'), sous: `${ctx.institutions.filter((i) => i.email).length.toLocaleString('fr-FR')} avec e-mail` }) },
  { cle: 'inst-notees', titre: 'Intérêt a priori', famille: 'Institutions', type: 'tuile', aide: 'Institutions notées et note moyenne.',
    calcul: ({ ctx }) => { const n = ctx.institutions.filter((i) => i.interet); const moy = n.length ? Math.round(n.reduce((s, i) => s + i.interet!.score, 0) / n.length) : 0; return { type: 'tuile', valeur: String(n.length), sous: n.length ? `notées · moyenne ${moy}/100` : 'aucune notée' }; } },
  { cle: 'inst-types', titre: 'Institutions par type', famille: 'Institutions', type: 'barres', aide: 'Répartition par type de structure.',
    calcul: ({ ctx }) => ({ type: 'barres', donnees: compter(ctx.institutions, (i) => i.type).slice(0, 12) }) },
  { cle: 'inst-regions', titre: 'Institutions par région', famille: 'Institutions', type: 'barres', aide: 'Selon le département de la fiche.',
    calcul: ({ ctx }) => ({ type: 'barres', donnees: compter(ctx.institutions, (i) => REGIONS.find((r) => i.codeDepartement && r.deps.includes(i.codeDepartement))?.nom).slice(0, 13) }) },
  { cle: 'inst-departements', titre: 'Départements les plus suivis', famille: 'Institutions', type: 'barres', aide: 'Les dix premiers.',
    calcul: ({ ctx }) => ({ type: 'barres', donnees: compter(ctx.institutions, (i) => i.codeDepartement).slice(0, 10) }) },
  { cle: 'inst-interet', titre: 'Répartition de l\'intérêt a priori', famille: 'Institutions', type: 'barres', aide: 'Institutions notées, par tranche de note.',
    calcul: ({ ctx }) => { const n = ctx.institutions.filter((i) => i.interet); const ordre = ['80-100 · très probable', '60-79 · probable', '40-59 · possible', '20-39 · peu probable', '0-19 · improbable'];
      return { type: 'barres', donnees: ordre.map((t) => ({ libelle: t, valeur: n.filter((i) => tranche(i.interet!.score) === t).length })), couleur: COULEURS.sarcelle }; } },
  { cle: 'inst-pieces', titre: 'Pièce conseillée', famille: 'Institutions', type: 'barres', aide: 'Pour quelle pièce chaque institution notée est la plus prometteuse.',
    calcul: ({ ctx }) => ({ type: 'barres', donnees: compter(ctx.institutions.filter((i) => i.interet), (i) => i.interet!.piece) }) },
  { cle: 'inst-top', titre: 'Les plus prometteuses', famille: 'Institutions', type: 'tableau', aide: 'Les quinze meilleures notes d\'intérêt.',
    calcul: ({ ctx }) => { const t = ctx.institutions.filter((i) => i.interet).sort((a, b) => b.interet!.score - a.interet!.score).slice(0, 15);
      return { type: 'tableau', colonnes: ['Institution', 'Ville', 'Note', 'Pièce', 'Statut'], lignes: t.map((i) => [i.nom, i.ville, String(i.interet!.score), i.interet!.piece, i.statut]), liens: t.map((i) => `/institutions/${i.id}`) }; } },
  // ---------- Finances ----------
  { cle: 'fin-recettes', titre: 'Recettes', famille: 'Finances', type: 'tuile', aide: 'Factures payées et recettes saisies sur la période.', calcul: ({ m, p }) => ({ type: 'tuile', valeur: euros(synthese(m, p).recettes), sous: p.libelle }) },
  { cle: 'fin-depenses', titre: 'Dépenses', famille: 'Finances', type: 'tuile', aide: 'Dépenses saisies sur la période.', calcul: ({ m, p }) => ({ type: 'tuile', valeur: euros(synthese(m, p).depenses), sous: p.libelle }) },
  { cle: 'fin-resultat', titre: 'Résultat', famille: 'Finances', type: 'tuile', aide: 'Recettes moins dépenses.', calcul: ({ m, p }) => { const s = synthese(m, p).solde; return { type: 'tuile', valeur: euros(s), alerte: s < 0, sous: p.libelle }; } },
  { cle: 'fin-encaisser', titre: 'Factures à encaisser', famille: 'Finances', type: 'tuile', aide: 'Factures émises non payées.',
    calcul: ({ ctx, f }) => { const fs = ctx.factures.filter((x) => !f.emetteur || (x.emetteurId ?? ctx.facturation.emetteurs[0]?.id) === f.emetteur); const s = syntheseAnnee(fs, '', false, ctx.aujourdhui);
      return { type: 'tuile', valeur: euros(s.aEncaisser), sous: s.enRetard.length ? `${s.enRetard.length} en retard` : undefined, alerte: s.enRetard.length > 0 }; } },
  { cle: 'fin-mois', titre: 'Recettes et dépenses par mois', famille: 'Finances', type: 'mois', aide: 'Sur la période choisie.',
    calcul: ({ ctx, m, p }) => { const mm = moisComptes(m, p.debut === TOUT.debut ? periode('12mois', ctx.aujourdhui) : p, ctx.aujourdhui);
      return { type: 'mois', unite: '€', periodes: mm.map((x) => x.libelle), series: [{ nom: 'Recettes', valeurs: mm.map((x) => x.recettes), couleur: COULEURS.nuit }, { nom: 'Dépenses', valeurs: mm.map((x) => x.depenses), couleur: COULEURS.laiton }] }; } },
  { cle: 'fin-cat-recettes', titre: 'Recettes par catégorie', famille: 'Finances', type: 'barres', aide: 'Cessions, subventions, cotisations…', calcul: ({ m, p }) => ({ type: 'barres', unite: '€', donnees: synthese(m, p).parCategorieRecettes }) },
  { cle: 'fin-cat-depenses', titre: 'Dépenses par catégorie', famille: 'Finances', type: 'barres', aide: 'Salaires, déplacements, communication…', calcul: ({ m, p }) => ({ type: 'barres', unite: '€', couleur: COULEURS.laiton, donnees: synthese(m, p).parCategorieDepenses }) },
  { cle: 'fin-attente', titre: 'Factures en attente de paiement', famille: 'Finances', type: 'tableau', aide: 'Les factures émises non payées, les plus anciennes d\'abord.',
    calcul: ({ ctx }) => { const t = ctx.factures.filter((x) => x.type === 'facture' && x.statut === 'Émise').sort((a, b) => (a.echeance || a.date).localeCompare(b.echeance || b.date));
      return { type: 'tableau', colonnes: ['Numéro', 'Client', 'Échéance', 'Objet'], lignes: t.map((x) => [x.numero, (x.client ?? '').split('\n')[0], fmt(x.echeance), x.objet]), liens: t.map((x) => `/factures/${x.id}`) }; } },
  // ---------- Agenda ----------
  { cle: 'ag-representations', titre: 'Représentations', famille: 'Agenda', type: 'tuile', aide: 'Sur la période, dont à venir.',
    calcul: ({ ctx, p }) => { const r = ctx.evenements.filter((e) => e.type === 'Représentation' && dans(e.debut.slice(0, 10), p)); return { type: 'tuile', valeur: String(r.length), sous: `dont ${r.filter((e) => e.debut >= ctx.aujourdhui).length} à venir` }; } },
  { cle: 'ag-par-piece', titre: 'Représentations par pièce', famille: 'Agenda', type: 'barres', aide: 'Sur la période.',
    calcul: ({ ctx, p }) => ({ type: 'barres', donnees: compter(ctx.evenements.filter((e) => e.type === 'Représentation' && dans(e.debut.slice(0, 10), p)), (e) => ctx.pieces.find((x) => x.id === e.pieceId)?.titre ?? 'Pièce non précisée') }) },
  { cle: 'ag-prochaines', titre: 'Prochaines dates', famille: 'Agenda', type: 'tableau', aide: 'Les dix prochains événements.',
    calcul: ({ ctx }) => { const t = ctx.evenements.filter((e) => e.debut >= ctx.aujourdhui).sort((a, b) => a.debut.localeCompare(b.debut)).slice(0, 10);
      return { type: 'tableau', colonnes: ['Date', 'Événement', 'Type', 'Lieu'], lignes: t.map((e) => [fmt(e.debut), e.titre, e.type, e.lieu]), liens: t.map((e) => `/agenda/${e.id}`) }; } },
  // ---------- Financements ----------
  { cle: 'app-dossiers', titre: 'Dossiers de financement', famille: 'Financements', type: 'tuile', aide: 'Acceptés sur déposés, échéance dans la période.',
    calcul: ({ ctx, p }) => { const a = ctx.appels.filter((x) => x.dateLimite && dans(x.dateLimite, p)); return { type: 'tuile', valeur: `${a.filter((x) => x.statut === 'Accepté').length} / ${a.filter((x) => ['Déposé', 'Accepté', 'Refusé'].includes(x.statut)).length}`, sous: 'acceptés / déposés' }; } },
  { cle: 'app-echeances', titre: 'Dates limites à venir', famille: 'Financements', type: 'tableau', aide: 'Appels à projets et dossiers non encore déposés.',
    calcul: ({ ctx }) => { const t = ctx.appels.filter((x) => x.dateLimite >= ctx.aujourdhui && !['Déposé', 'Accepté', 'Refusé'].includes(x.statut)).sort((a, b) => a.dateLimite.localeCompare(b.dateLimite)).slice(0, 10);
      return { type: 'tableau', colonnes: ['Date limite', 'Dossier', 'Organisme', 'Statut'], lignes: t.map((x) => [fmt(x.dateLimite), x.titre, x.organisme, x.statut]), liens: t.map((x) => `/financements/${x.id}`) }; } },
  // ---------- Ventes ----------
  { cle: 'ven-ouvertes', titre: 'Pistes de vente ouvertes', famille: 'Ventes', type: 'tuile', aide: 'Pistes ni signées ni perdues, et les dates qu\'elles représentent.',
    calcul: ({ ctx }) => { const o = ctx.pistes.filter(estOuverte); return { type: 'tuile', valeur: String(o.length), sous: `${o.reduce((s, p) => s + p.nbDates, 0)} date(s) en jeu` }; } },
  { cle: 'ven-signees', titre: 'Dates signées', famille: 'Ventes', type: 'tuile', aide: 'Dates sous contrat ou jouées (toutes pièces).',
    calcul: ({ ctx }) => { const s = ctx.pistes.filter((p) => SIGNEES.includes(p.etape)); return { type: 'tuile', valeur: String(s.reduce((t, p) => t + p.nbDates, 0)), sous: `${s.length} contrat(s)` }; } },
  { cle: 'ven-entonnoir', titre: 'Entonnoir des ventes', famille: 'Ventes', type: 'barres', aide: 'Nombre de dates à chaque étape, de « Repérée » à « Jouée ».',
    calcul: ({ ctx }) => ({ type: 'barres', unite: 'date(s)', donnees: entonnoir(ctx.pistes).filter((e) => e.dates).map((e) => ({ libelle: e.etape, valeur: e.dates })) }) },
  { cle: 'ven-prevision', titre: 'Prévision des dates (6 mois)', famille: 'Ventes', type: 'mois', aide: 'Dates assurées et dates pondérées par la chance de signer, mois par mois.',
    calcul: ({ ctx }) => { const pr = prevision(ctx.pistes, moisSuivants(ctx.aujourdhui.slice(0, 7), 6));
      return { type: 'mois', periodes: pr.map((x) => new Date(`${x.mois}-15T12:00:00`).toLocaleDateString('fr-FR', { month: 'short' })), series: [{ nom: 'Assurées', valeurs: pr.map((x) => x.datesAssurees), couleur: COULEURS.nuit }, { nom: 'Pondérées', valeurs: pr.map((x) => x.datesPonderees), couleur: COULEURS.laiton }] }; } },
  // ---------- Association ----------
  { cle: 'asso-obligations', titre: 'Obligations en retard', famille: 'Association', type: 'tuile', aide: 'Échéances de l\'association dépassées (AG, déclarations, licence…).',
    calcul: ({ ctx }) => { const n = ctx.obligations.filter((o) => etat(o, ctx.aujourdhui) === 'en retard').length; return { type: 'tuile', valeur: String(n), alerte: n > 0, sous: `${aSurveiller(ctx.obligations, ctx.aujourdhui, 30).length - n} dans les 30 jours` }; } },
  { cle: 'asso-cotisations', titre: 'Cotisations de l\'année', famille: 'Association', type: 'tuile', aide: 'Membres à jour de cotisation pour l\'année civile en cours.',
    calcul: ({ ctx }) => { const c = cotisations(ctx.membres, ctx.aujourdhui.slice(0, 4)); return { type: 'tuile', valeur: `${c.ajour} / ${c.membres}`, sous: euros(c.montant) }; } },
  { cle: 'asso-echeances', titre: 'Échéancier de l\'association', famille: 'Association', type: 'tableau', aide: 'Les obligations des 90 prochains jours et celles en retard.',
    calcul: ({ ctx }) => { const t = aSurveiller(ctx.obligations, ctx.aujourdhui, 90);
      return { type: 'tableau', colonnes: ['Échéance', 'Obligation', 'Domaine', 'État'], lignes: t.map((o) => [fmt(o.echeance), o.titre, o.domaine, etat(o, ctx.aujourdhui)]), liens: t.map(() => '/association') }; } },
  { cle: 'asso-reunions', titre: 'Réunions des instances', famille: 'Association', type: 'tableau', aide: 'AG, CA et bureau de la période, avec l\'état du PV.',
    calcul: ({ ctx, p }) => { const t = ctx.reunions.filter((r) => dans(r.date, p)).sort((a, b) => b.date.localeCompare(a.date));
      return { type: 'tableau', colonnes: ['Date', 'Réunion', 'Présents', 'PV'], lignes: t.map((r) => [fmt(r.date), r.type, String(r.presents.length + r.representes.length), r.pvSigneLe ? `signé le ${fmt(r.pvSigneLe)}` : 'à signer']), liens: t.map(() => '/association?onglet=reunions') }; } },
];

export const indicateur = (cle: string) => INDICATEURS.find((i) => i.cle === cle);

export interface Bloc { indicateur: string; titre?: string; large?: boolean }
export interface Rapport { id: string; titre: string; description: string; blocs: Bloc[]; filtres: Filtres; modele?: boolean }

const b = (indicateur: string, large = false): Bloc => ({ indicateur, large });
/** Tableaux de bord proposés par défaut (on peut les dupliquer pour les modifier). */
export const RAPPORTS_MODELES: Rapport[] = [
  { id: 'ensemble', titre: 'Vue d\'ensemble', description: 'Démarchage, finances, agenda : l\'essentiel en un coup d\'œil.', modele: true, filtres: { periode: 'saison', emetteur: '' },
    blocs: [b('inst-total'), b('dem-contactees'), b('dem-taux'), b('dem-programmes'), b('ag-representations'), b('fin-recettes'), b('fin-resultat'), b('dem-relances'),
      b('dem-statuts'), b('dem-envois'), b('fin-mois', true), b('inst-interet'), b('inst-pieces'), b('ven-prevision'), b('ven-entonnoir'), b('asso-obligations'), b('ag-prochaines', true)] },
  { id: 'demarchage', titre: 'Démarchage', description: 'La vague en cours, les relances, les institutions les plus prometteuses.', modele: true, filtres: { periode: 'saison', emetteur: '' },
    blocs: [b('vague-taux'), b('dem-contactees'), b('dem-taux'), b('dem-programmes'), b('dem-relances'), b('vague-etapes'), b('dem-statuts'), b('dem-envois', true), b('vague-relancer', true), b('inst-top', true), b('inst-regions'), b('inst-types')] },
  { id: 'argent', titre: 'Finances', description: 'Recettes, dépenses, factures et financements.', modele: true, filtres: { periode: 'saison', emetteur: '' },
    blocs: [b('fin-recettes'), b('fin-depenses'), b('fin-resultat'), b('fin-encaisser'), b('app-dossiers'), b('fin-mois', true), b('fin-cat-recettes'), b('fin-cat-depenses'), b('fin-attente', true), b('app-echeances', true)] },
  { id: 'association', titre: 'Association', description: 'Pour le bureau et le CA : obligations, cotisations, réunions, comptes.', modele: true, filtres: { periode: 'annee', emetteur: '' },
    blocs: [b('asso-obligations'), b('asso-cotisations'), b('fin-recettes'), b('fin-resultat'), b('asso-echeances', true), b('fin-mois', true), b('asso-reunions', true), b('app-echeances', true)] },
];

export function calculer(ctx: Contexte, f: Filtres): Calcul {
  const tous = mouvements(ctx.operations, ctx.factures, ctx.facturation);
  return { ctx, f, p: periode(f.periode, ctx.aujourdhui), m: tous.filter((x) => !f.emetteur || x.emetteurId === f.emetteur) };
}

export function resultat(bloc: Bloc, c: Calcul): Resultat | null {
  const i = indicateur(bloc.indicateur);
  if (!i) return null;
  try { return i.calcul(c); } catch { return null; }
}

