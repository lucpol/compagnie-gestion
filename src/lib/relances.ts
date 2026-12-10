import {
  dansNJours, formatDate, maintenant, nouvelEchange, type BaseCompagnie, type Compagnie, type Contact, type Echange, type Institution,
  type Modele, type Opposition, type Piece, type Piste,
} from '../db';
import { genererCourrier, MODELES_PAR_DEFAUT } from './courrier';
import { peutSolliciter, peutSolliciterInstitution } from './rgpd';
import { estOuverte } from './ventes';

/**
 * Relances automatiques : une institution à qui l'on a écrit et qui n'a pas répondu depuis `delaiJours`
 * (ou dont la relance prévue est arrivée) reçoit un brouillon de relance, au ton de la situation.
 * Rien n'est stocké : la liste se recalcule à partir des échanges, des pistes et des reports.
 */

export interface ReglagesRelances {
  /** Jours sans réponse avant de proposer une relance. */
  delaiJours: number;
  /** Relances avant de proposer de clore (la dernière est un « dernier message »). */
  maxRelances: number;
}
export const RELANCES_DEFAUT: ReglagesRelances = { delaiJours: 10, maxRelances: 2 };
export const CLE_REGLAGES = 'relances';
/** Reports : { idInstitution: 'AAAA-MM-JJ' } (rien avant cette date). Dans la table reglages, donc partagé entre appareils. */
export const CLE_REPORTS = 'relances-reportees';

/** Statuts où l'on ne relance plus. */
const CLOS = ['Programmé', 'Refusé', 'En sommeil'];
/** Un échange de ce canal compte comme une réponse, quel que soit son sens. */
const CANAUX_REPONSE = ['Rendez-vous', 'Salon / festival'];

export interface RelanceAuto {
  institution: Institution;
  contact?: Contact;
  piste?: Piste;
  /** Envois restés sans réponse, du plus ancien au plus récent. */
  serie: Echange[];
  premierEnvoi: string;
  dernierEnvoi: string;
  /** Date où la relance est due. */
  due: string;
  joursSansReponse: number;
  /** 1 = première relance, 2 = deuxième… ; au-delà de maxRelances : piste à clore. */
  rang: number;
  aClore: boolean;
  /** La date vient d'une relance prévue sur un échange (et pas du délai). */
  prevue: boolean;
  /** Modèle conseillé pour ce rang et cette situation. */
  modeleId?: number;
  ton: string;
  pieceTitre: string;
  email: string;
  /** Raison de ne pas écrire (RGPD), vide sinon. */
  bloque: string;
}

export interface SourcesRelances {
  echanges: Echange[];
  institutions: Institution[];
  contacts: Contact[];
  pistes: Piste[];
  pieces: Pick<Piece, 'id' | 'titre'>[];
  oppositions: Opposition[];
  reports: Record<string, string>;
}

const jours = (de: string, a: string) => Math.round((new Date(`${a}T12:00`).getTime() - new Date(`${de}T12:00`).getTime()) / 86_400_000);
const plus = (iso: string, n: number) => dansNJours(n, new Date(`${iso}T12:00:00`));
const ordre = (a: Echange, b: Echange) => a.date.localeCompare(b.date) || (a.id ?? 0) - (b.id ?? 0);
const estReponse = (e: Echange) => e.sens === 'reçu' || CANAUX_REPONSE.includes(e.canal);

/** Modèles à utiliser selon la situation : [première relance, dernier message], et le ton en clair. */
export function modelesPour(i: Institution, piste?: Piste): { ids: number[]; ton: string } {
  const tags = i.tags ?? [];
  if (tags.some((t) => t.startsWith('Vague 1'))) return { ids: [24, 25], ton: 'Vague 1 (départements) : teaser, puis proposition concrète' };
  if (tags.some((t) => t.startsWith('Vague 2'))) return { ids: [27, 28], ton: 'Vague 2 (établissements) : teaser, puis proposition concrète' };
  if (piste?.etape === 'Devis envoyé') return { ids: [51, 50], ton: 'Devis en attente : proposer d\'adapter, puis sortie propre' };
  if (piste && ['Intéressée', 'Option posée'].includes(piste.etape) || ['Intéressé', 'En discussion'].includes(i.statut)) {
    return { ids: [52, 50], ton: 'Intérêt déjà exprimé : demander période et public, puis sortie propre' };
  }
  return { ids: [2, 50], ton: 'Après envoi du dossier : relance courte, puis sortie propre' };
}

