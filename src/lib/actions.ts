import type { Newsletter } from '../db';

/**
 * Suivi des actions de l'équipe Mauteurs, par rôle.
 * Une action vient d'une réunion d'équipe, d'une décision de Benjamin, de l'analyse de marché ou de la veille du vendredi.
 * Chaque changement d'état, chaque modification et chaque commentaire est daté dans le journal de l'action.
 */

export const ROLES = [
  { cle: 'pdg', label: 'Benjamin Oppert (PDG)', court: 'Benjamin', mots: ['benjamin', 'pdg', 'oppert'] },
  { cle: 'projet', label: 'Directeur de projet', court: 'Projet', mots: ['projet'] },
  { cle: 'marketing', label: 'Directeur marketing', court: 'Marketing', mots: ['marketing'] },
  { cle: 'diffusion', label: 'Directeur de la diffusion', court: 'Diffusion', mots: ['diffusion', 'ventes', 'vente', 'commercial'] },
  { cle: 'strategie', label: 'Directeur de la stratégie', court: 'Stratégie', mots: ['strategie'] },
  { cle: 'communication', label: 'Directeur de la communication', court: 'Communication', mots: ['communication', 'reseaux sociaux'] },
  { cle: 'design', label: 'Directeur du design', court: 'Design', mots: ['design', 'graphis'] },
  { cle: 'technique', label: 'Directeur technique et produit', court: 'Technique', mots: ['technique', 'produit', 'outil', 'site'] },
  { cle: 'creation', label: 'Directeur de création', court: 'Création', mots: ['creati', 'creation'] },
  { cle: 'copywriter', label: 'Copywriter', court: 'Textes', mots: ['copywriter', 'redact', 'textes'] },
  { cle: 'lobbyiste', label: 'Lobbyiste', court: 'Lobbyiste', mots: ['lobby', 'plaidoyer', 'affaires publiques'] },
  { cle: 'administration', label: 'Administrateur de production', court: 'Administration', mots: ['administra', 'production', 'subvention'] },
  { cle: 'presse', label: 'Attaché de presse', court: 'Presse', mots: ['presse', 'medias'] },
  { cle: 'publics', label: 'Responsable des publics et de la médiation', court: 'Publics', mots: ['publics', 'mediation', 'pedagog', 'atelier'] },
] as const;
export type Role = (typeof ROLES)[number]['cle'];

export const ETATS = ['À faire', 'En cours', 'En suspens', 'Complétée', 'Abandonnée'] as const;
export type EtatAction = (typeof ETATS)[number];
export const OUVERTS: readonly EtatAction[] = ['À faire', 'En cours', 'En suspens'];

export const SOURCES = ["Réunion d'équipe", 'Décision de Benjamin', 'Analyse de marché', 'Veille hebdo', 'Autre'] as const;
export type SourceAction = (typeof SOURCES)[number];

export const PRIORITES = ['Haute', 'Normale', 'Basse'] as const;
export type Priorite = (typeof PRIORITES)[number];

export interface EntreeJournal {
  /** Date et heure ISO. */
  date: string;
  type: 'creation' | 'etat' | 'modification' | 'commentaire';
  /** État avant et après, pour un changement d'état. */
  de?: EtatAction;
  a?: EtatAction;
  texte: string;
}

export interface Commentaire { id: string; date: string; texte: string }

export interface Action {
  id?: number;
  titre: string;
  details: string;
  role: Role;
  etat: EtatAction;
  source: SourceAction;
  /** D'où vient l'action en clair : « Réunion n° 1 du 9 déc. », « Veille du 11 déc. »… */
  origine: string;
  /** Clé d'import (actions pré-remplies, veille) : évite les doublons. */
  reference: string;
  echeance: string;
  priorite: Priorite;
  /** Cochée : Claude peut lancer le travail de cette action (lettre, dossier, recherche…) quand on le lui demande. */
  aConfierAClaude: boolean;
  /** Date ISO où la case a été cochée. */
  confieeLe: string;
  commentaires: Commentaire[];
  journal: EntreeJournal[];
  creeLe: string;
  modifieLe: string;
}

