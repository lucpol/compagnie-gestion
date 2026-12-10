import { db, maintenant, nouvelleInstitution, type BaseCompagnie, type Institution } from '../db';
import { REGIONS } from '../data/regions';
import { sansAccents } from './filtres';

/**
 * Vague 1 du démarchage (décision de Benjamin du 9 décembre 2026) : « Moustiques » proposée aux conseils
 * départementaux pour leurs collèges. Source : documents/source-charte/vague1.md.
 * La Seine-et-Marne (77) n'y est pas : elle est recontactée en phase 1 (appel de recommandation).
 */
export const NOM_LISTE_VAGUE1 = 'Vague 1 · départements (#Moustiques)';
export const TYPE_DEPARTEMENT = 'Collectivité (mairie, département, région)';
const GROUPES = {
  A: 'Vague 1 · groupe A (Île-de-France)',
  B: 'Vague 1 · groupe B (départements voisins)',
  C: 'Vague 1 · groupe C (réseau de la compagnie)',
} as const;
export const ETIQUETTE_VAGUE1 = GROUPES;

/** Code, nom de la collectivité, chef-lieu, groupe. */
export const DEPARTEMENTS_VAGUE1: { code: string; nom: string; ville: string; groupe: keyof typeof GROUPES }[] = [
  { code: '75', nom: 'Ville de Paris (Conseil de Paris)', ville: 'Paris', groupe: 'A' },
  { code: '78', nom: 'Conseil départemental des Yvelines', ville: 'Versailles', groupe: 'A' },
  { code: '91', nom: "Conseil départemental de l'Essonne", ville: 'Évry-Courcouronnes', groupe: 'A' },
  { code: '92', nom: 'Conseil départemental des Hauts-de-Seine', ville: 'Nanterre', groupe: 'A' },
  { code: '93', nom: 'Conseil départemental de la Seine-Saint-Denis', ville: 'Bobigny', groupe: 'A' },
  { code: '94', nom: 'Conseil départemental du Val-de-Marne', ville: 'Créteil', groupe: 'A' },
  { code: '95', nom: "Conseil départemental du Val-d'Oise", ville: 'Cergy', groupe: 'A' },
  { code: '60', nom: "Conseil départemental de l'Oise", ville: 'Beauvais', groupe: 'B' },
  { code: '02', nom: "Conseil départemental de l'Aisne", ville: 'Laon', groupe: 'B' },
  { code: '51', nom: 'Conseil départemental de la Marne', ville: 'Châlons-en-Champagne', groupe: 'B' },
  { code: '10', nom: "Conseil départemental de l'Aube", ville: 'Troyes', groupe: 'B' },
  { code: '89', nom: "Conseil départemental de l'Yonne", ville: 'Auxerre', groupe: 'B' },
  { code: '45', nom: 'Conseil départemental du Loiret', ville: 'Orléans', groupe: 'B' },
  { code: '28', nom: "Conseil départemental d'Eure-et-Loir", ville: 'Chartres', groupe: 'B' },
  { code: '27', nom: "Conseil départemental de l'Eure", ville: 'Évreux', groupe: 'B' },
  { code: '59', nom: 'Conseil départemental du Nord', ville: 'Lille', groupe: 'C' },
  { code: '62', nom: 'Conseil départemental du Pas-de-Calais', ville: 'Arras', groupe: 'C' },
  { code: '40', nom: 'Conseil départemental des Landes', ville: 'Mont-de-Marsan', groupe: 'C' },
  { code: '64', nom: 'Conseil départemental des Pyrénées-Atlantiques', ville: 'Pau', groupe: 'C' },
  { code: '63', nom: 'Conseil départemental du Puy-de-Dôme', ville: 'Clermont-Ferrand', groupe: 'C' },
];

const regionDe = (code: string) => REGIONS.find((r) => r.deps.includes(code))?.nom ?? '';

/** La fiche existante du conseil départemental de ce code, s'il y en a une (quel que soit son nom exact). */
export function ficheDepartement(institutions: Institution[], code: string): Institution | undefined {
  const d = DEPARTEMENTS_VAGUE1.find((x) => x.code === code);
  return institutions.find((i) => sansAccents(i.nom) === sansAccents(d?.nom ?? ''))
    ?? institutions.find((i) => i.codeDepartement === code
      && /conseil departemental|departement (de|des|du|d')|conseil de paris|ville de paris|collectivite europeenne/.test(sansAccents(i.nom)));
}

/**
 * Crée ou met à jour la liste de la vague 1. Idempotent : pas de fiche ni d'entrée en double.
 * Une fiche existante n'est jamais réécrite : on lui ajoute seulement l'étiquette de son groupe si elle manque.
 */
export async function creerListeVague1(base: BaseCompagnie = db) {
  const institutions = await base.institutions.toArray();
  const ids: number[] = [];
  let creees = 0, etiquetees = 0;
  for (const d of DEPARTEMENTS_VAGUE1) {
    const etiquette = GROUPES[d.groupe];
    const deja = ficheDepartement(institutions, d.code);
    if (deja) {
      if (!deja.tags.includes(etiquette)) { await base.institutions.update(deja.id!, { tags: [...deja.tags, etiquette], modifieLe: maintenant() }); etiquetees++; }
      ids.push(deja.id!);
      continue;
    }
    const id = await base.institutions.add(nouvelleInstitution({
      nom: d.nom, type: TYPE_DEPARTEMENT, ville: d.ville, codeDepartement: d.code, region: regionDe(d.code), statut: 'À contacter', priorite: 1,
      tags: [etiquette, 'Moustiques'], sourceDonnees: 'Plan de la vague 1 (décision du 9 décembre 2026)',
      notes: 'Cible : service éducation ou collèges (copie au service prévention ou jeunesse). Adresse de service à relever sur le site du département.',
    }));
    ids.push(id as number);
    creees++;
  }
  const listes = await base.listes.toArray();
  const existante = listes.find((l) => sansAccents(l.nom) === sansAccents(NOM_LISTE_VAGUE1));
  const tous = [...new Set([...(existante?.institutionIds ?? []), ...ids])];
  const ajoutees = tous.length - (existante?.institutionIds.length ?? 0);
  await base.listes.put({ ...(existante ?? { contactIds: [] }), nom: NOM_LISTE_VAGUE1, institutionIds: tous });
  return { creees, etiquetees, ajoutees, total: ids.length };
}
