import type { Institution } from '../db';

// Même projection que scripts/projection.mjs (qui a servi à tracer les départements).
const LON0 = -5.3, LAT0 = 51.2, COS = Math.cos((46.5 * Math.PI) / 180), K = 1000 / ((9.8 - LON0) * COS);
export const projeter = (lon: number, lat: number): [number, number] => [(lon - LON0) * COS * K, (LAT0 - lat) * K];
export const LARGEUR = 1000, HAUTEUR = 953;

export interface ResultatGeocodage {
  lat: number;
  lon: number;
  codeDepartement: string;
  departement: string;
  region: string;
  ville: string;
}

export const CODE_ETRANGER = 'ETR';
export const CODE_OUTRE_MER = 'DOM';
export const estEtranger = (i: Pick<Institution, 'pays'>) => !!i.pays?.trim() && !/^france$/i.test(i.pays.trim());

export const cleGeocodage = (i: Pick<Institution, 'adresse' | 'ville' | 'pays'>) =>
  (`${(i.adresse ?? '').trim()}|${(i.ville ?? '').trim()}` + (estEtranger(i) ? `|${i.pays!.trim()}` : '')).toLowerCase();

/** L'institution est-elle dans la zone choisie : un département, « ETR » (étranger) ou « DOM » (outre-mer) ? */
export function dansZone(i: Pick<Institution, 'codeDepartement'>, zone: string): boolean {
  if (!zone) return true;
  if (zone === CODE_OUTRE_MER) return !!i.codeDepartement?.startsWith('97');
  return i.codeDepartement === zone;
}

/** Lit la réponse de la Base Adresse Nationale (api-adresse.data.gouv.fr). */
export function lireReponseBan(json: unknown): ResultatGeocodage | null {
  const f = (json as { features?: { geometry: { coordinates: [number, number] }; properties: Record<string, string> }[] })?.features?.[0];
  if (!f) return null;
  const [lon, lat] = f.geometry.coordinates;
  const [code, departement = '', region = ''] = (f.properties.context ?? '').split(',').map((x) => x.trim());
  return { lat, lon, codeDepartement: code, departement, region, ville: f.properties.city ?? f.properties.name ?? '' };
}

/** Trouve la position d'une institution à partir de son adresse ou, à défaut, de sa ville. */
export async function geocoder(i: Pick<Institution, 'adresse' | 'ville'>): Promise<ResultatGeocodage | null> {
  const adresse = (i.adresse ?? '').replace(/\s+/g, ' ').trim();
  const ville = (i.ville ?? '').trim();
  const essais = [adresse && `${adresse} ${ville}`.trim(), ville].filter(Boolean) as string[];
  for (const [n, q] of essais.entries()) {
    const type = n === essais.length - 1 && !adresse ? '&type=municipality' : '';
    const rep = await fetch(`https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(q)}&limit=1${type}`);
    if (!rep.ok) continue;
    const r = lireReponseBan(await rep.json());
    if (r) return r;
  }
  return null;
}

/** Complète une institution avec sa position, son département et sa région (sans écraser ce qui est saisi). */
export async function localiser<T extends Institution>(i: T): Promise<T> {
  // À l'étranger : pas de département, l'institution va dans la case « Étranger » de la carte.
  if (estEtranger(i)) return { ...i, lat: undefined, lon: undefined, codeDepartement: CODE_ETRANGER, geocodeDe: cleGeocodage(i) };
  if (!(i.ville ?? '').trim() && !(i.adresse ?? '').trim()) return i;
  let r: ResultatGeocodage | null;
  try { r = await geocoder(i); } catch { return i; } // hors connexion : on réessaiera plus tard
  if (!r) return { ...i, geocodeDe: cleGeocodage(i) }; // introuvable : on ne réessaie pas tant que rien ne change
  return {
    ...i, lat: r.lat, lon: r.lon, codeDepartement: r.codeDepartement, geocodeDe: cleGeocodage(i),
    departement: i.departement || r.departement, region: i.region || r.region,
  };
}

export const aLocaliser = (i: Institution) => ((i.ville ?? '').trim() || (i.adresse ?? '').trim() || estEtranger(i)) && i.geocodeDe !== cleGeocodage(i);
