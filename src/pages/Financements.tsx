import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, formatDate, STATUTS_APPEL, type Appel } from '../db';
import { joursRestants } from '../lib/agenda';
import { Vide } from '../components/ui';

const CLOS = ['Accepté', 'Refusé', 'Abandonné'];

export function Echeance({ a }: { a: Appel }) {
  if (!a.dateLimite) return <span className="discret">sans date limite</span>;
  const j = joursRestants(a.dateLimite, aujourdhui());
  const ouvert = !['Déposé', ...CLOS].includes(a.statut);
  return (
    <span className={ouvert && j <= (a.rappelJours || 21) ? 'retard' : ''}>
      limite {formatDate(a.dateLimite)}{ouvert && (j < 0 ? ' (dépassée)' : j === 0 ? " (aujourd'hui)" : ` (J-${j})`)}
    </span>
  );
}

export default function Financements() {
  const [filtre, setFiltre] = useState('ouverts');
  const appels = useLiveQuery(() => db.appels.toArray(), [], [] as Appel[]);
  const liste = appels
    .filter((a) => filtre === 'tous' || (filtre === 'ouverts' ? !CLOS.includes(a.statut) : a.statut === filtre))
    .sort((a, b) => (a.dateLimite || '9').localeCompare(b.dateLimite || '9'));

  return (
    <>
      <div className="entete">
        <h1>Financements</h1>
        <Link className="bouton principal" to="/financements/nouveau">+ Appel ou subvention</Link>
      </div>
      <p className="discret">Appels à projets, subventions, résidences, aides à l'écriture : leur date limite apparaît dans l'agenda, et un rappel s'affiche sur l'accueil quelques semaines avant.</p>
      <div className="filtres">
        <select value={filtre} onChange={(e) => setFiltre(e.target.value)}>
          <option value="ouverts">En cours (repérés, en préparation, déposés)</option>
          <option value="tous">Tous</option>
          {STATUTS_APPEL.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div className="carte">
        {liste.length === 0 ? <Vide>Aucun financement suivi.</Vide> : (
          <ul className="liste">
            {liste.map((a) => (
              <li key={a.id}>
                <Link className="ligne" to={`/financements/${a.id}`}>
                  <div className="titre">{a.titre}</div>
                  <div className="discret">{[a.type, a.organisme, a.montant].filter(Boolean).join(' · ')} · <Echeance a={a} /></div>
                </Link>
                <span className={`badge ${a.statut === 'Accepté' ? 's-programme' : a.statut === 'Refusé' ? 's-refuse' : a.statut === 'Déposé' ? 's-interesse' : 's-a-contacter'}`}>{a.statut}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
