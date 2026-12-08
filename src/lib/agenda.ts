import type { Appel, Echange, Evenement, Projet } from '../db';
import { dansNJours } from '../db';

export type Genre = 'evenement' | 'date-limite' | 'tache' | 'jalon' | 'relance';

export interface Entree {
  cle: string;
  date: string;
  /** Pour un évènement sur plusieurs jours. */
  fin?: string;
  genre: Genre;
  titre: string;
  detail: string;
  lien: string;
  heure?: string;
}

const STATUTS_APPEL_CLOS = ['Déposé', 'Accepté', 'Refusé', 'Abandonné'];

/** Rassemble tout ce qui a une date : évènements, dates limites, tâches et jalons de projets, relances. */
export function entreesAgenda(src: { evenements: Evenement[]; appels: Appel[]; projets: Projet[]; echanges: Echange[] }): Entree[] {
  const r: Entree[] = [];
  for (const e of src.evenements) {
    if (!e.debut) continue;
    r.push({ cle: `ev${e.id}`, date: e.debut, fin: e.fin && e.fin > e.debut ? e.fin : undefined, genre: 'evenement', titre: e.titre || e.type, detail: [e.type, e.lieu].filter(Boolean).join(' · '), lien: `/agenda/${e.id}`, heure: e.heure });
  }
  for (const a of src.appels) {
    if (!a.dateLimite || STATUTS_APPEL_CLOS.includes(a.statut)) continue;
    r.push({ cle: `ap${a.id}`, date: a.dateLimite, genre: 'date-limite', titre: `Date limite : ${a.titre}`, detail: [a.organisme, a.statut].filter(Boolean).join(' · '), lien: `/financements/${a.id}` });
  }
  for (const p of src.projets) {
    for (const t of p.taches) {
      if (!t.echeance || t.faite) continue;
      r.push({ cle: `ta${p.id}-${t.id}`, date: t.echeance, genre: t.jalon ? 'jalon' : 'tache', titre: t.libelle || 'Tâche', detail: p.titre, lien: `/projets/${p.id}` });
    }
  }
  for (const e of src.echanges) {
    if (!e.relanceLe || e.relanceFaite) continue;
    r.push({ cle: `re${e.id}`, date: e.relanceLe, genre: 'relance', titre: `Relance : ${e.prochaineAction || e.objet || ''}`.trim(), detail: e.objet, lien: `/echanges/${e.id}` });
  }
  return r.sort((a, b) => a.date.localeCompare(b.date) || (a.heure ?? '').localeCompare(b.heure ?? ''));
}

/** Les entrées qui concernent un jour donné (y compris les évènements sur plusieurs jours). */
export const duJour = (entrees: Entree[], jour: string) =>
  entrees.filter((e) => e.date === jour || (e.fin && e.date <= jour && jour <= e.fin));

/** Les 6 semaines (lundi → dimanche) qui couvrent un mois, en dates AAAA-MM-JJ. */
export function grilleMois(annee: number, mois: number): string[] {
  const premier = new Date(annee, mois, 1);
  const decalage = (premier.getDay() + 6) % 7; // lundi = 0
  const debut = new Date(annee, mois, 1 - decalage);
  return Array.from({ length: 42 }, (_, i) => dansNJours(i, debut));
}

/** Appels dont le rappel est atteint : date limite dans moins de `rappelJours` jours, et pas encore déposés. */
export function appelsARappeler(appels: Appel[], aujourdhui: string): Appel[] {
  return appels
    .filter((a) => a.dateLimite && !STATUTS_APPEL_CLOS.includes(a.statut) && a.dateLimite >= aujourdhui
      && a.dateLimite <= dansNJours(a.rappelJours || 21, new Date(aujourdhui + 'T12:00')))
    .sort((a, b) => a.dateLimite.localeCompare(b.dateLimite));
}

export function joursRestants(date: string, aujourdhui: string): number {
  return Math.round((new Date(date + 'T12:00').getTime() - new Date(aujourdhui + 'T12:00').getTime()) / 86_400_000);
}
