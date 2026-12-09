import { db, maintenant, nouvelleInstitution, type BaseCompagnie, type Institution, type Liste } from '../db';
import { REGIONS } from '../data/regions';
import { RESEAU_CHAUD, TAG_RESEAU_CHAUD } from '../data/reseau-chaud';
import { sansAccents } from './filtres';

/**
 * Critères d'une liste de diffusion. Une liste vide veut dire « pas de condition ».
 * Ce sont aussi les critères que l'assistant fabrique à partir d'une phrase.
 */
export interface Criteres {
  types: string[];
  /** Noms de régions (voir REGIONS). */
  regions: string[];
  /** Codes de départements (« 77 », « 2A »…). */
  departements: string[];
  statuts: string[];
  /** Au moins un de ces mots dans le nom, la ville, les étiquettes ou les notes. */
  motsCles: string[];
  /** Aucun de ces mots. */
  motsExclus: string[];
  /** Seulement les fiches qui ont un e-mail. */
  avecEmail: boolean;
  /** Nombre maximum de fiches ; 0 = pas de limite. */
  max: number;
}

export const CRITERES_VIDES: Criteres = { types: [], regions: [], departements: [], statuts: [], motsCles: [], motsExclus: [], avecEmail: false, max: 0 };

const texteDe = (i: Institution) => sansAccents([i.nom, i.ville, i.departement, i.region, i.tags.join(' '), i.notes].join(' '));
const depsDesRegions = (regions: string[]) => {
  const noms = new Set(regions.map(sansAccents));
  return new Set(REGIONS.filter((r) => noms.has(sansAccents(r.nom))).flatMap((r) => r.deps));
};

/**
 * Fiches qui répondent aux critères, les plus utiles d'abord :
 * avec e-mail, puis priorité haute, puis celles qui contiennent le plus de mots-clés.
 * Les structures qui ont refusé sont écartées, sauf si on demande expressément ce statut.
 */
export function selectionner(institutions: Institution[], c: Criteres): Institution[] {
  const types = new Set(c.types), statuts = new Set(c.statuts);
  const deps = new Set([...c.departements, ...depsDesRegions(c.regions)]);
  const regionsNoms = new Set(c.regions.map(sansAccents));
  const mots = c.motsCles.map(sansAccents).filter(Boolean), exclus = c.motsExclus.map(sansAccents).filter(Boolean);
  const notes = new Map<Institution, number>();
  for (const i of institutions) {
    if (types.size && !types.has(i.type)) continue;
    if (statuts.size ? !statuts.has(i.statut) : i.statut === 'Refusé') continue;
    if (deps.size && !deps.has(i.codeDepartement ?? '') && !(i.region && regionsNoms.has(sansAccents(i.region)))) continue;
    if (c.avecEmail && !i.email.trim()) continue;
    const t = texteDe(i);
    if (exclus.some((m) => t.includes(m))) continue;
    const touches = mots.filter((m) => t.includes(m)).length;
    if (mots.length && !touches) continue;
    notes.set(i, touches);
  }
  const tri = [...notes.keys()].sort((a, b) =>
    Number(!a.email) - Number(!b.email) || a.priorite - b.priorite || notes.get(b)! - notes.get(a)! || a.nom.localeCompare(b.nom, 'fr'));
  return c.max > 0 ? tri.slice(0, c.max) : tri;
}

/** Un segment du plan marketing : plusieurs blocs de critères réunis, sans doublon, plafonnés. */
export interface Segment { nom: string; description: string; blocs: Partial<Criteres>[]; max: number }

const PROGRAMMES = ['Programmé', 'Intéressé', 'En discussion'];
const REGIONS_TOURNEE = ['Île-de-France', 'Hauts-de-France', 'Nouvelle-Aquitaine'];

export const SEGMENTS_PLAN: Segment[] = [
  {
    nom: 'Plan 2027 – Réseau chaud',
    description: 'Lieux qui ont déjà programmé « Je rêvais », associations qui le soutiennent, Département de Seine-et-Marne.',
    max: 50,
    blocs: [
      { motsCles: [TAG_RESEAU_CHAUD] },
      { statuts: PROGRAMMES },
    ],
  },
  {
    nom: 'Plan 2027 – Harcèlement à l\'école (Moustiques)',
    description: 'Collèges et lycées, départements, médiathèques et centres culturels.',
    max: 50,
    blocs: [
      { types: ['Établissement scolaire'], motsCles: ['college', 'lycee'], max: 20 },
      { types: ['Collectivité (mairie, département, région)'], motsCles: ['departement', 'departemental'], max: 10 },
      { types: ['Médiathèque'], max: 10 },
      { types: ['Centre culturel / MJC'], max: 10 },
    ],
  },
  {
    nom: 'Plan 2027 – Handicap et travail social (Je rêvais)',
    description: 'Structures médico-sociales, associations de familles, écoles de travail social, Culture et Santé.',
    max: 50,
    blocs: [
      { motsCles: ['adapei', 'apei', 'autis', 'handicap', 'medico', 'esat', 'sessad', 'foyer de vie', 'irts', 'travail social', 'culture et sante', 'papillons blancs', 'unapei', 'apajh', 'apf '] },
    ],
  },
  {
    nom: 'Plan 2027 – Scènes et villes',
    description: 'Scènes conventionnées, théâtres municipaux et festivals d\'Île-de-France, des Hauts-de-France et de Nouvelle-Aquitaine.',
    max: 50,
    blocs: [
      { types: ['Scène conventionnée'], regions: REGIONS_TOURNEE, max: 15 },
      { types: ['Théâtre municipal'], regions: REGIONS_TOURNEE, max: 20 },
      { types: ['Festival'], regions: REGIONS_TOURNEE, max: 15 },
    ],
  },
];