export const DEFAUTS_ACTION = {
  titre: '', details: '', role: 'projet', etat: 'À faire', source: 'Autre', origine: '', reference: '', echeance: '',
  priorite: 'Normale', aConfierAClaude: false, confieeLe: '', commentaires: [] as Commentaire[], journal: [] as EntreeJournal[], creeLe: '', modifieLe: '',
};

const idCourt = () => Math.random().toString(36).slice(2, 10);

export function nouvelleAction(p: Partial<Action> = {}, quand = new Date().toISOString()): Action {
  return {
    ...(DEFAUTS_ACTION as Omit<Action, 'id'>), commentaires: [], creeLe: quand, modifieLe: quand,
    journal: [{ date: quand, type: 'creation', a: p.etat ?? 'À faire', texte: `Action créée (${p.etat ?? 'À faire'})` }],
    ...p,
  };
}

export const roleDe = (cle: string) => ROLES.find((r) => r.cle === cle) ?? ROLES[1];
export const estOuverte = (a: Pick<Action, 'etat'>) => OUVERTS.includes(a.etat);
export const enRetard = (a: Pick<Action, 'etat' | 'echeance'>, auj: string) => estOuverte(a) && !!a.echeance && a.echeance < auj;

/** Passe l'action à un nouvel état et l'inscrit au journal (avec la note éventuelle). */
export function changerEtat(a: Action, etat: EtatAction, note = '', quand = new Date().toISOString()): Action {
  if (a.etat === etat) return a;
  const texte = `${a.etat} → ${etat}${note.trim() ? ` : ${note.trim()}` : ''}`;
  return { ...a, etat, modifieLe: quand, journal: [...a.journal, { date: quand, type: 'etat', de: a.etat, a: etat, texte }] };
}

export function ajouterCommentaire(a: Action, texte: string, quand = new Date().toISOString()): Action {
  const t = texte.trim();
  if (!t) return a;
  return {
    ...a, modifieLe: quand,
    commentaires: [...a.commentaires, { id: idCourt(), date: quand, texte: t }],
    journal: [...a.journal, { date: quand, type: 'commentaire', texte: `Commentaire : ${t.length > 80 ? `${t.slice(0, 80)}…` : t}` }],
  };
}

const DATE_ISO = /^\d{4}-\d{2}-\d{2}$/;
const formatCourt = (iso: string) => {
  const [a, m, j] = iso.split('-').map(Number);
  return new Date(a, m - 1, j).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
};

/** Coche ou décoche « À confier à Claude », avec une ligne au journal. */
export function confierAClaude(a: Action, oui: boolean, quand = new Date().toISOString()): Action {
  if (!!a.aConfierAClaude === oui) return a;
  return {
    ...a, aConfierAClaude: oui, confieeLe: oui ? quand : '', modifieLe: quand,
    journal: [...a.journal, { date: quand, type: 'modification', texte: oui ? 'À confier à Claude' : 'Retirée de « À confier à Claude »' }],
  };
}

const LIBELLES: Partial<Record<keyof Action, string>> = {
  titre: 'intitulé', details: 'détails', role: 'rôle', source: 'source', origine: 'origine', echeance: 'échéance', priorite: 'priorité',
};

/**
 * Enregistre une modification des champs (hors état et commentaires) : une ligne de journal qui dit ce qui a changé.
 * Le changement d'état passe par changerEtat, pour garder la trace « avant → après ».
 */
export function modifier(avant: Action, apres: Action, quand = new Date().toISOString()): Action {
  const changes: string[] = [];
  for (const [k, nom] of Object.entries(LIBELLES) as [keyof Action, string][]) {
    if (avant[k] === apres[k]) continue;
    if (k === 'role') changes.push(`rôle : ${roleDe(avant.role).court} → ${roleDe(apres.role).court}`);
    else if (k === 'echeance') changes.push(`échéance : ${apres.echeance && DATE_ISO.test(apres.echeance) ? formatCourt(apres.echeance) : 'aucune'}`);
    else if (k === 'priorite' || k === 'source') changes.push(`${nom} : ${String(apres[k])}`);
    else changes.push(nom);
  }
  let r: Action = { ...apres, etat: avant.etat, journal: avant.journal, commentaires: avant.commentaires, aConfierAClaude: avant.aConfierAClaude, confieeLe: avant.confieeLe };
  if (changes.length) r = { ...r, modifieLe: quand, journal: [...r.journal, { date: quand, type: 'modification', texte: `Modifié : ${changes.join(', ')}` }] };
  if (apres.etat !== avant.etat) r = changerEtat(r, apres.etat, '', quand);
  return r;
}

