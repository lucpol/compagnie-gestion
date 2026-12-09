import { useSyncExternalStore } from 'react';
import type { Institution } from '../db';

/**
 * Filtres des institutions, partagés entre l'onglet Institutions et la Carte (et gardés sur l'appareil) :
 * ce qui est sélectionné dans la liste est exactement ce que montre la carte.
 */
export interface FiltresInstitutions {
  q: string;
  statut: string;
  /** Types décochés. Un nouveau type apparaît donc coché d'office. */
  typesExclus: string[];
}

const CLE = 'filtres-institutions';
const VIDE: FiltresInstitutions = { q: '', statut: '', typesExclus: [] };
const abonnes = new Set<() => void>();
let courant: FiltresInstitutions = lire();

function lire(): FiltresInstitutions {
  try { return { ...VIDE, ...JSON.parse(localStorage.getItem(CLE) ?? '{}') }; } catch { return VIDE; }
}

export function majFiltres(m: Partial<FiltresInstitutions>) {
  courant = { ...courant, ...m };
  try { localStorage.setItem(CLE, JSON.stringify(courant)); } catch { /* stockage indisponible : filtres non gardés */ }
  abonnes.forEach((f) => f());
}

export const useFiltres = () => useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => courant, () => courant);

export const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** L'institution passe-t-elle les filtres (recherche, statut, types cochés) ? */
export function passeFiltres(i: Institution, f: FiltresInstitutions, exclus = new Set(f.typesExclus)): boolean {
  if (f.statut && i.statut !== f.statut) return false;
  if (exclus.has(i.type)) return false;
  const r = sansAccents(f.q);
  return !r || sansAccents([i.nom, i.ville, i.departement, i.region, i.tags.join(' '), i.notes].join(' ')).includes(r);
}

export const filtrer = (liste: Institution[], f: FiltresInstitutions) => {
  const exclus = new Set(f.typesExclus);
  return liste.filter((i) => passeFiltres(i, f, exclus));
};

export const filtresActifs = (f: FiltresInstitutions) => !!(f.q || f.statut || f.typesExclus.length);