export function selectionnerSegment(institutions: Institution[], s: Segment): Institution[] {
  const vus = new Set<Institution>();
  for (const b of s.blocs) {
    for (const i of selectionner(institutions, { ...CRITERES_VIDES, ...b })) {
      if (vus.size >= s.max) break;
      vus.add(i);
    }
  }
  return [...vus];
}

/**
 * Ajoute les structures du réseau chaud qui manquent (et l'étiquette « réseau chaud » à celles qui existent déjà).
 * Retourne le nombre de fiches créées et étiquetées.
 */
export async function preparerReseauChaud(base: BaseCompagnie = db) {
  const existantes = await base.institutions.toArray();
  const parNom = new Map(existantes.map((i) => [sansAccents(i.nom), i]));
  let creees = 0, etiquetees = 0;
  for (const f of RESEAU_CHAUD) {
    const deja = parNom.get(sansAccents(f.nom));
    if (deja) {
      if (!deja.tags.includes(TAG_RESEAU_CHAUD)) {
        await base.institutions.update(deja.id!, { tags: [...deja.tags, TAG_RESEAU_CHAUD], modifieLe: maintenant() });
        etiquetees++;
      }
      continue;
    }
    await base.institutions.add(nouvelleInstitution({
      nom: f.nom, type: f.type, ville: f.ville, codeDepartement: f.codeDepartement, statut: f.statut, priorite: 1,
      tags: [TAG_RESEAU_CHAUD, 'Je rêvais'], sourceDonnees: 'Dossier de présentation « Je rêvais d\'un autre monde » (V29)',
      notes: `${f.role}. Coordonnées à compléter.`,
    }));
    creees++;
  }
  return { creees, etiquetees };
}

/** Crée (ou met à jour, sans toucher aux contacts déjà ajoutés à la main) les quatre listes du plan marketing. */
export async function creerListesPlan(base: BaseCompagnie = db) {
  const reseau = await preparerReseauChaud(base);
  const institutions = await base.institutions.toArray();
  const listes = await base.listes.toArray();
  const bilan: { nom: string; n: number }[] = [];
  for (const s of SEGMENTS_PLAN) {
    const ids = selectionnerSegment(institutions, s).map((i) => i.id!);
    await enregistrerListe(s.nom, ids, base, listes);
    bilan.push({ nom: s.nom, n: ids.length });
  }
  return { reseau, bilan };
}

/** Enregistre une liste d'institutions sous ce nom (remplace les institutions d'une liste du même nom). */
export async function enregistrerListe(nom: string, institutionIds: number[], base: BaseCompagnie = db, listes?: Liste[]) {
  const existante = (listes ?? await base.listes.toArray()).find((l) => sansAccents(l.nom) === sansAccents(nom));
  return base.listes.put({ ...(existante ?? { contactIds: [] }), nom, institutionIds });
}

/** Contrôle et complète des critères reçus de l'assistant (valeurs inconnues écartées). */
export function nettoyerCriteres(brut: Partial<Criteres>, vocab: { types: readonly string[]; statuts: readonly string[] }): Criteres {
  const tableau = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string' && !!v.trim()) : []);
  const regions = new Set(REGIONS.map((r) => sansAccents(r.nom)));
  const max = Number(brut.max);
  return {
    types: tableau(brut.types).filter((t) => vocab.types.includes(t)),
    statuts: tableau(brut.statuts).filter((t) => vocab.statuts.includes(t)),
    regions: tableau(brut.regions).filter((r) => regions.has(sansAccents(r))),
    departements: tableau(brut.departements).map((d) => d.trim().toUpperCase()).filter((d) => /^(\d{2,3}|2A|2B)$/.test(d)),
    motsCles: tableau(brut.motsCles),
    motsExclus: tableau(brut.motsExclus),
    avecEmail: brut.avecEmail === true,
    max: Number.isFinite(max) && max > 0 ? Math.min(Math.round(max), 500) : 0,
  };
}