/** La pièce dont on parle : celle de la piste, sinon celle que l'étiquette ou la note d'intérêt désigne. */
export function pieceDe(i: Institution, piste: Piste | undefined, pieces: Pick<Piece, 'id' | 'titre'>[]): string {
  const p = pieces.find((x) => x.id === piste?.pieceId);
  if (p) return p.titre;
  if ((i.tags ?? []).some((t) => /moustiques/i.test(t))) return pieces.find((x) => /moustiques/i.test(x.titre))?.titre ?? '#Moustiques';
  return i.interet?.piece ?? '';
}

export function calculerRelances(s: SourcesRelances, auj: string, r: ReglagesRelances = RELANCES_DEFAUT): RelanceAuto[] {
  const parInstitution = new Map<number, Echange[]>();
  const instDeContact = new Map(s.contacts.map((c) => [c.id!, c.institutionId]));
  for (const e of s.echanges) {
    const id = e.institutionId ?? (e.contactId != null ? instDeContact.get(e.contactId) : undefined);
    if (id == null) continue;
    (parInstitution.get(id) ?? parInstitution.set(id, []).get(id)!).push(e);
  }
  const institutions = new Map(s.institutions.map((i) => [i.id!, i]));
  const res: RelanceAuto[] = [];

  for (const [id, liste] of parInstitution) {
    const i = institutions.get(id);
    if (!i || CLOS.includes(i.statut)) continue;
    if (s.reports[id] && s.reports[id] > auj) continue;
    liste.sort(ordre);
    let k = liste.length - 1;
    while (k >= 0 && !estReponse(liste[k])) k--;
    const serie = liste.slice(k + 1).filter((e) => e.sens === 'envoyé');
    if (!serie.length) continue;

    const pistes = s.pistes.filter((p) => p.institutionId === id);
    const ouvertes = pistes.filter(estOuverte);
    if (pistes.length && !ouvertes.length) continue;
    const piste = ouvertes.sort((a, b) => b.modifieLe.localeCompare(a.modifieLe))[0];
    // Une prochaine étape datée plus tard sur la piste : on la laisse faire.
    if (piste?.prochaineActionLe && piste.prochaineActionLe > auj) continue;

    const dernier = serie.at(-1)!;
    const prevue = !!dernier.relanceLe && !dernier.relanceFaite;
    const due = prevue ? dernier.relanceLe : plus(dernier.date, r.delaiJours);
    if (due > auj) continue;

    const rang = serie.length;
    const aClore = rang > r.maxRelances;
    const { ids, ton } = modelesPour(i, piste);
    const modeleId = aClore ? undefined : ids[Math.min(rang, ids.length) - 1];

    const siens = s.contacts.filter((c) => c.institutionId === id);
    const contact = siens.find((c) => c.id === piste?.contactId)
      ?? siens.find((c) => c.id === [...serie].reverse().find((e) => e.contactId)?.contactId)
      ?? siens.find((c) => c.email);
    const email = contact?.email || i.email || '';
    const v = contact?.email ? peutSolliciter(contact, i, s.oppositions) : peutSolliciterInstitution(i, s.oppositions);

    res.push({
      institution: i, contact, piste, serie, premierEnvoi: serie[0].date, dernierEnvoi: dernier.date, due,
      joursSansReponse: jours(dernier.date, auj), rang, aClore, prevue, modeleId, ton,
      pieceTitre: pieceDe(i, piste, s.pieces), email, bloque: v.ok ? '' : v.raison ?? 'à ne pas solliciter',
    });
  }
  // Les plus en retard d'abord ; les pistes à clore à la fin.
  return res.sort((a, b) => Number(a.aClore) - Number(b.aClore) || a.due.localeCompare(b.due) || a.institution.nom.localeCompare(b.institution.nom));
}

