import { useEffect, useState, type ReactNode } from 'react';
import { etatSynchro, suivreSynchro } from '../lib/synchro';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, lireCompagnie, COMPAGNIE_VIDE, aujourdhui, formatDate } from '../db';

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
