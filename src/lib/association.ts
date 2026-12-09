import type { Membre, Obligation, Reunion } from '../db';

/**
 * Obligations proposées pour une association loi 1901 titulaire de la licence d'entrepreneur de spectacles.
 * Repères vérifiés sur les sources officielles le 9 décembre 2026 ; ce ne sont pas des conseils juridiques :
 * les cas particuliers se vérifient auprès de la préfecture, de la DRAC ou d'un expert-comptable.
 * `quand` donne la première échéance : « MM-JJ » (prochaine occurrence de ce jour), ou vide (date à saisir).
 */
export interface ModeleObligation { modele: string; titre: string; domaine: string; periodiciteMois: number; quand: string; detail: string; source: string }

export const DOMAINES_OBLIGATION = ['Vie associative', 'Licence et spectacle', 'Argent et financeurs', 'Social et droits', 'Assurances', 'Autre'] as const;

export const MODELES_OBLIGATIONS: ModeleObligation[] = [
  { modele: 'ag-annuelle', titre: 'Assemblée générale annuelle', domaine: 'Vie associative', periodiciteMois: 12, quand: '06-30',
    detail: 'Approuver les comptes de l\'exercice, le rapport moral et le rapport d\'activité, voter le budget, renouveler les instances si les statuts le prévoient. La loi de 1901 n\'impose pas d\'AG : ce sont les statuts qui fixent sa fréquence, le délai et la forme de la convocation et le quorum. Vérifier les statuts de Mauteurs.',
    source: 'Statuts de l\'association ; service-public.gouv.fr (F34728)' },
  { modele: 'comptes', titre: 'Arrêter les comptes de l\'exercice', domaine: 'Argent et financeurs', periodiciteMois: 12, quand: '03-31',
    detail: 'Clôturer l\'exercice (au 31 décembre par défaut, à adapter aux statuts) : journal pointé, bilan et compte de résultat, rapport financier du trésorier, à présenter à l\'AG. L\'onglet « Comptes et budgets » fournit le journal et l\'export Excel.',
    source: 'Statuts ; exigences des financeurs' },
  { modele: 'rapport-activite', titre: 'Rapport d\'activité de l\'année', domaine: 'Vie associative', periodiciteMois: 12, quand: '04-30',
    detail: 'Dates jouées, publics, actions culturelles, partenaires. Sert à l\'AG, aux financeurs et aux dossiers de subvention. Les tableaux de bord (PDF) peuvent servir de base.',
    source: 'Usage ; dossiers de subvention' },
  { modele: 'crf-subventions', titre: 'Comptes rendus financiers des subventions', domaine: 'Argent et financeurs', periodiciteMois: 12, quand: '06-30',
    detail: 'Pour chaque subvention affectée à une action : envoyer au financeur un compte rendu financier dans les 6 mois qui suivent la fin de l\'exercice pour lequel elle a été accordée. Au-delà de 23 000 €, une convention avec le financeur est obligatoire.',
    source: 'service-public.gouv.fr (F3180) ; loi du 12 avril 2000, art. 10' },
  { modele: 'seuil-153k', titre: 'Vérifier le seuil des 153 000 € de subventions', domaine: 'Argent et financeurs', periodiciteMois: 12, quand: '01-31',
    detail: 'Si le total des subventions publiques en numéraire dépasse 153 000 € sur l\'année : comptes annuels (bilan, compte de résultat, annexe), nomination d\'un commissaire aux comptes et de son suppléant, publication des comptes au JOAFE dans les 3 mois suivant leur approbation.',
    source: 'service-public.gouv.fr (F3180) ; code de commerce, art. L612-4' },
  { modele: 'declaration-changements', titre: 'Déclarer les changements au greffe des associations', domaine: 'Vie associative', periodiciteMois: 0, quand: '',
    detail: 'Dans les 3 mois : changement de dirigeants (avec la liste à jour), de siège ou d\'adresse de gestion, modification des statuts, ouverture ou fermeture d\'un établissement, achat ou vente de locaux. Joindre une copie de la délibération. Déclaration en ligne possible. Amende jusqu\'à 1 500 € en cas d\'oubli. Penser aussi à l\'Insee (Sirene) pour un changement de nom, d\'objet ou d\'adresse.',
    source: 'service-public.gouv.fr (F34797, F34728) ; loi du 1er juillet 1901, art. 5' },
  { modele: 'registre', titre: 'Mettre à jour le registre des délibérations', domaine: 'Vie associative', periodiciteMois: 12, quand: '07-31',
    detail: 'Classer les procès-verbaux signés (AG, CA, bureau) et les récépissés de déclaration en préfecture. Les statuts l\'exigent souvent, les banques et financeurs les demandent. L\'onglet « Réunions » garde les PV et leurs dates de signature.',
    source: 'Statuts ; usage (à vérifier selon les statuts)' },
  { modele: 'licence', titre: 'Renouveler la licence d\'entrepreneur de spectacles', domaine: 'Licence et spectacle', periodiciteMois: 60, quand: '',
    detail: 'Le récépissé valant licence (PLATESV-D-2023-003812) se renouvelle tous les 5 ans, en ligne sur la plateforme PLATESV / Démarche numérique. Saisir ici la date de fin de validité inscrite sur le récépissé et s\'y prendre plusieurs mois avant ; questions à la DRAC.',
    source: 'culture.gouv.fr (licence d\'entrepreneur de spectacles vivants : première demande, renouvellement)' },
  { modele: 'assurance', titre: 'Renouveler l\'assurance responsabilité civile', domaine: 'Assurances', periodiciteMois: 12, quand: '',
    detail: 'Responsabilité civile organisateur et compagnie en tournée, matériel et décors, éventuellement multirisque. Les contrats de cession et les lieux demandent souvent l\'attestation : la garder à jour. Saisir la date d\'échéance du contrat.',
    source: 'Contrats de cession ; exigences des lieux' },
  { modele: 'point-fiscal', titre: 'Point fiscal de l\'année', domaine: 'Argent et financeurs', periodiciteMois: 12, quand: '01-31',
    detail: 'Vérifier que la franchise de TVA s\'applique toujours (seuils sur impots.gouv.fr) et que la mention « TVA non applicable, art. 293 B du CGI » figure sur les factures. Faire confirmer par un expert-comptable que l\'association reste non lucrative (gestion désintéressée), surtout si des personnes qui la font vivre sont rémunérées par elle.',
    source: 'impots.gouv.fr ; BOI-IS-CHAMP-10-50' },
  { modele: 'cotisations', titre: 'Appeler les cotisations de l\'année', domaine: 'Vie associative', periodiciteMois: 12, quand: '10-01',
    detail: 'Montant fixé par l\'AG ou les statuts. Cocher les cotisations reçues dans l\'onglet « Membres ».',
    source: 'Statuts' },
  { modele: 'embauche', titre: 'À chaque date jouée : formalités d\'embauche des artistes', domaine: 'Social et droits', periodiciteMois: 0, quand: '',
    detail: 'Mauteurs emploie les artistes qu\'elle fait jouer : DPAE avant l\'embauche, contrat (CDD d\'usage), bulletin de paie, DSN, Audiens, Congés Spectacles, France Travail (annexes 8 et 10). Un prestataire de paie spécialisé spectacle est conseillé. À vérifier sur urssaf.fr.',
    source: 'urssaf.fr ; code du travail' },
  { modele: 'sacd', titre: 'Droits d\'auteur : déclaration SACD par les organisateurs', domaine: 'Social et droits', periodiciteMois: 0, quand: '',
    detail: 'Si les droits sont confiés à la SACD, l\'organisateur déclare chaque représentation et paie les droits. Le rappeler dans chaque contrat de cession et vérifier après les dates. Sinon, droits facturés par l\'entreprise individuelle de l\'auteur.',
    source: 'sacd.fr' },
];

