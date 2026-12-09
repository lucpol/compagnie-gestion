import { dansNJours, nouvelEchange, maintenant, type BaseCompagnie, type Contact, type Echange, type Institution, type Liste, type Statut } from '../db';

/** Délais des relances après le premier envoi : J+7, puis J+21. */
export const RELANCES = [7, 21] as const;

export type Etape = 'à envoyer' | 'envoyé' | 'relance 1' | 'relance 2' | 'sans réponse' | 'répondu';
export const ETAPES: Etape[] = ['à envoyer', 'envoyé', 'relance 1', 'relance 2', 'sans réponse', 'répondu'];

export interface SuiviInstitution {
  institution: Institution;
  premierEnvoi?: string;
  /** Envois après le premier (relances faites). */
  relancesFaites: number;
  dernierEnvoi?: string;
  reponse?: Echange;
  etape: Etape;
  /** Date à laquelle la prochaine relance est due (vide si aucune). */
  relanceDue: string;
  enRetard: boolean;
}

const plusJours = (iso: string, n: number) => dansNJours(n, new Date(`${iso}T12:00:00`));
const REPONDU: Statut[] = ['En discussion', 'Intéressé', 'Programmé', 'Refusé'];

/** Institutions d'une vague : celles de la liste et celles des contacts de la liste. */
export function institutionsDeListe(liste: Liste, institutions: Institution[], contacts: Contact[]): Institution[] {
  const ids = new Set(liste.institutionIds);
  for (const c of contacts) if (c.institutionId != null && liste.contactIds.includes(c.id!)) ids.add(c.institutionId);
  return institutions.filter((i) => ids.has(i.id!));
}

/**
 * Où en est une institution dans la vague : premier envoi à partir de `depuis` (début de la vague),
 * réponse = un échange reçu après le premier envoi ou un statut qui montre qu'elle a répondu.
 */
export function suivre(i: Institution, echanges: Echange[], aujourdhui: string, depuis = ''): SuiviInstitution {
  const siens = echanges.filter((e) => e.institutionId === i.id && e.date >= depuis).sort((a, b) => a.date.localeCompare(b.date));
  const envois = siens.filter((e) => e.sens === 'envoyé');
  const premierEnvoi = envois[0]?.date;
  const reponse = premierEnvoi ? siens.find((e) => e.sens === 'reçu' && e.date >= premierEnvoi) : undefined;
  const relancesFaites = Math.max(0, envois.length - 1);
  const base = { institution: i, premierEnvoi, relancesFaites, dernierEnvoi: envois.at(-1)?.date, reponse, relanceDue: '', enRetard: false };
  if (!premierEnvoi) return { ...base, etape: 'à envoyer' };
  if (reponse || REPONDU.includes(i.statut)) return { ...base, etape: 'répondu' };
  if (relancesFaites >= RELANCES.length) return { ...base, etape: 'sans réponse' };
  const due = plusJours(premierEnvoi, RELANCES[relancesFaites]);
  if (due > aujourdhui) return { ...base, etape: 'envoyé', relanceDue: due };
  return { ...base, etape: relancesFaites === 0 ? 'relance 1' : 'relance 2', relanceDue: due, enRetard: due < aujourdhui };
}

export interface BilanVague {
  destinataires: number;
  envoyes: number;
  reponses: number;
  tauxReponse: number | null;
  interesses: number;
  programmes: number;
  refus: number;
  relancesAFaire: number;
  parEtape: { libelle: Etape; valeur: number }[];
}

export function bilan(suivis: SuiviInstitution[]): BilanVague {
  const envoyes = suivis.filter((s) => s.premierEnvoi).length;
  const reponses = suivis.filter((s) => s.etape === 'répondu').length;
  return {
    destinataires: suivis.length, envoyes, reponses,
    tauxReponse: envoyes ? Math.round((reponses / envoyes) * 100) : null,
    interesses: suivis.filter((s) => s.institution.statut === 'Intéressé').length,
    programmes: suivis.filter((s) => s.institution.statut === 'Programmé').length,
    refus: suivis.filter((s) => s.institution.statut === 'Refusé').length,
    relancesAFaire: suivis.filter((s) => s.etape === 'relance 1' || s.etape === 'relance 2').length,
    parEtape: ETAPES.map((e) => ({ libelle: e, valeur: suivis.filter((s) => s.etape === e).length })),
  };
}

/** Note une relance : nouvel envoi, l'éventuel rappel précédent est soldé, le suivant est posé dans l'agenda. */
export async function noterRelance(base: BaseCompagnie, s: SuiviInstitution, aujourdhui: string, objet = '') {
  const n = s.relancesFaites + 1;
  const suivante = n < RELANCES.length && s.premierEnvoi ? plusJours(s.premierEnvoi, RELANCES[n]) : '';
  await base.transaction('rw', base.echanges, async () => {
    const ouverts = await base.echanges.where('institutionId').equals(s.institution.id!).filter((e) => !!e.relanceLe && !e.relanceFaite).toArray();
    for (const e of ouverts) await base.echanges.update(e.id!, { relanceFaite: true });
    await base.echanges.add(nouvelEchange({
      date: aujourdhui, canal: 'E-mail', sens: 'envoyé', institutionId: s.institution.id, objet: objet || `Relance ${n}`,
      resume: `Relance ${n} du démarchage`, prochaineAction: suivante ? `Relance ${n + 1} si pas de réponse` : '', relanceLe: suivante,
    }));
  });
}

/** Note une réponse : échange reçu, rappels soldés, statut mis à jour. */
export async function noterReponse(base: BaseCompagnie, s: SuiviInstitution, statut: Statut, resume: string, aujourdhui: string) {
  await base.transaction('rw', base.echanges, base.institutions, async () => {
    const ouverts = await base.echanges.where('institutionId').equals(s.institution.id!).filter((e) => !!e.relanceLe && !e.relanceFaite).toArray();
    for (const e of ouverts) await base.echanges.update(e.id!, { relanceFaite: true });
    await base.echanges.add(nouvelEchange({ date: aujourdhui, canal: 'E-mail', sens: 'reçu', institutionId: s.institution.id, objet: 'Réponse au démarchage', resume }));
    await base.institutions.update(s.institution.id!, { statut, modifieLe: maintenant() });
  });
}
