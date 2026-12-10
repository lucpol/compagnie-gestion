import type { Newsletter } from '../db';
import { sansAccents } from './navigation';

/** Numéros déjà ouverts sur cet appareil (la notification disparaît une fois le numéro lu). */
const CLE_LUES = 'veille-lues';

export function lues(): number[] {
  try { return (JSON.parse(localStorage.getItem(CLE_LUES) ?? '[]') as unknown[]).filter((x): x is number => typeof x === 'number'); } catch { return []; }
}

const abonnes = new Set<() => void>();
export function suivreLues(f: () => void) { abonnes.add(f); return () => { abonnes.delete(f); }; }

export function marquerLue(id: number) {
  const l = lues();
  if (l.includes(id)) return;
  try { localStorage.setItem(CLE_LUES, JSON.stringify([...l, id].slice(-200))); } catch { /* stockage plein ou interdit */ }
  abonnes.forEach((f) => f());
}

/** Les numéros pas encore ouverts, du plus récent au plus ancien. */
export function nonLues(numeros: Newsletter[], dejaLues: number[] = lues()): Newsletter[] {
  return numeros.filter((n) => n.id != null && !dejaLues.includes(n.id)).sort((a, b) => b.date.localeCompare(a.date));
}

/** Date lisible d'un numéro : « vendredi 11 décembre 2026 ». */
export const dateNumero = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export interface Resultat { numero: Newsletter; genre: 'article' | 'action' | 'a-retenir'; titre: string; detail: string; lien: string }

/**
 * Recherche dans toutes les veilles reçues : articles, actions conseillées et points à retenir.
 * Tous les mots doivent être présents (sans accents ni majuscules).
 */
export function chercherVeille(numeros: Newsletter[], q: string): Resultat[] {
  const mots = sansAccents(q).split(/\s+/).filter(Boolean);
  if (!mots.length) return [];
  const trouve = (...textes: string[]) => { const t = sansAccents(textes.join(' ')); return mots.every((m) => t.includes(m)); };
  const res: Resultat[] = [];
  for (const n of [...numeros].sort((a, b) => b.date.localeCompare(a.date))) {
    for (const a of n.articles) if (trouve(a.theme, a.titre, a.resume)) res.push({ numero: n, genre: 'article', titre: a.titre, detail: a.theme, lien: a.lien });
    for (const a of n.actions) if (trouve(a.action, a.responsable)) res.push({ numero: n, genre: 'action', titre: a.action, detail: `${a.responsable}${a.echeance ? ` · ${a.echeance}` : ''}`, lien: '' });
    for (const r of n.aRetenir) if (trouve(r)) res.push({ numero: n, genre: 'a-retenir', titre: r, detail: 'À retenir', lien: '' });
  }
  return res;
}
