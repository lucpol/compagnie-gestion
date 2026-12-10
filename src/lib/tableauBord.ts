import type { Appel, Demande, Echange, Evenement, Facture, Institution, Obligation, Piece, Piste } from '../db';
import { enRetard as actionEnRetard, estOuverte as actionOuverte, PRIORITES, roleDe, type Action } from './actions';
import { enRetard as factureEnRetard, syntheseAnnee, totaux } from './facturation';
import { aTraiter, chance, estOuverte as pisteOuverte, OBJECTIFS_MOIS, OBJECTIFS_PIECES, prevision, SIGNEES, moisSuivants } from './ventes';

/**
 * Tableau de bord de Benjamin : une seule page à lire le lundi matin.
 * Tout est calculé à partir des données de l'outil (rien n'est stocké en plus) :
 * dates signées, chiffre prévu, ce qui attend sa décision, les 5 actions de la semaine.
 */

export interface SourcesTableau {
  pistes: Piste[];
  evenements: Evenement[];
  actions: Action[];
  demandes: Demande[];
  factures: Facture[];
  institutions: Pick<Institution, 'id' | 'nom' | 'ville'>[];
  pieces: Pick<Piece, 'id' | 'titre'>[];
}

const ajouterJours = (iso: string, n: number) => {
  const [a, m, j] = iso.split('-').map(Number);
  const d = new Date(a, m - 1, j + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Lundi et dimanche de la semaine du jour donné. */
export function semaine(auj: string): { lundi: string; dimanche: string } {
  const [a, m, j] = auj.split('-').map(Number);
  const jour = (new Date(a, m - 1, j).getDay() + 6) % 7; // 0 = lundi
  const lundi = ajouterJours(auj, -jour);
  return { lundi, dimanche: ajouterJours(lundi, 6) };
}

export const montantPiste = (p: Pick<Piste, 'montant'>) => (typeof p.montant === 'number' ? p.montant : Number(String(p.montant).replace(/[^\d.]/g, '')) || 0);

/** Saison de spectacle (septembre à août) qui contient le jour donné : « 2026-09 » à « 2027-08 ». */
export function saison(auj: string): { debut: string; fin: string; libelle: string } {
  const a = Number(auj.slice(0, 4)), m = Number(auj.slice(5, 7));
  const d = m >= 9 ? a : a - 1;
  return { debut: `${d}-09`, fin: `${d + 1}-08`, libelle: `${d}-${String(d + 1).slice(2)}` };
}

export interface DateSignee {
  piste: Piste;
  institution: string;
  piece: string;
  /** Mois joué (« AAAA-MM ») ou vide. */
  mois: string;
  jouee: boolean;
}

/** Dates signées (contrat signé ou jouées) : les prochaines d'abord, puis les dernières jouées. */
export function datesSignees(s: Pick<SourcesTableau, 'pistes' | 'institutions' | 'pieces'>, auj: string) {
  const moisCourant = auj.slice(0, 7);
  const nomInst = (id?: number) => s.institutions.find((i) => i.id === id)?.nom ?? 'Lieu non précisé';
  const titre = (id?: number) => s.pieces.find((p) => p.id === id)?.titre ?? '';
  const signees: DateSignee[] = s.pistes.filter((p) => SIGNEES.includes(p.etape)).map((p) => ({
    piste: p, institution: nomInst(p.institutionId), piece: titre(p.pieceId), mois: p.moisVise, jouee: p.etape === 'Jouée' || (!!p.moisVise && p.moisVise < moisCourant),
  }));
  const aVenir = signees.filter((d) => !d.jouee).sort((a, b) => (a.mois || '9').localeCompare(b.mois || '9'));
  const s_ = saison(auj);
  const dansSaison = signees.filter((d) => d.mois >= s_.debut && d.mois <= s_.fin);
  const objectifSaison = Object.entries(OBJECTIFS_MOIS).filter(([m]) => m >= s_.debut && m <= s_.fin).reduce((t, [, o]) => t + o.signees, 0);
  const signeesSemaine = signees.filter((d) => d.piste.signeeLe && d.piste.signeeLe >= semaine(auj).lundi && d.piste.signeeLe <= auj);
  return {
    aVenir,
    nbDates: signees.reduce((t, d) => t + d.piste.nbDates, 0),
    nbAVenir: aVenir.reduce((t, d) => t + d.piste.nbDates, 0),
    saison: s_.libelle,
    nbSaison: dansSaison.reduce((t, d) => t + d.piste.nbDates, 0),
    objectifSaison,
    objectifTotal: OBJECTIFS_PIECES.reduce((t, o) => t + Object.values(o.parMarche).reduce((x, y) => x + y, 0), 0),
    signeesSemaine,
  };
}

/** Le chiffre : montant signé, montant probable des pistes ouvertes (pondéré par la chance de signer), factures de l'année. */
export function chiffrePrevu(pistes: Piste[], factures: Facture[], auj: string, assujetti: boolean | ((f: Facture) => boolean) = false) {
  const signe = pistes.filter((p) => SIGNEES.includes(p.etape)).reduce((t, p) => t + montantPiste(p), 0);
  const ouvertes = pistes.filter(pisteOuverte);
  const pondere = Math.round(ouvertes.reduce((t, p) => t + montantPiste(p) * chance(p.etape), 0));
  const enJeu = ouvertes.filter((p) => chance(p.etape) > 0).reduce((t, p) => t + montantPiste(p), 0);
  const trois = prevision(pistes, moisSuivants(auj.slice(0, 7), 3));
  const annee = syntheseAnnee(factures, auj.slice(0, 4), assujetti, auj);
  return { signe, pondere, enJeu, prevu: signe + pondere, troisMois: trois, annee };
}

export interface Decision {
  cle: string;
  genre: 'action' | 'option' | 'demande' | 'devis';
  titre: string;
  detail: string;
  lien: string;
  /** Date limite éventuelle (AAAA-MM-JJ). */
  avant: string;
  urgente: boolean;
}

/**
 * Ce qui attend Benjamin : ses actions ouvertes (rôle PDG, dont les décisions à prendre),
 * les options posées qui arrivent à échéance, les demandes du site non traitées, les devis acceptés à facturer.
 */
export function decisionsEnAttente(s: Pick<SourcesTableau, 'actions' | 'pistes' | 'demandes' | 'factures' | 'institutions'>, auj: string): Decision[] {
  const res: Decision[] = [];
  const nomInst = (id?: number) => s.institutions.find((i) => i.id === id)?.nom ?? '';
  const dans7 = ajouterJours(auj, 7);
  for (const a of s.actions.filter((x) => x.role === 'pdg' && actionOuverte(x))) {
    res.push({
      cle: `action:${a.id}`, genre: 'action', titre: a.titre,
      detail: [a.etat, a.origine].filter(Boolean).join(' · '), lien: `/actions/${a.id}`, avant: a.echeance,
      urgente: actionEnRetard(a, auj) || (!!a.echeance && a.echeance <= dans7) || a.priorite === 'Haute',
    });
  }
  for (const p of aTraiter(s.pistes, auj).optionsProches) {
    res.push({
      cle: `option:${p.id}`, genre: 'option', titre: `Confirmer ou lever l'option : ${nomInst(p.institutionId) || 'piste'}`,
      detail: [`${p.nbDates} date${p.nbDates > 1 ? 's' : ''}`, p.moisVise && `mois visé ${p.moisVise}`, p.prochaineAction].filter(Boolean).join(' · '),
      lien: `/ventes/${p.id}`, avant: p.echeanceOption, urgente: p.echeanceOption <= dans7,
    });
  }
  const nouvelles = s.demandes.filter((d) => d.statut === 'Nouvelle');
  if (nouvelles.length) {
    res.push({
      cle: 'demandes', genre: 'demande', titre: `${nouvelles.length} demande${nouvelles.length > 1 ? 's' : ''} du site à traiter`,
      detail: nouvelles.slice(0, 3).map((d) => d.structure || d.nom).filter(Boolean).join(', '), lien: '/demandes', avant: '', urgente: true,
    });
  }
  const factureesDepuis = new Set(s.factures.filter((f) => f.type === 'facture' && f.origineId != null).map((f) => f.origineId));
  for (const d of s.factures.filter((f) => f.type === 'devis' && f.statut === 'Accepté' && !factureesDepuis.has(f.id))) {
    res.push({
      cle: `devis:${d.id}`, genre: 'devis', titre: `Devis accepté à facturer : ${d.numero || d.objet}`,
      detail: [d.client.split('\n')[0], d.objet].filter(Boolean).join(' · '), lien: `/factures/${d.id}`, avant: '', urgente: false,
    });
  }
  return res.sort((a, b) => Number(b.urgente) - Number(a.urgente) || (a.avant || '9').localeCompare(b.avant || '9'));
}

/** Note de priorité d'une action pour la semaine : retard, échéance proche, priorité, déjà commencée. */
function note(a: Action, auj: string, dimanche: string): number {
  let n = 0;
  if (actionEnRetard(a, auj)) n += 100;
  else if (a.echeance && a.echeance <= dimanche) n += 60;
  else if (a.echeance && a.echeance <= ajouterJours(auj, 21)) n += 25;
  n += [30, 10, 0][PRIORITES.indexOf(a.priorite)] ?? 0;
  if (a.etat === 'En cours') n += 15;
  if (a.etat === 'En suspens') n -= 20;
  return n;
}

/** Les 5 actions de l'équipe à pousser cette semaine (hors celles de Benjamin, déjà dans « ce qui vous attend »). */
export function actionsDeLaSemaine(actions: Action[], auj: string, combien = 5): Action[] {
  const { dimanche } = semaine(auj);
  return actions.filter((a) => actionOuverte(a) && a.role !== 'pdg')
    .map((a) => ({ a, n: note(a, auj, dimanche) }))
    .sort((x, y) => y.n - x.n || (x.a.echeance || '9').localeCompare(y.a.echeance || '9') || x.a.titre.localeCompare(y.a.titre))
    .slice(0, combien).map((x) => x.a);
}

export const pourquoiPrioritaire = (a: Action, auj: string) => {
  const { dimanche } = semaine(auj);
  if (actionEnRetard(a, auj)) return 'en retard';
  if (a.echeance && a.echeance <= dimanche) return 'pour cette semaine';
  if (a.priorite === 'Haute') return 'priorité haute';
  if (a.etat === 'En cours') return 'en cours';
  return roleDe(a.role).court;
};

// ---------------------------------------------------------------------------
// Bilan mensuel
// ---------------------------------------------------------------------------

export interface SourcesBilan extends SourcesTableau {
  echanges: Echange[];
  appels: Appel[];
  obligations: Obligation[];
  /** Nombre de relances prêtes (page Relances), si connu. */
  relancesPretes?: number;
}

const finDeMois = (mois: string) => {
  const [a, m] = mois.split('-').map(Number);
  return ajouterJours(`${mois}-01`, new Date(a, m, 0).getDate() - 1);
};

export const nomMois = (mois: string) => {
  const [a, m] = mois.split('-').map(Number);
  return new Date(a, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
};

export interface LigneBilan { texte: string; detail?: string }

/** Le bilan d'un mois (« AAAA-MM ») : ce qui a avancé, ce qui bloque, les chiffres, ce qui vient. */
export function bilanMensuel(s: SourcesBilan, mois: string, auj: string, assujetti: boolean | ((f: Facture) => boolean) = false) {
  const debut = `${mois}-01`, fin = finDeMois(mois);
  // Le jour où l'on regarde l'état : la fin du mois, ou aujourd'hui si le mois est en cours.
  const jour = fin < auj ? fin : auj;
  const dans = (d?: string) => !!d && d.slice(0, 10) >= debut && d.slice(0, 10) <= fin;
  const nomInst = (id?: number) => s.institutions.find((i) => i.id === id)?.nom ?? '';
  const titre = (id?: number) => s.pieces.find((p) => p.id === id)?.titre ?? '';
  const estAssujetti = typeof assujetti === 'function' ? assujetti : () => assujetti;
  const ttc = (f: Facture) => totaux(f.lignes, estAssujetti(f)).ttc;

  // Ce qui a avancé
  const completees = s.actions.filter((a) => a.journal.some((j) => j.type === 'etat' && j.a === 'Complétée' && dans(j.date)) || (a.etat === 'Complétée' && !a.journal.some((j) => j.a === 'Complétée') && dans(a.modifieLe)));
  const signees = s.pistes.filter((p) => SIGNEES.includes(p.etape) && dans(p.signeeLe));
  const representations = s.evenements.filter((e) => e.type === 'Représentation' && dans(e.debut));
  const payees = s.factures.filter((f) => f.type === 'facture' && dans(f.payeeLe));
  const emises = s.factures.filter((f) => f.numero && f.type === 'facture' && f.statut !== 'Annulée' && dans(f.date));
  const devis = s.factures.filter((f) => f.numero && f.type === 'devis' && dans(f.date));
  const envoyes = s.echanges.filter((e) => e.sens === 'envoyé' && dans(e.date));
  const recus = s.echanges.filter((e) => e.sens === 'reçu' && dans(e.date));
  const lieuxEcrits = new Set(envoyes.map((e) => e.institutionId).filter((x) => x != null));
  const lieuxRepondu = new Set(recus.map((e) => e.institutionId).filter((x) => x != null));
  const demandes = s.demandes.filter((d) => dans(d.date));
  const deposes = s.appels.filter((a) => ['Déposé', 'Accepté'].includes(a.statut) && dans(a.dateLimite));

  const avance: LigneBilan[] = [
    ...signees.map((p) => ({ texte: `Signé : ${nomInst(p.institutionId) || 'lieu à préciser'}`, detail: [titre(p.pieceId), `${p.nbDates} date${p.nbDates > 1 ? 's' : ''}`, montantPiste(p) ? `${montantPiste(p).toLocaleString('fr-FR')} €` : ''].filter(Boolean).join(' · ') })),
    ...representations.map((e) => ({ texte: `Joué : ${e.titre}`, detail: [e.lieu || nomInst(e.institutionId), titre(e.pieceId)].filter(Boolean).join(' · ') })),
    ...completees.map((a) => ({ texte: a.titre, detail: `Action terminée · ${roleDe(a.role).court}` })),
    ...deposes.map((a) => ({ texte: `Dossier de financement : ${a.titre}`, detail: [a.organisme, a.statut].filter(Boolean).join(' · ') })),
  ];

  // Ce qui bloque (à la fin du mois, ou aujourd'hui)
  const ouvertes = s.actions.filter(actionOuverte);
  const retard = ouvertes.filter((a) => actionEnRetard(a, jour));
  const suspens = ouvertes.filter((a) => a.etat === 'En suspens');
  const pistesAT = aTraiter(s.pistes, jour);
  const facturesRetard = s.factures.filter((f) => factureEnRetard(f, jour));
  const obligations = s.obligations.filter((o) => o.echeance && o.echeance < jour && !(o.periodiciteMois === 0 && o.faiteLe));
  const bloque: LigneBilan[] = [
    ...retard.map((a) => ({ texte: a.titre, detail: `En retard depuis le ${dateCourte(a.echeance)} · ${roleDe(a.role).court}` })),
    ...suspens.filter((a) => !retard.includes(a)).map((a) => ({ texte: a.titre, detail: `En suspens · ${roleDe(a.role).court}` })),
    ...pistesAT.enRetard.map((p) => ({ texte: `Piste à relancer : ${nomInst(p.institutionId) || 'sans lieu'}`, detail: `${p.prochaineAction || 'Prochaine action'} prévue le ${dateCourte(p.prochaineActionLe)}` })),
    ...facturesRetard.map((f) => ({ texte: `Facture impayée : ${f.numero}`, detail: `${ttc(f).toLocaleString('fr-FR')} € · échéance du ${dateCourte(f.echeance)}` })),
    ...obligations.map((o) => ({ texte: `Association : ${o.titre}`, detail: `Échéance dépassée (${dateCourte(o.echeance)})` })),
  ];
  if (pistesAT.sansAction.length) bloque.push({ texte: `${pistesAT.sansAction.length} piste${pistesAT.sansAction.length > 1 ? 's' : ''} sans prochaine action`, detail: 'Page Ventes' });
  if (s.relancesPretes) bloque.push({ texte: `${s.relancesPretes} relance${s.relancesPretes > 1 ? 's' : ''} prête${s.relancesPretes > 1 ? 's' : ''} à envoyer`, detail: 'Page Relances' });

  // Les chiffres du mois
  const o = OBJECTIFS_MOIS[mois];
  const datesSigneesMois = signees.reduce((t, p) => t + p.nbDates, 0);
  const chiffres = {
    datesSignees: datesSigneesMois,
    objectifSignees: o?.signees ?? null,
    montantSigne: signees.reduce((t, p) => t + montantPiste(p), 0),
    representations: representations.length,
    objectifJouees: o?.jouees ?? null,
    facture: Math.round(emises.reduce((t, f) => t + ttc(f), 0) * 100) / 100,
    encaisse: Math.round(payees.reduce((t, f) => t + ttc(f), 0) * 100) / 100,
    devis: devis.length,
    envoyes: envoyes.length,
    recus: recus.length,
    lieuxEcrits: lieuxEcrits.size,
    lieuxRepondu: [...lieuxRepondu].filter((x) => lieuxEcrits.has(x)).length,
    demandes: demandes.length,
    actionsTerminees: completees.length,
    actionsCreees: s.actions.filter((a) => dans(a.creeLe)).length,
    actionsOuvertes: ouvertes.length,
    pistesOuvertes: s.pistes.filter(pisteOuverte).length,
  };

  // Ce qui vient : les trois mois suivants (prévision pondérée) et les échéances du mois suivant.
  const suivant = moisSuivants(mois, 2)[1];
  const prev = prevision(s.pistes, moisSuivants(suivant, 3));
  const echeances: LigneBilan[] = [
    ...s.evenements.filter((e) => e.type === 'Représentation' && e.debut.startsWith(suivant)).map((e) => ({ texte: `${dateCourte(e.debut)} : ${e.titre}`, detail: e.lieu })),
    ...s.appels.filter((a) => a.dateLimite.startsWith(suivant) && !['Déposé', 'Accepté', 'Refusé', 'Abandonné'].includes(a.statut)).map((a) => ({ texte: `${dateCourte(a.dateLimite)} : date limite ${a.titre}`, detail: a.organisme })),
    ...ouvertes.filter((a) => a.echeance.startsWith(suivant)).map((a) => ({ texte: `${dateCourte(a.echeance)} : ${a.titre}`, detail: roleDe(a.role).court })),
  ].sort((a, b) => a.texte.localeCompare(b.texte));

  return { mois, libelle: nomMois(mois), jour, enCours: fin >= auj, avance, bloque, chiffres, prevision: prev, suivant, echeances };
}
export type Bilan = ReturnType<typeof bilanMensuel>;

function dateCourte(iso: string) {
  if (!iso) return '';
  const [a, m, j] = iso.slice(0, 10).split('-').map(Number);
  return new Date(a, m - 1, j).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