const normaliser = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Retrouve le rôle à partir d'un libellé libre (« Directeur marketing », « Diffusion / ventes », « Benjamin »…). */
export function roleDepuisTexte(texte: string): Role {
  const t = normaliser(texte);
  if (!t.trim()) return 'projet';
  const exact = ROLES.find((r) => normaliser(r.label) === t.trim() || normaliser(r.court) === t.trim() || r.cle === t.trim());
  if (exact) return exact.cle;
  // Plusieurs rôles cités (« Directeur marketing et copywriter ») : le premier nommé porte l'action.
  let meilleur: { cle: Role; pos: number } | null = null;
  for (const r of ROLES) {
    for (const m of r.mots) {
      const pos = t.indexOf(m);
      if (pos >= 0 && (!meilleur || pos < meilleur.pos)) meilleur = { cle: r.cle, pos };
    }
  }
  if (meilleur) return meilleur.cle;
  return 'projet';
}



/**
 * Les actions conseillées des numéros de la veille qui ne sont pas encore dans le suivi.
 * Identifiant fixe (numéro × 1000 + rang) : deux appareils qui importent le même numéro écrivent la même fiche.
 */
export function actionsDepuisVeille(numeros: Pick<Newsletter, 'id' | 'date' | 'actions'>[], dejaImportes: readonly number[], quand = new Date().toISOString()): { actions: Action[]; numeros: number[] } {
  const actions: Action[] = [];
  const faits: number[] = [];
  for (const n of numeros) {
    const num = n.id ?? Number(String(n.date).replaceAll('-', ''));
    if (!num || dejaImportes.includes(num)) continue;
    faits.push(num);
    (n.actions ?? []).slice(0, 200).forEach((x, k) => {
      if (!x?.action?.trim()) return;
      const details = [x.section && `Rubrique : ${x.section}`, x.echeance && !DATE_ISO.test(x.echeance) && `Échéance indiquée : ${x.echeance}`, x.responsable && `Responsable indiqué : ${x.responsable}`].filter(Boolean).join('\n');
      actions.push(nouvelleAction({
        id: num * 1000 + k,
        titre: x.action.trim().slice(0, 600),
        details,
        role: roleDepuisTexte(x.responsable ?? ''),
        source: 'Veille hebdo',
        origine: `Veille du ${DATE_ISO.test(n.date) ? formatCourt(n.date) : n.date}`,
        reference: `veille-${num}-${k}`,
        echeance: x.echeance && DATE_ISO.test(x.echeance) ? x.echeance : '',
      }, quand));
    });
  }
  return { actions, numeros: faits };
}

export interface ResumeRole { role: (typeof ROLES)[number]; aFaire: number; enCours: number; enSuspens: number; completees: number; retard: number; total: number }

export function resumeParRole(actions: Action[], auj: string): ResumeRole[] {
  return ROLES.map((role) => {
    const a = actions.filter((x) => x.role === role.cle);
    return {
      role, total: a.length,
      aFaire: a.filter((x) => x.etat === 'À faire').length,
      enCours: a.filter((x) => x.etat === 'En cours').length,
      enSuspens: a.filter((x) => x.etat === 'En suspens').length,
      completees: a.filter((x) => x.etat === 'Complétée').length,
      retard: a.filter((x) => enRetard(x, auj)).length,
    };
  });
}

/** Ordre d'affichage : par état (en cours d'abord), puis par échéance (sans échéance à la fin), puis priorité. */
export function trier(actions: Action[]): Action[] {
  const p = (x: Action) => PRIORITES.indexOf(x.priorite);
  const rangEtat = (x: Action) => ['En cours', 'À faire', 'En suspens', 'Complétée', 'Abandonnée'].indexOf(x.etat);
  return [...actions].sort((a, b) => rangEtat(a) - rangEtat(b) || (a.echeance || '9').localeCompare(b.echeance || '9') || p(a) - p(b) || a.titre.localeCompare(b.titre));
}
