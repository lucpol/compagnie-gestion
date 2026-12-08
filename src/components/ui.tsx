import type { ReactNode } from 'react';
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