/** Prochaine occurrence d'un « MM-JJ » à partir d'aujourd'hui (aujourd'hui compris). */
export function prochaineDate(mmjj: string, aujourdhui: string): string {
  const a = Number(aujourdhui.slice(0, 4));
  const d = `${a}-${mmjj}`;
  return d >= aujourdhui ? d : `${a + 1}-${mmjj}`;
}

/** Ajoute des mois à une date AAAA-MM-JJ (fin de mois respectée). */
export function ajouterMois(date: string, mois: number): string {
  const [y, m, j] = date.split('-').map(Number);
  const fin = new Date(Date.UTC(y, m - 1 + mois + 1, 0)).getUTCDate();
  const d = new Date(Date.UTC(y, m - 1 + mois, Math.min(j, fin)));
  return d.toISOString().slice(0, 10);
}

export function depuisModele(md: ModeleObligation, aujourdhui: string): Obligation {
  return { modele: md.modele, titre: md.titre, domaine: md.domaine, echeance: md.quand ? prochaineDate(md.quand, aujourdhui) : '', periodiciteMois: md.periodiciteMois,
    detail: md.detail, source: md.source, faiteLe: '', notes: '' };
}

/** Modèles pas encore présents dans l'échéancier. */
export function modelesManquants(obligations: Obligation[]): ModeleObligation[] {
  const presents = new Set(obligations.map((o) => o.modele).filter(Boolean));
  return MODELES_OBLIGATIONS.filter((m) => !presents.has(m.modele) && m.modele !== 'declaration-changements');
}

export type EtatObligation = 'en retard' | 'ce mois-ci' | 'à venir' | 'date à saisir' | 'faite' | 'au fil de l\'eau';
export function etat(o: Obligation, aujourdhui: string): EtatObligation {
  if (o.periodiciteMois === 0 && o.faiteLe) return 'faite';
  if (!o.echeance) return o.periodiciteMois === 0 && !o.modele.startsWith('declaration') ? 'au fil de l\'eau' : 'date à saisir';
  if (o.echeance < aujourdhui) return 'en retard';
  if (o.echeance <= ajouterMois(aujourdhui, 1)) return 'ce mois-ci';
  return 'à venir';
}