/** Le brouillon de la relance : modèle rempli, titre de la pièce, date et objet du premier envoi repris. */
export function preparerRelance(rel: RelanceAuto, modeles: Modele[], compagnie: Compagnie): { objet: string; corps: string; modele?: Modele } {
  const modele = modeles.find((m) => m.id === rel.modeleId) ?? MODELES_PAR_DEFAUT.find((m) => m.id === rel.modeleId);
  if (!modele) return { objet: '', corps: '' };
  const g = genererCourrier(modele, { compagnie, contact: rel.contact, institution: rel.institution });
  const premier = rel.serie[0];
  const objetPremier = premier.objet.replace(/^(re|tr|fwd?)\s*:\s*/i, '').trim();
  const fin = (t: string) => {
    let x = t.replace(/\[date de l'envoi\]/g, formatDate(premier.date));
    if (objetPremier) x = x.replace(/\[objet du premier mail\]/g, objetPremier);
    if (rel.pieceTitre) x = x.replace(/\[titre du spectacle\]|\[titre\]/g, rel.pieceTitre);
    return x;
  };
  return { objet: fin(g.objet), corps: fin(g.corps), modele };
}

/** Charge tout ce qu'il faut depuis la base (seulement les fiches concernées par un envoi). */
export async function chargerRelances(base: BaseCompagnie, auj: string): Promise<RelanceAuto[]> {
  const echanges = await base.echanges.toArray();
  const idsInst = new Set<number>();
  const idsContacts = new Set<number>();
  for (const e of echanges) { if (e.institutionId != null) idsInst.add(e.institutionId); if (e.contactId != null) idsContacts.add(e.contactId); }
  const contactsDirects = (await base.contacts.bulkGet([...idsContacts])).filter((c): c is Contact => !!c);
  for (const c of contactsDirects) if (c.institutionId != null) idsInst.add(c.institutionId);
  const institutions = (await base.institutions.bulkGet([...idsInst])).filter((i): i is Institution => !!i);
  const contacts = await base.contacts.where('institutionId').anyOf([...idsInst]).toArray();
  const [pistes, pieces, oppositions, reg, rep] = await Promise.all([
    base.pistes.toArray(), base.pieces.toArray(), base.oppositions.toArray(), base.reglages.get(CLE_REGLAGES), base.reglages.get(CLE_REPORTS),
  ]);
  return calculerRelances({
    echanges, institutions, contacts: [...new Map([...contacts, ...contactsDirects].map((c) => [c.id, c])).values()], pistes, pieces, oppositions,
    reports: (rep?.valeur as Record<string, string>) ?? {},
  }, auj, { ...RELANCES_DEFAUT, ...((reg?.valeur as Partial<ReglagesRelances>) ?? {}) });
}

/** Note la relance comme envoyée : nouvel échange, rappels précédents soldés, statut et piste mis à jour. */
export async function noterRelanceEnvoyee(base: BaseCompagnie, rel: RelanceAuto, objet: string, auj: string, courrierId?: number, r: ReglagesRelances = RELANCES_DEFAUT) {
  const i = rel.institution;
  const derniere = rel.rang >= r.maxRelances;
  await base.transaction('rw', [base.echanges, base.institutions, base.pistes], async () => {
    const ouverts = await base.echanges.where('institutionId').equals(i.id!).filter((e) => !!e.relanceLe && !e.relanceFaite).toArray();
    for (const e of ouverts) await base.echanges.update(e.id!, { relanceFaite: true });
    await base.echanges.add(nouvelEchange({
      date: auj, canal: 'E-mail', sens: 'envoyé', institutionId: i.id, contactId: rel.contact?.id, objet,
      resume: `Relance ${rel.rang}${derniere ? ' (dernier message)' : ''}`, courrierId,
      prochaineAction: derniere ? '' : 'Relancer si pas de réponse', relanceLe: derniere ? '' : dansNJours(r.delaiJours, new Date(`${auj}T12:00:00`)),
    }));
    if (i.statut === 'À contacter') await base.institutions.update(i.id!, { statut: 'Contacté', modifieLe: maintenant() });
    if (rel.piste?.id) {
      await base.pistes.update(rel.piste.id, {
        prochaineAction: derniere ? 'Sans réponse après le dernier message : clore ?' : `Relance ${rel.rang + 1} si pas de réponse`,
        prochaineActionLe: derniere ? '' : dansNJours(r.delaiJours, new Date(`${auj}T12:00:00`)), modifieLe: maintenant(),
      });
    }
  });
}

/** Ne plus proposer de relance à cette institution avant `jusquAu`. */
export async function reporter(base: BaseCompagnie, institutionId: number, jusquAu: string) {
  const r = await base.reglages.get(CLE_REPORTS);
  const v = { ...((r?.valeur as Record<string, string>) ?? {}), [institutionId]: jusquAu };
  await base.reglages.put({ cle: CLE_REPORTS, valeur: v });
}

/** Clôt une piste restée sans réponse : la piste passe « en veille », l'institution « En sommeil ». */
export async function clore(base: BaseCompagnie, rel: RelanceAuto) {
  await base.transaction('rw', [base.echanges, base.institutions, base.pistes], async () => {
    const ouverts = await base.echanges.where('institutionId').equals(rel.institution.id!).filter((e) => !!e.relanceLe && !e.relanceFaite).toArray();
    for (const e of ouverts) await base.echanges.update(e.id!, { relanceFaite: true });
    if (rel.piste?.id) await base.pistes.update(rel.piste.id, { etape: 'Perdue ou en veille', raisonPerte: `Sans réponse après ${rel.serie.length} envois`, prochaineAction: '', prochaineActionLe: '', modifieLe: maintenant() });
    await base.institutions.update(rel.institution.id!, { statut: 'En sommeil', modifieLe: maintenant() });
  });
}
