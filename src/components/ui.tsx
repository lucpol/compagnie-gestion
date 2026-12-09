import { useEffect, useState, type ReactNode } from 'react';
import { etatSynchro, suivreSynchro } from '../lib/synchro';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Table } from 'dexie';
import { db, lireCompagnie, COMPAGNIE_VIDE, aujourdhui, formatDate, maintenant, type Institution } from '../db';

export function Champ({ label, children, large }: { label: string; children: ReactNode; large?: boolean }) {
  return (
    <label className={`champ${large ? ' large' : ''}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]+/g, '-');

export function BadgeStatut({ statut }: { statut: string }) {
  return <span className={`badge s-${slug(statut)}`}>{statut}</span>;
}

export function Tags({ tags }: { tags: string[] }) {
  return <>{tags.map((t) => <span key={t} className="tag">{t}</span>)}</>;
}

/** Date de relance, en rouge si elle est dépassée. */
export function DateRelance({ date }: { date: string }) {
  if (!date) return null;
  const retard = date < aujourdhui();
  return <span className={retard ? 'retard' : ''}>{retard ? 'En retard : ' : ''}{formatDate(date)}</span>;
}

export function useCompagnie() {
  return useLiveQuery(() => lireCompagnie(db), [], COMPAGNIE_VIDE);
}

export function useInstitutions() {
  return useLiveQuery(() => db.institutions.orderBy('nom').toArray(), [], []);
}

export function useOppositions() {
  return useLiveQuery(() => db.oppositions.toArray(), [], []);
}

export function useContacts() {
  return useLiveQuery(() => db.contacts.orderBy('nom').toArray(), [], []);
}

export function Vide({ children }: { children: ReactNode }) {
  return <div className="vide">{children}</div>;
}

/** Qui est connecté et où en est la synchronisation (barre latérale). */
export function EtatSynchro({ utilisateur }: { utilisateur: string }) {
  const [e, setE] = useState(etatSynchro());
  useEffect(() => suivreSynchro(setE), []);
  const texte = {
    inactif: '…', 'en cours': 'Synchronisation…', ok: 'À jour', 'hors ligne': 'Hors ligne (enregistré sur l\'appareil)',
    erreur: `Synchro en échec${e.erreur ? ` (${e.erreur})` : ''}`, deconnecte: 'Déconnecté',
  }[e.statut];
  return <div className="etat-synchro">{utilisateur}<br />{texte}</div>;
}

/**
 * Charge une fiche pour l'éditer : undefined pendant le chargement, null si elle n'existe pas.
 * `id` vaut « nouveau »/« nouvelle » pour une création, initialisée par `vide()`.
 */
export function useFiche<T>(table: Table<T, number>, id: string | undefined, vide: () => T) {
  const nouveau = id === 'nouveau' || id === 'nouvelle';
  const [f, setF] = useState<T | null | undefined>(nouveau ? vide() : undefined);
  useEffect(() => {
    if (nouveau) { setF(vide()); return; }
    table.get(Number(id)).then((x) => setF(x ?? null));
  }, [id]);
  return { f, setF, nouveau };
}

export function SelectInstitution({ valeur, onChange, vide = '— Aucune —' }: { valeur?: number; onChange: (id?: number) => void; vide?: string }) {
  const institutions = useInstitutions();
  return (
    <select value={valeur ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : undefined)}>
      <option value="">{vide}</option>
      {institutions.map((i) => <option key={i.id} value={i.id}>{i.nom}</option>)}
    </select>
  );
}

export function usePieces() {
  return useLiveQuery(() => db.pieces.orderBy('titre').toArray(), [], []);
}

export function useProjets() {
  return useLiveQuery(() => db.projets.orderBy('titre').toArray(), [], []);
}

export function SelectPiece({ valeur, onChange }: { valeur?: number; onChange: (id?: number) => void }) {
  const pieces = usePieces();
  return (
    <select value={valeur ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : undefined)}>
      <option value="">— Aucune —</option>
      {pieces.map((p) => <option key={p.id} value={p.id}>{p.titre}</option>)}
    </select>
  );
}

export function SelectProjet({ valeur, onChange }: { valeur?: number; onChange: (id?: number) => void }) {
  const projets = useProjets();
  return (
    <select value={valeur ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : undefined)}>
      <option value="">— Aucun —</option>
      {projets.map((p) => <option key={p.id} value={p.id}>{p.titre}</option>)}
    </select>
  );
}

/** Ajoute ou retire une institution de l'onglet Cibles. */
export function BoutonCible({ institution: i }: { institution: Institution }) {
  return (
    <button type="button" className={`petit bouton-cible${i.cible ? ' actif' : ''}`} title={i.cible ? 'Retirer des Cibles' : 'Ajouter à Cibles'}
      onClick={() => db.institutions.update(i.id!, { cible: !i.cible, modifieLe: maintenant() })}>
      {i.cible ? '◉ Dans Cibles' : '+ Cibles'}
    </button>
  );
}

/** Ajoute toute une sélection à l'onglet Cibles. */
export async function ajouterAuxCibles(ids: number[]) {
  const t = maintenant();
  await db.institutions.bulkUpdate(ids.map((id) => ({ key: id, changes: { cible: true, modifieLe: t } })));
}