/** Marque une obligation comme faite : une obligation récurrente repart à la prochaine échéance. */
export function marquerFaite(o: Obligation, aujourdhui: string): Obligation {
  if (o.periodiciteMois > 0 && o.echeance) return { ...o, faiteLe: aujourdhui, echeance: ajouterMois(o.echeance, o.periodiciteMois) };
  return { ...o, faiteLe: aujourdhui };
}

/** Ce qui demande de l'attention : en retard, ou dans les `jours` qui viennent. */
export function aSurveiller(obligations: Obligation[], aujourdhui: string, jours = 30): Obligation[] {
  const limite = new Date(`${aujourdhui}T12:00:00`); limite.setDate(limite.getDate() + jours);
  const l = limite.toISOString().slice(0, 10);
  return obligations.filter((o) => o.echeance && o.echeance <= l && !(o.periodiciteMois === 0 && o.faiteLe)).sort((a, b) => a.echeance.localeCompare(b.echeance));
}

/** Obligation « déclarer les changements » créée après une réunion qui change les dirigeants ou les statuts. */
export function declarationApres(r: Reunion, quoi: string): Obligation {
  const md = MODELES_OBLIGATIONS.find((m) => m.modele === 'declaration-changements')!;
  return { modele: 'declaration-changements', titre: `${md.titre} (${quoi})`, domaine: md.domaine, echeance: ajouterMois(r.date, 3), periodiciteMois: 0,
    detail: `Suite à : ${r.type} du ${r.date}. ${md.detail}`, source: md.source, faiteLe: '', notes: '' };
}

export const actifs = (membres: Membre[]) => membres.filter((m) => !m.sorti);
export const anneeCotisation = (aujourdhui: string) => aujourdhui.slice(0, 4);
export function cotisations(membres: Membre[], annee: string) {
  const a = actifs(membres);
  const ajour = a.filter((m) => m.cotisations?.[annee]);
  return { membres: a.length, ajour: ajour.length, montant: ajour.reduce((s, m) => s + (m.cotisations[annee]?.montant ?? 0), 0) };
}

/** Composition des instances : rôle → noms. */
export function instances(membres: Membre[]): { role: string; noms: string[] }[] {
  const t = new Map<string, string[]>();
  for (const m of actifs(membres)) for (const r of m.roles) t.set(r, [...(t.get(r) ?? []), `${m.prenom} ${m.nom}`.trim()]);
  return [...t].map(([role, noms]) => ({ role, noms }));
}

const nomDe = (membres: Membre[], id: number) => { const m = membres.find((x) => x.id === id); return m ? `${m.prenom} ${m.nom}`.trim() : ''; };
const dateLongue = (d: string) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '…');

/** Texte de convocation, à relire et envoyer. */
export function convocation(r: Reunion, association: string): string {
  return `Objet : convocation, ${r.type.toLowerCase()} de ${association}

Madame, Monsieur,

Vous êtes convoqué·e ${r.type.startsWith('Assemblée') ? `à l'${r.type.toLowerCase()}` : `à la réunion du ${r.type.toLowerCase()}`} de l'association ${association}, qui se tiendra le ${dateLongue(r.date)}${r.lieu ? `, ${r.lieu}` : ''}.

Ordre du jour :
${r.ordreDuJour || '1. …'}

Si vous ne pouvez pas être présent·e, vous pouvez vous faire représenter par un autre membre au moyen d'un pouvoir, dans les conditions prévues par les statuts.

Bien cordialement,

Pour l'association, le ou la président·e`;
}

/** Trame de procès-verbal, pré-remplie avec les présents et les décisions. */
export function trameDePv(r: Reunion, membres: Membre[], association: string): string {
  const presents = r.presents.map((id) => nomDe(membres, id)).filter(Boolean);
  const representes = r.representes.map((id) => nomDe(membres, id)).filter(Boolean);
  return `PROCÈS-VERBAL — ${r.type.toUpperCase()}
Association ${association}

Le ${dateLongue(r.date)}${r.lieu ? `, ${r.lieu}` : ''}, les membres se sont réunis sur convocation${r.convocationEnvoyeeLe ? ` envoyée le ${r.convocationEnvoyeeLe.split('-').reverse().join('/')}` : ''}.

Présents (${presents.length}) : ${presents.join(', ') || '…'}
Représentés (${representes.length}) : ${representes.join(', ') || 'aucun'}
Membres à jour de cotisation : ${cotisations(membres, r.date.slice(0, 4)).ajour}

La séance est présidée par … ; … assure le secrétariat. Le quorum prévu par les statuts est atteint.

Ordre du jour :
${r.ordreDuJour || '…'}

Délibérations et décisions :
${r.decisions || '…'}

L'ordre du jour étant épuisé, la séance est levée à … h.

Le ou la président·e                Le ou la secrétaire`;
}
