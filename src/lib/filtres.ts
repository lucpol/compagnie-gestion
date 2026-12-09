import { useSyncExternalStore } from 'react';
import type { Institution } from '../db';

/**
 * Filtres des institutions, partagés entre l'onglet Institutions et la Carte (et gardés sur l'appareil) :
 * ce qui est sélectionné dans la liste est exactement ce que montre la carte.
 * Chaque liste garde ce qui est décoché : une valeur nouvelle apparaît donc cochée d'office.
 */
export interface FiltresInstitutions {
  q: string;
  statutsExclus: string[];
  typesExclus: string[];
  /** Codes de département décochés ; « ETR » pour l'étranger, « » pour les fiches sans département. */
  depsExclus: string[];
}

const CLE = 'filtres-institutions';
export const FILTRES_VIDES: FiltresInstitutions = { q: '', statutsExclus: [], typesExclus: [], depsExclus: [] };
const abonnes = new Set<() => void>();
let courant: FiltresInstitutions = lire();

function lire(): FiltresInstitutions {
  try {
    const brut = JSON.parse(localStorage.getItem(CLE) ?? '{}');
    return { q: brut.q ?? '', statutsExclus: brut.statutsExclus ?? [], typesExclus: brut.typesExclus ?? [], depsExclus: brut.depsExclus ?? [] };
  } catch { return FILTRES_VIDES; }
}

export function majFiltres(m: Partial<FiltresInstitutions>) {
  courant = { ...courant, ...m };
  try { localStorage.setItem(CLE, JSON.stringify(courant)); } catch { /* stockage indisponible : filtres non gardés */ }
  abonnes.forEach((f) => f());
}

export const useFiltres = () => useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => courant, () => courant);

export const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Département (ou zone) d'une institution, tel que le filtre le connaît. */
export const zoneDe = (i: Pick<Institution, 'codeDepartement'>) => i.codeDepartement ?? '';

export function filtrer(liste: Institution[], f: FiltresInstitutions): Institution[] {
  const statuts = new Set(f.statutsExclus), types = new Set(f.typesExclus), deps = new Set(f.depsExclus);
  const r = sansAccents(f.q);
  return liste.filter((i) => !statuts.has(i.statut) && !types.has(i.type) && !deps.has(zoneDe(i)) &&
    (!r || sansAccents([i.nom, i.ville, i.departement, i.region, i.tags.join(' '), i.notes].join(' ')).includes(r)));
}

export const filtresActifs = (f: FiltresInstitutions) => !!(f.q || f.statutsExclus.length || f.typesExclus.length || f.depsExclus.length);
